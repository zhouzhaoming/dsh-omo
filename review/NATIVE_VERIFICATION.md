# DSH 原生验收记录

测试于北京时间 2026 年 12 月 23 日至 24 日在 Windows 11 进行。宿主为 DeepSeek Harness `0.3.0-rc.4`，任务树为已安装的 Better Sidebar `0.36.0`。上游固定为 OmO `47bb0e9d769837029f81b6f54f094d7c3ff85bdd`。完整范围、每项验收步骤和勾选状态见 [一对一清单](../FEATURE_CHECKLIST.md)。

本轮将三种证据分开使用。

- 原生交互验收使用 DSH 本机 Web 客户端和 Edge。子代理、任务、持久化、权限、工具和工作区均由真实 DSH 执行。本地模型端点只按场景返回确定的文本或工具调用。测试 profile 使用独立的 DSH_HOME，没有更改日常桌面 profile。
- [原生记录](native-evidence.json) 汇总开发和回归期间的会话，含故障注入和修复前的尝试。用会话 ID、测试标签、工具结果和父子关联核对具体行为，不能把会话总数当作通过数量。[0.2.0 安装包回归](release/native-smoke.json) 与 [0.3.0 安装包回归](release/native-smoke-0.3.0.json) 仅记录发布候选包的独立复测。报告不导出凭据、用户工作区会话或模型思考正文。
- [0.3.0 真实模型对照](benchmark-0.3.0/COMPARISON.md) 和 [0.1.0 历史对照](benchmark/COMPARISON.md) 使用 DSH 已配置模型。每轮的实际安装包和摘要均随报告保存。0.3.1 的 LSP 名称修复与 0.3.2 增加的子任务保护、思考模式和技能选项，0.3.3 的监控、模型回退和计划格式修正以及 0.4.0 的团队生命周期均单独做功能回归。测试中没有更改日常 profile。

## V1　安装和原生入口

使用原生 `dsh plugin --profile` 添加 Bundle，再卸载和重新安装。安装包清单只包含 Host、Client、上游运行内容、DSH manifest、补丁、本地化、图标、许可和使用文档。独立配置由 settings/configEditor 管理，会话角色存入 storageDomain，测试目录无需旧配置文件。

[启用后的原生页面](live-omo-installed-settings.png) · [取消固定](live-omo-unpin.png) · [更多面板](live-omo-more.png) · [重新固定](live-omo-repin.png) · [整体禁用](live-omo-bundle-disabled.png) · [重新加载](live-omo-reenabled.png)

## V2　主角色、模型、推理等级和设置冲突

在同一会话中依次切换 Sisyphus、Hephaestus、Prometheus 和 Atlas，按 `OMO_TEST_MAIN_HEPHAESTUS` 检查多次请求的模型选择。当前模型支持不同推理等级时，继续使用原生二级菜单。普通模型不显示不支持的推理等级。无可用受支持 GPT 模型时，默认 Hephaestus 不启动，`HEPHAESTUS_BLOCKED` 保持原生模式。选择关闭后，当前角色系统段退休，原生模型和工具恢复。重新打开原会话仍关闭，新会话独立采用默认角色。

同时打开两个客户端编辑 Oracle。第二个窗口先保存，首个窗口仍持有草稿，旧 revision 提交被宿主拒绝。重载后显示新版本，再恢复默认。命令行配置覆盖了命名空间时，写入失败且有效选择保持不变。

[模型绑定](live-omo-model-bindings.png) · [原生模型菜单](live-omo-model-menu.png) · [原生推理菜单](live-omo-effort-menu.png) · [会话关闭](live-omo-native-off.png) · [重启恢复](live-omo-mode-resume.png) · [双窗口冲突](live-omo-conflict.png) · [配置层覆盖](live-omo-settings-overlay.png)

## V3　明确唤醒、分类和提示词

通过输入建议、粘贴 `@oracle`、`/omo-wake`、`/omo-task` 以及模型调用的原生 `subagent` 运行测试。7 个内置辅助角色的首段提示词逐个匹配锁定版本的构造结果。8 个分类均有对应的真实 Sisyphus-Junior 会话，按实际模型构造的分类提示词出现一次。数据中分别检查 `originalRolePrefixes`、`originalCategories`、`exactRolePrefix`、`exactCategoryCount`。这组证据验证路由、文本和权限，不能用来评估各角色在生产问题上的回答质量。

新增 `smoke-reviewer` 和 `qa-check`，编辑后委派，再恢复默认后委派。检查 `OMO_CUSTOM_ROLE_EDIT`、`OMO_CUSTOM_ROLE`、`OMO_CATEGORY_EDIT`、`OMO_ROLE_EDIT` 等标记，验证停用和恢复。模型目录中没有不相关的自定义 Provider 页面。

[原生唤醒](live-omo-mention.png) · [分类绑定](live-omo-category-bindings.png) · [停用自定义角色](live-omo-disabled-custom.png) · [重新启用](live-omo-reenabled-custom.png) · [角色原文](live-omo-role-default.png) · [分类和角色路由](live-omo-all-routes.png)

## V4　原生子代理、任务树和执行限制

`session-c245f3a` 验证同步委派和同 ID 续接。`session-888177` 验证后台投递、后台续接和缺少角色的错误。`session-e3bb0f` 包含真实子任务、阻塞等待、取消、故障注入、跨会话拒绝、原生成员列表和消息投递。子任务控制按父会话身份验证，由 DSH 执行。会话查询调用 sessionQuery，只返回同工作区可见文本。

将原生 maxDepth 分别设置为 0、1、2。第一层和第二层分别出现预期拒绝，允许时产生真实第二层子会话。并行容量为 1 时，延迟首任务，再请求第二个任务被拒绝。首任务结束后可再次创建。详见 `admission` 和 `cases[].depth`。

**保留差异**　原生结束原因和查询结果分别为 completed、error、aborted。Better Sidebar 0.36.0 在汇总中把三个已结束的会话合并显示为「3 已完成」。因此 DSH-017 仍未勾选。复核本机插件源码 `src/client/tasks/tasks-model.ts` 第 439 至 445 行，非团队节点只根据是否运行中映射 running 或 done，未读取详细结束原因。当前保留原生入口、不改写已安装的插件。可在 DSH 子会话或原生结果中查看具体原因。

[原生折叠组与任务树](live-omo-expanded-tree.png) · [子会话详情](live-omo-child-detail.png) · [转录](live-omo-child-transcript.png) · [容量限制](live-omo-capacity-limit.png) · [深度 0](live-omo-depth-zero.png) · [深度 2](live-omo-depth-two.png) · [取消](live-omo-cancel.png) · [失败](live-omo-child-error.png) · [结束汇总](live-omo-background-control.png)

## V5　关键词、团队、Goal 与 Todo

`session-fdf5f9` 的系统段依次为自动启用 ULW、停止后普通角色、关闭角色。自定义中文词「加速执行」见 `session-dd4d01`。单独测试 `ultrawork`、`hpp`、`hpp ulw` 和 `team mode`，并在独立进程中分别禁用 hook、禁用关键词、限制扩展白名单。读写的都是 DSH 配置。

`session-c245f3a` 中 Team 创建、列出、获取、认领共享任务 task-1，revision 从 1 到 2。退出由插件启用的团队后，原生团队工具移除。Goal 测试使用真实 create_goal、get_goal、update_goal，关键词创建的目标带 1 轮上限，状态从 active 变为 complete。Todo 无新进展的场景观察到三次提醒后停止，原生活动目标优先。

[关键词](live-omo-keywords.png) · [自动模式](live-omo-automatic.png) · [停止接续](live-omo-stop-expansions.png) · [团队任务](live-omo-team-actions.png) · [团队退出](live-omo-team-stopped.png) · [原生目标](live-omo-goal-command.png)

## V6　技能和命令

`session-b71067` 逐个读取 15 个技能。14 个直接匹配完整模板，visual-qa 返回值触发 DSH 输出截断，另读取 DSH 标示的受控临时留存文件核对全文。独立工作区提供同名 debugging 时读取原生项目版本。角色技能预载使用 DSH skills 服务。此处核对的是模板装载和选择顺序，不代表执行过每个外部工具或浏览器任务。

7 条命令均核对原生分发、参数与会话入口。`/goal` 使用 DSH 已有命令，`/ulw-execute` 的专门验证见 V9。禁用 refactor 后对应测试输入没有生成该命令事件。命令调度的结果不代表所有后续外部工作流均已移植。

[原生技能测试](live-omo-skills.png) · [原始模板与适配入口](../src/upstream/entry.ts)

## V7　文件工具、规划权限与编辑错误

在临时工作区真实运行 glob、grep、read、edit 和 write。Prometheus 可写入 `.omo/plans/test.md`，写入普通代码文件被拦截。Atlas 给分类子代理的输入包含上游笔记指令。笔记拒绝覆盖，普通文件在当前角色未读取时拒绝覆盖，读后写入成功。edit 的新旧值相同会返回原生错误及上游修复提醒。脚本对每个实际文件再次断言。早期测试曾发现未读覆盖，修复后重新跑了完整场景。

[文件检查代码](../src/host/files.ts) · [隔离场景](../tests/native-smoke.ps1) · [事件及内容断言](../tests/check-smoke.mjs)

## V8　模型选择和失败恢复

`MODEL_CHAIN` 的首个推理等级无效，下一项选中 omo-think / high。ULW 首次请求采用临时 gpt-5.5-omo-test / medium，普通输入恢复 omo-think / low。Deep 的 E、F 两个分类请求依次使用 low、high，均限制 2456 个输出 Token 并禁用 edit。Oracle 预加载 hyperplan，禁用 grep；主角色禁用 job_kill。

首次 503 故障注入暴露了 DSH 发布日志时禁止重入的问题。改到事件发布后切换，重测产生 SERVER 错误、备用模型成功完成、两秒测试冷却后下一次输入恢复主模型的记录。失败不会将备用模型写成原角色绑定。授权、拒绝和无效请求不进入自动回退。

[轮换与限制](live-omo-round-robin.png) · [503 后接续](live-omo-fallback-retest.png) · [不可用等级](live-omo-routing.png)

## V9　Atlas 计划与冷恢复

单独的计划验收 profile 使用临时工作区。执行 `/ulw-execute example` 后在 DSH 原生存储中只关联当前会话与计划文件名。停止测试宿主，在测试文件中完成第二项并加入另一份计划。重新打开同一会话，再运行无参数命令。上游解析器按当前文件得到 2/4，下一项为 F1。停止接续后普通输入不会再收到提醒。最后完成 F1，剩余 1 项标记为阻塞，原生记录为 3/4、0 项可执行，不再继续。新会话遇到多份计划时要求明确选择，越界文件名被拒绝。未自动建立 Git 工作树、提交或向外发送内容。

[首次执行](live-omo-atlas-plan.png) · [冷恢复](live-omo-atlas-resumed.png) · [停止](live-omo-atlas-stopped.png) · [阻塞项](live-omo-atlas-terminal.png) · [脱敏进度记录](plan-evidence.json)

## V10　模型参数与恢复

在独立网页 profile 配置 `agentOrder: [atlas, ignored, sisyphus, atlas, oracle]`，停用 Hephaestus，重启客户端。在 Edge 中读取原生输入框前的选项，实际值依次为 off、atlas、sisyphus、prometheus。Atlas 排在主角色首位，未知和重复项被忽略，Oracle 仍在辅助列表。Sisyphus 保持为默认选中项。

| 同一个 DSH 会话 | 模型 | 推理等级 | 温度 | 输出上限 |
|---|---|---|---:|---:|
| Sisyphus | omo-think | high | 0.17 | 2084 |
| Atlas | omo-think | low | 0.33 | 1908 |
| 关闭后发送 ulw | omo-fixture | 默认 | 未指定 | 4096 |

