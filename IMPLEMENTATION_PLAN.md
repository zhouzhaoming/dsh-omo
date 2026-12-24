# dsh-omo 实现计划

> **历史实施计划**　当前版本以 DSH 原生子代理、Plan 和 Goal 为基础。现行使用方式见 [README](README.md)，职责划分见[运行机制](docs/architecture.md)，版本验收见[功能清单](FEATURE_CHECKLIST.md)。下文保留原计划，包含已移除的文件计划等早期设计。

在本工作目录从零实现 TypeScript DSH Bundle `dsh-omo`，将 OmO 的 OpenCode 插件角色、提示词、委派、分类及自动工作逻辑接入 DSH。使用 DSH 现有 Agent、模型、工具、子代理与任务管理机制，让用户在当前桌面应用中完成设置和使用。

本计划基于第七版 [UI 原型](review/ui-prototype.html)、[技术调研与架构方案](review/01-技术调研与架构方案.md) 和 [一对一功能验收清单](FEATURE_CHECKLIST.md)。原型及最初计划已确认。0.7.0 按上方调整后的范围执行，下方保留历史计划。

## 一、实施范围

### 版本基线

| 组件 | 固定版本 |
|---|---|
| DSH | Windows 11 本机桌面版 `0.3.0-rc.4` |
| OmO | `master` 提交 `47bb0e9d769837029f81b6f54f094d7c3ff85bdd`，根包版本 `5.1.164` |
| 上游移植范围 | `packages/omo-opencode` 的实际运行路径及其可达共享模块 |
| 现有任务管理插件 | 本机已安装 `dsh-better-sidebar` 0.36.0，通过 DSH 原生子会话数据集成 |

