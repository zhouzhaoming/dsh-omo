# 构建、测试与发布

[返回首页](../README.md) · [运行机制](architecture.md) · [配置指南](configuration.md)

## 0.8.24 多智能体协作验收

[九个版本的桌面验收](desktop-collaboration-0.8.24.md)记录 142 次任务的结果、问题、修复与限制。[可复查的数据及样例](desktop-collaboration-results-0.8.24.json)保留每次输入、实际角色、耗时、用量、失败分支和判分。完整回归、变更模型后的对照与最后一次定向回归分别统计。

## 0.8.15 四个主智能体

真实模型的分工和交付质量见[桌面协作实测](desktop-collaboration-0.8.15.md)和[20 组任务、输入与用量](desktop-collaboration-results-0.8.15.json)。实测通过 DSH 桌面发送任务，保留首次结果和收到反馈后的修订记录。

见[四个主智能体的逐组验收和复现步骤](primary-agent-audit-0.8.15.md)及[脱敏结果](primary-agent-results-0.8.15.json)。关闭自动工作模式后，对每个角色分别核对 10 组边界、30 组中文命令行任务和 10 组 Web 操作。测试使用回环模型，验证宿主执行路径。上游角色文件的直接探测使用 `--primary`，与 DSH 行为验收分开统计。

## 0.8.14 OpenCode 参考用例