[原生请求及回环核对](release/ui-controls.json) · [Atlas](live-omo-controls-atlas.png) · [关闭](live-omo-controls-off.png) · [提取断言](../tests/ui-controls.mjs)

`ROLE_CATEGORY` 让 Oracle 继承 quick，`BUDGET` 由 quick 直接派发 Sisyphus-Junior。两种子会话均使用 low、0.27、1777，分类正文出现一次。12 Token 预算触发上游裁剪，末尾标记不进入请求。前者保留 Oracle 的只读工具集。`ROTATE` 创建两个独立 Oracle 会话，先 low 再 high。`LIMITED` 设置空提供商白名单，原生子会话数为零。在 `DENIED_PROVIDER` 与 `SISYPHUS_DISABLED` 中，初始角色不可用时进入原生会话。

`FALLBACK_OPTIONS` 首个请求为 omo-think / low / 0.13 / 2801，注入 503 后的响应来自 gpt-5.5-omo-test / medium / 0.39 / 2321。`HEPHAESTUS_BLOCKED` 与 `HEPHAESTUS_OVERRIDE` 分别验证默认拦截与显式选用非 GPT。后者只保留上游角色正文和通用模型包装，不假定该模型有 GPT 专用预设。

## V11　DSH 原生 MCP、目录、图片与后台作业

在隔离的 headless profile 显式加载 DSH 自带 `mcp-manager`。四个 stdio 进程是本机协议测试服务。客户端启动、权限、工具发现与调用、错误投递均由真实 DSH 完成。V11 仅验证协议和访问控制。真实查询和语言服务器见 V13。

| 场景 | 核对的结果 |
|---|---|
| MCP_GROUP | web_search_exa、resolve-library-id、query-docs、searchGitHub 和 lsp_diagnostics 均有结果 |
| MCP_CHILD | Librarian 实际调用上述五个方法。请求中没有 lsp_rename、pwsh、write、edit 或委派入口 |
| MCP_RESTRICTED | 选择性关闭 Context7 和 LSP 后只调用了另外两个服务，模型请求中没有被关闭的工具 |
| MCP_NATIVE | 同样的服务配置，关闭 OMO 后 DSH 可调用全部五个查询方法 |
| MCP_ERR | 附带错误标记的 MCP 返回被保存为失败工具结果 |
| PROJECT | 在 DSH agent-instructions 既有候选中添加 README.md，重复读同一子目录两次，收到一次含 AGENTS.md 和 README.md 的指令。默认 DSH 不会自行启用 README.md |
| IMAGE | Multimodal-Looker 调用 read_image，原生结果含图片块，回环模型请求也收到图片。测试素材是 1×1 像素，不覆盖大图缩放或 PDF |
| JOB_OUTPUT、JOB_CANCEL | 使用 pwsh 启动后台命令、job_list 查询、job_output 等待结果。另一项经 job_kill 取消，终态为 killed，未将进程退出时的清理计为取消 |

[原生场景](../tests/native-smoke.ps1) · [MCP 协议测试端](../tests/mcp-fixture.mjs) · [执行断言](../tests/check-smoke.mjs)

## V12　工具限制、提醒和计划检查

- `PERMISSIONS` 对 write、pwsh、web_fetch、subagent、glob 分别返回拒绝。grep 使用 ask，DSH 按当前测试审批策略拒绝，read 成功。受限文件未创建。禁止 task 时，`PERMISSION_MENTION` 与 [命令唤醒](live-omo-restricted-command.png) 均拒绝委派。
- `REMINDERS` 的 4 次搜索产生 3 次代理用法提醒和 1 次分类技能提醒。`NO_REMINDERS` 同样的调用中两个 hook 均关闭，未出现提醒。
- `EMPTY` 产生一个只返回空白的真实子会话，父会话收到上游空响应警告和原生 ID。`MCP_JSON` 确认 Invalid JSON 工具错误触发原版修复提醒。`INVALID` 在早期测试中缺少委派参数纠错，适配 DSH 错误前缀后复测确认 unknown_agent 纠错提示。
- `PLAN_FORMAT` 对格式异常的计划记录未计入任务的警告，并建议将 12 hours 调整为 Medium。为保持 DSH 原生授权记录，插件只给出更正提示，未自动发起第二次写入。因此上游自动改写行为仍保留为待验收。

## V13　实际 MCP、语言服务器、团队依赖与大图

复核入口见 [独立服务脚本](../tests/native-services.ps1) 和 [原生断言](../tests/check-services.mjs)。使用临时配置，不改写 DSH 原有 MCP 连接。

- [0.3.0 公开查询记录](release/services.json) 通过 DSH mcp-manager 连接 Exa、Context7 和 grep.app。使用公开的 TypeScript 示例，四个调用均获得与 TypeScript 相关的正文。记录保存方法名、正文长度和 SHA-256，不留查询返回全文。V11 另测禁用和服务错误。没有验证私人服务、OAuth、限流额度或 Tavily。
- [0.3.1 原生 LSP](release/lsp.json) 通过 [构建脚本](../tests/build-lsp-test.mjs) 取固定提交的 stdio 服务和 TypeScript 语言服务器，测试文件包含错误赋值。初次只读子代理因工具短名称未匹配而缺失 LSP。0.3.1 保留带前缀的旧方法，同时识别实际的短名称。主角色和 Explore 均成功定位定义、得到 TS2322。Explore 可见 status、diagnostics、goto_definition、find_references、symbols、prepare_rename，未开放 rename、format 和 install_decision。测试文件内容不变。
- 同一测试直接启用 DSH 的 agent-team。创建两项工作，依赖未解除时抢占被拒绝，旧 revision 更新也被拒绝，最终两项状态均为 completed、revision 3。可在记录里查看 12 次调用的顺序。额外的上游任务元数据字段仍需核对。
- 在原生模型配置设置 requestImageMaxDimension 为 256。读取 1024 × 512 PNG 后，本机模型实际收到 256 × 128 JPEG，原始文件未改动。视觉模型内容理解、PDF、视频质量不在本项测试中。

## V14　模型错误、原生压缩和技能权限

[独立策略脚本](../tests/native-policies.ps1) 与 [会话断言](../tests/check-policies.mjs) 在临时 headless profile 中运行。[0.3.1 的 9 项初测](release/policies-0.3.1.json) 随源码保留。策略测试只使用固定回环响应，关闭宿主通用 llm-retry，避免重复重试影响次数核对。

| 场景 | 实际行为 |
|---|---|
| ROUTE_DENY、ROUTE_DISABLED | 503 不在允许状态码中或回退关闭，保留一次原始 SERVER 失败 |
| ROUTE_ONE、ROUTE_TWO | 两个候选连续返回 503。最多回退一次时保留两次失败。两次回退时第三个模型完成 |
| PRESSURE、PRESSURE_OFF | 降低 DSH compaction-basic 测试阈值时产生一次摘要，关闭自动压缩则未产生摘要 |
| OVERFLOW | 注入上下文超限，DSH 识别 CONTEXT_WINDOW_EXCEEDED。tool-result-pruner 裁剪长内容并保留原工具 ID，压缩用 omo-think，主请求仍用 omo-fixture，保留 OMO 角色并完成 |
| SKILL_POLICY_PUBLIC、SKILL_POLICY_INTERNAL | 原生 skill-filesystem 从 customSkillDirs 加载 SKILL.md，描述和正文进入请求。声明 disable-model-invocation 的技能调用被拒绝，私有正文未泄漏 |

上述超限测试验证 DSH 统一错误码，未连接 Anthropic 生产服务。原生压缩用所选模型的宿主配置，未引入第二套压缩器或按角色独立的摘要模型。

## V15　子任务、推理等级和技能选项

[0.3.2 专项记录](release/policies-0.3.2.json) 在 V14 基础上扩大为 23 个主会话、4 个直属子会话。

- 原生并行数为 1。BREAK_REPEAT 的 Explore 第 5 次以同一参数调用 glob，原生终态 aborted。父会话收到中止原因，随后可创建并完成 Oracle，再按原 ID 恢复 Explore，第二次终态 completed。测试中发现单用 interrupt 会保留未处理的工具提醒，导致等待方无法收尾。首次激活路径改用 DSH 返回的 dispose 完成结算。BREAK_DISABLED 允许连续 7 次相同调用。BREAK_TOTAL 以不同参数触发累计上限 10。
- THINK_NATIVE 按原生目录临时从默认等级切为 high，再恢复。显式 low 不变，禁用 think-mode、代码行中的 think 和不具备 high 档的模型均不升档。SHELL_READ 和 SHELL_OFF 运行相同的只读 PowerShell 命令，只有前者收到提醒。
- GIT_CONFIG 在内置 git-master 的原始提示词中应用自定义页脚、PowerShell 环境前缀和关闭署名。GIT_DEFAULT 检查上游默认署名。只检查了提供给模型的提示词，没有执行 Git 写入。browserProvider 指定 dev-browser 时，内置 dev-browser 可读取，未选的 playwright 被拒绝。未安装外部服务。

## V16　安装包回归与对照测量

[0.3.1 回归](release/native-smoke-0.3.1.json) 与 [0.3.2 回归](release/native-smoke-0.3.2.json) 各检查 48 个主会话和 10 个子会话。测试时曾遇到 stdio 服务尚未全部完成握手就开始查询，测试端已改为有限次等待预期工具出现，保留完整调用顺序、权限和返回断言。[0.3.2 的 LSP 复测](release/lsp-0.3.2.json) 独立核对服务。各批次有重叠，不能直接相加作为功能通过数量。

本次封包通过 `npm run check`、36 个单元测试和 23 个离线记录测试。测试与证据编号不能相加作为已移植功能数。源码包内附有 [0.3.2 安装包](release/dsh-omo-0.3.2.tgz) 和 [逐文件 SHA-256](release/dsh-omo-0.3.2-validation.json)，可运行 `node tests/verify-delivery.mjs` 对照安装包内容、证据、文档链接和 492 个功能编号。

性能测试和功能回归分开。对照使用独立工作区的同一套合成题、同一 DSH 模型和同一推理等级。详见 [三组任务、Token 和墙钟时间](benchmark-0.3.0/COMPARISON.md) 中的版本、脚本及限制。

## V17　可选交互终端限制

在测试工作区按需挂入 DSH 的 `terminal-bash` 和侧边栏用的 `terminal-panel`。为角色设置 `bash: deny` 后，`terminal_open` 被 OMO 权限检查拒绝。终端交互输入可以分多次发送，按完整命令行匹配的规则不直接授权这类工具。只读角色也没有交互终端。

[四次允许路径的实际失败记录](release/terminal-attempts.json) 另行保留。三次 workspace-write 环境下原生 PTY 在启动时退出，已结束卡在退出阶段的专用测试进程。另一次只在全新临时 profile 选择 DSH 完整权限预设，仅测试给变量赋值和输出加法结果。服务返回终端句柄，但读取不到 `OMO_VALUE_42`，关闭时报 `terminal cleanup failed; surviving pid: 0`。因此 TOOL-014 和 HOOK-021 未通过。默认安装不会加载可选终端，也不调整宿主权限。非交互作业见 V11。

## V18　已使用的原生插件和依赖

[Web 清单](release/profile-web.json) 与 [headless 清单](release/profile-headless.json) 来自 [测试 profile 导出脚本](../tests/profile-evidence.ps1)，仅保留已知插件 ID 和宿主版本。rootConfigured 记录顶层配置，rootDisabled 记录顶层显式停用，nestedDefinitions 记录子级声明。例如 Web 把工具放在对应智能体的预设内，不能从顶层 disabled 推断智能体缺少某个工具。下表将静态配置与实际复核分开。

