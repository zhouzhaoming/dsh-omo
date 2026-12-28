# dsh-omo

**项目许可**　[Sustainable Use License 1.0](LICENSE)（`SUL-1.0`）

把 [oh-my-openagent（OmO，原名 oh-my-opencode）](https://github.com/code-yeongyu/oh-my-openagent/tree/47bb0e9d769837029f81b6f54f094d7c3ff85bdd) 的角色、分类和并行委派移植到 DeepSeek Harness（DSH）。你可以给主智能体和辅助智能体分配不同的模型，在 DSH 原有的子会话和任务管理里跟踪工作，审批计划后再执行。

**[GitHub 发布页](https://github.com/zhouzhaoming/dsh-omo/releases/tag/v0.8.31)** · DSH `0.3.0-rc.4` 及以上 · [安装包](https://github.com/zhouzhaoming/dsh-omo/releases/download/v0.8.31/dsh-omo-0.8.31.tgz) · [常用指令](#常用指令) · [配置指南](https://github.com/zhouzhaoming/dsh-omo/blob/main/docs/configuration.md) · [逐项验收](https://github.com/zhouzhaoming/dsh-omo/blob/main/FEATURE_CHECKLIST.md)

## 试用示例

- **合并文稿**　“合并当前目录的初稿、评审稿和修订稿，保留分歧，写入新的 V2.md。如果文件已存在，请先询问我。”
- **核对依赖**　“查出项目锁文件中的实际版本，再对照官方发布记录，列出差异并附上来源。”
- **限制分工**　“仅由主代理完成，禁止联网。根据本地测试结果总结失败原因。”

**快捷写作**　使用 `@writer 根据 notes.md 撰写报告，保存到 report.md` 直接调用 Writing 分类。主智能体完成调研后，会按任务需要将长文交给 Writing 撰写。沿用现有分类的模型、推理等级和提示词，无需单独配置 Writer。

**切换主角色**　主角色选择器直接切换当前会话的角色，不会向对话追加命令。

## 主要功能

- **文档分析**　Explore 检索本地资料，Librarian 核对外部来源，Multimodal-Looker 查看扫描页、图表和版式。详见[文档分析与权限](docs/configuration.md#多媒体委派)。
- **交付核查**　处理统计任务时区分记录总数、去重对象和未知项。修改文件后核对实际内容，验收时分别确认配置、执行记录与通过结果。
- **按任务委派**　主智能体和 DSH 原生子代理工具共用角色与分类列表。先检查适合的专业角色，再考虑任务分类。委派提醒区分本地代码和外部资料，跳过已经加载的技能。
- **按需创建 Goal**　「自动工作模式 → 自动创建 Goal」默认开启。简单问题可直接完成，ULW 按任务需要分工并判断是否需要持续跟进。关闭开关后可用 `/goal` 手动创建，已有目标可以继续。
- **切换模型时保留角色**　主角色菜单显示英文职责。角色、分类和 ULW 使用通用基础指令，切换模型时保留当前角色和手动编辑的模板。模型和推理等级仍由 DSH 配置。

## 安装和第一次使用

插件的最低版本要求为 DSH `0.3.0-rc.4`，没有版本上限。核心流程已在 rc.4 和 rc.5 上验证。后续版本允许安装，实际兼容性取决于 DSH 接口变化。

1. 在 DSH 中配置至少一个可用的聊天模型。下载上方的 `.tgz` 文件，在原生插件管理中添加安装包，按提示重载 DSH。也可在本地添加包含 `package.json` 和 `dist` 的完整仓库目录。
2. 从左侧「更多」打开并固定 **OMO**。在「智能体模型」中为主智能体、辅助智能体选取现有模型和推理等级。可以把耗时的推理交给主模型，把检索交给更快的模型。模型地址、凭据和权限由 DSH 管理。
3. 在输入框的模型选择器前选择主智能体。默认是 Sisyphus。展开菜单后，上下键只移动高亮，按 Enter 或点击选项才切换。按 Esc 取消。选择器切换不会在对话中追加 `/omo` 命令。手动发送 `/omo status` 可核对当前角色、搜索入口、MCP 和技能。
4. 发送 `@explore 找出本项目的测试入口和运行命令`。在对话的子智能体记录或「任务管理」中打开子会话，查看工具调用和结果。

![OMO 智能体模型设置，使用隔离测试环境截图](https://raw.githubusercontent.com/zhouzhaoming/dsh-omo/main/assets/roles.png)

### 用命令行独立试用

以下 PowerShell 示例使用名为 `omo-test` 的 Web 配置。该配置与日常桌面配置分开，首次试用时请选择未使用的名称。

```powershell
$profileName = "omo-test"
$bundle = "https://github.com/zhouzhaoming/dsh-omo/releases/download/v0.8.31/dsh-omo-0.8.31.tgz"
dsh --profile $profileName --from-default-profile web --dump-config | Out-Null
dsh plugin --profile $profileName add $bundle
dsh --profile $profileName --no-open
```

退出试用进程后，可用 `dsh plugin --profile $profileName remove dsh-omo` 移除插件。源码构建及其他平台的验证方式见[开发指南](https://github.com/zhouzhaoming/dsh-omo/blob/main/docs/development.md)。

## 选哪个角色

| 主智能体 | 适合的任务 | 使用方式 |
| --- | --- | --- |
| Sisyphus 西西弗斯 | 综合任务、协调分工和汇总证据 | 直接描述交付目标，或用 `ulw` 并行推进 |
| Hephaestus 赫淮斯托斯 | 深入代码库、实施和验证改动 | 选择工程角色，默认可使用 DSH 已有的非 GPT 模型 |
| Prometheus 普罗米修斯 | 调研、澄清需求、拟定计划 | 选择该角色或输入 `/plan 任务内容`，通过 DSH 的审批界面提交 |
| Atlas 阿特拉斯 | 执行已经批准的计划 | 先选 Atlas 再规划，或在已有批准记录的同一会话切换至 Atlas |

辅助角色按需唤醒。Explore 查本地代码，Librarian 查外部资料，Oracle 评估方案，Multimodal-Looker 看图，Metis 分析需求，Momus 审查草稿。按分类委派时由 Sisyphus-Junior 执行。辅助角色默认不出现在主智能体列表里。

## 常用指令

在 DSH **主会话的消息输入框**里发送，每次一条。任务开始前用 `/omo status` 检查能用哪些工具，完成后用 `/omo stats` 看这次任务花了多少时间和 Token。

### 查询状态与用量

| 指令 | 返回内容 |
| --- | --- |
| `/omo` | 只显示当前主角色标识，如 `sisyphus`。显示 `off` 表示当前会话已关闭 OMO |
| `/omo status` | 显示当前角色、原生搜索入口、MCP 来源与可用工具、OMO 提供和复用的 DSH 技能 |
| `/omo stats` | 显示最近一次 OMO 请求的耗时、峰值并发、主子模型用量、补交和重复读取次数，以及交接字符数、缺项、失效和续接补核次数 |

统计只保存在本机内存中。新会话或重载插件后若看到「本会话暂无 OMO 运行统计」，先用 OMO 完成一项任务，再在同一会话查询。详见[如何读懂统计结果](docs/configuration.md#如何读懂统计结果)。

### 切换主角色与停止接续

等当前任务结束后再切换角色。切换只影响当前会话，不改变新会话的默认角色。

| 指令 | 用途 |
| --- | --- |
| `/omo sisyphus` | 开启或切回西西弗斯，协调分工、汇总结果 |
| `/omo hephaestus` | 切换到赫淮斯托斯，实施并验证代码改动 |
| `/omo prometheus` | 切换到普罗米修斯，进入 DSH 原生计划模式 |
| `/omo atlas` | 切换到阿特拉斯，按当前会话已批准的计划执行。切换本身不会启动任务 |
| `/stop-continuation` | 保留当前角色，停止 OMO 自动接续。只处理 OMO 启动的团队和目标 |
| `/omo off` | 关闭当前会话的 OMO，恢复 DSH 原生模型。可用 `/omo sisyphus` 重新开启 |

### 指定子代理与分类

启用 OMO 后，用 `/omo-wake 角色标识 任务` 点名辅助智能体，或用 `/omo-task 分类标识 任务` 让 Sisyphus-Junior 按分类执行。也可以在消息开头用 `@角色`。在 DSH「任务管理」中查看子会话和结果。

| 你想做的事 | 在会话里输入 |
| --- | --- |
| 查本地代码 | `@explore 找出登录接口的调用链和相关测试` |
| 查外部资料 | `@librarian 查找这个库的迁移指南，给出来源` |
| 指定评审人 | `/omo-wake oracle 评审这个改动的兼容性风险` |
| 按快速响应分类分派 | `/omo-task quick 修正拼写并验证相关测试` |
| 按写作分类分派 | `/omo-task writing 根据 notes.md 整理一份 report.md` |
| 并行调查 | `ulw 分别核对本地调用链、上游接口和回归测试，汇总修改建议` |

内置分类标识为 `visual-engineering`、`ultrabrain`、`deep`、`artistry`、`quick`、`unspecified-low`、`unspecified-high` 和 `writing`。自定义角色或分类使用新建时填写的标识。

**ULW 按需分工**　输入 `ulw`、`ultrawork` 或开启自动模式后，主智能体优先考虑可用的原生子代理。职责单一时可交给一名合适的角色或分类，存在多个独立范围时尽量并行。直接完成更合适或工具受限时可以不委派。插件不再自动补派或要求最低人数。DSH 管理并发、递归深度和权限，各子会话单独计入模型用量。

### 工作流与 DSH 原生指令

| 在会话里输入 | 用途 |
| --- | --- |
| `/handoff 整理目前进展和待验证项` | 整理交接摘要，方便在新会话接着做 |
| `/refactor 拆分登录模块并保留现有接口` | 分析重构范围、实施改动并验证 |
| `/remove-ai-slops` | 检查并清理当前分支的冗余代码，可能修改文件 |
| `/hyperplan 设计数据迁移方案` | 通过团队交叉评审制定方案，需要启用团队模式且 DSH 提供团队工具 |
| `/plan 规划登录模块重构`、`/plan off` | DSH 原生计划模式。前者启动规划，后者退出规划。退出不代表批准 |
| `/goal 修复失败的测试并逐项报告结果` | 手动创建 DSH 原生目标，即使关闭了 OMO 的「自动创建 Goal」也可使用 |
| `/goal`、`/goal pause`、`/goal resume`、`/goal clear` | 分别查看、暂停、恢复、清除当前目标 |

批准 Plan 后恢复规划前的执行角色、模型和推理等级。要求修改、手动退出和 `@plan` 咨询都不会授权执行。Atlas 只接受当前会话的有效审批。详见[使用 DSH 原生计划与目标](docs/configuration.md#使用-dsh-原生计划与目标)。

## 模型、分类和提示词

- 「分类模型」提供视觉与前端工程、深度推理、深度工作、创意与艺术、快速响应、通用低配、通用高配和写作八类任务。可以新建、编辑、删除自定义分类及辅助智能体。
- 「智能体提示词」可以中英文对照查看原文，编辑并恢复默认。分类设置的提示词帮助也提供中文预览。翻译用于阅读，切换语言不会改写发给模型的内容。
- 想保留内置动态提示词时，在模板首行使用 `{{omo.default}}`。例如下一行写 `请用中文汇报 {{var.project}} 的改动，注明模型 {{model.full}}。` 在「全局变量」中定义 `project` 后保存。变量在每次请求时展开，避免把密钥填入模板。
- 「自动工作模式」可以设置新会话默认角色、关闭 OMO 或配置额外触发词。切换角色时保留 DSH 的原生推理等级选择。短暂断线会重试读取，切换请求不会重复提交。

## MCP、技能与常见问题

启用后，支持 MCP 管理器的 DSH 会注册缺失的 `websearch`、`context7` 和 `grep_app`。优先沿用已配置的同名服务及已识别的别名。LSP 和 Playwright 按需启动，需要相应的本地依赖。默认提供 11 项技能及 `git-master` 兼容别名，通过 DSH 技能服务按需加载。仅扫描文件目录的工具可能看不到这些注册项。

- **检索返回 401**　先从失败记录确认报错的是搜索工具还是聊天模型。用 `/omo status` 核对搜索入口和 MCP 来源，再检查对应服务的提供商和凭据。搜索失败的请求不会被自动转发到另一家服务。限流或网络故障的处理见[配置指南](https://github.com/zhouzhaoming/dsh-omo/blob/main/docs/configuration.md)。
- **关闭与卸载**　取消固定只隐藏入口。关闭 OMO 只影响当前会话。全局停用请在 DSH 插件管理中禁用并重载。已有 MCP、凭据、技能文件和会话记录保留。
- **计划与配置**　通过 DSH Plan 审批和执行计划。插件配置遵循 DSH 标准，无需创建 OmO 目录。

## 来源与许可

dsh-omo 是基于 oh-my-openagent 5.1.164 独立修改的 DSH 移植版。项目采用 [Sustainable Use License 1.0](LICENSE)（`SUL-1.0`）。

- **使用与修改**　可用于个人、非商业用途或自身内部业务。
- **向他人提供或分发**　须免费且出于非商业目的，并随附完整许可条款。
- **保留声明**　须保留原有许可、版权及其他声明。分发修改版时，须显著说明已作修改。

以上为许可摘要，完整条款见 [LICENSE](LICENSE)。上游许可原文保留在 [LICENSE.upstream.md](LICENSE.upstream.md)。第三方组件沿用各自的许可证，移植改动和第三方声明见 [NOTICE.md](NOTICE.md)。