见[本机结果与逐项清单](opencode-test-audit-0.8.14.md)和[复现命令](opencode-test-audit-0.8.14.md#复现)。`npm test` 包含 OmO 与 OpenCode 核心的行为对照，直接跑原版测试另需 Bun 和固定版本的 OmO 测试文件。

运行 `node scripts/test-opencode.mjs <上游工作树> --portable` 检查可复用文件。换成 `--probe` 会连同宿主专用文件一起执行，并保留真实失败码。更新上游版本时一并复查 `tests/opencode-files.json` 中每个文件的 Git blob 和用例数量。

## 复测 0.8.12 分工、空回执、工具失败与定向交接

这里验证的是本地构建。README 顶部的公开安装包跟随 GitHub Release。复现本次[桌面实测](desktop-real-checks.md)时，使用下面命令产生的本地归档。历史章节里的包名仅用于复现对应的旧版本。

使用 Node.js 26 和 PowerShell 7。在仓库根目录依次运行。原生测试使用独立的 DSH 配置与本地模拟模型，复用同一个回环端口。

```powershell
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
npm run build
npm run check
npm test
npm run test:records
npm pack --ignore-scripts --silent
npm run test:package
$bundle = (Resolve-Path ./dsh-omo-0.8.12.tgz).Path
npm run test:wave -- -Bundle $bundle
npm run test:analysis -- -Bundle $bundle
npm run test:ulw -- -Bundle $bundle
npm run test:writing -- -Bundle $bundle
npm run test:registry -- -Bundle $bundle
```

波次测试里的 OWNER 在自动模式下点名 Explore，核对唯一子会话在空回执后原地补交。ULW 套件检查直接回答、单人委派、并行与串行、无可用权限和会话续接。LENGTH 让模型持续发起草稿测量，核对答复结束前的两次命令，并在同一会话下一轮执行独立命令。OFFICE 尝试在只读离线任务中写入脚本并核对文件和拒绝记录。原生文档读回由 analysis 套件另行核对。

- [交接测试](../tests/handoffs.test.mjs) 用四份长报告、接口修订和分区合计验证按需选择、原始链接、访问范围、失效传播、重复委派和体积上限。短小样本与长样本分开检查。
- [续接测试](../tests/resume-watch.test.mjs) 在不依赖真实模型的条件下模拟结束回调丢失、异步顺序变化、歧义通知、超时和取消。原生结束事件与收件箱通知是两条不同的路径。
- [隔离编排断言](../tests/check-wave.mjs) 的 SHARE 从四名 Librarian 各选第二节，检查 Writing 的实际入参和文件。REVISION 使用同一对会话修订接口，确认旧结论被拒、调用方取得新版。检查原生会话记录，不以 CLI 正常退出替代断言。

## 复测 0.8.1 编排优化

以下测试使用本地模拟模型。每组在独立的 `DSH_HOME` 下执行，使用相同的本地端口，需串行运行。测试入口使用完整路径，避免进入临时工作目录后找不到包。

```powershell
$bundle = (Resolve-Path .\dsh-omo-0.8.1.tgz).Path
node tests/verify-delivery.mjs $bundle
node --test tests/quality.test.mjs tests/orchestration.test.mjs
& .\tests\native-extensions.ps1 -Suite wave -Bundle $bundle
& .\tests\native-extensions.ps1 -Suite ulw -Bundle $bundle
& .\tests\native-smoke.ps1 -WritingOnly -Bundle $bundle
& .\tests\native-extensions.ps1 -Suite analysis -Bundle $bundle
```

对照旧包时可向 `-Suite wave` 追加 `-Only 'SINGLE','PROMISE','SLOTS','OFF'`，传入旧包的绝对路径。该选项只记录指定样本，不执行新版整组断言。通过输出目录的会话记录区分子代理的原始内容、主代理接收的工具结果和原生通知。判断漏交时检查实际子会话轮次与来源标记，不依赖 CLI 的结束码。

## 从源码构建

使用 Node.js 26、npm、Git 和系统 `tar`。在检出仓库的根目录依次运行下列命令。Windows、macOS、Linux 的 GitHub Actions 均使用这组步骤。

```powershell
npm ci --legacy-peer-deps --ignore-scripts
npm run build
npm run check
npm test
npm run test:records
npm pack --ignore-scripts --silent
npm run test:package
```

- `build` 根据 [上游入口](../src/upstream/entry.ts) 及 LSP 入口生成 `dist/upstream.js` 和 `dist/omo-lsp.mjs`，复制 8 份技能正文，更新提示词预览，再分别打包宿主端和客户端。构建使用仓库中固定的上游代码，无需另行安装 OpenCode。
- `check` 执行 TypeScript 严格检查，包括未使用的局部变量和形参。单元测试读取部分构建产物，先构建再运行。
- `test:records` 对脱敏的历史执行记录做回归校验。它不会发起在线请求。旧版基准测试依赖本地完整归档，详见[测试资料](../review/README.md)。
- Windows 下用 `npm run test:analysis -- -Bundle ./dsh-omo-0.8.1.tgz` 验证只读脚本、Word 和 Excel 文本提取、Office 与 PDF 渲染以及权限拒绝。需要 DSH Office Kit、原生 office 技能和沙箱，Python 环境中的 `python-docx`、`openpyxl` 用于生成合成样本。再用 `npm run test:visual -- -Bundle ./dsh-omo-0.8.1.tgz` 验证附件委派。两组测试使用同一模拟模型端口，请串行运行。
- Windows 下用 `npm run test:writing -- -Bundle ./dsh-omo-0.8.1.tgz` 验证写作分工、直接写入、同名角色与禁用分类。用 `npm run test:writer-ui -- -Bundle ./dsh-omo-0.8.1.tgz` 验证 DSH 网页端的 `@writer` 菜单。两项测试均使用隔离配置和本地模拟模型，请依次运行。
- Windows 下运行 `npm run test:reminders`，用隔离的 DSH 配置和本地模型模拟器验证侧边栏排查、连续搜索及禁用提醒三个场景。可追加 `-- -Bundle ./dsh-omo-0.8.1.tgz` 验证安装包。
- Windows 下运行 `npm run test:goals`，可追加 `-- -Bundle ./dsh-omo-0.8.1.tgz`。测试在隔离的 DSH 中用模拟模型核对提示词、原生目标事件、并行委派和拒绝创建时的工具拦截。模型对具体任务复杂度的判断不在模拟测试范围内。
- 运行 `npm run test:goal-switch -- -Bundle ./dsh-omo-0.8.1.tgz`，在隔离的 DSH Web 界面点击「自动创建 Goal」，验证默认勾选、保存关闭值、手动创建并完成目标、关闭 OMO 后恢复原生工具及重新开启。
- `test:package` 检查版本、Bundle 注册、SUL-1.0 许可声明、中英文插件说明、技能正文、上游文件清单、文档链接和截图。它核对 `npm pack` 输出中每个文件的路径和内容，打印 SHA-256。检查其他路径时使用 `npm run test:package -- ./path/to/package.tgz`。
- [兼容性工作流](../.github/workflows/compatibility.yml) 在三个系统上验证构建和打包。该工作流不启动真实 DSH 桌面端。

## 复核 0.8.0 的委派行为

在 Windows 下先完成构建和打包。模拟模型使用本机端口 18733，原生测试套件应依次运行。

~~~powershell
$bundle = (Resolve-Path -LiteralPath .\dsh-omo-0.8.0.tgz).Path
node --test tests/orchestration.test.mjs
npm run test:writing -- -Bundle $bundle
npm run test:wave -- -Bundle $bundle
npm run test:native -- -Bundle $bundle
~~~

真实模型对照会调用已配置的模型，产生模型用量。使用合成资料和独立 DSH 临时目录。要求有可用的桌面端模型和环境变量凭据引用。混合检索需要访问 npm registry。下列命令分别测试普通模式、指定主模型、ULW 和关闭 OMO。报告保存在命令输出目录的 summary.json，包含分模型用量、耗时、工具名和判题结果。只分享脱敏后的数据，避免上传整个临时配置目录。

~~~powershell
node tests/benchmark/delivery.mjs $bundle short,docs,large,filter,bug,mixed deepseek-v4-flash 5 normal
node tests/benchmark/delivery.mjs $bundle docs,large gpt-6.2-sol-reverse 1 normal
node tests/benchmark/delivery.mjs $bundle large deepseek-v4-flash 1 ulw
node tests/benchmark/delivery.mjs $bundle large deepseek-v4-flash 1 off
~~~

比较不同构建时，同一任务使用相同工作区快照、模型、推理等级、权限与判题规则。先比较正确率，再分别核算主模型非缓存输入、子模型消耗、全链路总量和用户等待。详见[本地实测](delivery-results.md)。

## 在 DSH 上运行

安装要求为 DSH `>=0.3.0-rc.4`，没有版本上限。宿主和四项 DSH 运行时依赖使用同一范围。开发类型固定在 rc.4，已在 rc.4 和 rc.5 验证过核心流程。后续版本允许安装，遇到宿主接口变化时应重点复测审批记录、重连和实际安装。

界面用例需要 DSH CLI、PowerShell 7、Python 3 和 Python Playwright。Windows 使用 Edge，macOS 和 Linux 使用 Playwright Chromium。脚本新建临时 `DSH_HOME`，使用本机回环模拟模型。按顺序运行，避免争用端口 18733 和 18742。

```powershell
$version = (Get-Content ./package.json -Raw | ConvertFrom-Json).version
$bundle = "./dsh-omo-$version.tgz"
npm run test:primary -- -Bundle $bundle
npm run test:editor -- -Bundle $bundle
npm run test:templates -- -Bundle $bundle
npm run test:reconnect -- -Bundle $bundle
npm run test:plan-goal -- -Bundle $bundle
```

| 用例 | 核对内容 |
| --- | --- |
| `test:primary`、`test:editor` | 切换主角色和关闭 OMO，维护角色与分类、推理等级、译文和默认提示词 |
| `test:templates`、`test:reconnect` | 变量保存及运行时替换、连接丢失、切换失败、有限重试和手动恢复 |
| `test:plan-goal` | 原生 Plan 审批和重审、模型恢复、Atlas 子会话、Goal 续行及进程重启 |
| `test:search`、`test:presets`、`test:skills` | 搜索入口、MCP 服务复用、预置技能和权限 |
| `test:ulw`、`test:wave` | 直接回答、按需委派、并行批次、多角色分工和续接 |

单轮命令行测试（`test:wave`、`test:ulw`、`test:modes`）显式设置 `goal: false`。如果模拟模型返回结果时仍有活动目标，DSH 可能在进程退出时启动下一轮，导致该轮中断。需要持续推进时可保留默认开关，让执行方通过 `update_goal` 完成目标。`test:registry`、`test:goals` 和 `test:goal-switch` 单独验证目标生命周期。

表中后两组为 Windows 原生扩展用例，同样可以传入 `-Bundle`。`test:presets` 需要可用的 TypeScript 语言服务器、Edge 和 Playwright MCP。可通过环境变量 `DSH_OMO_PLAYWRIGHT_CLI` 指向现有的 `@playwright/mcp/cli.js`。`test:livepresets` 需要外部网络和对应依赖，不能用模拟结果代替真实服务的可用性。测试日志可能含临时授权链接，勿把原始配置和会话目录提交到 Git。

## 升级上游和发布

1. 核对 [NOTICE](../NOTICE.md) 中的上游提交和第三方声明。发布包需同时包含项目的 [Sustainable Use License 1.0](../LICENSE)、[上游许可原文](../LICENSE.upstream.md) 和修改说明。默认构建对比两个 bundle 的实际输入和 [UPSTREAM_FILES.json](../src/upstream/vendor/UPSTREAM_FILES.json)。升级时可将 `OMO_UPSTREAM_SOURCE` 临时指向准备好的上游源码，运行构建后清除该变量。检查清单差异，移除退出构建且没有直接复制用途的文件，再用仓库内源码构建复验。
2. 同步 `package.json`、锁文件、README 安装地址和中英文插件说明。更新[逐项验收记录](../FEATURE_CHECKLIST.md)，把运行过的用例与历史记录分开。检查 `git diff --check` 和暂存文件，确保只发布公开资料。
3. 从通过验证的提交生成 GitHub Release，附加 `.tgz` 和 SHA-256 文件。下载公开附件，核对哈希，并在隔离 profile 中安装。插件依赖由 DSH 提供，分发包无需安装构建工具。
4. [dsh-market](https://github.com/dsh-market/dsh-market) 从 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md) 读取目录。当前条目按版本固定安装包地址。发新版时同步更新目录中 `data/plugins/zhouzhaoming__dsh-omo.yml` 的 `tarball`。截图在本仓库的 [screenshots.json](../screenshots.json) 维护。