| 能力 | 使用的原生入口 | 实际核对 |
|---|---|---|
| Bundle 及设置 | settings、config-editor、storage-domain | V1、V2、V9 安装、禁用、冲突、角色与计划恢复 |
| 侧栏与输入 | ui-sidebar、entry-customization、ui-conversation、ui-model-selection | V1、V2、V10 固定与取消、模型和推理等级未被替代 |
| 角色运行 | agent、agent-loop、agent-preset-registry、system-prompt、tools | V2、V3、V12 逐项检查角色、正文、分类和工具拒绝 |
| 模型请求 | llm、agent-default-model | V8、V10、V14、V15 同一目录切换、回退、还原 |
| 子会话 | subagent、subagent-spawn-in-process、tool-subagent-control、ui-subagent | V3、V4、V15 真实会话 ID、准入、释放和接续 |
| 任务树 | Better Sidebar、ui-subagent、ui-agent-team | V4 可打开子会话，汇总终态的差异单列为 DSH-017 |
| 团队 | agent-team、tool-agent-team | V5、V13 成员消息、共享任务和依赖约束，未验证所有外部成员关闭协议 |
| 任务与计划 | goal、goal-round-driver、tool-todo、commands | V5、V6、V9 手动和关键词建目标、待办、Atlas 继续执行 |
| 技能 | skill、skill-filesystem、tool-skill | V6、V14、V15 宿主同名优先、显式读取、自定义目录和模型禁用 |
| 文件及工作区 | tool-fs、tool-fs-search、agent-instructions | V7、V11 搜索、写入、AGENTS.md 及按需配置的 README |
| 会话查询 | session、session-query-sqlite | V4 范围校验、读取、搜索和转录 |
| 工具结果和上下文 | spill-policy、compaction-basic、tool-result-pruner | V6、V14 长输出、压力、超限和请求恢复 |
| MCP | mcp-manager | V11、V13 headless 临时加载，Web 原生提供，调用真实服务单独校验 |
| 图片 | attachment-local、read_image | V11、V13 原生图片工具和发送尺寸 |
| 后台作业与终端 | tool-pwsh、jobs、tool-jobs、可选 terminal-panel | V11 后台作业通过，V17 交互终端未通过 |

与原生服务不完全等效的项目仍按验收清单保留。未根据配置文件存在本身给功能打勾。

## V19　DSH 作业监控

[17 个原生场景](release/monitor-0.3.3.json) 使用 DSH 的原生 pwsh、jobs、job_output 和会话收件箱。测试命令只输出固定测试行或等待，模型响应来自本机端点。

- DEFAULT 和 OFF 的实际请求没有监控工具。DISABLED 隐藏单个工具。READONLY、DENY、NATIVE 和 REJECT 均未登记作业。其中 NATIVE 只禁止 pwsh，确认嵌套调用经过 DSH 工具策略。BAD 和 PATTERN 在启动前拒绝危险表达式和过长表达式。
- MATCH 产生 1 行未匹配、3 行匹配。每类保留 2 行，按序号查询得到 KEEP_C、KEEP_D，单行限制只返回 KEEP_D。自动投递不包含 SKIP_A，原生 job_output 仍能读到 4 行。LIVE 在作业结束前收到 KEEP_LIVE，STOP 和 HOOK 分别开关监控状态提示。
- LIMIT 只登记一项作业。STOP 第一次停止返回 stopped，第二次为 already-stopped。TIMEOUT 的限制是 1100 毫秒，终态原因包含 max_runtime_ms。DSH 确认取消和回收资源另需时间。TEARDOWN 验证角色卸载会请求停止自己的作业。
- [监控单测](../tests/monitor.test.mjs) 独立检查两个所有者、并发启动、空闲投递、关闭后清理、行数、长度、时间、行截断、混合 stdout/stderr、跨块解码和底层缺失标记。批次大小与淘汰计数使用上游字符串长度算法，行截断按 UTF-8 字节数。DSH 分配监控 ID，保留原生作业日志，列表只显示标签。原生作业标签仍可能含命令。

## V20　候选优先级及静默超时

[模型回退场景](release/routing-0.3.3.json) 保留 12 个主会话、2 个子会话的实际请求头、终态、模型切换通知和父子关系。模型名只作为本地测试目录的条目，没有向对应厂商发送请求。

| 场景 | 核对结果 |
|---|---|
| MODEL、MISSING、DISABLED_PROVIDER | 原模型 503 后，跳过同模型不同等级、不可达候选或被禁用的供应商。新请求使用 gpt-5.5-omo-test、medium 和 835 的输出上限 |
| BUILTIN | 没有自定义候选链时，由固定版本的上游偏好和 DSH 可用目录选中 gpt-5.6-sol、medium |
| DISABLED、PRECEDENCE | 分别禁用 model-fallback，或同时启用两种策略并让 runtimeFallback 只接受 429。503 均只请求一次，预期终态为 error |
| SILENT | 保留续接和模型变更，关闭单独的切换通知 |
| WAIT、WAIT_OFF、WAIT_NO_ROUTE | 服务静默 1.8 秒，0.6 秒的超时触发一次 hook 中止和同会话续接。配置为 0 或没有可用候选时，保持原请求直到完成 |
| CHILD、CHILD_OFF | 禁用常规超时，只测 Oracle 首次响应。开启时在原子会话完成切换，关闭时原请求完成，父会话均收到完成结果 |

[计时器单测](../tests/watchdog.test.mjs) 另测用户取消、结束、流恢复和计时器失效。通过 DSH 的 listModels 查找模型，再由 resolveModelInfo 读取可用推理等级。候选在 DSH 准备请求时校验，避免失败后等待模型目录导致命令行先退出。普通错误在 DSH 的空闲事件续接。只有静默超时才由插件请求原生取消。监控输出和模型通知都使用 DSH 消息机制。

[5 对原生父子会话](release/catalog-0.3.3.json) 另测首次委派。Oracle 的上游 xhigh 在模型支持时生效。BASIC 不支持该等级，实际请求沿用 DSH 默认值。EXPLICIT 使用用户绑定的 omo-think / high。Quick 按上游偏好选 gpt-6-luna-fast / low。FILTER 排除该供应商后，子会话沿用父模型。所有测试的父会话模型都保持不变。复核可运行 `pwsh -NoProfile -File tests/native-extensions.ps1 -Suite catalog`。

## V21　计划格式和安装包回归

[6 个计划格式场景](release/plans-0.3.3.json) 使用 Prometheus 写入临时工作区。ALLOW 和 EDIT 的 12 hours 被原生 edit 改为 Medium。禁用校验、禁用编辑或有两个相同候选行时文件保持原状。合法 Short 保留。只修订工作区内匹配的计划文件，编号异常仍给出上游提示。

[主链路](release/native-smoke-0.3.3.json) 覆盖 48 个主会话和 10 个子会话，包括实际文件断言、子任务、MCP、原生作业、模型候选和卸载重装。[策略](release/policies-0.3.3.json) 覆盖 23 个主会话和 4 个子会话。[服务](release/lsp-0.3.3.json) 再验依赖、原生图片缩放、TypeScript 语言服务和终端拒绝。V17 的交互终端完整操作与 V4 的第三方任务树显示差异仍未解决。

构建和 TypeScript 检查通过，47 个单元测试、27 个离线记录测试通过。计时器和监控相关的 11 个单元测试另重复 3 轮。各套场景有重叠，不能相加作为功能数。

本次 [0.3.3 安装包](release/dsh-omo-0.3.3.tgz) 附有 [逐文件 SHA-256](release/dsh-omo-0.3.3-validation.json)。功能回归使用确定性模型响应，不能用于评估线上模型的速度或费用。耗时与 Token 对照仍使用冻结的 [0.3.0 六次真实模型测量](benchmark-0.3.0/COMPARISON.md)。

## V22　DSH 团队成员与关闭审批

使用 [0.4.0 安装包](release/dsh-omo-0.4.0.tgz)、DSH 0.3.0-rc.4 的独立 headless profile 和仅在回环地址运行的模型响应服务。运行 `npm run test:teams` 可复测。脚本按 [检查器](../tests/check-teams.mjs) 解析原生 zstd 会话，汇总 [17 个主会话和 9 个子会话](release/teams-0.4.0.json)。原有工作区和日常 profile 均未改动。

| 场景 | 实际检查 |
|---|---|
| FLOW | 主会话通过内联角色表创建团队。相同请求复用运行 ID，Quick 子会话请求 omo-think / high。共享任务 task-1 进入原生看板，查询返回 pending 1。其它团队 ID 和无请求审批均失败 |
| FLOW、MEMBER | 重复请求只唤醒一次。拒绝后保留原因并阻止普通删除。再次请求后批准，重复批准未新增记录。目标成员可自行批准，主会话的原生收件箱收到回复 |
| NAMED、KEYWORD | DSH 配置中的 reviews 使用 Atlas 作为成员。既有 Team 模式关闭本轮后仍可列出原生任务。关键词模式可以创建和关闭运行。列表按 user、project 过滤 |
| FAILED、FORCE | 模型故障令子会话以 error 结束，查询结果为 errored。运行中普通删除被拒，显式强制关闭后该子会话终态为 aborted |
| CAPACITY、LIMIT、ROUTE、DENIED | DSH 并发容量 1 时不能创建两名成员。人数设为 1 时包含主会话。只读 Oracle 作为团队成员或禁止委派时均未产生子会话 |
| HOOK、TOOL、DEFAULT、OFF、READONLY | 关闭状态提示后请求不包含标记。关闭工具、原生团队未启用且无触发词、关闭 OMO、Prometheus 均不出现 team_create |
| MAIL、GUARD | 700 和 400 个中文字符分别触发 2048 字节正文上限和 1024 字节收件上限。短消息能唤醒已空闲的原子会话。禁止 send_message 时未写入待审批状态 |

[团队单测](../tests/team.test.mjs) 另测非目标成员越权、两个并发创建、部分创建失败清理和模拟创建超时。固定上游 `team-core/src/team-state-store/store.ts` 把 maxMessagesPerRun 和 maxMemberTurns 保存到 bounds，本版同样记录。MAIL 读取值为 42 和 27。maxWallClockMinutes 为 17，应用于创建阶段。成员并发取 DSH 当前的原生容量。

上游的文件队列由 DSH 收件箱替代。收件大小按宿主可见的待消费消息快照检查，并发投递时不提供跨进程原子预留。DSH 中普通会话释放不等于永久删除，负责人永久删除后的孤立运行仍待验证。没有修改第三方任务树、增设独立看板、覆盖原生权限或增加并行设置。

## V23　0.4.0 安装包回归

[主流程](release/native-smoke-0.4.0.json) 验证 48 个主会话、10 个子会话及重装。[策略](release/policies-0.4.0.json) 验证 23 个主会话和 4 个子会话。[原生服务](release/lsp-0.4.0.json) 复核看板依赖、大图、TypeScript 语言服务和终端拒绝。另复测 [模型回退](release/routing-0.4.0.json)、[作业监控](release/monitor-0.4.0.json)、[规划格式](release/plans-0.4.0.json) 和 [模型目录](release/catalog-0.4.0.json)。

构建和类型检查通过。51 个单元测试和 29 个离线记录测试通过。[文件和证据摘要](release/dsh-omo-0.4.0-validation.json) 可用 `node tests/verify-delivery.mjs` 核对。以上是本地确定性回归，未重复调用付费模型。真实用量见 [0.3.0 的三项任务对照](benchmark-0.3.0/COMPARISON.md)，不能据此推断 0.4.0 团队并行性能。

## V24　原生技能设置与子代理