[OmO 固定提交](https://github.com/code-yeongyu/oh-my-openagent/tree/47bb0e9d769837029f81b6f54f094d7c3ff85bdd) · [DSH 固定版本](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.3.0-rc.4)

### 用户可见的功能

- 对话模型框前新增主智能体选择。显示 Sisyphus、Hephaestus、Prometheus、Atlas 和「关闭 OMO」。保留 DSH 原生模型及推理等级菜单。
- DSH 左侧顶部入口显示 `OMO`，由原生「更多」、固定入口和插件管理机制控制。设置页包含智能体模型、分类模型、智能体提示词、自动工作模式四个页面。
- 7 个内置辅助智能体 Oracle、Explore、Librarian、Multimodal-Looker、Metis、Momus、Sisyphus-Junior 按需创建。辅助智能体分组的「新建」支持用户自定义子智能体、绑定模型及等级、编辑提示词、启停和显式唤醒。
- 8 个内置分类 visual-engineering、ultrabrain、deep、artistry、quick、unspecified-low、unspecified-high、writing 独立绑定 DSH 模型与推理等级。支持自定义分类、编辑默认提示词、保存、恢复默认和关闭类别。
- 原生「已协调子智能体」「创建子智能体」、现有任务树及子会话详情承担执行展示。所有 OmO 委派使用原生子代理，递归深度和并行数量沿用 DSH 原生设置。
- 保留 Ultrawork、Goal、计划、任务接续、工具、技能、命令、MCP 和实际可达的 OmO 插件逻辑，支持原版及自定义关键词。已有 DSH 插件具备相同行为时直接复用并验收。

### 范围及配置规范

- 仅移植 OmO 的 OpenCode 插件版本。OmO Native、Codex、独立 CLI/runtime 和额外的模型 Provider 注册管理属于范围外。
- 配置格式、字段结构、持久化目录遵循 DSH Bundle 标准。原 OmO/OpenCode 目录、旧配置文件、旧字段别名及导入迁移属于范围外。上游配置字段名仅用于追踪并验证有效功能。
- 配置模型时选择 DSH 已有模型及该模型支持的推理等级，权限、凭据、服务地址及模型目录由 DSH 管理。上游功能所需的额外配置使用标准 DSH schema 和设置能力。
- 依据上游 SUL-1.0 许可保留版权、许可文本及修改声明，当前按个人或内部使用的移植场景交付。

## 二、技术设计与数据归属

### 原生调用链

```mermaid
flowchart TD
  U[DSH 对话 / OMO 设置] --> H[OMO Host 扩展]
  H --> C[DSH Config 与 settings]
  H --> R[固定角色及 Category 解析]
  R --> A[原生 DSH Agent / scoped 提示词及权限]
  A --> M[原生 ModelSelection / DSH LLM]
  A --> T[原生工具、Goal 和任务服务]
  R --> S[DSH startActivation]
  S --> K[真实 child Session / Agent]
  K --> T
  K --> V[DSH 子代理面板及现有任务树]
  H --> D[原生 storageDomain / SessionId]
```

| 数据或能力 | 实现归属 |
|---|---|
| 模型目录、推理等级、提供商、凭据 | DSH 原生模型、LLM 及凭据服务 |
| 角色和分类配置、用户提示词、关键词、行为开关 | OMO Bundle 的 Cordis `Config`，通过 `settings` 和 `configEditor` 持久化 |
| 当前会话角色或关闭态、childId 与固定角色关联 | `defineDomain` / `ctx.storageDomain.open()` 管理的插件记录，以原生 SessionId 关联 |
| 主会话、子会话、消息、运行状态、任务 lineage、容量 | DSH 原生 Agent、Session、subagent、Goal、Team 与任务服务 |
| 角色默认提示词、动态构造、分类与委派语义 | 固定版本 OmO 可达源码及 DSH 接口适配 |
| 顶部导航、模型框、折叠消息、子会话详情、任务图 | DSH 原生 Client slots、组件和已安装任务管理插件 |

### 角色配置信息如何进入真实请求

1. 用户在 OMO 设置中绑定一个角色或分类的原生 `ModelSelection`（`provider`、`model`、可选 `reasoningEffort`），编辑有效提示词并保存。配置变更经过 DSH schema、当前 profile 配置层和 Settings 原生服务。
2. 用户选择主角色时，Host 在当前原生 Agent 的有效作用域装配 OmO 角色、提示词、工具权限及模型选择。运行中拒绝角色切换。配置热更新在本轮结束后生效，避免运行时串用角色配置。
3. 主角色自动委派或用户显式唤醒子角色时，从注册表解析确定的角色标识、分类、有效模型、提示词和权限，校验后调用 `startActivation`。提前以将要创建的 `childId` 保存角色关联，`agent/created` 在首个任务请求前装配角色；启动失败时清理关联。
4. 原生子代理返回结果并由 DSH 的活动、对话和任务数据更新界面。重新打开子会话，按相同 SessionId 恢复角色关联；原生 Session 日志保持 DSH 支持的事件格式。
5. 选择「关闭 OMO」后，撤销该会话的 OmO 作用域及自动续接、关键词、固定角色委派扩展，恢复当前会话在原生模式下最后保存的模型与推理等级及原生工具行为。再次启用时恢复所选 OmO 主角色的配置。DSH Bundle 开关控制全局扩展的加载与卸载，两种状态都使用宿主生命周期。

界面默认行为按已确认的原型实现。首次启用后新建会话默认选择 Sisyphus，已有历史会话如无 OMO 状态记录，则保持 DSH 原生模式，直到用户主动选择 OmO 主角色。已保存的会话关闭态与角色选择在重启后恢复。

### 关键技术决策

1. **原生 preset 内扩展。** DSH preset 在第一轮后锁定，且卸载专属 preset 可能导致历史会话恢复失败。优先保留 DSH 原生 preset，由 Bundle 监听 `agent/created` 并管理每个 Agent 的 scoped effect。实际验证会话关闭、切换和插件禁用后的冷恢复。
2. **可清理的角色作用域。** 使用 `systemPrompt.section()` 或原生 persona 机制装配上游角色文本，维护宿主运行上下文。通过 `tools.restrict()` 与必要的工具权限守卫约束模型可见入口及真实调用。Agent 与 Bundle 共同持有 disposer，角色切换或卸载均清理。
3. **原生配置服务。** Host 的 `Config` 使用 DSH 的 Schemastery。可在线编辑字段使用 `.volatile()`，通过 `settings.configure({auto:false}, ctx.fiber)`、原生 describe/mutate revision 及 `configEditor` 保存有效值。相应配置层、默认值恢复、校验和并发更新由宿主处理。伴随数据使用 `storageDomain` 的记录 schema。
4. **模型选择与生效时机。** 角色同步更新、用户原生选择和运行 fallback 的来源必须准确区分，避免覆盖其他角色绑定或 DSH 默认模型。模型默认等级遵循 catalog 元数据，子代理选择同一模型的默认等级时验证显式 `reasoningEffort: undefined` 的效果，避免意外继承父级已选等级。原生 `agent/inbox/claimed` 与 step preparation 的时序是关键词模型切换首选验证入口。
5. **真实子会话。** 统一原生 admission、`resolveMaxDepth`、`maxActiveSubagents` 和结果投递。原生任务 UI 识别的 `subagent` / `subagent_*` 工具事件使用宿主描述和 presentation contract，角色名及任务描述进入原生 label。任务状态以原生投影为准。

## 三、实际工程结构

```text
dsh-omo/
  package.json                DSH Bundle manifest、exports、engines.dsh
  cordis.patch.yml             Host 插件注册
  src/
    config.ts                  角色、分类及原生模型选择定义
    upstream/                  固定上游源码、原始提示词与分类工厂
    host/
      index.ts                 生命周期、命令、角色装配与原生子代理
      schema.ts                DSH Cordis 配置
      routing.ts, controls.ts  模型候选、回退与请求参数
      policy.ts, permissions.ts, files.ts   原生工具及角色权限
      keywords.ts, continuation.ts, plans.ts, reminders.ts  自动执行与计划
      session-query.ts, session-tools.ts, background.ts     任务和会话查询
      native-tools.ts          DSH 的原生 MCP、图像与作业工具
      skill-config.ts, tool-input.ts  技能作用域及原生问题选项和 Git 命令
      monitor.ts, monitor-stream.ts   原生作业监控
      team.ts, team-spec.ts    原生成员管理、消息和审批
      gateway.ts               可选的本地命令与 HTTP 事件通知
      child-guard.ts           子任务重复检测与原生中止
    client/index.tsx           DSH 原生 slots、角色选择与四个设置页面
  scripts/                     上游绑定和 Host、Client 构建
  locale/                      Bundle 语言文件
  tests/                       确定性单测、DSH 场景、会话断言与模型实测
  review/                      UI 原型、实机记录、对照报告与安装包
  README.md                    安装与配置说明
  FEATURE_CHECKLIST.md         一对一功能验收记录
```

Host/Client 产物按 DSH 标准 manifest exports、`dsh.client` factory 注册格式构建。宿主依赖沿用 DSH 安装版本。安装包验证包含文件清单、逐文件一致性和干净目录重建。

## 四、实施阶段及完成标准

每个阶段有可独立核验的结果。先验证风险最高的原生链路，再展开全部功能。跨阶段的验收项在其完整行为得到实机证据后勾选。

### P0　UI 与范围确认

- [x] 核对最新原型的 `OMO` 顶部入口、模型与推理等级、主角色关闭态、4 个设置页、子智能体「新建」和现有任务管理布局。
- [x] 确认固定版本、移植边界、DSH 原生配置标准、功能清单和原生限制使用方式。

完成标准为名哥明确认可 UI 及实现计划。对应 `DSH-021`。

### P1　Bundle 基础与最小真实链路

依赖 P0。最先建立可安装和可卸载的真实 DSH 插件，以小范围端到端行为验证技术路线。

- [x] 按 DSH `host-plugin.md` / `ui-plugin.md` 契约建立标准包、Host/Client 入口、Config schema、安装清单、构建及检查脚本。
- [x] 核对本地 DSH 版本、已存在的项目链接和插件依赖，准备独立测试 profile，通过原生插件管理安装本地 Bundle 并检查 `application`、warnings、live 注册。
- [x] 实现最小 DSH 原生 Agent scoped 扩展、标准配置持久化、SessionId 关联数据及原生模型同步。
- [x] 使用 Sisyphus、Oracle 和一个 Category 跑通真实模型请求、命名子代理、角色提示词、原生任务展示、原生模型和推理等级。
- [x] 实测 depth=0/1、并行容量=1、完成后容量释放、关闭会话 OMO、禁用整个 Bundle、冷恢复旧会话及重新启用。验证未知角色和失效模型的失败处理。
- [x] 验证原生模型选择与角色绑定写回的来源隔离，以及关键词模型覆盖进入原生 step 前的时序。运行时换模型 fallback 另设故障注入场景，确认可实现入口。

完成标准为真实 DSH 中一条完整的主角色、分类或辅助角色委派、子会话详情打开、关闭、重启恢复链路正常，原生配置保存与恢复正常。源代码存在及安装成功只能作为阶段证据的一部分。核心问题若有阻塞，先定位具体宿主契约并调整适配设计。对应 `DSH-001`、`002`、`003`、`024`、`044` 至 `047`。

### P2　完整角色、模型与 Category 核心

依赖 P1 的原生接入可行性。

- [x] 按目标提交提取全部 11 个角色的原始文本、动态提示词构建器、默认权限、模型选择约束及角色名称。保留提示词来源与版本。
- [x] 完成 4 个主角色选择状态、7 个辅助角色定义、用户新建/编辑/停用/启用的子角色注册及名称唯一性校验。
- [x] 实现 8 个原版分类和自定义分类、类别可用性、模型链和推理语义、类别至原生子角色解析。
- [x] 完成模型与等级绑定、原生模型目录校验、缺失模型反馈以及上游模型回退优先级。处理 Hephaestus 等上游角色的模型门槛和显式覆盖设置。
- [x] 实现角色/分类的有效提示词查看、整段编辑、保存和恢复默认。原始分类默认按实际模型解析，自定义定义以创建时文本为恢复基准。保持原版其它动态上下文，并验证避免重复追加。
- [x] 为完整角色名册、权限、提示词组装、模型解析和类别覆盖建立确定性测试数据，对照锁定的上游实现及真实 DSH 请求。

完成标准为内置及自定义角色和分类的实际委派使用正确模型、等级、提示词与权限，保存重启后保持。对应全部 `AGENT`、`CATEGORY` 条目、角色模型及提示词相关 `CONFIG`/`BEHAVIOR` 条目，以及 `DSH-007`、`012`、`013`、`026`、`027`、`028`、`032`、`033`、`035` 至 `043`。

### P3　界面与原生操作入口

依赖 P1 的 Client slot 和标准设置接口，使用 P2 的统一配置能力。

- [x] 通过 `sidebar.panellist`、keyed `main` 注册左侧顶部 `OMO`。验证原生固定、取消固定、「更多」、插件启停及 UI 热更新。
- [x] 在 `conversation.input.right` 注册主角色选择，沿用原生 `conversation.input.model` 控件和动态推理等级列表。
- [x] 实现智能体模型、分类模型、智能体提示词、自动工作模式四个设置页。辅助智能体「新建」打开对应定义编辑界面，分类及角色编辑遵循当前审阅原型。
- [x] 通过 DSH 现有命令或引用扩展支持明确 `@角色` 唤醒；校验禁用角色及未知标识，并提供原生错误反馈。
- [ ] 使用本机 DSH 桌面逐屏比对原型，验证中文文本、布局、键盘操作、保存/恢复、原生模型选择和插件卸载后入口清理。已有任务管理及子代理 UI 由原生组件展示。

完成标准为桌面实际显示符合已确认的界面行为，设置读写同一套原生持久化配置，对话与原生子代理显示正常。对应 `DSH-004`、`005`、`006`、`008`、`023`、`025`、`031`、`034`，以及 P2 的配置面板相关验收项。

### P4　完整子代理、计划、任务与团队链路

依赖 P1 原生委派能力及 P2 确定角色路由，P3 供可视化验收。

- [x] 将 OmO `task`、`call_omo_agent`、同步与后台委派及续接参数映射到现有 DSH subagent/activation/control 实现，统一显式角色和 Category 校验。
- [x] 复用原生任务管理、结果投递、等待、取消、失败、超时、重试及冷恢复。验证同一角色多实例、任务层级、父子关联、重复请求及异常清理。
- [x] 复用原生 Goal、Todo、队伍、共享任务和存储能力，适配上游计划推进、状态接续、团队协作与消息语义。
- [x] 完整使用 DSH `subagent.maxDepth`、`maxActiveSubagents` 当前有效设置及原生 admission。验证并行、嵌套、激活、冷恢复、停止、容量释放与重新派发的真实行为。
- [ ] 实测原生聊天折叠组、会话面板、当前已安装 Better Sidebar 的真实任务图与原生子会话详情。验证运行中、完成、失败、取消和冷恢复各状态。

完成标准为 OmO 固定子角色真实执行并在既有 DSH 任务数据上被跟踪，原生设置约束全部委派路径。对应 `DSH-009` 至 `011`、`014` 至 `017`、`029`、`030`，以及相关 `TOOL`、`HOOK`、`FEATURE`、`CONFIG` 与委派 `BEHAVIOR` 条目。

### P5　OmO 插件行为与剩余功能逐项移植

依赖原生生命周期、角色和任务链路。子工作包可按依赖关系独立完成，每个工作包更新相应验收 ID。

| 工作包 | 实现及验证内容 |
|---|---|
| P5.1 关键词与自动执行 | 原版及自定义关键词、ulw/ultrawork、team、hyperplan 等扩展，Goal、默认模式、继续执行、停止、会话关闭后的触发隔离。验证每种关键词、普通输入及重复触发。 |
| P5.2 规划和质量控制 | Prometheus、Atlas、Metis、Momus 规划及审查行为，Todo 续接、文件格式检查、notepad、comment-checker、任务结果恢复。使用原生任务/Goal 和权限执行代表性流程。 |
| P5.3 工具及内置能力 | grep、glob、Session 查询、edit、终端、monitor、look_at、skill 与 MCP 等生效路径。逐个对照 DSH 自带插件及当前可用扩展，复用注册、权限、输出和错误处理。 |
| P5.4 技能、命令及 MCP | 按原版技能、命令、MCP 注册路径及参数逻辑逐项迁移到 DSH 标准发现、注册和工具目录，验证加载、禁用、同名冲突及实际执行效果。 |
| P5.5 模型、上下文及异常恢复 | 原版 fallback、动态提示词、token/上下文、压缩、截断、工具调用错误恢复和停止条件。复用 DSH compaction、retry、工具及模型接口，测试真实故障及恢复后的请求。 |
| P5.6 其它实际可达插件行为 | 团队生命周期、通知、检查更新、目录指令、后台任务及其余 hooks/features，按源注册条件、关闭配置和用户可见效果逐一验证。原生展示和系统能力使用 DSH 已有入口。 |

每个功能先核对上游实际注册入口、默认值及条件行为，确定对应的 DSH 原生服务、已安装插件或必要适配，再编写验证场景。所有 `HOOK`、`TOOL`、`SKILL`、`CMD`、`MCP`、`FEATURE`、`CONFIG`、`BEHAVIOR` 的剩余项以功能清单为执行队列。P5 专项覆盖 `DSH-018` 至 `020`。

### P6　验收、打包和交付

依赖 P1 至 P5 全部范围内功能和实际证据。

- [x] 执行 TypeScript 类型检查、构建、相关单元与集成验证，验证实际 DSH Bundle 打包清单及 Host/Client exports。
- [x] 使用 Windows 11 本机 DSH 的干净测试 profile 完成从安装、启用、配置、使用、关闭、重启、重新启用到原生子任务查看的完整手工验收。
- [ ] 按 `FEATURE_CHECKLIST.md` 的每个 ID 进行一对一核对及勾选。重复执行关键运行场景并记录真实版本、配置、Session/任务证据。
- [x] 检查无旧 OmO 配置文件的场景，验证标准 DSH 配置保存及冷恢复。检查上游版权、使用说明、模型和权限适配、安装及卸载步骤。
- [x] 交付可安装 Bundle 与源码、原型和真实功能对照、安装使用文档、已勾选功能清单及关联证据。未通过的项保持未勾选，写明限制、复现步骤和处理情况。

完成标准为用户提出的范围内功能具有实际可核验结果，全部通过项可逐项检查，任何未通过项均有准确记录。对应 `DSH-022` 及最终应用的所有验收 ID。

## 五、技术风险与首轮验证依据

| 风险 | 验证方式与应对 |
|---|---|
| 宿主 preset 锁定及 Bundle 卸载后冷恢复 | 优先原生 preset scoped 扩展。新旧会话分别测试首轮运行、角色切换、关闭、重启、禁用和重新启用。 |
| 原生模型事件缺少变更来源 | 测试用户真实选择、程序切角色、运行 fallback、模型不可用与推理等级默认。确认部件联动及绑定保存的正确来源。 |
| 请求准备的模型捕获时序 | 验证 `agent/inbox/claimed` 的同步事件到原生 step preparation。故障注入验证模型请求异常后的合法换模型入口。 |
| DSH Session 自定义事件限制 | 使用宿主支持的 `storageDomain` 按 SessionId 保存 OMO 数据。冷恢复 parent/child 真实会话，核对原生日志和任务投影。 |
| 子代理角色及工具权限首次生效 | 在 spawn 前保存 childId 角色关联，确保 awaited `agent/created` 中装配作用域；对未知角色、创建失败和并发测试。验证受限角色的工具执行守卫。 |
| 设置层覆盖及同时编辑 | 使用原生 revision、schema 校验、`configEditor` 持久化和 unset/默认值恢复。测试过期提交、上层覆盖、保存失败及重新加载。 |
| 宿主原生功能与上游实现存在差异 | 沿实际注册和调用路径验证等效性，利用 DSH 扩展点完成必要语义适配。客观的 API 缺口在对应验收 ID 中记录和解决。 |

重点依据来自本机 DSH `dsh-agent-preset-registry/src/index.ts`、`dsh-agent-loop/src/agent.ts` 和 `inbox.ts`、`dsh-subagent/src/manager.ts` 与 `child-agent.ts`、`dsh-settings/src/index.ts`、`dsh-storage-domain/README.zh.md` 及 `dsh-doc/references/practices.md`。原生链路的实测结果、已知差异和复核方式见 [原生验收](review/NATIVE_VERIFICATION.md)。

## 六、一对一验收管理

当前有 **112 项待验收，380 项已通过**。配置目录、格式与旧兼容路径按名哥最新要求调整，26 个范围外条目仍保留源定位，新增 4 项 DSH 标准配置验收。

[按工作内容查看剩余验收项](review/REMAINING.md)

| 功能清单类别 | 数量 | 执行阶段 |
|---|---:|---|
| 智能体 `AGENT` | 11 | P2、P4 |
| 事件钩子 `HOOK` | 62 | P4、P5 |
| 工具 `TOOL` | 38 | P4、P5 |
| 技能 `SKILL` | 15 | P5 |
| 命令 `CMD` | 7 | P5 |
| 分类 `CATEGORY` | 8 | P2、P4 |
| MCP `MCP` | 4 | P5 |
| 功能模块 `FEATURE` | 21 | P4、P5 |
| 配置行为 `CONFIG` | 261 | P1、P2、P4、P5 |
| 独立行为 `BEHAVIOR` | 18 | P2、P4、P5 |
| DSH 集成及界面 `DSH` | 47 | P0 至 P6 |
| 合计 | 492 | P6 统一核验 |

名哥增补的 ULW 硬性委派要求纳入 BEHAVIOR-001 和 DSH-019、020。输入触发后必须先启动至少两个不同的原生子会话，遵守 DSH 并发和深度限制。验证记录见 [V55](review/NATIVE_VERIFICATION.md)，三类任务的正式模型对照见[效率报告](review/ULW_COMPARISON.html)。

每个清单条目保留以下信息。

- 固定上游来源、原始入口及可观察行为。
- 实际 DSH 原生服务/现有插件复用位置或 `dsh-omo` 适配代码位置。
- 验收场景、环境版本、有效配置、操作步骤及预期结果。
- 真实运行证据，包括必要的日志、Session/任务标识、测试输出或原生界面截图。
- 实际结果以及勾选状态。全部实测满足后由 `[ ]` 更新为 `[x]`。

配置或原生插件复用也必须验证最终行为。范围外的旧格式、别名等项目在现有清单的范围说明中留存来源。开发中追踪发现新的可达运行功能时，补齐清单、阶段归属和验证场景。

## 七、交付物与启动条件

- 可安装的 DSH 标准 `dsh-omo` Bundle、可读 TypeScript 源码及构建产物。
- DSH 原生配置、模型选择、角色/分类编辑和自动工作等实际功能。
- `FEATURE_CHECKLIST.md` 全量逐项验收及真实证据。
- Windows 11 环境的安装、配置、启用和使用说明。

已确认 UI 并完成原生主链路。剩余适配和未通过项以 [逐项清单](FEATURE_CHECKLIST.md) 为准。[早期编程任务效率汇总](review/EFFICIENCY.md) 分别保留 [0.3.0 ULW 对照](review/benchmark-0.3.0/COMPARISON.md) 和 [0.1.0 历史记录](review/benchmark/COMPARISON.md)。功能验收使用 [原生验收记录](review/NATIVE_VERIFICATION.md) 中注明的对应版本。
