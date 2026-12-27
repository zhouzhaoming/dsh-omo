# dsh-omo 0.8.14 与 OpenCode 参考用例对照

**本机回归 · 2026-12-27 · Windows 11 · DSH 0.3.0-rc.5**
[逐项数据](opencode-test-results-0.8.14.json) · [测试方法](#复现) · [功能验收总表](../FEATURE_CHECKLIST.md) · [上次真实桌面任务](desktop-real-checks.md)

## 评价

**本机功能回归通过，外部依赖和并发界面仍有稳定性风险。** DSH 按需委派、角色与分类、模型及推理等级、写作交接、Goal 开关和后台恢复都得到了验证。保留 DSH 原生代理与任务管理的方案能继续使用。对并发下界面失去状态、外部 MCP 可用性，建议单列稳定性回归。

| 检查范围 | 修复前 0.8.12 | 0.8.14 | 用途 |
|---|---|---|---|
| 项目单测 | 265 / 265 | 322 / 322 | 核心逻辑回归，包含以下新增项 |
| OmO 行为对照 | 41 / 46 | 46 / 46 | 触发、禁用、角色、分类、排队与取消 |
| OpenCode 核心行为 | 未测 | 8 / 8 | 子任务回报、重启续接与压缩 |
| 后台停止新增场景 | 0.8.13 上 0 / 2 | 2 / 2 | 异步失败和并发停止 |
| 重复读取与裁剪组合 | 原生重开断言失败 | 新增单测及原生回归通过 | 确保仍有一份可读正文 |
| DSH 已注册宿主套件 | 初跑 28 / 46，校正环境后 37 / 46 | 初测 40 / 46，复测后 46 / 46 | 39 组命令行、7 组 Web 界面 |
| 未单列 npm 命令的补充场景 | 4 / 6 | 初测 3 / 6，复测后 6 / 6 | 2 组命令行、4 组界面，部分与上面重合 |
| 历史记录断言 | 79 / 79 | 79 / 79 | 回看历史事件，不能算作本次新会话 |

322 项包含原有 265 项、46 项 OmO 行为、8 项 OpenCode 核心行为、2 项后台停止和 1 项裁剪回归。`test:plans` 重复执行其中一部分。`benchmark:verify` 复核现有记录。本次没有把同一项在不同命令下的结果相加。

## 哪些用户行为已经验证

- [x] 在真实 DSH 宿主中走完 ULW 的 21 个场景、16 个直接子会话。开启 ULW 后允许直接处理、单独委派和多路并发，不强制补到两个。分工测试中 OFF 与 EMPTY 都为 0 个，SINGLE 为 1 个，SHARE 发出 5 个且峰值为 4，SLOTS 发出 5 个且峰值为 2。
- [x] 原生冒烟测试核对 49 个场景、12 个直接子会话，覆盖安装、卸载、重装、工具调用、权限和失败恢复。后台生命周期另测了计时、快速完成、取消、重开、错误和关闭 6 条路径。
- [x] 涉及本地资料和写作时检查材料传递、权限和单次落盘。检查只读角色可以使用受限脚本和技能，同时不能直接写入或再次委派。
- [x] 在同一隔离会话中开启、关闭、再开启 OMO。主模型依次为 `rt-openai/gpt-6.2-sol-reverse`、`ylzrt/deepseek-v4-flash`（High）和原 GPT 模型。子代理使用 `ylzrt/GLM-5.3-Flash`（Low），数量依次为 2、0、1，已完成的 Goal 没有重建。这里分工由测试输入预设。
- [x] `@writer` 走 Writing 分类模型并只写一次文件。分别验证自定义辅助代理和分类的删除、帮助图标、双语预览、默认值还原、重连与原生模型选择。
- [x] 已离线安装。逐文件核对本机插件和安装包内的 21 个文件，其他依赖与两份 Cordis 配置保持原样。退出后重新启动桌面，核对原会话、左侧 OMO 和 Sisyphus 选择框。

**测试边界**　CLI 与 Web 使用真实 DSH、独立配置目录和项目的本地模型应答程序。界面通过 Edge 和 Playwright 操作，脚本核对会话、工具结果、文件和界面状态。联网 MCP 单独真实请求。模型标识用于检验选择和转发。此次没有调用付费模型重跑 50 轮自然任务，不能据此推断自由分工准确率、实际模型延迟、费用或其他操作系统的稳定性。

## 发现与修复

| 原先的表现 | 修复与验收 |
|---|---|
| 已经带有 ULW 提示的消息重新检测时再次触发，甚至带出 Hyperplan | [关键词检测](../src/host/keywords.ts) 识别已生成的提示。单独、组合、重复、代码片段、提醒和规划角色都纳入断言。 |
| 不填扩展名单和显式空数组混淆，自动 ULW 也能越过限制 | [配置定义](../src/host/schema.ts) 保留空数组语义。省略或 `null` 采用默认值，`[]` 禁用所有关键词扩展。升级前若用空数组代表默认，请删除该字段。 |
| 排队中的 ULW 任务取消后仍需等待前一项释放名额 | [ULW 队列](../src/host/ulw.ts) 即时移除被取消的等待者。其他任务保持先后顺序，允许重新派发同一范围。 |
| 重复读取先返回复用提示，后续裁剪又移除了唯一正文 | [裁剪逻辑](../src/host/pruning.ts) 区分复用回执与完整结果。分别检查关闭复用和默认开启复用，冷重开后仍能找到正文。 |
| 连续设置模型和推理等级时，保存期间后一笔可能被丢弃 | [设置页](../src/client/index.tsx) 在保存时锁定关联选择，阻止旧版本覆盖新配置。[界面回归](../tests/ui-plan-goal.py) 主动延迟保存，核验两次写入和重新打开后的等级。 |
| 失联子任务停止失败仍会记为结束，多个停止请求尚未返回检查就结束 | [后台生命周期](../src/host/background-lifecycle.ts) 并发请求停止，等待确认后再补记失联任务结束。失败可重试，迟到的回执不能覆盖续接的任务。[两项新增回归](../tests/background-lifecycle.test.mjs) 在修复前均失败。 |

### 测试环境与旧断言

基线先按原脚本执行，再为 Windows 临时目录、Playwright MCP、界面启动时序等恢复测试条件。校正后仍未通过的 9 组不能全部归因于插件缺陷。裁剪有真实的数据保留问题。其他涉及以下情况。

- `native` 之前用相同范围测轮转，实际会触发防重复规则。现在正例使用不同范围，同时保留重复任务的反例。Librarian 校验脚本和技能的只读边界。
- `policies`、`workflow` 按当前轮真实工具回执推进，避免把之前的分工提醒当作本轮任务。界面开关场景核对原生 Goal 完成记录和重新开启后不重复创建。
- `lifetime`、`metadata` 显式开启被测的扩展会话工具。`comments` 分别验证默认关和显式开。未改变用户的默认配置。
- `editor` 按现在的通用提示词预览验证。界面脚本等待真实控件与对应状态，保留模型选择、保存后重开、命令认领和写入次数断言。
- `livepresets` 基线出现 MCP 重连时尚无工具，0.8.13 复跑还记录到 grep.app 返回 HTTP 500。用例继续要求外部请求成功且结果含预期内容。

**稳定性记录**　0.8.14 同时运行 7 路命令行和 1 路界面任务时，已注册套件首轮 40 / 46。写作菜单、编辑器、模板、Goal 开关和断线重连 5 组界面检查超时或出现元素消失。补充测试中的切换、默认设置和键盘选择也失败。失败截图显示设置页已返回新会话。其后停止命令行并发，用相同安装包、脚本、断言和全新配置串行复测。11 组界面套件全部通过。另 1 组注册测试的初测失败源于 grep.app 返回限流文本，间隔数分钟后独立复测，Exa、Context7、grep.app 均返回可验证的真实结果。 未证实重绘的根因，不能据此认定高负载问题已消除。

## 原版测试的覆盖边界

采用项目固定的 [OmO v5.1.164 源码](https://github.com/code-yeongyu/oh-my-openagent/tree/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src)。[上游 Linux 的 omo-opencode 作业](https://github.com/code-yeongyu/oh-my-openagent/actions/runs/50540856082/job/155948296251) 记录 1,053 个文件、10,530 项，其中 10,528 通过、2 跳过。该数字只用于确认参考版本的规模。DSH 复用自己的会话、模型、权限与 UI，不包含整个 OpenCode 宿主。

1. **原断言直跑**　对照本项目收录模块与上游同路径测试，选出 [38 个文件](../tests/opencode-files.json)，上游列出 470 项。脚本核对每个测试的 Git blob 与预期数量，用本项目的构建规则加载本地实现。没有更改上游断言。可直接运行的 31 个文件合计 **379 / 379**。全量探测再次包含这 31 个文件，不能合计两次。
2. **按行为改写**　[OmO 46 项](../tests/opencode-reference.test.mjs) 参考[关键词](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/keyword-detector/index.test.ts)、[分类校验](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/delegate-task/category-resolver-unknown-category.test.ts)和[队列取消](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/background-agent/concurrency-cancel-waiter.test.ts)。[OpenCode 核心 8 项](../tests/opencode-core.test.mjs) 参考 [anomalyco/opencode 的固定版本](https://github.com/anomalyco/opencode/tree/d9d2a836bc4050445c5ad512d3962f0e38047297/packages/core/test) 中的 `subagent-completion`、`subagent-report`、`subagent-join-restart` 与 `session-compaction`。这些用例检查 DSH 实现，保留原生数据格式。
3. **其余 7 个文件**　全量探测进程返回 1。Bun 报告 405 通过、28 个失败记录。其中 27 个是单项失败，1 个是整组初始化失败。另外 4 个文件没有构建成功。按原始 470 个测试项分解为 405 通过、27 失败、38 未执行。不能把 405 当成整个上游的通过率。

| 上游测试文件 | 通过 / 原有项 | 未通过或未执行的原因 |
|---|---|---|
| `features/background-agent/task-poller` | 17 / 42 | 25 项使用 OpenCode 的 SDK 模拟客户端，DSH 改用 `exists`、`expired` 与原生中断。已针对异步停止移植回归，仍保留原始失败。 |
| `features/background-agent/session-status-classifier` | 9 / 11 | 2 项对原日志模块使用 `spyOn`，Bun 无法拦截打包后的访问器，DSH 也未保留这条日志链。 |
| `agents/builtin-agents/resolve-file-uri` | 0 / 11 | Windows 建立测试符号链接时返回 EPERM，整组未执行。没有更改系统权限。 |
| `agents/native-model-prompt` | 0 / 8 | 依赖上游 Senpi 和原生模型提示词工厂，未构建。 |
| `agents/refusal-rule` | 0 / 11 | 依赖上游 Senpi 和 OpenCode 代理工厂，未构建。 |
| `features/background-agent/session-existence` | 0 / 2 | 缺上游测试辅助模块，DSH 自行查询原生持久化状态。 |
| `hooks/team-mode-status-injector/hook` | 0 / 6 | 缺 OpenCode 团队配置定义，团队状态由 DSH 提供。 |

## DSH 逐项清单

下表勾选最后一次通过的套件。破折号表示没有再跑。主、子会话数按每组最后一次测试的隔离目录统计，仅读取有 `request/header` 的 `session.v4.jsonl.zstd`，按会话头的 `parentSession` 区分。仅操作设置页的检查可以是 0 / 0。46 组共记录 546 个主会话和 200 个子会话文件，不等于相同数量的独立真实任务。

| 用例 | 检查内容 | 0.8.12 校正后 | 0.8.14 初测 | 0.8.14 复测 | 最后一次主 / 子会话 |
|---|---|---|---|---|---|
| ☑ `test:native` | 安装、移除、重装，工具与读写权限 | 失败 | 通过 | — | 49 / 12 |
| ☑ `test:goals` | Goal 创建、跳过与结束 | 通过 | 通过 | — | 7 / 6 |
| ☑ `test:reminders` | 工作提醒和重复注入 | 通过 | 通过 | — | 3 / 0 |
| ☑ `test:writing` | 写作委派、资料传递与交付 | 通过 | 通过 | — | 12 / 8 |
| ☑ `test:lineage` | 同级、孙级、续接与跨会话隔离 | 通过 | 通过 | — | 2 / 5 |
| ☑ `test:recovery` | 派发前后异常与恢复 | 通过 | 通过 | — | 3 / 0 |
| ☑ `test:policies` | 中断、恢复、调用与回执配对 | 失败 | 通过 | — | 23 / 4 |
| ☑ `test:monitor` | 监控事件、过滤与通知 | 通过 | 通过 | — | 17 / 0 |
| ☑ `test:routing` | 主代理、子代理与路由回退 | 通过 | 通过 | — | 12 / 2 |
| ☑ `test:catalog` | 主子代理工具目录隔离 | 通过 | 通过 | — | 5 / 5 |
| ☑ `test:livepresets` | 真实 Exa、Context7、grep.app 请求 | 失败 | 失败 | 通过 | 3 / 1 |
| ☑ `test:search` | 复用已有 Exa，鉴权失败和限流处理 | 通过 | 通过 | — | 6 / 4 |
| ☑ `test:presets` | 预设、LSP、Edge 本地页面与技能模板 | 通过 | 通过 | — | 12 / 1 |
| ☑ `test:skillmcp` | 技能中的 MCP 工具、资源和权限 | 通过 | 通过 | — | 27 / 2 |
| ☑ `test:modes` | 模式、可见性、直接完成和恢复 | 通过 | 通过 | — | 8 / 3 |
| ☑ `test:orphan` | 团队保留与失联主会话清理 | 通过 | 通过 | — | 4 / 4 |
| ☑ `test:teams` | 团队生命周期、准入与原生收件箱 | 通过 | 通过 | — | 17 / 9 |
| ☑ `test:skills` | 技能注册、模型、角色与作用域 | 通过 | 通过 | — | 20 / 3 |
| ☑ `test:inputs` | 提问、命令环境、工具标识 | 通过 | 通过 | — | 17 / 0 |
| ☑ `test:workflow` | 任务板、待办、规划与续接 | 失败 | 通过 | — | 24 / 5 |
| ☑ `test:gateway` | 工具别名、访问权限、禁用配置 | 通过 | 通过 | — | 13 / 0 |
| ☑ `test:registry` | 工具注册、数量上限和 Goal 生命周期 | 通过 | 通过 | — | 9 / 0 |
| ☑ `test:atlas` | Atlas 标题与提示词环境 | 通过 | 通过 | — | 9 / 3 |
| ☑ `test:adapters` | 审查策略、宿主重定向与压缩后待办 | 通过 | 通过 | — | 21 / 0 |
| ☑ `test:rules` | 项目规则触发和重开去重 | 通过 | 通过 | — | 9 / 0 |
| ☑ `test:hashline` | 按行编辑、失效锚点及 Windows 换行 | 通过 | 通过 | — | 14 / 0 |
| ☑ `test:slash` | 斜杠指令、排除项与技能委派 | 通过 | 通过 | — | 14 / 1 |
| ☑ `test:lifetime` | 后台超时、取消、原生错误与恢复 | 失败 | 通过 | — | 6 / 8 |
| ☑ `test:wave` | 并行峰值、共享、限额与重复任务 | 通过 | 通过 | — | 28 / 57 |
| ☑ `test:ulw` | ULW 按需分工、禁用及失败路径 | 通过 | 通过 | — | 21 / 16 |
| ☑ `test:comments` | 注释检查默认关闭和显式开启 | 失败 | 通过 | — | 11 / 0 |
| ☑ `test:visual` | 图片、PDF、混合输入与角色限制 | 通过 | 通过 | — | 24 / 7 |
| ☑ `test:analysis` | 分析任务的分工和证据 | 通过 | 通过 | — | 12 / 12 |
| ☑ `test:summaries` | 上下文压缩、推理等级和隔离 | 通过 | 通过 | — | 10 / 1 |
| ☑ `test:metadata` | 代理、分类、后台和续接元数据 | 失败 | 通过 | — | 3 / 2 |
| ☑ `test:board` | 任务板、权限与并发修改冲突 | 通过 | 通过 | — | 9 / 1 |
| ☑ `test:reviews` | Momus 审查与工作区指令 | 通过 | 通过 | — | 5 / 4 |
| ☑ `test:pruning` | 裁剪、重复结果、重开保留和费用 | 失败 | 通过 | — | 28 / 0 |
| ☑ `test:supervision` | 子任务超时与主代理交付保护 | 通过 | 通过 | — | 8 / 8 |
| ☑ `test:writer-ui` | @writer 模型选择与单次落盘 | 通过 | 失败 | 通过 | 1 / 1 |
| ☑ `test:goal-switch` | 自动 Goal 开关、手动创建与关闭 OMO | 通过 | 失败 | 通过 | 4 / 0 |
| ☑ `test:primary` | 主代理切换、模型和关闭 OMO | 通过 | 通过 | 通过 | 1 / 0 |
| ☑ `test:editor` | 弹窗、删除、双语预览和推理等级 | 失败 | 失败 | 通过 | 0 / 0 |
| ☑ `test:reconnect` | WebSocket 断线重连 | 通过 | 失败 | 通过 | 0 / 0 |
| ☑ `test:templates` | 新会话默认值和已有 Atlas 会话 | 通过 | 失败 | 通过 | 3 / 1 |
| ☑ `test:plan-goal` | 规划、Goal 交接、保存竞态与冷启动 | 通过 | 通过 | 通过 | 12 / 4 |

### 补充检查

| 用例 | 检查内容 | 0.8.12 校正后 | 0.8.14 初测 | 0.8.14 复测 | 最后一次主 / 子会话 |
|---|---|---|---|---|---|
| ☑ `extra:services` | 任务板服务与图片请求尺寸 | 通过 | 通过 | — | 2 / 0 |
| ☑ `extra:extra` | 补充原生冒烟场景（与 native 有重叠） | 失败 | 通过 | — | 24 / 8 |
| ☑ `extra:default` | 默认配置下键盘保存和还原 | 通过 | 失败 | 通过 | 0 / 0 |
| ☑ `extra:switch` | 同一会话开、关、再开及子代理计数 | 失败 | 失败 | 通过 | 1 / 3 |
| ☑ `extra:isolation` | MCP、LSP 与多会话隔离 | 通过 | 通过 | 通过 | 2 / 0 |
| ☑ `extra:keyboard` | 键盘选择、角色分组与关闭后重载 | 通过 | 失败 | 通过 | 0 / 0 |

## 复现

在仓库根目录用 PowerShell 7 执行。本次使用 Node.js 26.13.1、Bun 1.4.4、Python 3.13、Edge、Playwright 和 DSH CLI。界面与命令行套件需要空闲的回环端口。按[开发说明](development.md)准备 TypeScript 语言服务器、Playwright MCP 和 comment-checker。联网套件实际访问外部服务，只发送固定的公开测试查询。

```powershell
npm run build
npm run check
npm test
npm run test:records
npm pack --ignore-scripts --silent
npm run test:package
npm run test:plans
npm run benchmark:verify
node --test tests/opencode-reference.test.mjs tests/opencode-core.test.mjs tests/background-lifecycle.test.mjs
```

原版测试脚本读取固定版本的上游工作树，也可使用只含清单中测试文件且保留目录层级的副本。默认针对本仓库 `src/upstream/vendor` 构建。运行前请确保当前进程未设置 `OMO_UPSTREAM_SOURCE`。本机此次用的是 `.qa-bundle/upstream-pin`。脚本输出隔离目录，其中有 `summary.json` 与逐文件日志。`--probe` 故意保留失败码，不作为发布通过条件。

```powershell
$omo = '.qa-bundle/upstream-pin'
node scripts/test-opencode.mjs $omo --portable
node scripts/test-opencode.mjs $omo --probe
```

完整 DSH 复跑建议串行。以下命令按当前包清单发现所有已注册的 46 组测试，并单独执行 6 组补充场景。各组使用独立临时目录。保留退出码，避免后一组成功覆盖前一组失败。

```powershell
$manifest = Get-Content ./package.json -Raw | ConvertFrom-Json -AsHashtable
$bundle = (Resolve-Path "./dsh-omo-$($manifest.version).tgz").Path
$checks = $manifest.scripts.GetEnumerator() | Where-Object Value -Like 'pwsh *'
$failed = @()
foreach ($entry in $checks) {
  npm run $entry.Key -- -Bundle $bundle
  if ($LASTEXITCODE) { $failed += $entry.Key }
}
foreach ($check in @('services', 'smoke -ExtraOnly', 'ui-modes -Default',
  'ui-modes -SwitchModels', 'ui-modes -PresetIsolation', 'ui-modes')) {
  $suite, $option = $check.Split(' ')
  $flags = @($option | Where-Object { $_ })
  pwsh -NoProfile -File "./tests/native-$suite.ps1" -Bundle $bundle @flags
  if ($LASTEXITCODE) { $failed += $check }
}
if ($failed.Count) { throw ($failed -join ', ') }
```

本机并发初测只给临时测试副本分配不同的回环模型端口，宿主安装的都是同一份 tgz。独立复测沿用同一脚本和断言。结果文件只保留用例名称、计数、耗时、版本和校验值，省略用户路径、密钥及会话正文。

**本地归档**　`dsh-omo-0.8.14.tgz`，SHA-256 为 `c021c46271e76598346daa65e58653d6d8d9d4d05198d15f55b5d748b02ac178`。此次没有上传或发布 GitHub Release。安装期间 DSH 另报已安装的钉钉与腾讯会议插件版本不兼容。未修改这两个插件，也没有添加版本豁免。