[16 个技能场景](release/skills-0.4.1.json) 在 DSH 原生注册表中验证模板、参数提示、许可证、兼容性和用户元数据。DIRECT 和 ARGS 分别验证直接调用与携带参数。MODEL 使用指定的模型及 high 等级。CHILD 只向一个原生 Oracle 子会话委派，父会话沿用原模型，未重复注入正文。FREE、DENY、EMPTY 验证工具限制，空数组显式禁止全部工具。NATIVE 验证同名原生技能优先。关闭、禁用、白名单排除、缺失角色、主角色不匹配和禁止子任务时都没有越权注入。

[断言](../tests/check-skills.mjs) 使用临时测试插件读取指定技能的元数据。探针只在隔离目录启用，未进入安装包。

## V25　问题选项和 Git 命令

[8 个工具输入场景](release/inputs-0.4.1.json) 核对 DSH 请求、实际执行和结果的 ID。超长选项按上游规则缩到 30 个字符，保留描述。若缩短会令两个选项无法区分，则保留原文。禁用时原样传递。

直接执行 Git 时实际观察到 GIT_TERMINAL_PROMPT 为 0 和 GCM_INTERACTIVE 为 never。关闭 OMO、关闭该钩子、普通文本和命令专用权限规则均未改写，权限拒绝保持生效。仅验证 Windows 上直接调用 Git 的路径。复杂脚本不自动添加前缀。

## V26　原生取消、续接和安装包复核

[工具记录](release/pairs-0.4.1.json) 对应 [策略场景](release/policies-0.4.1.json) 的 4 个原生子会话。[逐条断言](../tests/check-pairs.mjs) 从会话日志依次读取 assistant/message、tool/call 和 tool/result。在每步结束前，20 次正常调用与 2 次分派前取消均已返回，每个 ID 对应唯一结果。BREAK_REPEAT 在同一子会话恢复并完成。该证据不覆盖主会话崩溃后未配对调用的修复。

[0.4.1 安装包](release/dsh-omo-0.4.1.tgz) 重新执行 [主流程及重装](release/native-smoke-0.4.1.json)、[原生服务](release/lsp-0.4.1.json)、[后台监控](release/monitor-0.4.1.json)、[模型回退](release/routing-0.4.1.json)、[规划](release/plans-0.4.1.json)、[模型目录](release/catalog-0.4.1.json) 和 [团队](release/teams-0.4.1.json)。[校验记录](release/dsh-omo-0.4.1-validation.json) 包含发布文件和测试记录摘要。56 个单元测试和 33 个记录测试通过。此处使用本机回环端点，实际模型消耗仍见 0.3.0 对照。

## V27　DSH 共享任务和原生待办

[工作流记录](release/workflow-0.4.2.json) 在 [0.4.2 安装包](release/dsh-omo-0.4.2.tgz) 上验证 24 个主会话和 5 个原生子会话。[脚本](../tests/native-extensions.ps1) 通过 DSH 配置层分别指定角色、模型、推理等级及任务选项，使用 [逐项断言](../tests/check-workflow.mjs) 核对本机回环模型收到的请求、工具和真实会话事件。

- BOARD 开启 `taskSystem`，通过原生 `team_task_create` 创建两项有依赖的任务。依赖未完成时领取失败，提交旧版本号时更新失败。使用正确版本完成后，列表显示两项均已完成。PERMISSION 验证角色权限拒绝创建。
- NATIVE 使用宿主预先开启的 Team 模式。测试插件只在独立临时 profile 中提供一个模拟旧版 `todo_read` 的工具。开启任务系统时读操作被引导到原生列表。STANDARD、HOOK、OFF 分别验证普通模式、禁用钩子、关闭 OMO 后该测试工具未被拦截。这三个场景的原生 `todo/write` 均只有一条。只有 STANDARD 的待办说明附加了上游标题格式要求。
- 宿主看板负责存储、版本、权限、依赖和投影。DSH 原生任务不具有上游完整的 metadata、parentID 和双向依赖追加参数，列表默认过滤方式也有差异。四个任务工具按部分实现保留未勾选。

## V28　指定规划子会话和模型等级

[同组场景](release/workflow-0.4.2.json) 记录各模型标识、等级、计划指引、子会话 ID 和父子关联。所有模型标识均为回环测试目录的条目，不代表外部模型实测。

- PLAN、MENTION 通过明确指定的 `plan` 委派和 `@plan` 创建一个 Prometheus 原生子会话，使用 omo-think 和 high。越界写入 forbidden.ts 被拒绝。MAIN 直接使用主角色时没有追加委派专用提示。
- RESUME 再次向同一子会话发送任务，两个回合都带有默认 TDD 指引。NOTDD 关闭 TDD 后仍有其余规划要求。REPLACE、DISABLE、ROLE、SELF 分别关闭别名、关闭规划、停用角色和模拟自我委派，均没有创建子会话。CUSTOM 使用用户的同名角色。
- SWITCH 将缺少原生提示词的旧型号路由到已配置的 Hephaestus，并出现切换提示。STAY、UNBOUND 保留 Sisyphus 并提示不可用。GPTDISABLED 不切换且无提醒。VARIANT 和 SIX 分别使用目录支持的 medium 和 high。HIGH 的显式 high 没有被 medium 覆盖。UNSUPPORTED 没有请求目录不支持的推理等级。

## V29　主会话中断恢复

[恢复脚本](../tests/native-recovery.ps1) 使用全新 DSH_HOME、固定测试文件和只读 glob 工具。[测试准备](../tests/check-recovery.mjs) 只在具有专用目录名和测试标记的临时会话内运行，先备份再保留指定事件之前的完整日志帧。之后用相同的会话 ID 重新启动 DSH。宿主内置的 dsh-session 修复未完成的工具调用，插件没有向用户日志写入模拟结果。

[三组记录](release/recovery-0.4.2.json) 中，BEFORE 在模型请求后且工具分派前中断，恢复时明确提示尚未开始。AFTER 在分派后且结果写入前中断，恢复时提示结果未知。两种情况下均补齐一个带原 ID 的错误结果，原回合终态为 interrupted，下一轮成功完成。BALANCED 的两个回合均正常结束，原有成功结果只保留一份。[子会话记录](release/pairs-0.4.2.json) 另复核 22 对调用和结果。

### 0.4.2 安装包回归

已通过构建、类型检查、60 个单元测试和 37 个记录测试。[校验记录](release/dsh-omo-0.4.2-validation.json) 包含 19 个发布文件的哈希和 13 份本轮原生记录索引。除上述专项外，复测 [安装和重装](release/native-smoke-0.4.2.json)、[原生服务](release/lsp-0.4.2.json)、[模型回退](release/routing-0.4.2.json)、[策略](release/policies-0.4.2.json)、[计划格式](release/plans-0.4.2.json)、[模型目录](release/catalog-0.4.2.json)、[监控](release/monitor-0.4.2.json)、[团队](release/teams-0.4.2.json)、[技能](release/skills-0.4.2.json) 和 [工具输入](release/inputs-0.4.2.json)。回归使用本机回环模型。真实用量的对照版本仍为 0.3.0。

运行 `npm run test:workflow` 复测 V27 和 V28。运行 `pwsh -NoProfile -File tests/native-recovery.ps1` 复测 V29。两者各自创建隔离目录，应依次运行。

## V30　0.4.3 可选事件通知

使用 [0.4.3 安装包](release/dsh-omo-0.4.3.tgz) 在独立的 headless profile 中验证 [13 组原生事件](release/gateway-0.4.3.json)。[验收脚本](../tests/check-gateway.mjs) 逐一检查会话标识、标头、事件顺序、方法、字段白名单、模板替换、工作目录及原生会话终态。接收端只绑定 127.0.0.1，命令测试只在临时工作区写入一份测试参数文件。

- ALIAS 验证 POST、session-start 和模板。DIRECT 同时配置两种名称，仅收到一次 session.created，方法为 PUT。TWICE 分别收到创建和空闲事件。原始会话、模型输出和凭据均未写入通知。
- TIMEOUT 设为 125 毫秒，接收端等待 1600 毫秒。REJECT 返回 503。两者的主任务都正常完成。[独立的传输测试](../tests/gateway.test.mjs) 验证信号取消、卸载、禁止重定向、地址校验、敏感字段过滤及非零退出处理。
- DISABLED、HOOK、OFF、MISSING、INVALID、UNKNOWN 没有发出请求。COMMAND 由 DSH 原生 pwsh 执行固定测试程序，文件中两项参数与会话及模板一致。GUARD 拒绝 pwsh 后没有写出文件。
- Windows 命令首次启动时曾触发上游默认 5 秒超时。同一测试命令显式配置 30 秒后成功。未修改默认值。命令执行使用独立参数，创建通知延后至首次执行前。未将普通会话卸载识别为永久删除，未连接任何真实外部消息平台。

[ULW 耗时及用量总览](EFFICIENCY.md) 仅汇总两轮已有的真实模型数据。0.4.3 通过本机功能回归后，仍不能将前两轮用量作为这一版的实测成本。

[本版校验记录](release/dsh-omo-0.4.3-validation.json) 含安装包 SHA-256、19 个文件和 14 份对应版本的原生测试记录。构建、类型检查、65 个单元测试与 38 个记录测试通过。可在源码根目录运行 `node tests/verify-delivery.mjs` 核对压缩包文件、测试版本、证据摘要、文档链接和 492 个唯一验收编号。

## V31　同角色多实例、冷续接和同批去重

[父子关系测试](../tests/native-lineage.ps1) 只更改隔离 profile 的 DSH 原生容量及深度。主会话先顺序创建两名 Oracle、能进一步委派 Explore 的 reviewer 及一名故障注入的 Oracle。关闭每次 CLI 进程后，以相同主会话 ID 冷启动，分别向第一个子会话补充任务、重试失败的子任务、向第二个子会话在同一批中发两次完全相同的请求。最后从另一个主会话尝试续接。可用 `npm run test:lineage` 复核。

- [原始续接](release/lineage-0.4.3.json) 证明独立续接、失败重试与隔离生效。[加入同批重复请求后](release/duplicate-before-0.4.3.json)，0.4.3 对两次请求均返回相同的子会话 ID，第二个 Oracle 的用户消息出现两次 AGAIN。
- [0.4.4 的七个原生会话](release/lineage-0.4.4.json) 中，第一个 Oracle 只收到 MORE，第二个 Oracle 的标签序列为 SECOND、AGAIN。两个同批投递中一个成功、另一个被拒绝。第三个 Oracle 上一轮 error，冷启动重试后 completed。Explore 的父节点是 reviewer。外部会话被拒绝。
- [续接保护测试](../tests/resume.test.mjs) 验证在异步查询之前保留子会话，按工具步骤去重，与其他会话相互独立。在失败或取消后可跨轮重试。未改变 DSH 原生的任务格式、容量和层级。

## V32　子任务停滞提醒和同步等待上限

[安装包](release/dsh-omo-0.4.4.tgz) 在独立 DSH 环境安装和卸载。[8 组原生记录](release/supervision-0.4.4.json) 来自 8 个主会话及其一一对应的 8 个原生子会话。每个用例独立启动 DSH，使用回环模型服务。运行 `npm run test:supervision` 可复测，含一次真实 60 秒等待。

