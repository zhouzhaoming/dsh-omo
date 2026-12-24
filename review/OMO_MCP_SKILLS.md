# OMO 模式的内置 MCP 和 Skills

以项目锁定的 OmO 5.1.164（`47bb0e9d`）为基准。本次验收基于 DSH 0.3.0-rc.4 及 0.7.0 安装包，未修改日常配置。MCP 栏勾选表示实际服务调用成功。技能栏勾选表示 DSH 的 skill 工具已成功返回对应技能，最后一列列出技能用途。技能加载与真实模型完成整项业务任务分开记录。

> 当前版本的注册方式、已有服务复用、关闭范围与检索错误处理见[配置指南](../docs/configuration.md)。以下 0.7.0 和 0.7.8 的结果为历史记录，部分原始附件仅保存在本地。

## MCP

上游[全局 MCP 注册表](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/mcp/index.ts)提供前四项。[Playwright 技能](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills/playwright-mcp-skill.ts)另带一个按需使用的服务。

| 验收 | 原版标识 | 实际调用及配置说明 |
|---|---|---|
| [x] | `websearch` | Exa 检索到 TypeScript 官方文档。Tavily 只测了凭据缺失与引用构造。 |
| [x] | `context7` | 从 React 库名解析 ID，再查询 React 19 的 useState 文档。 |
| [x] | `grep_app` | 从公开仓库检索实现示例，返回仓库和文件路径。 |
| [x] | `lsp` | 主代理和 Explore 从 TypeScript 工作区获取定义、引用和类型诊断。Explore 工具表不含写入操作。 |
| [x] | `playwright` | 使用默认浏览器技能操控本地测试页面并验证结果。切换到其他浏览器方案时不再依赖该 MCP。 |

## Skills

按[上游技能工厂](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)默认提供十项通用技能和一项浏览器技能。另保留可选团队技能及两种浏览器替代方案。

| 验收 | 原版标识或选项 | 模式 | 用途及依赖 |
|---|---|---|---|
| [x] | `frontend` | 默认 | 页面、组件、布局和样式任务可加载模板。 |
| [x] | `git` | 默认 | 提交拆分和历史查询。兼容别名 `git-master` 不重复计数。 |
| [x] | `review-work` | 默认 | 复核完成情况和测试证据，使用原生子代理执行评审。 |
| [x] | `remove-ai-slops` | 默认 | 清理冗余代码并检查行为保持一致。 |
| [x] | `init-deep` | 默认 | 在测试项目中生成分层 AGENTS.md。 |
| [x] | `debugging` | 默认 | 基于可复现问题定位原因并验证修复。 |
| [x] | `security-research` | 默认 | 检查技能加载、工具授权与角色访问边界。 |
| [x] | `security-review` | 默认 | 审查代码变更并给出防御性修复建议。 |
| [x] | `hyperplan` | 默认 | 按分类分派评议任务并交给规划角色。保留团队协作依赖，尊重 DSH 并发限制。 |
| [x] | `visual-qa` | 默认 | 对比界面截图并逐项给出检查结果。 |
| [x] | `playwright` | 默认浏览器 | 加载技能并调用对应 MCP。 |
| [x] | `team-mode` | 显式启用 | 复用 DSH 团队及子代理机制，禁用时不注册该技能。 |
| [x] | `playwright-cli` | 替代浏览器 | 使用 CLI 方案。原版技能名仍为 `playwright`，避免双重注册。 |
| [x] | `dev-browser` | 替代浏览器 | 通过已配置的浏览器服务完成任务。 |

## 接入与退出

- [x] 桌面版启动时向 DSH 注册随包技能和三项远程 MCP，LSP 和 Playwright 保持会话隔离。优先复用已有的同名服务及 Exa 常用别名。服务所需的本机依赖、凭据和授权由 DSH 管理。
- [x] 通过 `npm run test:search` 使用本地测试服务验证 Librarian 的首次请求、显式搜索提供商、401 后换用 Exa、429 后暂停调用及 OMO 关闭状态。
- [x] 主代理和获授权的子代理均可按需加载技能。只把本次选中的技能正文传给执行者。禁用项和只读角色不得通过技能绕过权限。
- [x] 对已存在的同名技能或服务验证优先级，不覆盖用户配置，不重复注册。保留单项禁用能力。
- [x] 同时打开两个会话，在其中一个关闭 OMO。验证该会话停止 OMO 注入，另一会话的 LSP 仍可正常使用。另用单元测试核验释放时不操作已有服务。


## 实测证据

### 0.7.8 桌面版

- [x] `npm run test:search` 在隔离配置中验证 DSH 全局目录和当前角色目录、已有 Exa 复用、指定搜索提供商、模拟 401 和 429、关闭 OMO 和禁用服务。通过 `/omo status` 核对 11 个默认技能和一个兼容别名。
- [x] `npm run test:livepresets` 中的 Librarian 首次请求直接使用 Exa 检索 TypeScript 文档。Context7 查询 React 文档，grep.app 返回公开仓库和文件路径。Exa 与 grep.app 初次受限流，稍后复测通过。
- [x] 另用 AnySearch 0.2.0 在隔离的 DSH 配置中匿名查询 TypeScript 文档，原生 `web_search` 返回 10 个链接。以上联网测试使用本地模拟模型驱动真实工具调用。
- [x] 两个 DSH 会话同时运行时，关闭其中一个的 OMO 会移除该会话中由插件提供的远程工具，另一个会话保留远程工具和自己的 LSP。再次打开 OMO 可以恢复远程工具。
- [x] TypeScript 类型检查、162 项单元测试及 79 项历史记录校验通过。安装包与本机插件目录的 20 个文件逐一比对一致。

### 历史版本

- [安装包和文件摘要](release/dsh-omo-0.7.0-validation.json)记录 10 组 DSH 测试。140 项单元测试通过。历史全量移植的 492 项与 0.6.1 性能数据仅供参考。
- [远程调用](release/livepresets-0.7.0.json)实测 Exa、Context7、grep.app。仅发送公开技术查询。本地 [LSP、Edge 和 14 份技能模板](release/presets-0.7.0.json)通过 13 个会话验证。Playwright MCP 使用本机已安装的 0.0.88，插件提供预设，安装包不包含浏览器及其 MCP 可执行程序。
- [技能加载及角色权限](release/skills-0.7.0.json)覆盖同名优先、停用、子代理和模型绑定。[技能关联 MCP](release/skillmcp-0.7.0.json)覆盖 27 个场景、两个原生 Oracle 会话和冷恢复。涉及提示词查询时需要 DSH 服务提供具体的查询工具。
- [双会话](release/isolation-0.7.0.json)和[模型切换](release/switch-0.7.0.json)使用本机响应服务，验证发出的请求和原生工具目录。保留 [ULW](release/ulw-0.7.0.json)、[角色](release/modes-0.7.0.json)、[团队](release/teams-0.7.0.json)和[委派与续接](release/workflow-0.7.0.json)记录。ULW 权限不足、可用角色不足和并发受限时按预期拒绝，未静默降级。
- 暂未实测的部分包括 Tavily 在线调用、playwright-cli 和 dev-browser 的外部执行，以及每个技能在真实模型上的完整业务任务。没有重新进行付费模型效率对比。

## 使用与复测

详见[开发与验证](../docs/development.md)。使用 `npm run test:search`、`npm run test:presets` 和 `npm run test:skillmcp` 分别验证搜索、预设与技能工具。`npm run test:livepresets` 会访问外部服务。