- ON 将 quick 的 `unstableAgent` 设为 true，AUTO 使用测试模型 gemini-local-fixture。临时把 `babysittingTimeoutMs` 降为 200 毫秒。主会话得到一次包含本会话子任务 ID 的提醒，未自动取消，最终各收到一次原生完成消息。仅以可见活动时间判断，不读取或转发推理内容。
- FALSE 使用同一 Gemini 测试模型并设为 false。HOOK 关闭 `unstable-agent-babysitter`，DEFAULT 保持 120 秒静默窗口。这三项均无提醒，各收到一次完成消息。另用[计时单测](../tests/supervision.test.mjs) 验证用户刚输入、子任务有新活动和五分钟内不重复提醒。
- 同步的 SYNC 和 PLAIN 都只返回一份实际结果，前者附监督说明。初测发现 DSH 会拒收未声明的结果属性及值为 undefined 的字段，已在工具输出声明可选属性，仅在受监督时发送。DEADLINE 将 `syncPollTimeoutMs` 设为 60000，回环端延迟 69 秒，DSH 原生记录为子会话 aborted、父会话 completed，工具报告超时并保留子会话 ID。
- [构建校验](release/dsh-omo-0.4.4-validation.json) 记录 19 个安装包文件和 16 份本版原生测试证据。性能数据对应的仍是 [0.3.0 和 0.1.0 两轮真实对照](EFFICIENCY.md)。本轮回环测试不用于估计线上耗时和 Token。

## V33　重复工具结果、计量和原生压缩

用 [0.4.5 安装包](release/dsh-omo-0.4.5.tgz) 和 `npm run test:pruning` 检查 [16 个隔离场景](release/pruning-0.4.5.json)。每个场景用原生 read 连续读取同一份 350 行的测试文件。除 ALL、NORMAL 和 TRUNCATOR 外，回环服务在两次读取后返回上下文超限错误。[日志校验](../tests/check-pruning.mjs) 逐次检查原始输出、工具调用 ID、被替换的序号及替换前的原生计量事件。

- ON 保护最近一步，仅较早的结果被替换。退出 CLI 后以原 session ID 打开，下一次模型请求包含一个替换标记和一份完整的新结果。两次原始读取仍在日志中。MINIMAL、SILENT 和 DETAILED 都保留最新结果，较早一项分别为简短、占位和详细标记。没有增加单独的通知界面。
- RECENT 保护最近三步，PROTECTED 保护 read。STRATEGY 停用去重策略，DISABLED 停用动态清理，HOOK 关闭对应超限恢复，OFF 关闭 OMO。这六组均没有 OMO 去重替换，DSH 原生裁剪和摘要正常运行。UNPROTECTED 关闭近期保护后可去重。
- REPEAT 再次返回超限错误，首轮清理较早结果，第二轮由 DSH 裁剪最新的大结果并生成摘要。所有场景最终均为 completed。失败、空结果、混合媒体、不同参数和缺少对应调用的情况另有[选择规则单测](../tests/pruning.test.mjs)。
- ALL 启用 `truncateAllToolOutputs`，在下一步前用 DSH tool-result-pruner 裁剪两份输出。NORMAL 和 TRUNCATOR 保留原文。AGGRESSIVE 仅在超限后调用宿主裁剪并重试成功。保留原生首尾预算，未移植上游按目标上下文比例排序截断的全部算法，CONFIG-139 仍待验收。

固定提交仅在超限恢复路径调用去重策略。另两个策略名称 supersede_writes 和 purge_errors 只出现在配置声明中。DSH 适配对宿主首次报告超限时即可尝试去重，额外落实了最近步骤和替换标记的配置。原始会话与当前请求分开保留。不能用本地合成请求估算在线 Token 节约量。

## V34　工具优先级和 Goal 开关

运行 `npm run test:registry`，对照 [9 个原生会话](release/registry-0.4.5.json) 和[模型请求清单校验](../tests/check-registry.mjs)。原生工作区、文件、待办及已注册的其他插件工具不参与 OMO 数量裁剪。所用优先级来自固定版本 tool-registry-trimming，DSH 的 subagent 对应上游 task。

- FULL 包含七个 OMO 工具。ONE 只保留固定角色委派。THREE 增加后台输出和取消。FILTER 预先禁用委派后，仅保留 session_info。LIMITED 开启监控且上限为四时，只保留四个监控工具。每个请求均保留原生 read、glob、grep 和 todo_write。
- NATIVE 使用关键词创建原生目标，调用 get_goal、update_goal 后进入 complete。GOAL 设 `goalTools: false` 后，三项 Goal 工具不可见且不自动创建目标。HOOK 停用 goal 钩子，保留手工工具且不自动创建。OFF 关闭 OMO，DSH 原生目标工具和 subagent_fork 恢复。DSH 自有的 /goal 命令归宿主管理。
- [工具池单测](../tests/tool-pool.test.mjs) 还验证临时团队工具的加入和移除、优先级恢复、注册异常回收。

## V35　DSH 原生模型参数接口与交付复核

`npm run check` 同时编译[接口检查](../tests/call-contract.ts)。以锁文件的 `@deepseek-ai/dsh-llm` 0.3.0-rc.4 为准，LlmCallConfig 的模型路由是 provider 和 model，LlmCallControls 接受 reasoningEffort、temperature、maxTokens、stop。当前角色和候选模型沿用原生推理等级，温度和输出上限的请求验证见 V10、V14 和 V20。此处仅验证接口范围。

该接口没有逐角色或逐分类的 top_p、任意 providerOptions、独立 thinking.budgetTokens 和 textVerbosity 字段。本机 DSH 的 llm-pi-ai 可在提供商配置层级选择 thinkingBudgets，这与每个角色独立设置不同。未自动修改提供商，相关独立参数仍保留为待验收。后续宿主修改这些字段时，编译检查将要求重新核对。

[0.4.5 交付校验](release/dsh-omo-0.4.5-validation.json) 记录 19 个安装包文件与 18 份原生回归证据。安装包和源码的摘要见交付目录内的 CHECKSUMS.sha256。真实模型测量仍为 [0.3.0 和 0.1.0 的对照结果](EFFICIENCY.md)。

## V36　Atlas 的验收提醒、终审暂停和提交开关

运行 `npm run test:atlas`。使用 [0.4.6 安装包](release/dsh-omo-0.4.6.tgz) 在临时 DSH profile 内执行。七次计划命令通过测试扩展调用 DSH 的 `commands.execute`，校验 command/done、工具执行和最终 turn/end。[完整证据](release/atlas-0.4.6.json) 包括本节和 V37 的 17 个主会话、12 个原生子会话。测试扩展未包含在安装包中。

- COMMIT 和 NOCOMMIT 都执行原生 `/ulw-execute`，普通任务收到核对代码、测试、手工验收和回读计划的提醒。默认包含提交步骤，继续工作为第 8 步。设 `ulwExecute.autoCommit: false` 后不包含提交步骤，继续工作变为第 7 步。此开关控制上游文本。测试没有执行 Git 写操作。
- SOLO 没有活动计划，收到独立验收提醒。DISABLE 关闭 atlas 钩子后不附加该提醒。APPROVE、REJECT 和 MISSING 根据子代理原文分别等待用户批准、报告拒绝、报告结论不明确。随后在每个场景请求写入，均被 DSH 工具守卫拦下，无目标文件，之后未出现自动继续计划消息。
- DOUBLE 的第一个结果只登记通过，第二位独立审查者通过后才出现批准提醒。原版判定器、提醒模板和基于当前计划内容的最终审查计数通过 [构建脚本](../scripts/build-upstream.mjs) 取自固定提交。读取计划使用 DSH 工作区服务。
- [原始事件校验](../tests/check-atlas.mjs) 验证同步委派。当前暂停在新用户输入后解除，未自动解析用户是否表达批准。尚未实现后台回复与同步审批完全一致的处理，也未验证进程终止后的待批准状态恢复，HOOK-040 保持待验收。

## V37　模型回退标题与环境说明

- TITLE 与 TITLEOFF 使用相同的故障，在请求 omo-think 失败后切换到 gpt-5.5-omo-test、medium，实际轮次为 error 和 completed。只有开启 `modelFallbackTitle` 时，DSH 自动标题才带上一个新的 fallback 标记。TITLEUSER 使用原生 rename 手工命名，回退后该标题未改写。新生成标题仍由宿主管理。
- 使用原版 createEnvContext，在 DSH 实际模型请求中检查时区和区域信息。Sisyphus、Hephaestus、Librarian 默认各出现一份。Oracle 和 Atlas 未附加。NOENV 和 LIBOFF 的 `disableOmoEnv` 生效。用户整段替换的提示词保留原文。
- [Hephaestus 工作区记录](release/reviews-0.4.6.json) 的 FORGE 会话在临时根目录设置唯一 AGENTS.md 指令。首次请求、工具返回后的请求和 CLI 重启恢复后的请求分别出现一次，来自 DSH 原生 agent-instructions。插件不重复注入，不覆盖全局指令开关。

## V38　Momus 审查记录的持久化

运行 `npm run test:reviews` 复核 [10 个主会话和 9 个子会话](release/reviews-0.4.6.json)。[校验程序](../tests/check-reviews.mjs) 从原生工具结果中读取结构化的 session_info，核对真实父子关系、模型、审查耗时、时间戳、计划文件 SHA-256 和结论正文。只存储首个明确的 Momus 结论，忽略判定标记前的附加文本。

- OKAY 在命令行进程退出后使用相同主会话 ID 重启，第二次读取的审查记录与首份逐字段一致。REJECT 保留拒绝结论。DUPLICATE 的两次路径引用解析为同一个计划，WINDOWS 验证反斜杠路径。
- TWO 同时涉及两份计划，OUTSIDE 使用工作区外的路径，MISSING 无判定标记，OTHER 由另一角色给出类似输出，OFF 关闭持久化钩子。五组均未返回审查记录。
- 记录沿用 DSH 的 storageDomain 和子会话 ID，不创建上游的 .reviews 目录。父会话在通过原生工作区查询校验后可读取该子会话的记录。此适配未创建新的任务树或自有的历史查询后端。

[0.4.6 校验记录](release/dsh-omo-0.4.6-validation.json) 汇总 19 个安装包文件、20 份本版原生回归证据。完整的[三任务耗时及用量](EFFICIENCY.md) 仍基于先前 0.3.0 和 0.1.0 的真实模型运行，0.4.6 仅用本机回环服务做功能回归。

## V39　后台委派的验收与重启恢复

0.4.7 的 [Atlas 会话记录](release/atlas-0.4.7.json) 与[原生事件断言](../tests/check-atlas.mjs) 覆盖 24 个主会话、21 个实际子会话。V36 所述的后台结论和持久化缺口在这版补测。

- 在同一 DSH 子代理入口使用 `run_in_background`。仅处理宿主发送的 `subagent-settled`，核对成功状态、子会话 ID、父会话及发起时的计划文件。BGOK、BGREJECT、BGMISSING 分别产生待用户审批、拒绝或缺少结论的提示。三个场景中写入均被拒绝，磁盘未产生目标文件，直到下一次用户输入之前，自动接续均为零。BGFAIL 保留失败状态，BGDISABLE 关闭 Atlas，两者均无审批。
- 在另一 CLI 进程中复用相同会话 ID，前三项和同步 APPROVE 均在下一条用户消息处恢复相应的上次结论。新消息会解除工具暂停，同时明确提示不可将新消息自动视为批准。按原版逻辑，由主角色理解用户的新指令。
- BGPARTIAL 和 BGCHANGED 需要两名独立审查者。首次后台审批后退出进程，再次发起不同子会话的同步审批。前者达到审批门槛，后者因两次之间修改了计划文件，仍需另一份结论。DSH 会话记录保存计划名称和内容的联合摘要、通过的子会话 ID 及暂停原因，未另存完整计划或子会话正文。
- 本项核对的是 Atlas 接续、同步和后台验收路径。原版 Boulder 任务级计时、独立工作树和多任务游标仍单列在 FEATURE-012。

## V40　工作区和重复调用的权限

[21 个宿主场景](release/adapters-0.4.7.json) 由 `npm run test:adapters` 在独立目录内执行。[检查脚本](../tests/check-adapters.mjs) 比对实际 DSH assistant、tool/call 和 tool/result 的标识及参数。测试文件位于临时会话目录，没有访问用户的其他工作区。

- LOOP 的四次相同 glob 仅前两次成功，后两次收到角色拒绝。LOOPASK 经由原生审批通道，测试 profile 禁止自动批准，两次均拒绝。LOOPALLOW、LOOPOFF、LOOPCHANGE 均完成四次。参数改变、不同的工具和轮次边界均重置计数。
- EXTERNAL、EXTERNALASK、EXTERNALALLOW 读同一个测试文件。该文件位于临时工作区上一级。三项分别为角色拒绝、原生审批拒绝、在 DSH 已允许下读取。INTERNAL 在拒绝外部路径时仍能读取内部文件。MOVE 同时检查旧文件和移动目标，拒绝工作区外的目标后确认原文件存在，目标没有生成。
- 使用角色配置 `permission.doomLoop` 和 `permission.externalDirectory`。文件路径交由 DSH 的 fs.resolve 与 contains 判断。规则针对原生文件工具的显式目标，不能代替宿主沙箱，也不解析 shell 或第三方程序中的隐式文件访问。

## V41　保护压缩后的明细待办

同一[场景集](release/adapters-0.4.7.json) 中的 TODO 系列各触发一次真实的 DSH 上下文超限、摘要和替换。在 `compaction/end` 成功之后才启用保护。DSH 当前版本在压缩时保留本轮 `todo/write` 投影，因此无需重写待办存储。

- TODO 在压缩后请求写入 Atlas 通用占位清单。发给宿主的最终参数保留原有明细，原生工具调用日志和实际待办事件逐字段一致。
- TODOHOOK 和 TODOOFF 分别停用该钩子和关闭 OMO，按请求写入占位清单。TODOCHANGE 在压缩后先写入新明细，后续占位请求不再恢复旧值。TODOEMPTY 没有旧明细，正常接受占位清单。
- DSH 为裁剪后的读取结果写入带相同调用 ID 的 replace 事件。检查脚本以 append 事件计实际执行次数，避免将同一调用的显示替换算作重复执行。

## V42　复用 DSH 网页重定向保护

[WEB 系列记录](release/adapters-0.4.7.json) 对照本地 HTTP 服务逐跳计数。WEB 经过 301、302、303、307、308 共五次同源跳转，最终内容及 DSH 外部数据提示均保留。WEBLIMIT、WEBOFF 请求六次跳转，开启和关闭 OMO 时均在宿主上限处停止。WEBTEN 只在测试 profile 配置原生 `web-fetch-http.maxRedirects` 为 10，完整经过十次跳转。WEBCROSS 和 WEBMISSING 只访问初始地址。

DSH 默认上限为 5，上游 OmO 为 10，桌面端保留已安装的 DSH 配置和跨源策略。插件不发起额外的预抓取，也不放松原生限制。此项按名哥要求以原生保护行为验收。

[0.4.7 校验记录](release/dsh-omo-0.4.7-validation.json) 列出安装包的 19 个文件和 21 份本版原生证据。功能回归使用本机确定性响应服务。[三任务效率报告](EFFICIENCY.md) 仅使用单独的真实模型测试数据。

## V43　原生共享任务的扩展字段、可见性和恢复

0.4.6、0.4.7、0.4.8 三个安装包中的 dist/client.js 和 dist/upstream.js 逐一对照哈希均相同。这次只改动宿主的适配和使用说明，原生子代理界面、模型与等级选择控件没有变化。

使用 [0.4.8 安装包](release/dsh-omo-0.4.8.tgz) 复核 [9 个根会话和 1 个子会话](release/board-0.4.8.json)。在独立 profile 运行 `npm run test:board`，由[断言脚本](../tests/check-board.mjs) 读取 DSH 原生会话日志和回环请求。只增强宿主已注册的四个 `team_task_*`，未增加独立看板、任务目录、计数器或第二组工具。

| 上游工具 | DSH 调用 | 复核场景与结果 |
|---|---|---|
| `task_create` | `team_task_create` | FIELDS 创建三项真实任务。DSH 生成 ID 和版本，缺省描述采用标题，根会话与创建会话分别用于存储隔离和来源标识。INVALID 提交错误类型后未占用任务 ID。 |
| `task_get` | `team_task_get` | FIELDS 冷启动前后取回相同的任务 ID、创建会话、版本、父任务、仓库、活动描述、嵌套元数据及阻塞关系。SEPARATE 的同号任务没有第一组的元数据。 |
| `task_list` | `team_task_list` | LIST 创建四项，完成一项并删除一项。无状态过滤时只显示任务 2、4，已完成的前置项从摘要中移除。分页结果与完整列表一致。指定 completed 仍能查到任务 1，详情保留依赖原值。 |
| `task_update` | `team_task_update` | 通过 edit 追加去重的 `add_blocks`、删除值为 null 的键、合并数值并保留未修改的嵌套字段。通过 set_dependencies 的 `add_blocked_by` 追加前置任务。过期版本、自我依赖、错误操作、无权编辑均不改变已有数据。 |

- MEMBER 委派一个真实的 Sisyphus-Junior。子会话可以读取同一根会话的附加信息，但未领取任务时不能修改，主会话再次读取的结果保持不变。DENY 阻止更新后重启，仍为原值。DELETE 重启后读取到 DSH 的已删除记录且无附加字段，活动列表为空。
- NATIVE 仅使用原生团队，OFF 关闭 OMO。两者保持原生任务输入和输出。实测所有会话都只有四个宿主任务工具。检查请求目录时排除没有工具的自动标题生成调用。
- 阻塞方向保留上游的区别。`blocks` 是对受影响任务的声明，真正影响可领取状态的是依赖方的 `blocked_by`。修改任务不会越权改写其他任务。
- [实现](../src/host/board.ts) 通过 DSH Storage Domain 存储附加字段。宿主任务日志与附加字段分开持久化，进程在两次写入之间被终止时仍可能有任务缺少附加信息。[单测](../tests/board.test.mjs) 模拟保存失败，确认返回真实任务 ID、不会再次创建。另测 205 个任务的跨页筛选、冲突合并与权限边界。
- V27 的四个任务工具缺口按以上证据补齐。DSH 按根会话隔离任务，尚未提供原版通过自定列表名在多个根会话间共享存储的行为。FEATURE-018、CONFIG-224、CONFIG-226 保持待验证。

[0.4.8 校验记录](release/dsh-omo-0.4.8-validation.json) 汇总 19 个安装包文件和 22 份本版原生回归证据。实测模型消耗可通过[离线对照](EFFICIENCY.html) 或[数据说明](EFFICIENCY.md) 分别查看 0.3.0 和 0.1.0。未将本地回环测试耗时并入真实模型用时。

## V44　行锚点、原生读写和撤销增强

使用 [0.4.9 安装包](release/dsh-omo-0.4.9.tgz) 运行 `npm run test:hashline`。[14 组 DSH 实测记录](release/hashline-0.4.9.json) 由[核对脚本](../tests/check-hashline.mjs) 对照原生会话、模型请求、工具输入、落盘字节和差异元数据生成。包含三次重新启动进程并打开原会话。环境为 Windows 上的 DSH 0.3.0-rc.4，使用临时 profile 和回环模型。

| 场景 | 观察到的结果 |
|---|---|
| BATCH | 读取四行，得到 `1#KM`、`2#BB`、`3#RZ`、`4#HZ`。同一快照内先后提交替换、追加、前插，落盘为 6 行 35 字节，保留 CRLF。重启后读取到全部 6 行。 |
| WINDOW | 只读取第 2 至 3 行，标点行仍使用绝对位置的哈希。原生 edit 收到的旧值和新值包括必要的换行。 |
| LONG、WRITE | 截断行不产生可用锚点。原生 write 写入两行，增强输出报告两行。 |
| GUESS、STALE、MIXED、PARTIAL | 错误哈希、修改后复用旧窗口、混用原生与锚点参数、未读到文件末尾时无锚点追加均被拒绝。 |
| DENY、READONLY | 角色拒绝编辑或 Prometheus 试图修改非计划文本时，真实文件保持原样。 |
| LITERAL、DEFAULT、HOOK、OFF | 字面量编辑可正常执行。不配置、停用增强、关闭 OMO 时请求不含行锚点 schema。后两项重启后也没有锚点。 |

[行锚点适配](../src/host/hashline.ts) 复用固定上游的哈希、标准化、重叠检测和批量操作。在助手消息进入原生会话和审批前转换为 DSH 的字面量参数，两处参数逐次相等。大范围读取后的小改动仅在能唯一定位时缩短替换上下文。额外边界见[单测](../tests/hashline.test.mjs)。原生读窗口和 edit 的差异元数据都保留。每次改动后需要重新读取，同一次编辑的行必须来自同一个本地完整窗口。新建文件用 write，整文件移动和删除走原生文件操作，不给 edit 新增绕过权限的入口。

固定上游的 [工具注册](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-gated-tools.ts) 和 [读增强开关](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/hooks/create-tool-guard-hooks.ts) 都读顶层字段。实验字段只有声明，CONFIG-012 和 CONFIG-147 对应同一项已测行为。按 DSH 规范只有 `hashlineEdit` 一个开关，默认关闭。

## V45　原生指令和按文件匹配的规则

运行 `npm run test:rules`，见 [9 组实测](release/rules-0.4.9.json)、[请求和会话核对](../tests/check-rules.mjs) 和[实现](../src/host/project-rules.ts)。DSH 继续提供 AGENTS.md、CLAUDE.md。对宿主已成功处理的本地文件操作，OMO 将额外项目规则作为有来源的工作提示加入原生消息。

- MATCH 读入 src/good.ts，按顺序收到 5 条匹配提示。相同内容的两份规则仅有一份生效。随后 edit 和进程重启后 read 没有重复添加。回环模型捕获的规则列表与会话日志逐一相同。
- EXCLUDE 的负向路径排除 1 条，PLAIN 只收到 3 条。NESTED 在 package.json 边界停止，只收到子项目自身的规则。WRITE 和 PATCH 覆盖原生创建文件和补丁，分别匹配 3 条和 5 条。
- DENY 允许写、拒绝读时没有附加规则。HOOK 停用规则增强和 OFF 关闭 OMO 均无注入。所有会话都没有载入旧项目配置目录的测试内容，也不会向用户主目录搜索。
- [边界单测](../tests/rules.test.mjs) 涵盖外部路径、重定向、过大文件、并发、同名子项目、伪造消息、压缩后重置以及移动和删除。规则扫描限工作区内，单次最多处理 64 个受影响路径，每个目录扫描最多收集 256 个规则文件。只读取至多 256 KiB 的规则，单次补充约 12000 字符。该限制与只处理本地文件的范围已在实现中明确。

## V46　DSH 工具结果与任务关联

运行 `npm run test:metadata`。见[原生记录](release/metadata-0.4.9.json)和[断言脚本](../tests/check-metadata.mjs)。[委派](../src/host/index.ts)和[后台查询](../src/host/background.ts) 通过 DSH 的 `tool/result.meta` 按调用 ID 保存关系。无需另设元数据文件。读窗口、写入和修改的展示数据见 V44。

- SYNC 启动 Oracle 并在进程重启后续接。两次激活的任务、子会话 ID 和角色相同，调用 ID 各自独立。
- BG 通过 quick 指定 Sisyphus-Junior。两次原生后台委派和两次 background_output 指向同一真实子会话，分类、角色、后台任务 ID 在重新启动后均保留。
- 子代理输出故意包含虚假的 ID 和角色。测试脚本最初误取正文里的 ID，宿主拒绝该请求。脚本改为从工具的续接提示选择目标，并用真实父子会话头核对所有元数据。FORBIDDEN 查询不存在的子任务被拒绝，未附加错误链接。这验证了原生事件的身份关联，模型仍须使用工具返回的真实 ID。
- 两个版本的客户端 `dist/client.js` 的 SHA-256 均为 `2c71106756e1b50a09d27745610c63bc0a3c871be8a0ab1d5b0523b0f3b9acff`。本次保留了 0.4.8 的原生设置和会话入口。

[0.4.9 校验记录](release/dsh-omo-0.4.9-validation.json) 对应 19 个安装包文件和 25 组 DSH 原生场景。回环响应时间不参与[真实模型对照](EFFICIENCY.html)。最近一次同条件模型测试的插件版本为 0.3.0。

## V47　计划计时、冷恢复和工作树

在 Windows 11 和 DSH 0.3.0-rc.4 上安装 [0.5.0](release/dsh-omo-0.5.0.tgz)，运行 `npm run test:work`。使用本地回环模型，不消耗在线模型额度。[断言脚本](../tests/check-work.mjs) 对照 DSH 原生会话、命令、工具调用与存储域，输出 [12 个场景、6 个子会话的结果](release/work-0.5.0.json)。[单元测试](../tests/plan-work.test.mjs) 另核对六小时无活动、取消后重新委派、重复编号、权限变化、时钟回拨和发送失败后的重试。

| 场景 | 结果 |
|---|---|
| TIMER | Oracle 在第 290 毫秒接手设计，勾选时为 1708 毫秒。quick 分类的 Sisyphus-Junior 从 1817 到 3207 毫秒。计划完成提示只发送一次，重启后未重发。 |
| OPEN、RENAME、STOP | 冷恢复使用同一原生 Oracle 子会话。标题变化后清除旧关联，停止自动续接后记录暂停。 |
| HOOK、BLOCK、EMPTY、FORGE | 关闭 Atlas 不建立计划记录。阻塞和空计划不报完成。嵌套项和代码围栏中的勾选不能完成正文任务。 |
| DONE、BADTREE、TREE | 已完成的计划重启后不重复提醒。无工作树服务时拒绝切换。切换 DSH 工作目录后同名计划分开记录。 |
| CHECKOUT | 临时 Git 仓库中启用 DSH 原生工作树服务，由 `--worktree qa` 进入已登记的工作树，读取目标计划。原工作区中的同名计划未修改。 |

初次回归发现终审提示误用了实施阶段的会话续接，导致两次独立复审没有启动。修正后仅对普通 TODO 提示接续。[终审回归](release/atlas-0.5.0.json) 的 24 个场景和 21 个子会话全部通过。计时按当前唯一编号的首个待处理实施任务统计，并行执行同一项时保留最近一次成功委派的接续目标，详细轨迹由 DSH 任务管理提供。该策略不跨父会话接管子代理。

另用 Edge 打开 DSH Web 客户端的独立测试 profile，键盘操作见[复核脚本](../tests/ui-keyboard.py)。分辨率 1480 × 1030，语言简体中文。通过 Home 和方向键从关闭切换到 Sisyphus，再关闭。用 Tab、Shift+Tab、Enter 和空格走完四个设置页，确认模型页 11 行、分类页 8 行。编辑系统提示词，保存、切换标签、核对修改并恢复到原文。最初用固定时间等待曾遇到一次控件超时，改为等待目标控件就绪后连续两次通过。原生卸载再启动后，左侧栏、「更多」和输入框均无 OMO 入口。测试没有修改正在使用的桌面 profile，独立 Electron 窗口的逐屏复核仍单列在 P3。

复核键盘测试时，使用名为 `dsh-omo-qa-keys-<8 位十六进制值>` 的临时 DSH_HOME，在其下初始化 web 模板并安装测试包，以测试模型补丁 `tests/native-fixture.yml` 和本机端口 18742 启动，标准输出和错误写入该目录的 `log.out`、`log.err`。在同一环境运行 `python tests/ui-keyboard.py`，卸载后重新启动，运行 `python tests/ui-keyboard.py --removed`。启动日志含本地认证链接，不打包。

[0.5.0 校验记录](release/dsh-omo-0.5.0-validation.json) 覆盖 19 个安装包文件和 26 组 DSH 原生测试。单元测试 101 项，脱敏记录复核 64 项。此处等待时间和任务计时使用本机回环数据。[真实模型对照](EFFICIENCY.html) 最近一次运行的插件版本为 0.3.0。

## V48　斜杠技能、模型和排除设置

使用 [0.5.1 安装包](release/dsh-omo-0.5.1.tgz) 在独立 DSH profile 中运行 `npm run test:slash`。[14 组记录](release/slash-0.5.1.json) 由[核对脚本](../tests/check-slash.mjs) 从 DSH 会话、模型请求和工具返回值生成。用例只调用本地测试端点。

| 用例 | 实际结果 |
|---|---|
| DIRECT、DUPLICATE、REOPEN | 原生技能只注入一次，指定模型收到 high 等级。重复引用由 DSH 合并。重启后再输入同一条内容会重新触发。 |
| UNKNOWN、FENCED、WRAPPED | 未知指令保留用户原文。代码示例及带自动展开标签的内容未注入 OMO 模板。 |
| CHILD、CHILDOFF | 开启时向唯一的 Oracle 子会话投递。关闭自动展开后不再派发。 |
| HOOK、EXCLUDED、OFF | 禁用自动展开、DSH 排除技能及停用 OMO 时，均未覆盖原生模型。 |
| NATIVE、TOOL、SKIPLOAD | 关闭自动展开后，混合输入只触发 DSH 自带技能。显式 skill 工具仍可用。子代理委派不能通过 load_skills 重新加载宿主已排除的技能。 |

首次实测发现 DSH 在选定模型后才处理技能排除，插件此前会提前切换所选模型。修正后在领取用户消息时同步核对已挂载的 DSH 技能排除项，并保留原生工具的最终判断。显式 DSH 指令继续由宿主注册和分派。客户端构建文件与 V47 所测文件逐字节一致。

[补测交互终端](release/terminal-retest-0.5.1.json) 在分配真实 Windows 控制台的临时 DSH profile 内进行。工作区写入权限下，使用原生 terminal-panel 和带 -NoExit 的 PowerShell 仍在启动时退出。CLI 报告该轮结束后未自行退出，已单独停止测试进程。该失败单列，未计入通过的原生测试组，TOOL-014 和 HOOK-021 仍未勾选。

[0.5.1 校验记录](release/dsh-omo-0.5.1-validation.json) 包含 19 个安装包文件和 27 组通过的 DSH 原生回归。单元测试 102 项，记录复核 66 项。[模型用量与耗时](EFFICIENCY.html) 取自已完成的两轮线上运行，本次本地模型端点的耗时未并入其中。

## V49　原生后台子任务的超时与结果清理

在 DSH 0.3.0-rc.4 的独立 profile 安装 [0.5.2](release/dsh-omo-0.5.2.tgz)，运行 `npm run test:lifetime`。[验收脚本](../tests/check-lifetime.mjs) 直接核对原生会话压缩日志中的工具调用、结果、结束原因和父会话收到的 `subagent-settled` 消息。[六个主会话、八个子会话的记录](release/lifetime-0.5.2.json) 使用本地模拟模型，时间来自实际运行的时钟。

| 场景 | 结果 |
|---|---|
| Oracle 没有返回任何内容 | 62.83 秒后 DSH 中止，父会话仅收到一次结果，标明 `messageStalenessTimeoutMs`。 |
| Oracle 成功调用 glob 后无新活动 | 62.65 秒后 DSH 中止，工具结果和父会话都指向 `staleTimeoutMs`。 |
| Oracle 持续流式输出 | 68.18 秒后正常结束，八个分段都保留，未被 60 秒阈值打断。 |
| 完成后的清理与重启 | 延迟清理后两次读取同一任务仍获得完整输出，临时耗时信息已清除。 |
| 正常、手动取消、模型异常 | 分别收到 completed、aborted 和 error，未附加超时原因。 |
| 恢复和关闭 | 一次冷恢复沿用原子会话 ID，单独开始计时。关闭 OMO 后没有后台工具或 OMO 通知。 |

[计时测试](../tests/background-lifecycle.test.mjs) 另覆盖切换角色、任务 ID 重用、确认过程中恢复运行、停止失败、阈值边界、失联复核和非活跃任务过期。过期和失联场景目前使用可控时间和目录响应，未在真实运行途中删除 DSH 的持久化会话。因此 CONFIG-112、CONFIG-113 保留待验收。原生并发和递归配置均保持不变。

## V50　原生压缩、角色摘要模型与续接

运行 `npm run test:summaries`。用本机模型端点返回上下文超限，触发 DSH 自带的工具裁剪和会话压缩。[11 个会话的结果](release/summaries-0.5.2.json) 由[核对脚本](../tests/check-summaries.mjs) 比较模型端点收到的实际请求、DSH 写入的 `compaction/summary` 和恢复后的聊天模型。

- Sisyphus 的摘要分别使用 omo-think 的 high 与 low，也测试了只指定模型的配置。Oracle 的摘要使用独立的 gpt-5.5-omo-test 和 medium。这些名称只指向回环测试服务。
- 普通对话保持 omo-fixture 和原推理设置。未知提供商、无效等级、未指定配置时恢复 DSH 摘要路由。关闭 OMO 时既不改模型也不加模板。
- 每次开启模板的摘要只出现一份上游八节指令。父会话内只有归属于该会话的 Oracle ID，子会话和其他会话均无此记录。单独关闭 `compaction-context-injector` 后仍按独立的角色设置选择摘要模型。
- 冷启动后再次制造超限，验证第二次摘要的路由、内容和继续执行。没有重复投递用户指令。原生摘要引擎负责写入检查点和续接。

[0.5.2 校验记录](release/dsh-omo-0.5.2-validation.json) 包含 19 个安装包文件和 29 组原生回归。单元测试 116 项，记录复核 70 项。此前的 Windows 交互终端限制和任务图汇总限制仍单列。[用量和耗时对照](EFFICIENCY.html) 仅使用两轮真实模型测试，没有混入回环端点的数据。

## V51　Git 非交互环境和命令权限

[0.5.3 安装包](release/dsh-omo-0.5.3.tgz) 在隔离的 DSH profile 运行。[17 个命令与输入场景](release/inputs-0.5.3.json) 由[核对脚本](../tests/check-inputs.mjs) 检查命令、结果及消息来源。

- Git 直接调用、管道和多行命令执行时，设置 GIT_TERMINAL_PROMPT=0、GCM_INTERACTIVE=never 等上游默认值。引号中的说明文字和普通非 Git 命令保持原样。扫描器只识别常见命令位置，不完整解析 shell 语法。
- 注入前后分别核对权限决策。有明确拒绝规则时拒绝执行，精确放行规则会因前缀失效时保留原命令。关闭 hook 或会话时不注入。
- 只打印包含 vim 的示例文字，未启动交互编辑器。确认警告通过原生 notice 投递一次，关闭后不投递。

## V52　上下文超限和工具结果裁剪

[27 组原生记录](release/pruning-0.5.3.json) 由[核对脚本](../tests/check-pruning.mjs) 逐轮比对请求、日志事件、工具调用配对和摘要。回环端点用于复现模型错误，未调用外部 Anthropic 服务。

- 在 DSH 确认上下文溢出、启用 aggressiveTruncation 且能取得 token 计数时，按上游目标计算需移除的数据量。输入 6030、上限 5200 时目标为 13720 字节。两条不同长度结果中，第二条较大，实际只裁剪该条。裁剪保留首尾，测量与替换均使用 DSH 服务，单轮最多 20 次成功替换。
- 使用 DSH 的 anthropic-messages 适配器发往本机 /v1/messages。首次 HTTP 400 超限后裁剪并重试。连续两次超限、剩余可裁剪量不足时交回 DSH 摘要流程。缺少计数、关闭 hook 或关闭 OMO 时保留原生处理。

## V53　原生多模态子代理

[24 组父会话与 7 个子会话](release/visual-0.5.3.json) 由[核对脚本](../tests/check-visual.mjs) 复核。模型端点为本机回环服务，验证附件、提示词、工具权限、路由和结果传递，不评估图像理解准确率。

- look_at 使用 DSH 的 read_image、read、document_render 和附件存储。对四张大小不同的图片核对顺序，混合输入核对 JSON 与图片，PDF 使用原生 Office 插件渲染出 360 × 180 像素的页面。
- 使用原生 subagent 委派给 Multimodal-Looker，返回原生子会话 ID。检查工具可见性、禁用委派、逐文件目录权限、读取拒绝、非法输入、远端 URL、子会话错误及关闭 OMO。
- 读图时父子模型需要支持图片输入。PDF 依赖当前会话有权使用 document_render，未提供独立 HEIC/HEIF 转换服务。可用格式和大小以 DSH 限制为准。

[0.5.3 校验记录](release/dsh-omo-0.5.3-validation.json) 涵盖 19 个安装包文件和 30 组原生回归。单元测试 120 项，记录复核 73 项。Windows 交互终端和现有任务图汇总的限制仍保留。[用量和耗时对照](EFFICIENCY.html) 仅使用两轮真实模型测试。

## V54　注释检查及自定义提醒

[0.6.1 安装包](release/dsh-omo-0.6.1.tgz) 使用上游的编辑差异判断、补丁提取、进程通信和退出码处理。在临时 PATH 中放置从[官方 0.8.0 Windows x64 包](https://github.com/code-yeongyu/go-claude-code-comment-checker/releases/tag/v0.8.0) 解出的检查器。压缩包 SHA-256 为 6f69120be60b64bc25f8e36666b23bc4c2c62769b4da0a19b3b533f6c824ce95，解压的可执行文件 SHA-256 为 ca6c8cd95784b4bd24db542019cc7e56067175d952f786e8c78851097009579d。插件通过 DSH subprocess 查找并调用指定版本，不读取旧配置或分发该程序。

[十项原生场景](release/comments-0.6.1.json) 由[核对脚本](../tests/check-comments.mjs) 检查编辑结果、原生通知和下一次模型请求。普通编辑新增注释时出现默认或自定义提示。连续两次修改 30 秒内只通知一次，原注释未改、纯代码、工具失败、拒绝、关闭会话、关闭配置、停用钩子均无通知。沿用上游对 new_string 的判断。只有 content 的写入不会触发普通编辑检查。缺少预期版本时不会阻止编辑。

## V55　ULW 每次至少两个 DSH 原生子会话

[21 个根会话与 26 个子会话](release/ulw-0.6.1.json) 由[核对脚本](../tests/check-ulw.mjs) 验证。此条为名哥新增要求，更新 BEHAVIOR-001、HOOK-018、DSH-019、DSH-020 的验收证据，原始上游清单分母保持不变。

- 每次确认的 ULW 触发都从当前用户消息创建两个不同的原生子会话。默认 Explore 加 Oracle，显式在线检索为 Librarian 加 Oracle。Metis 按启用状态补位。角色路由复用各自的原生模型和推理等级。角色名、子会话 ID、结果和错误由 DSH 会话事件逐项对应。
- 原生并发有余量时，两个子会话的实际执行窗口重叠。设为 1 时，第二个在第一个结束后才启动。没有给 OMO 另设并发或递归参数。子代理不足、禁用委派和权限拒绝时，主模型没有发出请求，DSH 留下错误记录。已经发出请求的子代理执行失败会把失败状态传回主代理。
- 重复关键词、普通消息、重启后再次触发、中文触发词、默认自动、代码片段、停用钩子、禁用关键词、关闭 OMO 和 Prometheus 的上游过滤均独立检查。Atlas 的 /ulw-execute 是计划命令，保留原用法。
- 0.6.0 试跑中，“为离线镜像核对版本”触发了 Explore。0.6.1 将这种交付物表述与“禁止联网”区分，两个方向分别有 MIRROR 和 NEGATIVE 回归。运行 npm run test:ulw 可在本机回环端点复测。

## V56　三类真实任务的模型、效率和质量

[交互式报告](ULW_COMPARISON.html) 和[逐项原始数据入口](ULW_COMPARISON.md) 覆盖在线检索、本地代码检索与排班任务。相同题面、相同 0.6.1 包，同一份本地代码快照。每个开启组均有 6 个直属子会话，原生请求的模型为 ylzrt/GLM-5.3-Flash，推理等级 low。每题两个会话的时间重叠。关闭组没有子会话。

- 关闭 OMO 的 ylzrt/deepseek-v4-flash high 共用 107,800 tokens、61.61 秒。开启组 rt-openai/gpt-6.2-sol-reverse 沿用 DSH 默认等级，共用 434,892 tokens、183.30 秒。开启组主代理和子代理用量分别是 275,976 和 158,916。
- 另保留同主模型的开启组和 0.6.0 试跑，之前的异常计时单独记录。三个正式配置均通过 42/42 项。GPT 对照复用 0.6.1 关闭组，避免同题重复收费。
- [离线脚本](../tests/benchmark/verify-mixed.mjs) 已按原始 DSH 日志校验 15 个主会话及 18 个子会话的模型、时间、题面和用量。原始会话在隔离目录。对外交付仅保留脱敏数据和可复核的答案、脚本与样本。

[交付核验](release/dsh-omo-0.6.1-validation.json) 关联 32 组 DSH 原生回归与 19 个安装包文件。当前尚有[未勾选项](REMAINING.md)，包括 Windows 交互式终端和已有任务图的汇总差异。

## V57　团队负责人缺失与正常退出

DSH 退出进程时也会发出 session/disposed。仅凭这个事件清理团队，会把普通退出误判为删除。0.6.2 在 OMO 根会话创建或恢复时复查团队状态。处理单个会话的释放事件时只检查同 ID 的负责人。团队功能关闭、当前入口关闭或禁用 team-lead-orphan-handler 时跳过检查。

[原生测试](../tests/orphan-probe.ps1) 在临时 DSH 配置下创建四个负责人及四个直属成员。进程正常退出后，四个团队都保持 active。第二个隔离目录仅复制指定的测试日志，原目录保持不动。[逐组记录](release/orphan-0.6.2.json) 保存了会话 ID、状态和日志哈希。

| 第二个目录的日志 | 启用后的 OMO 团队状态 | 验证结果 |
|---|---|---|
| KEEP 负责人和成员都在 | active | 重新打开负责人后只有该会话日志按新输入变化 |
| GONE 仅成员存在 | deleted | 两次确认缺失，且持久化成员的父会话、来源和 ID 匹配。重启后原时间戳保持不变 |
| PEER 仅负责人存在 | active | 成员缺失不能证明负责人已删除 |
| EMPTY 均不存在 | active | 无法确认当前存储归属，保留团队 |

三个关闭条件均单独测试。清理只改 OMO 的团队状态，没有写入或删除原生子会话、任务或聊天记录。该适配在下一次符合条件的会话事件时处理，未承诺 DSH 在外部删除发生的同一时刻就会通知。另有[单元测试](../tests/session-presence.test.mjs)覆盖持久化服务缺失、切换、父 ID 不匹配、读取错误、负责人或成员在检查中重新上线。

运行 `npm run test:orphan` 可重做这组检查。使用的是本机回环端点。

## V58　角色用途、颜色和关闭后的指令撤销

- [Web 实测](release/ui-modes-0.6.2.json) 在隔离 DSH Web 配置中显式调整角色用途，验证仅主角色、仅子角色、两种入口均可用三种配置。设置页共 12 个不同角色，三个指定色值分别通过计算样式核对。关闭后色条消失，刷新后仍关闭。默认配置另用键盘复查，仍为 Sisyphus、Hephaestus、Prometheus、Atlas 和关闭选项。模型页 11 行、分类页 8 行，完成提示词编辑、保存、跨标签读回及恢复默认。
- [原生会话实测](release/modes-0.6.2.json) 共八个根会话，验证 Atlas 作为子角色被指定调用、自定义双用途角色携带独立模型和 high 等级，以及 Oracle 只读和禁止继续委派。Oracle 限定为主角色时，直接子委派被拒，ULW 选用 Explore 和 Metis 两个不同子会话。
- 冷启动时原角色已不允许作为主角色，DSH 会恢复原生工具和模型。旧系统提示词仍属于会话历史。通过原生系统提示词的替换机制使旧角色、团队和监控指令失效。[复核脚本](../tests/check-modes.mjs) 在连续两次冷启动的请求里分别观察到累计一条角色撤销指令。首次即关闭的会话没有额外指令。
- 用 `npm run test:modes` 复核会话。Web 复核在 Windows 11 使用 DSH 桌面版自带 CLI 与 Edge，执行 `pwsh -File tests/native-ui-modes.ps1 -Bundle (Get-Item review/release/dsh-omo-0.6.2.tgz).FullName`，再加 `-Default` 复测默认界面。Web 客户端运行在隔离目录，不涉及日常桌面配置。

### 开启、关闭、再次开启时使用的模型

[DSH 模型配置示例](release/omo-models.patch.yml) 只包含现有模型标识、推理等级和角色映射。四个主角色绑定 `rt-openai/gpt-6.2-sol-reverse`，七个辅助角色和八个分类绑定 `ylzrt/GLM-5.3-Flash` 的 low 等级，默认原生模型为 `ylzrt/deepseek-v4-flash` 的 high 等级。配置不含密钥、服务地址或新提供商。

在 DSH 已有相应模型的 profile 中，配置示例可作为可选的命令行补丁使用。命令行覆盖的字段可能在设置页只读。如果需要继续在界面修改对应字段，直接在原生模型框和 OMO 设置里选择表中模型，不加载命令行补丁。新会话开启 OMO 后按角色使用模型，关闭时恢复该会话之前的原生模型和推理等级。原会话自行改过原生选择时，关闭后会恢复改过的选择。

[同一会话的三轮请求记录](release/switch-0.6.2.json) 来自 DSH Web 客户端和本机回环模型。第一轮 Sisyphus 执行 ULW，第二轮切到关闭，第三轮再次选择 Sisyphus 并执行 ULW。主请求依次为 GPT、DeepSeek、GPT。两次开启各有独立的 Explore、Oracle 子会话，四个子会话全部请求 GLM low。中间一轮没有子会话。仅验证路由，不计入真实效率对照。可运行 `pwsh -File tests/native-ui-modes.ps1 -Bundle (Get-Item review/release/dsh-omo-0.6.2.tgz).FullName -SwitchModels` 复核。

本版[交付核验](release/dsh-omo-0.6.2-validation.json)对应 36 组测试和 19 个安装包文件。真实模型的三组[效率对照](ULW_COMPARISON.html)仍对应 V56 的 0.6.1，已离线复核。本版的回环测试不用于测量真实模型速度。

## 复核

在项目根目录运行 `npm run check`、`npm test`、`npm run test:records`、`npm run benchmark:verify`。安装 DSH CLI 和 Python 后运行 `npm run test:native`，会新建隔离测试目录。原生日志核对使用 Node 26 自带的 zstd 支持。`npm run test:policies` 单独运行策略测试。`npm run test:monitor`、`npm run test:routing` 和 `npm run test:plans` 通过独立配置复测 V19 至 V21，需要按顺序运行。`pwsh -NoProfile -File tests/native-services.ps1 -CheckTerminalDenial` 仅复核本机任务依赖、图片和终端拒绝规则。实测报告的离线复核不需要调用线上服务。

