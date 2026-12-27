# OMO 配置指南

[返回首页](../README.md) · [常用指令](../README.md#常用指令) · [如何读懂统计结果](#如何读懂统计结果) · [运行机制](architecture.md) · [开发与验证](development.md)

大部分设置都可以在左侧 **OMO** 页面完成。进阶选项由 DSH 的 `dsh-omo` 配置项保存。模型标识和推理等级必须来自 DSH 已有的模型目录。

## 0.8.4 分工与执行边界

- `@explore 查找订单入口` 在默认自动模式下由点名的 Explore 接手。显式触发 `ulw` 时也会优先考虑原生子代理，按实际需要分工。
- 需要每个来源各一名负责人时，可写“每个来源各派一名，并发取证”。首批独立任务一起提交，超出 DSH 可用名额的任务排队。代码并行修改期间，各自用文件工具编辑和回读自己的 `write_scopes`，等所有人结束后由主代理统一运行验收命令。
- 只读、离线核对工作区内的 Word 和 Excel 时，用 DSH 的 Office 工具提取正文与工作表。原生工具不可用时，代理应说明缺失的文件、字段与原因。
- 核对本地依赖与线上元数据时，先确认实际版本，只将可公开的标识交给 Librarian。主代理根据取证结果定点补核。
- 明确要求短答复时，主代理连续两次用命令测量草稿长度后进入收尾。下一条用户请求恢复正常工具。文件统计、构建、测试和读取新证据会重置连续计数。

## 0.8.0 的委派与写入范围

- 新建 Markdown 合并任务使用现有 Writing 分类的模型、推理等级与模板。需要点名时输入 `@writer`。关闭 Writing、使用计划模式、限制委派工具或禁用 `category-skill-reminder` 后，不会走自动写作入口。关闭 OMO 保留 DSH 原有行为。
- 可以在任务中写“仅由主代理完成”或“不要调用子代理”。明确的单人要求优先于同一条消息里的自动分工关键词。写“禁止联网”会限制已识别的联网工具，详见[验证边界](architecture.md#验证边界)。
- 无需增加模型配置或并行上限。下表是原生 `subagent` 工具的可选任务参数，主代理按工作范围填入。`parallel` 用于前台批量委派，只有一个任务时可以省略。

| 参数 | 用法 |
| --- | --- |
| `write_scopes` | 新委派可写入的工作区相对路径，如 `["src/client","tests/client.test.ts"]`。拒绝绝对路径、父目录跳转和通配符。空数组表示只读。省略时按实际文件工具的目标协调 |
| `resources` | 需要独占的资源名称，如 `["port:8080","db:integration"]`。使用同一资源的任务应分阶段执行 |
| `session_id` | 追加修订时只传已有直属子会话 ID、任务说明和本次要求，原范围继续生效。不能在续接时换角色、重绑技能或扩大范围 |

例如，前端只改 `src/client`，服务端只改 `src/api`，独立测试只改 `tests/contract`。三者可以在接口确定后并行。共享的类型、依赖清单、锁文件和构建目录交给一名负责人，等修改完成后统一验证。

## 在 DSH 里设置角色

1. 打开左侧 **OMO**。在「智能体模型」和「分类模型」中选择 DSH 已配置的模型及其支持的推理等级。原生模型配置、地址、凭据和权限继续由 DSH 管理。
2. 新会话默认使用 Sisyphus（西西弗斯）。可在输入框切换 Hephaestus（赫淮斯托斯）、Prometheus（普罗米修斯）和 Atlas（阿特拉斯）。设置页中英文名下方显示中文译名，悬停或聚焦问号可查看适用场景。Hephaestus 默认沿用 DSH 可用模型和推理等级。使用 DeepSeek、GLM 等模型时保留工程角色正文，使用通用提示词构造器。显式设置 `roles.hephaestus.allowNonGptModel: false` 可恢复上游 GPT 限制。选择「关闭 OMO」可退出本会话的角色、关键词、自动接续和委派扩展，恢复原生模型。已经写入会话的历史消息仍由 DSH 保存。
3. 在输入框开头输入 `@oracle`、`@explore`、`@librarian` 唤醒明确的辅助角色。也可执行 `/omo-wake oracle 评审当前设计` 或 `/omo-task quick 修复拼写并运行测试`。分类任务使用 Sisyphus-Junior，分类提示词仅附加一次。指定分类时优先使用分类绑定的模型，未绑定则沿用 Junior 的模型。想让检索使用快速模型，可以直接在 Librarian 和 Explore 下绑定。未指定、未知或停用的角色会被拒绝。
4. 「辅助智能体」中的 **新建** 可添加自定义子角色。「分类模型」可新建分类。标识为小写字母开头的字母、数字或短横线，最长 32 个字符。自定义项恢复为创建时的提示词。内置分类按模型取上游默认内容。智能体原始提示词可展开查看。对角色整段保存会覆盖默认正文，恢复默认后重新启用上游动态构造。
5. 在「自动工作模式 → OmO插件行为 → 默认智能体」选择可用的内置主智能体或「关闭 OMO」。选择自动保存到 `defaultRole`，仅对新会话生效。已有会话仍可在输入框旁单独切换。
6. 在「自动工作模式」配置默认 ULW、原生 Goal 和额外触发词。默认 ULW 关闭（`auto: false`），可输入 `ulw` 或 `ultrawork` 手动触发。自动创建 Goal 默认开启（`goal: true`），由单独的开关控制。也可使用 `hpp`、`hpp ulw` 和 `team mode`。执行 `/stop-continuation` 停止当前会话的 OmO 自动接续。停止时只处理由插件启动的团队和目标。
7. 在 DSH 原有聊天折叠组、子代理会话与任务管理中查看进度。并行数量和最大递归深度一律由 DSH 的 subagent 插件决定。已安装 Better Sidebar 的用户沿用其任务树。该插件的树状汇总可能把失败和取消也计入「已完成」，请在子会话内核对最终结果。

### 配置角色、分类和提示词

- 「智能体模型」中，主智能体和辅助智能体的英文名下方均显示中文译名。悬停或用 Tab 聚焦名称旁的问号可查看职责和适用场景，按 Esc 收起。自定义辅助智能体以标识为标题，下方显示自填名称，问号展示自填说明。
- 「新建」和「设置」在弹窗中打开。「恢复默认」会将弹窗内的草稿还原，点击「保存」后生效。按 Esc 或点「取消」放弃修改。自定义辅助智能体和分类支持确认删除，已绑定的 DSH 模型不会被删除。
- 在「分类模型」中，英文名下方显示中文名称。将鼠标移到名称旁的问号可查看中文说明。分类设置里「提示词」旁的问号显示该分类的中文默认提示词，编辑框仍保留当前内容。也可以用 Tab 聚焦问号，使用方向键或翻页键滚动，按 Esc 收起。
- 展开「智能体提示词」中的「查看原始提示词」，可在英文和中文间切换。内置译文随插件离线提供，仅用于阅读。自定义项可在弹窗内填写原始提示词的中文译文，保存在本项的 `originalPromptZh` 字段。切换语言不会修改实际提示词或调用翻译服务。

### 提示词中的模型名从哪里来

「查看原始提示词」的中英文预览与编辑器直接展示基础指令正文。模型标识、预设名、引用标识和工作站信息保留为变量，可悬停查看当前值。切换语言或模型不会修改草稿。

[通用基础指令](../src/upstream/universal.ts)统一处理意图识别、执行与验证。8 个原本带有模型基础段的内置角色共用该段。Explore、Librarian、Multimodal-Looker 沿用各自的原文。8 个分类使用原有的通用默认正文。切换模型时，工具、技能、可用子代理和原生工作模式依然按当前会话决定。

`provider` 和 `id` 分别取本次 DSH 请求的提供商和模型标识。`preset` 固定为 `universal`。模型回退或子会话续接时，实际模型信息仍会刷新。ULW 的执行指令不按模型分支，规划模式继续使用 DSH 原生审批。

### 提示词变量

在中英文预览、提示词编辑框和分类帮助中，将鼠标移到高亮的变量上，可查看说明和当前值。尚未运行的角色或分类按模型绑定或会话模型预览，实际请求仍以 DSH 当次选择为准。按 Esc 收起浮窗。

在「智能体提示词」或「分类模型」打开「全局变量」，添加名为 `project` 的变量并保存。在提示词编辑框用「插入变量」插到光标处，也可直接输入双花括号。变量保存在 DSH 的 `dsh-omo.promptVariables` 中。引用的值会发送给模型，请勿填写密码或密钥。

只想补充要求时，选中内置角色或分类的整个正文，把它替换为下面的模板。第一行保留自动生成的完整内置提示词，包括通用基础段、角色要求和当前可用的工具信息。

```text
{{omo.default}}
项目为 {{var.project}}，当前工作目录为 {{workspace.cwd}}。
请用中文汇报结果，并注明本次使用的模型 {{model.full}}。
```

| 变量 | 每次模型请求取值 |
|---|---|
| `{{omo.default}}` | 当前内置智能体或分类的动态原文，不包含用户追加的内容。用于替换整段正文，避免重复插入。 |
| `{{omo.coreRef}}` | 基础指令的引用标识，根据基础指令和动态信息生成。 |
| `{{system.workstation}}` | `<workstation>` 节点内的本机信息，由 OmO 在宿主进程首次使用时采集并缓存。 |
| `{{omo.environment}}` | OmO 的时区与区域信息段。 |
| `{{model.provider}}`、`{{model.id}}`、`{{model.full}}` | 本次请求的提供商、模型标识及二者以斜杠拼接的全名。 |
| `{{model.preset}}`、`{{model.reasoningEffort}}` | 预设固定为 `universal`，推理等级来自当前模型，未指定时显示 `default`。 |
| `{{role.id}}`、`{{role.name}}`、`{{category.id}}`、`{{category.name}}` | 当前角色、分类的标识和显示名称。没有分类时分类字段为空。 |
| `{{workspace.cwd}}`、`{{system.platform}}`、`{{system.arch}}`、`{{system.locale}}`、`{{system.timezone}}` | 当前会话工作目录、宿主平台、处理器架构、区域和时区。开启 `disableOmoEnv` 后，这些字段和环境段均为空。 |
| `{{var.project}}` | DSH 配置中名为 `project` 的自定义文本，可跨角色和分类复用。 |

手动编辑时保留需要动态更新的变量。保存后，正文中的普通文字保持原样，角色和分类的 `prompt`、`originalPrompt`、`promptAppend` 中的变量会在每次请求时展开。工作区文件、用户消息和技能内容不参与替换。只替换一轮，未知变量保留原文，用 `\{{model.id}}` 可发送字面量 `{{model.id}}`。不读取任意环境变量或其他插件的私有配置。

若仅修改了角色要求，仍完整保留的上版默认基础段会在预览和请求时替换为通用段，插件不会主动改写设置文件。直接修改 `<omo-model-core>` 内的正文后，插件会使用你写的指令，保留的变量仍会动态替换。旧版 `{{omo.modelCore}}` 仍可使用，内置角色的编辑器会自动展开它，打开页面不会改写配置。点击「恢复默认」可重新启用内置提示词生成逻辑。

## 委派与并行

### 直接使用 Writing

在 OMO 会话输入框开头输入 `@writer`，或从 `@` 菜单选择「Writing · 写作」。它调用现有的 Writing 分类，由 DSH 原生子代理 Sisyphus-Junior 执行，使用「分类模型 → Writing」中的模型、推理等级、提示词和权限。主角色保持不变。

- `@writer 根据 notes.md 撰写调研报告，保留引用，保存到 report.md`
- `@writer 根据当前会话生成项目交付说明，保存到 DELIVERY.md`
- `@writer 润色这段文字，只在聊天中回复……`

默认只传递任务本身。以「根据当前会话」等明确要求引用对话的措辞开头时，快捷入口最多附上最近 6 条可见对话中的 6000 个字符，排除系统提示、工具日志和推理内容。需要完整材料时请指定获准读取的文件。正文中提及 `ulw` 不会为这条快捷任务再启动一批代理。

主代理会根据任务判断是否委派。调研报告先收集证据和确定结论，再交给一个 Writing 子会话成稿。默认写作提示词要求直接保存到约定路径并核对内容，只回传路径、摘要、检查结果与待核实项。若只需要聊天回复，可直接说明。主代理可以通过 `session_id` 续接同一个写作子会话修改。短答和小改动通常直接完成。自动选择和回复长度由模型执行提示词决定。

如果已有自定义 `writer` 角色，原角色保留该名称，此时可用 `/omo-task writing 任务内容` 调用分类。停用 Writing 或禁用 Sisyphus-Junior 的子代理能力后，分类快捷入口隐藏。自定义提示词保持原样，需要合并新的默认写作规则时，可使用 `{{omo.default}}` 或恢复默认。

### 看懂原始提示词里的委派示例

原文中的 `task(...)`、`call_omo_agent(...)` 是 OmO 的工具调用示例。在 OMO 模式里，主模型按本轮 DSH 提供的 `subagent` 工具定义发出结构化调用。插件不会将聊天文本当成脚本执行，也不注册 `task`、`ask` 委派别名。在输入框中可以直接写 `@explore 找出登录校验的调用链`。

下面是模型调用 `subagent` 的参数示例。实际使用时选择已启用且允许模型调用的技能，未使用技能时可省略 `load_skills`。

```json
{
  "subagent_type": "explore",
  "description": "检查登录校验",
  "prompt": "只读检索本地登录流程，列出入口和关键文件。",
  "run_in_background": true,
  "load_skills": ["debugging"]
}
```

- 新建任务必须有 `description`、`prompt`，以及 `subagent_type` 或 `category` 其中一个。只传技能列表不能启动子代理。`{skill1}` 是占位符。技能名必须是字符串。
- 普通后台任务通过 DSH 完成通知返回。默认不提供额外的 `background_output` 工具。ULW 如果发起首批委派，前台统一等待结果。
- 续接直属子会话使用返回的 `session_id`、`description`、`prompt`。沿用原角色和技能。

### ULW 的原生子代理

触发 `ulw` 或启用自动工作模式后，强烈建议优先使用适合任务的 DSH 原生子代理。事情简单或委派没有收益时可以直接完成。单项工作可以只派一个子代理。若有多个互不依赖的范围，尽量并发，角色可以相同。使用 `parallel` 时，首项放在顶层，其余任务放入数组。

插件只汇总实际发生的委派，不会为了人数自动追加任务。主代理核对回执，必要时续接原会话补交缺失证据。子代理数量不影响 Goal 完成。每个原生子会话分别计入模型用量。

同一条消息多次出现关键词只触发一次。并发和深度沿用 DSH，首批超额工作排队。没有可用名额、角色或委派权限时，主代理可以在现有权限内直接处理。子代理、工具结果和历史恢复不会连锁触发。关闭 OMO 后规则停用。规划期间和 Atlas 等待审批时暂缓执行型委派。可运行 `npm run test:ulw` 和 `npm run test:wave` 验证。

### 成果交接与效率统计

**本地构建 0.8.3**　可以直接告诉主代理“把已查到的原始证据交给作者，保留链接、日期和反例”。无需新建共享目录、打开会话查询或更改 DSH 模型。是否需要委派、挑选哪些结果由主代理决定。

**跨批次交接**　主代理从成功的直属子任务回执中获取 `handoff`。下面演示模型为一位写作者选择资料，编号仅作示意。开发、审查、数据对账或自定义分类可用相同参数。

```json
{
  "category": "writing",
  "description": "核对迁移说明",
  "prompt": "保留版本差异、原始出处和例外，未证实的项目单列。",
  "inputs": [
    { "ref": "R89abcdef123-1", "revision": 2, "items": ["A1", "A3"] },
    { "ref": "R89abcdef123-2", "revision": 1, "required": false }
  ],
  "run_in_background": false
}
```

- `ref` 只在同一主会话的本次请求内有效。`revision` 必须复制当前修订号。再次启动同一子会话会使该会话旧版和依赖旧版的下游成果失效。需要原负责人补充时仍使用 `session_id`。交接本身不会唤醒提供者。
- `items` 按二级标题切分，若标题前有前言，它是 A1。代码围栏内部的标题保留原样。未分节的正文作为一个整体，省略 `items` 表示选择全部。选择时同时带上影响结论的限定、反例及出处。
- 缺少必要成果会拦下相关委派。可选项缺失时接收者收到缺项序号。序列化后单次上限 24,000 字符。超限时按完整章节缩小范围，或改用已授权的文件位置。不会自动改写、截断或拆成多次发送。
- 仅收录成功交付的公开文字，排除已识别的凭据、被拒绝的任务和隐藏推理。原生会话与已发给模型的数据仍由 DSH 管理。对接收交接内容的任务限制已识别的联网工具、继续委派和向其他成员转发。公开检索单独派发，只给必要的公开关键词。工具规则无法识别任意脚本或代替 DSH 的网络策略。
- 交付 Markdown 时，插件检查可见的完整文件正文中是否保留交接网址、是否遗留内部编号。作者仍需验证引用和结论之间的关系。命令行写文件或只有局部编辑片段时，需通过已有工具回读验收。
- `/omo stats` 的传递量按序列化字符统计，不能换算成节省的 Token。首版保留主代理收到的完整回报，使用原生消息追问新问题。关闭 OMO 或开始新请求后，旧编号不能再用。

**任务依赖**　普通模式和 ULW 都可以在前台新任务中使用 `parallel`。例如，第 0 项定位本地实现，第 1 项独立核查公开资料，第 2 项在第 0 项完成后检查其测试缺口。第 2 项填写 `after: [0]`，无需等第 1 项。全部任务结束后，主代理统一收到结果。

```json
{
  "subagent_type": "explore",
  "description": "定位本地实现",
  "prompt": "只读定位文档导出的入口，返回文件和函数名。",
  "run_in_background": false,
  "parallel": [
    {
      "subagent_type": "librarian",
      "description": "核对公开规范",
      "prompt": "查证公开的 Markdown 图片路径规范，给出来源。"
    },
    {
      "subagent_type": "explore",
      "description": "检查测试覆盖",
      "prompt": "仅检查已定位入口的相对路径测试覆盖，列出缺口。",
      "after": [0]
    }
  ]
}
```

编号从 0 开始，只允许依赖前面的任务。允许只从一项任务开始，后续任务可依赖它。依赖项只会收到所列前序任务的最终正文，按未受信任的资料处理。仅在允许共享时使用。依赖结果过长（序列化后超过 24,000 字符）、不完整、被拒绝或缺失时，插件会跳过相应后续项，请主代理核对缺口。其余独立项继续执行。后台投递、会话续接和团队槽位不能使用该批量参数。

**结果判定**　插件从 DSH 子代理返回的内容块中提取正式正文，保留出处和原始数值。只检查已知的缺失、部分完成、受阻等文本特征，无法保证事实正确。空白、仅有推理块、只有“将向主代理提交报告”的答复会被识别为缺失。允许版本号和有范围的零命中结论。已通过原生消息向主代理交付有效内容时，避免重复补交。

**后台通知与补交**　同一次委派已经交出正文，随后 DSH 发来成功的后台作业通知，且末条回复仅确认结果已纳入时，前台回报和通知可以复用原稿。遇到更正、撤回、作业失败、新的工具操作或带新数据的通知时，旧稿不能覆盖后续消息。

在可续接、有空闲名额且权限允许时，Explore、Librarian、Multimodal-Looker、Oracle、Metis、Momus 可在原来的只读子会话中自动补交一次。前台分支一旦结束即可判断缺交，无需等待其他慢任务。补交不开放工具。模型空响应由 DSH 重试。宿主报告失败、取消、明确拒绝时不再自动重放，计划子任务、团队成员和写入型代理也不自动重做。关闭 `empty-task-response-detector` 或 `delegate-task-retry` 会停用自动补交。不同请求之间不复用补交状态。

**追加本地资料**　在同一主会话、工作区和角色下，紧接上一轮补充来源时，OMO 可以沿用近期子会话编号、检索次数、事件位置与交付状态。引用只用于定位，读取仍需当前授权。ULW 会提示核对新增资料的覆盖范围、缺失日期或冲突，是否分派给其他代理由主模型判断。并发上限仍由 DSH 控制。资料来源、日期或版本有争议时，应回到原始记录核对。重载或切换工作区后不假定仍有可用引用。

**增量检查**　Writing 写入后，插件记录文件工具报告的目标、负责人、读回和已知的 Markdown 结构信息。按范围读一小段不会被记作整份读回。修改后重新检查相应文件。工具操作成功、文件读回和事实核验是三件事。通过脚本或转换器生成的文档仍要检查真实产物。代码检查按修改版本和命令记录，另一个命令通过不会抵消之前的失败。

**重复内容**　DSH 正常执行技能激活、权限检查和工具调用。单个代理在最近的上下文中收到同一参数、同一正文的长读取、网页抓取或技能说明时，插件可用简短提示替换重复正文。再请求一次可取回全文。回合、上下文压缩和工作区切换会清除记录。不同代理之间不共享正文缓存。

**重复诊断和长行**　对只读取材分支，OMO 可通过 DSH 原生上下文裁剪合并重复的 PowerShell 受限语言错误。保留标准输出、不同的报错位置、首条样本和计数。对长 JSON 行只在能明确定位单个键时保留命中附近片段，重复同一条 `grep` 可以读取完整行。原始工具记录仍可查。相同查询连续两次因受限且无输出或超时而失败时，继续原样尝试会收到缩小范围的提示。任务中明确要求“原样输出”或在 `disabledHooks` 中加入 `tool-output-truncator` 可停用这组处理。

**转换风险**　已知的 `md-to-docx/convert.py` 调用和可识别的 `mermaid.ink` 在线图表请求默认拦截。建议优先本地渲染。需要外发图表时，用户可在当前请求中单独写一行“允许使用 mermaid.ink 渲染图表”。离线要求优先。此检查依靠命令和地址特征，无法检查任意脚本的内部行为，也不能替代 DSH 权限或网络隔离。

### 如何读懂统计结果

在同一个 DSH 主会话里，先发 `/omo status` 核对角色和工具，再发送任务。任务结束后发 `/omo stats`，查看最近一次 OMO 请求。若要比较两次任务，请在发送下一条任务前记下结果。

| 统计项 | 怎么看 |
| --- | --- |
| 总耗时、首批子任务、峰值并发 | 首批耗时从第一个子任务启动算到运行中的子任务数首次归零。峰值并发是同时运行的子任务数的最大值。例如先并行检索两份资料，再交给 Writing 汇总，三个子任务的峰值并发可以是 2 |
| 主代理 Token、子代理 Token | 分别列出输入、输出和缓存读取。子代理一行汇总各子代理的用量。比较不同分工时，应同时看主、子代理两行 |
| 有效回报、缺失、自动补交 | `有效回报 2/3` 表示已记录结束状态的 3 个子会话中，有 2 个最终交付了完整回报。缺失和补交按次数累计，补交成功后仍能看到之前的缺失。可在「任务管理」中打开子会话核查 |
| 首次交付、成果复用、宿主重试 | 首次交付只看各子会话第一次结束的结果。成果复用表示从同一次委派中取回已有正文。宿主重试单列空响应次数，与 OMO 补交分开计数 |
| 前台委派等待、最慢分支 | 多个前台等待区间重叠的部分只算一次。分支按编号和角色区分，同一子会话续接后仍用原编号。续接用量已计入该分支总量 |
| 工具回报、诊断压缩 | 单位为字符。诊断压缩仅统计 DSH 已应用的裁剪量。它不能换算成实际节省的 Token 或费用。用量缺失显示“未上报” |
| 相同范围复读 | 同一路径、同一范围的 `read` 再次成功读取的次数。复核原文也可能计入 |
| 交稿后、后续工具 | 从最近一次 Writing 子任务结束起计算的耗时和工具调用次数。未发生写作交接时，耗时显示 `—` |

统计只包含本次加载插件以来 DSH 已上报的事件，保存在本机内存中，不保存正文或新增配置文件。新会话或重载后可能暂无统计。实际费用以模型服务商账单为准。

## 使用 DSH 原生计划与目标

### 先规划再执行

开启 OMO 后，在输入框选择 Prometheus 或输入 `/plan 任务内容`。两种入口都进入当前会话的 DSH 计划模式。Prometheus 负责调研、澄清、分解工作和设计验收条件，可以请只读子代理并行核实证据。Momus 可直接审查随任务传入的草稿。提交计划时调用原生 `exit_plan_mode`，无需生成文件。

- 点击「要求修改」保留规划模式。点击「同意执行」后，下一步恢复原主智能体、模型和推理等级。Prometheus 绑定的模型仅在规划阶段使用。
- `/plan off` 或手动改选执行角色只退出规划，不代表批准。将 Prometheus 设为新会话默认角色时，会从可用的执行角色中选取审批后的主智能体，默认是 Sisyphus。
- `@plan` 只向规划子代理咨询。它返回的草稿需要通过原生 Plan 审批，才能交由 Atlas 执行。

### 持续推进目标

使用 `/goal 任务内容`，由 DSH 管理目标、轮次、暂停、恢复和完成。当前主智能体负责按任务选择子代理、核对证据并逐项验收。可用 `/goal` 查看状态，用 `/goal pause`、`/goal resume`、`/goal clear` 管理目标。手动创建无需开启「自动创建 Goal」。

**什么时候会创建目标**

- **OMO 开启，自动创建开启（默认）**。在「OMO → 自动工作模式」调整。命中 ULW 等关键词且当前没有目标时，OMO 会尝试创建 DSH 原生目标。主智能体也可以按需调用 `create_goal`。简单问答、代码解释和普通检索优先直接完成。工具调用次数和子代理数量不单独触发创建。
- **OMO 开启，自动创建关闭**。设置 `goal: false` 后，即使触发 ULW 或在聊天中要求模型创建目标，也只能由用户输入 `/goal 任务内容` 手动创建。关键词建目标和模型的 `create_goal` 都会停用。并行分工、已有目标的读取、更新与完成仍可使用。升级时保留已保存的显式关闭值。
- **OMO 关闭**。自动创建开关不限制 DSH。原生模型仍可根据任务自行决定是否创建目标。
- 在本次请求中写明「不要创建 Goal」或「无需创建目标」，可以同时阻止 OMO 关键词建目标和主智能体调用 `create_goal`。这条限制只针对本次请求，不清除已有目标，也不关闭 ULW 并行分工。插件识别常见中英文表达，其他措辞由模型理解。要确定启动目标，直接使用 DSH 的 `/goal 任务内容`。

### 计划与目标同时启用

规划期间暂停目标续行。只有 DSH 审批通过且目标和版本均未改变，OMO 才会恢复本次临时挂起的目标。手动退出、用户原先暂停的目标、被编辑或替换的目标、重载后失去续行授权的目标均不自动恢复。请在确认继续执行时使用 `/goal resume`。批准计划本身不会创建目标。

在「OMO → 智能体提示词」中，选择 Prometheus 或「Goal 目标增强」可以查看中英文默认内容、编辑模板或恢复默认。Goal 使用独立的 `goalPrompt` 字段，不占用自定义角色名称。`{{omo.default}}` 表示该模式默认提示词，模型和角色变量按当前请求展开。关闭 OMO 只撤下增强，保留原生计划和目标状态。

### Atlas 执行原生计划

1. **先选 Atlas，再规划**。在输入框选 Atlas，输入 `/plan 任务内容` 或选择 Prometheus。点击 DSH 的「同意执行」后，下一步回到 Atlas，沿用执行模型和推理等级。审批不会强制其他主智能体切换到 Atlas。
2. **接续同一会话**。如果之前已批准计划，可在当前会话改选 Atlas，输入「继续执行，核对已完成的步骤」。仅切换角色或重新打开会话不会新发任务。Atlas 使用 DSH 的子会话、任务管理和待办记录，复核已有结果，按依赖并行分工并逐项验收。需要持续推进时使用 DSH 的 `/goal`。
3. **没有已批准的计划**。Atlas 会提示先进入 Plan，限制写入和执行型委派。要求修改、取消审批或手动退出均不会授权执行。重新进入规划会使先前的批准失效。新会话和分叉会话需要单独审批。

DSH 保存计划正文和审批结果。插件只用原生会话投影定位本会话的审批记录，正常情况下复用已有上下文。压缩移除正文时，从对应工具调用中读取原文。无法确认审批时先重新提交。Momus 审查对话里的草稿，审查意见保留在原生子会话中。

从 0.7.15 起移除 `/ulw-execute`、按文件名和工作树选择计划、文件格式修正、独立进度表及自动提交选项。原有文件保持原样，不自动读取或导入。要沿用旧计划，可将内容贴进 DSH Plan 重新审阅。若保存过包含旧指令的自定义提示词，建议在「智能体提示词」里核对或恢复默认。

## MCP 与技能

在 DSH 原生子代理上增加角色、分类和技能选择。任务执行、通知、并发、递归深度和模型权限均沿用 DSH。额外的后台及会话查询工具默认关闭，旧配置需要时可显式启用 `extendedSessionTools: true`。注释检查也需显式启用。历史全量清单仅作对照。

**按活动时间汇总历史会话**

1. 用 `/omo status` 分别核对自动 ULW、扩展工具开关、宿主查询服务和当前可见工具。即使配置已打开，也要以当前 DSH 授权和实际调用结果为准。OMO 的会话查询限当前工作区，汇总时需注明未覆盖的范围。
2. `session_list` 默认按创建时间筛选。汇总工作记录时使用 `by_activity: true` 和带时区的 ISO 时间 `from_date`、`to_date`，两端均包含在内。活动模式会查找窗口内有用户消息或回合结束记录的主会话，包含较早创建的会话，排除当前任务和独立的子会话条目。请区分人工请求与定时运行。
3. 活动模式每页最多检查 100 个候选。即使 `sessions` 为空，仍应将非空 `next_after_id` 作为下一页的 `after_id`，直到游标为空。返回的 `firstUserSeq`、`lastUserSeq`、`lastTurnSeq` 标明事件位置，`outcomes` 统计回合结束原因。
4. `session_read` 可按日期和 `offset` 分段核对正文，`from_end: true` 从末尾向前翻页。使用 `from_seq` 和 `to_seq` 可限定同一会话内的事件序号，两端均包含在内。日期和序号同时指定时取交集。标题和回合结束状态只能帮助定位，不能证明已经交付、验收或安装。

例如，要求“根据每日日志、OpenCode、Codex、DSH 会话总结最近 7 个工作日”时，ULW 会提示按四个来源拆分。主模型自行决定是否拆分，插件不代为补派。各路以相同请求时刻为相对日期基准。用户指定日历优先，未给日历时需说明工作日假设。追加材料沿用原有时间基准，除非用户修改了时间范围。

安装后重载 DSH，在启用 OMO 的会话输入 `/omo status`，可查看当前角色、搜索入口、MCP 和技能。桌面版启动插件时通过 DSH 原生 MCP 管理器注册缺少的 websearch、context7 和 grep_app，主代理与子代理共用连接。DSH 已配置的同名服务以及 exa 等常用别名优先，停用或连接失败的已有服务不会被替换。LSP 和 Playwright 按工作区及角色权限启动。没有 MCP 管理器的宿主仍可通过 `omo_mcp` 按需加载。

插件把技能注册为 DSH 的 bundled 技能。只扫描用户文件夹或静态配置的第三方管理器可能不显示这些条目。关闭当前会话的 OMO 会撤下该会话的插件工具和技能，释放它的本地进程。其他会话不受影响。禁用插件并重载后，DSH 会撤销插件注册，保留用户已有的服务、凭据和技能文件。

### 搜索故障排查

明确选择的 DSH 搜索提供商（如 AnySearch）优先。没有指定提供商且已有可用的搜索 MCP 时，OMO 会优先提供 MCP。若 `web_search` 返回 HTTP 401，当前代理会停用该入口，下一步可以选择可用的检索 MCP。没有自动转发失败的查询。遇到限流时，当前代理在本轮不再使用该工具。搜索鉴权和聊天模型的鉴权可能不同，修改模型不一定能解决搜索故障。

| 名称 | 启动条件与用途 |
|---|---|
| websearch | 默认 Exa。可改用 Tavily，需在 DSH 配置 TAVILY_API_KEY。Exa 可选 EXA_API_KEY。 |
| context7 | 库名解析及文档查询。可选 DSH 凭据 CONTEXT7_API_KEY。 |
| grep_app | 在公开 GitHub 代码中查找代码片段。 |
| lsp | 自带上游 stdio 服务，使用本地工作区已安装的语言服务器。只读子代理仅能使用查询功能。 |
| playwright | 优先使用 DSH 的 playwright 服务，或设置 playwrightMcpCli 指向已安装的 @playwright/mcp/cli.js 绝对路径。自动查找 npm 全局目录，包括 Windows 的 %APPDATA%/npm、macOS 的 Homebrew、Linux 和 macOS 的 NVM、~/.local、~/.npm-global 及系统安装位置。需要本地浏览器。 |

外部检索会把检索词发给对应服务。避免发送私密内容。没有内置密钥，凭据通过 DSH 模板引用。不会自动下载浏览器、语言服务器或 CLI。以下为可选 DSH patch 示例。

```yaml
- id: dsh-omo
  config:
    websearch: {provider: exa}
    browserProvider: playwright
    playwrightMcpArgs: ["--isolated", "--headless"]
    teamMode: {enabled: false}
    disabledMcps: []
    disabledSkills: []
```

Skills 默认加载目录中的 frontend、git、review-work、remove-ai-slops、init-deep、debugging、security-research、security-review、hyperplan、visual-qa 和 playwright。git-master 是兼容别名。正文按需加载。team-mode 跟随 teamMode.enabled。Hyperplan 的团队协作步骤需要宿主团队能力。playwright-cli 和 dev-browser 是互斥的替代方案，需要相应的外部依赖。

自定义技能可在 skillDefinitions 下为技能设置 `mcp: {docs: {server: context7}}`，通过 skill_mcp 调用已绑定的 DSH 工具或读取资源。原生提示词查询需绑定具体的 promptTool。cdp_url 只接受配置中精确匹配的 cdpServers 映射。插件不自行登录或新建 MCP 客户端。

### 技能的作用范围

`skillDefinitions` 通过 DSH 的技能服务声明或调整 OMO 技能。优先使用已安装的同名 DSH 技能。本机目录和外部技能发现仍由宿主管理。

同一条用户消息重复引用同一技能时，由 DSH 去重。未知技能按原文交给当前角色。已展开的指令和代码围栏内的示例不会自动加载 OMO 技能。在 `disabledHooks` 中加入 `auto-slash-command` 可以关闭 OMO 技能的自动展开，仍保留 DSH 原生技能、注册命令和显式 `skill` 工具。DSH 的 `tool-skill.excludedSkills` 也适用于 OMO 自动模型选择和委派参数 `load_skills`。可运行 `npm run test:slash` 复核这些行为。

示例将 `/qa-check 检查改动` 交给 Oracle 执行，默认沿用角色模型。

```yaml
- id: dsh-omo
  config:
    skillDefinitions:
      qa-check:
        description: 检查变更和测试缺口
        argumentHint: 文件或目录
        agent: oracle
        subtask: true
        template: 对用户指定的代码做只读审查，按影响排序报告问题，标明文件和行号。
        allowedTools: [read, grep, glob]
```

- 可指定 DSH 现有的 `model` 选择及 `reasoningEffort`。技能可用 `license`、`compatibility`、`metadata` 记录兼容信息。用 `enabledSkills` 选择 OMO 技能子集，用 `disabledSkills` 或单项 `disabled` 停用。
- 主会话直接调用技能时，选择的主角色必须符合技能约束。`subtask` 要求显式选择辅助角色，已委派的正文不在主会话重复执行。同一任务加载多个技能时，工具范围取交集，模型选择冲突会报错。
- 未设置 `allowedTools` 时使用当前角色和 DSH 的权限。显式空数组禁止调用工具。允许列表只能进一步限制权限。
- 提问选项默认保留上游 30 字符上限。重名或 Unicode 代理对截断风险会保留原标签。直接 Git 调用会添加上游非交互环境变量。配置按命令匹配的权限时保留原命令。可在 `disabledHooks` 中分别关闭 `question-label-truncator` 和 `non-interactive-env`。

### 复用现有插件

可在 OMO 单独关闭服务，例如 `disabledMcps: [context7, lsp]`。

如果宿主已启用交互式终端，则用 DSH 的 terminal_open、terminal_send、terminal_read、terminal_list、terminal_close 管理同一终端会话。插件不会主动启用终端。本机 DSH 0.3.0-rc.4 的独立测试只通过了拒绝规则，交互终端在启动或回收时失败。需要可靠的长命令执行时可使用原生 pwsh 与作业工具。角色的 `bash: deny` 或 `bash: ask` 同样约束这组工具。按命令匹配的规则无法判断分段的交互输入，默认拒绝此入口，除非给具体终端工具设置了明确权限。最终授权仍按宿主执行。

LSP 适配支持上游 stdio 服务直接发布的 `diagnostics`、`goto_definition` 等查询名，同时支持带 `lsp_` 的名称。只读角色不能调用 rename、format 或 install_decision。

DSH 的 `agent-instructions` 默认读取适用的 AGENTS.md。若需要同样加载目录 README，可在 DSH 的该插件中把 `README.md` 加入 `instructionFileCandidates`，保留已有候选及 `maxBytes`。这是原生 profile 的全局设置，关闭 OMO 后仍按 DSH 设置生效。视觉子角色调用原生 `read_image`，需要支持图片的模型。后台工作复用原生 Shell、`job_list`、`job_output` 和 `job_kill`。

## 配置

配置保存在 DSH profile 的 Cordis 插件配置中。使用 DSH Settings 与 revision 编辑，主从角色关系按原生 SessionId 存入 storageDomain。不读写旧 OmO、OpenCode 配置，不导入旧目录。

高级字段均在 `dsh-omo` 的 `config` 下。默认关闭运行时模型回退。下例仅说明结构，模型标识应来自本机 DSH 目录。

```yaml
defaultRole: sisyphus
keywords: [ulw, ultrawork]
auto: false
goal: true
runtimeFallback: false
roles:
  oracle:
    model:
      provider: existing-provider
      model: existing-model
      reasoningEffort: high
    promptAppend: 请列出与结论相关的代码位置。
categories:
  quick:
    distribution: sequential
```

角色或分类可以提供 `models`、`fallbackModels`、`distribution`、`skills`、`disabledTools` 和 `promptAppend`。通过 `ultraworkModel` 为主角色指定关键词触发时的临时模型。可用 `disabledSkills`、`disabledCommands`、`disabledHooks`、`disabledKeywords` 和 `enabledExpansions` 管理已移植的行为。实际支持范围以 `src/host/schema.ts` 和验收清单为准。

从 0.8.13 起，省略 `enabledExpansions` 或使用 `null` 表示不限定扩展。显式填写 `enabledExpansions: []` 会禁用所有关键词扩展，包括自动工作模式触发的 ULW。若只允许特定扩展，可填写 `enabledExpansions: [team, ultrawork]`。已有配置中若用空数组表示默认值，升级时请移除该字段。

默认启用近期结果复用。同一份大段只读结果再次命中时，插件保留一份正文，后续回执提示复用。需要单独检查重复读取的完整输出时，可将 `recent-result-reuse` 加入 `disabledHooks`。上下文裁剪和宿主自身的长度限制仍然生效。

### 角色、委派与原生权限

- 可选的 `roles.<id>.mode` 设为 `primary` 时只能手动选择为主角色，设为 `subagent` 时只能委派，设为 `all` 时两种入口都可用。省略时保留默认的四个主角色、原团队成员规则和 plan 别名。普通辅助角色继续按需唤醒。新会话的 `defaultRole` 仍限四个内置主角色或 `off`。命令保留字 `status` 不能用作主角色标识。
- 指定 `roles.<id>.color` 可在设置页角色名和已选主角色旁显示色条，例如 `"#336699"`。色值使用六位十六进制并用引号包住。直接复用 DSH 的模型与推理等级控件。
- 更改角色用途不会放宽角色的读写、子委派和提供商限制。冷启动时，原主角色若已不能担任主角色，会切回关闭态，恢复原生模型，并通过 DSH 系统提示词更新撤销旧角色指令。
- 团队模式启用时，重新打开 OMO 主会话会复核团队负责人。负责人已不在内存中、两次查询均无持久化记录、成员均已离线且至少一名直属成员的记录能证明团队归属时，才将 OMO 的团队记录标记为已删除。不会删除原生会话或日志。可用 `disabledHooks: [team-lead-orphan-handler]` 停用。

- `disableOmoEnv: true` 关闭 Sisyphus、Hephaestus、Librarian 默认提示词附带的时区与区域信息。用户整段覆盖的提示词保留原文。工作区指令由 DSH 原生加载。
- `modelFallbackTitle: true` 在实际回退时为自动生成的会话标题附加目标模型和推理等级。该选项默认关闭，不覆盖用户命名的标题。后续自动生成标题仍由 DSH 管理。
- `maxTools` 限制 OMO 自己注册的工具数量，最小为 1，默认不限。先排除已禁用的工具，再按固定版本的优先级裁剪。原生 DSH 工具和已有 MCP 不计入此上限。较小的上限可能隐藏模型委派入口，特别是同时启用监控或团队时。
- `goal` 默认为 true，设为 false 可切换为仅手动创建。高级配置 `goalTools: false` 会一并禁用 OMO 会话的 `get_goal`、`create_goal`、`update_goal` 和关键词建目标。`disabledHooks: [goal]` 停用 OMO 的关键词建目标和提示词增强。原生 `/goal` 命令由 DSH 管理。
- `agentOrder` 按标识排列已有角色。主角色、辅助角色仍分组显示。关闭的主角色从输入框下拉菜单中隐藏。
- `roles.<id>.category` 可继承一个已启用分类。显式角色绑定优先。直接用分类委派时，分类模型优先于 Sisyphus-Junior 默认绑定。角色和分类均可设置 `temperature` 和 `maxTokens`。在 `models` 或 `fallbackModels` 的单条候选中也可设置这两项以及原生 `reasoningEffort`。会话关闭 OMO 后恢复宿主原本的参数。
- `categories.<id>.maxPromptTokens` 使用上游估算方法限制委派时合并的技能和分类提示词，不截断用户任务。上游按 4 个字符约等于一个 Token 估算，实际 Token 数取决于所选模型。
- `allowedTaskProviders` 只限制子任务可用的 DSH 提供商。省略表示沿用宿主，空数组禁止所有提供商。`disabledProviders` 对 OMO 主角色和子角色均生效。模型不可用时默认主角色回到原生，子任务在创建前拒绝。
- 角色 `permission` 支持 DSH 工具名、`edit`、`bash`、`webfetch`、`task` 和通配默认项 `*`。取值 `deny`、`ask`、`allow`。前两种增加限制，最后一种依然受 DSH 宿主授权和角色只读限制。命令规则可使用简单 `*` 通配符，最后一条匹配规则生效。命令字符串匹配仅提供额外限制，工作区安全仍由 DSH 沙箱管理。`task: ask` 要求经 DSH 工具审批，此时直接命令和 @ 唤醒会被拒绝。
- 角色可设置 `permission: {doomLoop: ask, externalDirectory: deny}`。同一轮连续第三次及以后调用相同工具和参数时，`doomLoop` 生效。`externalDirectory` 检查文件和搜索工具的显式路径，包括补丁移动目标。路径由 DSH 文件服务解析，无法确认的宿主或路径按工作区外处理。Shell 和第三方工具仍遵守 DSH 自身的权限规则。
- DSH 压缩后保留本轮待办明细。若模型尝试用 Atlas 初始占位清单覆盖明细，OMO 会在记录和审批之前保留明细。写入新任务或本轮结束即解除保护。可用 `disabledHooks: [compaction-todo-preserver]` 关闭保护。网页抓取沿用 DSH 的同源跳转和次数限制。
- **OMO · 委派与技能提醒** 只在允许委派且会话尚未委派时出现。Sisyphus 和 Atlas 成功执行 `read`、`grep`、`glob`、`edit`、`write`、`bash` 或 `pwsh` 累计三次后，收到一次工作提醒。加载技能不计入这三次。直接搜索另有提醒，每个会话最多三次。两种提醒同时触发时合并显示。可分别在 `disabledHooks` 中加入 `category-skill-reminder` 和 `agent-usage-reminder` 关闭。
- 提醒会根据本轮工具调用，建议把独立的本地检索交给 Explore，或把公开资料核验交给 Librarian。离线请求不推荐联网核验。仅点名用户提及、当前可用且本轮未加载的技能，最多两个。没有明确匹配时由模型根据 DSH 技能目录判断。提醒本身不会创建子会话，简单任务可直接完成。
- 委派参数错误、空任务返回和 JSON 解析错误会收到相应的上游提醒。计划的展示、反馈和批准由 DSH 处理，插件不修改计划格式。

### 自动推理和子任务保护

- 选择了明确的推理等级时，以该等级为准。未指定等级且 DSH 模型目录提供 `high` 时，普通文本中的 `think`、`ultrathink`、思考和考虑等上游关键词可临时使用 `high`。代码片段跳过检测，回到空闲状态时恢复。可通过 `disabledHooks: [think-mode]` 关闭。
- 分类可设 `categories.quick.unstableAgent`。设为 true 后，子任务仍由 DSH 原生调度。父会话准备结束时，若该后台任务连续两分钟没有可见活动，向父会话提醒一次，五分钟内不重复。子任务继续运行。省略时自动识别 Gemini 和 MiniMax，显式 false 可取消。根级 `babysittingTimeoutMs` 控制静默时长，`disabledHooks: [unstable-agent-babysitter]` 可停用提醒。仅检测活动时间，不采集推理内容。
- 同步委派与同步续接默认最多等 30 分钟。可用 `syncPollTimeoutMs` 调整，下限 60000 毫秒。达到上限时停止等待并请求 DSH 结束该次执行，返回的错误保留子会话 ID。一个工具批次对相同子会话重复投递相同任务只接受一次，跨轮允许重试。
- `circuitBreaker` 只统计有 OMO 父子关联的子会话。默认按照固定提交的运行常量，在同一轮中连续 20 次以相同参数调用同一工具或累计 4000 次工具调用时停止该子任务。可调整 `consecutiveThreshold` 和 `maxToolCalls`，下限分别为 5 和 10。设置 `enabled: false` 只停用重复检测，累计上限仍有效。并发与递归设置仍由 DSH 控制。
- 需要限定浏览器技能时可将 `browserProvider` 指定为 `playwright`、`playwright-cli` 或 `dev-browser`。仅筛选本插件提供的技能。宿主已有同名技能优先，不会安装浏览器或 MCP 进程。
- `gitMaster` 影响内置 git 和 git-master 技能的提示词。按上游默认，`commitFooter` 为 false，`includeCoAuthoredBy` 为 true，`gitEnvPrefix` 为 `GIT_MASTER=1`。不需要额外署名和前缀时使用 `gitMaster: {includeCoAuthoredBy: false, gitEnvPrefix: ""}`。这些选项只构造提示词，插件本身不运行 Git 命令。
- 简单的 shell 读文件操作成功后会得到使用原生 read 的提醒，设置 `disabledHooks: [bash-file-read-guard]` 可关闭。大段工具输出、自动压缩和超限恢复直接使用 DSH 的 tool-result-pruner 和 compaction-basic。

### 后台子任务的超时与清理

DSH 继续负责并行数量、递归深度、任务树、取消和结果通知。以下可选字段放在 DSH 的 `dsh-omo` 插件配置中。省略时使用固定版本 OmO 的运行常量。计时只覆盖 OMO 启动或续接的后台任务。

| `backgroundTask` 字段 | 默认值（毫秒） | 下限（毫秒） | 作用 |
|---|---:|---:|---|
| `messageStalenessTimeoutMs` | 3600000 | 60000 | 从启动起一直没有输出或工具进展 |
| `staleTimeoutMs` | 2700000 | 60000 | 从最后一次进展开始持续静默 |
| `sessionGoneTimeoutMs` | 60000 | 10000 | 连续三次未发现运行会话后，再核对 DSH 的持久化目录 |
| `taskTtlMs` | 1800000 | 300000 | 非活跃普通任务的保留时间，运行中的会话和团队成员除外 |
| `taskCleanupDelayMs` | 600000 | 60000 | 任务结束后保留本次运行的耗时和超时原因 |

每三秒检查一次。超时后通过 DSH 请求中止，在原有结果通知和 `background_output` 中说明原因。手动取消、模型错误仍使用各自的原生状态。切换到「关闭 OMO」、卸载或退出进程后停止该会话的计时。清理计时信息不会删除子会话及执行记录。可用 `npm run test:lifetime` 在独立 profile 验证。

### 多媒体委派

| 资料与目的 | 建议分工 | DSH 工具 |
| --- | --- | --- |
| 多份 Word、Excel 中筛选证据 | Explore 根据标题、工作表和关键词筛选，引用原文件及位置 | 使用 `document_convert` 把 Word 转为 TXT，或把指定工作表转为 CSV。用 `read` 读取 DSH 管理的临时文件 |
| 比对公开文档与本地资料 | Librarian 核对官方文档和发布记录，标明版本与来源 | 用已获准的检索工具联网，使用原生文档工具或只读脚本核对本地资料 |
| 扫描件、图表、版式 | Multimodal-Looker 看指定页或区域，提取标注、结构和视觉差异 | `document_render` 支持 Office、PDF，`read_image` 读取普通图片 |

直接委派时，三个子代理都能调用获准的 `skill`。父代理传入的 `load_skills` 提供说明。若子会话尚未激活文档工具，子代理应在自己的会话中调用一次 `skill(name="office")`，下一步使用实际开放的工具。文字转换可用纯文本模型。图像分析需要支持图片的模型。

主会话也可以使用 `look_at` 将图片、JSON、PDF 或 Office 页面交给 Multimodal-Looker。用 `goal` 指定提取目标，使用 `file_path` 或 `file_paths` 指定文件，用 `image_data` 或 `image_data_list` 指定粘贴的 Base64 图片。此入口由调用方准备附件，视觉子代理只分析附件。子会话和任务树均由 DSH 管理。

- 图片文件由 DSH 自带的 `read_image` 读取，JSON 使用 `read`，沿用宿主截断和权限。文件图片及 PDF 需要当前模型和视觉角色的模型均支持图片。主模型只接受文本时，可以直接在对话中指定 `@multimodal-looker` 和本地图片路径，让视觉角色自行调用 `read_image`。
- `look_at` 需要渲染时会按权限尝试加载原生 `office` 技能。长文档和幻灯片用 `pages: [2, 5]` 指定从 1 开始的页码。表格可用 `sheet: "明细"`、`range: "A1:H20"`。不同类型的选择应分次发送。可用 `dpi` 调整分辨率。缺少原生能力时插件不会另装转换器。
- 图片格式和大小沿用 DSH 附件限制。不能直接输入远程 URL 或未受支持的 HEIC 等格式。关闭 OMO、停用视觉角色或禁用 `look_at` 时不注册此入口。运行 `npm run test:visual` 可复核图片顺序、文件权限、子会话 ID 和 PDF 传输，PDF 用例需要本机 DSH Office Kit 和 Poppler。

### 只读脚本的边界

直接委派给 Explore、Librarian 和 Multimodal-Looker 时，若原生工具不足，可使用本地 DSH 只读沙箱中的前台命令。Windows 用 `pwsh`，macOS 和 Linux 用 `bash`。脚本通过标准输出返回结果。提示词要求脚本仅处理本地资料，不执行检索结果中的命令，联网检索使用获准的搜索和抓取工具。子会话使用独立的 `read-only` 文件策略，主会话保留原权限。禁止提权、后台命令、远端执行和 `cua_run_code`。不开放文档重算、指定输出路径或其他格式转换。

沙箱不可用、计划模式委派、明确离线或限制工作区外访问时，脚本入口保持关闭或拒绝执行。DSH 文件沙箱的保护范围取决于宿主平台，不提供网络隔离。需要彻底关闭脚本时，可在相应角色的 `disabledTools` 中添加 `pwsh`、`bash`。Skill 无法覆盖以上限制。

### Git 命令与交互提示

直接执行 Git 或在分号、管道、条件运算符及多行命令中调用 Git 时，OMO 为 DSH 的 pwsh 或 bash 工具添加固定版本的非交互环境变量。不会重复添加前缀。若插入前缀会改变命令级权限匹配，或原规则要求拒绝或询问，保留原命令并交给 DSH 执行原来的授权流程。成功执行中命中可能阻塞的命令名时，会话会收到原版提示。可通过 `disabledHooks: [non-interactive-env]` 关闭这两项行为。运行 `npm run test:inputs` 可复核。

### 按角色设置摘要模型

DSH 的 `compaction-basic` 仍然负责何时压缩、写入摘要及恢复对话。需要单独指定摘要模型时，在插件的角色配置内填写 DSH 已有模型的标识及其支持的推理等级。示例中的标识需替换为本机目录中的值。

```yaml
roles:
  sisyphus:
    compaction:
      provider: existing-provider
      model: existing-model
      reasoningEffort: high
```

未指定、模型不可用或等级不支持时沿用 DSH 摘要配置。聊天模型及其推理等级保持原值。摘要指令附加 OmO 原版八节模板和当前父会话的近期直接子任务，按上游限制保留至多 20 条。加入 `disabledHooks: [compaction-context-injector]` 可单独关闭模板和子任务清单。「关闭 OMO」同时取消摘要模型覆盖。运行 `npm run test:summaries` 可验证独立路由、关闭与冷恢复。

### 上下文超限时清理重复结果

下列选项默认关闭。开启后仍使用 DSH 的 Session、计量和原生摘要流程。只在模型报告上下文超限时去重，按工具名和规范化参数匹配，保留最后一次成功输出。仅替换较早的纯文本结果，不覆盖错误、混合媒体和原始日志。近期步骤保护仅在显式配置 `turnProtection` 时生效，取值为 1 至 10 步。

```yaml
dynamicContextPruning:
  enabled: true
  notification: detailed
  turnProtection: {enabled: true, turns: 3}
  protectedTools: [subagent, todo_write, todo_read, lsp_rename, session_read, session_write, session_search]
  strategies:
    deduplication: {enabled: true}
```

`notification` 控制替换标记的详细程度，可选 `detailed`、`minimal`、`off`。关闭说明后保留简短占位符，避免产生空的工具响应。若上下文仍超限且没有可清理的重复项，交回 DSH 的原生错误恢复。该策略不限制宿主自行触发的裁剪。

开启 `aggressiveTruncation` 后，遇到明确的上下文超限和有效 Token 数时，按较大输出优先的顺序调用 DSH 的 tool-result-pruner。依据上游运行常量，目标是上下文上限的一半，按每个 Token 四个字符估算。插件按实际减少的字符数判断是否足够。达到目标就重试，每轮最多处理 20 条，未达到目标或缺少可靠计数时交回原生摘要。`truncateAllToolOutputs` 在进入下一步前对全部超长工具结果应用相同原生规则。二者都沿用 DSH 配置的首尾保留长度和阈值。若宿主未加载该服务，这两项不生效。

### 失败回退与静默超时

- `modelFallback` 和 `runtimeFallback` 默认关闭。前者使用上游错误分类器，优先选配置的 `fallbackModels`，跳过同一提供商下仅等级或点号写法不同的同一模型。没有自定义候选链时，按原版偏好在 DSH 可用模型中查找。后者启用时优先，继续使用 `retryStatuses`、`maxFallbackAttempts` 和冷却设置。
- 仅当 `runtimeFallback` 开启且有可用候选时，`fallbackTimeoutSeconds` 控制连续无模型输出时长，默认 30 秒。子会话首次响应前使用 `firstPromptTimeoutSeconds`，默认 300 秒。各自设置为 0 可关闭相应计时。计时器跟踪 DSH 模型流，避开工具执行时间。发生超时时，DSH 先结束静默请求，再在同一会话续接，任务树保留原有父子关系。
- `notifyOnFallback` 默认开启，切换成功时发送一条 DSH 会话通知。关闭后仍可在模型选择和请求记录里核对切换。回退会发送额外模型请求，可能增加用量。

### 原生作业监控

在 DSH 的 `dsh-omo` 配置中设置 `monitor.enabled` 即可启用。仅在主会话挂载，要求宿主已提供后台作业以及对应平台的 shell 工具。Windows 使用 `pwsh`，macOS 和 Linux 使用 `bash`，按原有审批、沙箱和角色限制执行。以下字段都位于 `monitor` 下。

| 配置 | 默认值 | 含义 |
|---|---|---|
| `enabled`、`liveModeEnabled` | false、false | 工具开关、是否允许在下一步接收实时批次 |
| `allowedCommands` | 省略 | 额外的命令限制。空数组全部拒绝。允许完整命令或带简单参数的程序名，不能免除 DSH 授权 |
| `maxMonitorsPerSession`、`maxRuntimeMs` | 3、1800000 | 每个会话的监控作业数和单个作业的时限，单位毫秒 |
| `batchMaxLines`、`batchMaxBytes`、`flushIntervalMs` | 50、16384、1000 | 满足任一条件即提交一批。沿用上游批处理器的字符串长度计数 |
| `ringMaxLines`、`lineMaxBytes`、`patternMaxLength` | 1000、8192、512 | 每类保留行数、单行字节上限和匹配式长度上限 |

`monitor_start` 接收 command、label、mode 和 match_pattern，返回原生作业 ID。默认 idle 在空闲时投递，live_safe 在允许时可在运行中的步骤之间投递。只推送匹配内容，按外部进程的不可信输出标记。原生作业记录仍可能显示命令，请勿在命令中写入密钥。可用 `monitor_list` 查看状态，`monitor_output` 按 stream、since_sequence、limit 查阅，`monitor_stop` 停止。切换角色、重新挂载配置或关闭 OMO 会清理当前监控。原生作业历史仍由 DSH 管理。

### 在 DSH 团队中使用 OmO

在启用 OMO 的主会话中输入 `team mode` 并说明任务，或使用 DSH 已开启的团队模式。举例可输入「team mode 用 quick 分类检查修改，用 Atlas 复核测试结果，完成后关闭这次团队」。成员及其任务仍在原有子会话和共享任务看板中显示。

要让可用的主角色随时调用团队工具，可在 DSH 的 `dsh-omo` 配置中启用 `teamMode.enabled`，默认关闭。下例定义一个可通过 `team_create({teamName:"reviews"})` 使用的团队。

```yaml
- id: dsh-omo
  config:
    teamMode:
      enabled: true
      teams:
        - name: reviews
          scope: user
          members:
            - name: verify
              category: quick
              prompt: 运行相关测试并列出失败的用例和对应文件。
            - name: review
              subagentType: atlas
              prompt: 核对测试结果与交付清单，向主会话报告差异。
```

- 也可用 `inline_spec` 传入团队名和成员列表，每个成员显式指定 `category` 或 `subagent_type`。团队复用当前主会话。只读角色走普通委派，例如 `@oracle`。Hephaestus 担任成员需要明确允许 `teammate`，并满足原有模型限制。
- `team_list` 列出 DSH 配置中声明的团队及当前根会话的活动团队。`team_status` 对照原生会话、任务、容量和审批状态。共享任务使用 `team_task_*`，消息使用 `send_message`。没有额外看板或消息存储目录。
- 主会话通过 `team_shutdown_request` 请求关闭，目标成员或主会话可用 `team_approve_shutdown`、`team_reject_shutdown` 审批。`team_delete` 保留 DSH 任务历史。指定 `force` 会停止本次团队中仍运行的成员。用户预先开启的 DSH 团队模式保持原状。
- `maxMembers` 默认 8，含主会话。并发和深度仍取 DSH。创建过程按 `maxWallClockMinutes` 检查超时，默认 120 分钟。`messagePayloadMaxBytes` 默认 32768，`recipientUnreadMaxBytes` 默认 262144，按 UTF-8 消息和当前原生收件箱快照检查。与固定提交一致，`maxMessagesPerRun`、`maxMemberTurns` 记录在团队的 `bounds` 中，未强制截断 DSH 会话。
- 只接受 DSH 能执行的成员设置。带独立工作树、权限覆盖或 tmux 后端的定义会被拒绝。关闭审批和角色关联由 DSH 的 storageDomain 持久化。

### 原生共享任务和规划

在 DSH 的 `dsh-omo` 配置里设置 `taskSystem: true` 可在执行角色下开启原生共享任务。默认关闭。任务的创建、查询、过滤、依赖、领取和完成直接使用 `team_task_*`。原生 `todo_write` 保持可用。任务 ID、版本检查和并发冲突由 DSH 管理。

- `team_task_create` 可填写 `active_form`、`parent_id`、`repo_url`、`metadata` 和 `blocks`。省略描述时使用任务标题。所属会话 ID 由宿主提供。
- `team_task_get` 读取真实任务和它的附加信息。附加字段存储在 DSH 的插件数据域，按根会话和任务 ID 隔离。成员需有同一看板的访问权限。关闭 OMO 仍能在原生看板上使用任务。
- `team_task_list` 默认只显示活动任务及未完成的阻塞项。使用 `status: completed` 单独查看已完成任务。过滤后再计算页码和下一页游标。
- `team_task_update` 仍要求最新 `expected_revision`。用 `edit` 合并元数据，值为 `null` 的键将删除。`add_blocks` 追加声明当前工作会影响哪些任务。实际执行顺序由依赖方的 `blocked_by` 决定。在依赖方调用 `set_dependencies` 时用 `add_blocked_by` 追加前置任务，或用原生 `blocked_by` 整体替换。两者只能选一项。

更新附加字段前，DSH 先校验权限和任务版本。宿主任务日志和附加字段分别写入。若保存附加字段时中断，先用 `team_task_get` 检查任务和最新版本，避免重复创建。使用 `npm run test:board` 复测冷恢复、同 ID 隔离、分页、成员权限和删除。

使用 `@plan 写一份拆分方案` 或 `/omo-wake plan 写一份拆分方案` 把规划交给绑定 Prometheus 的原生子会话。它会附加上游规划要求。主角色 Prometheus 仍可单独选择。已有同名自定义角色时由该角色接收任务。以下三个设置均默认为 true。

- `planning.enabled` 控制 Prometheus 的可用性。
- `planning.replacePlan` 控制内置的 plan 委派入口。
- `planning.tdd` 控制委派和续接时是否追加测试驱动规划要求。

Sisyphus 沿用用户选择的角色。旧版 `no-sisyphus-gpt` 选项不再影响路由。插件不会根据型号另选主角色或给 Sisyphus 补填推理等级。显式配置的模型、推理等级、权限和回退策略继续生效。Hephaestus 默认支持 DSH 已有模型，显式设置的 `allowNonGptModel: false` 限制仍有效。

### 注释检查

设置 `commentChecker.enabled: true` 后可选用 [上游 0.8.0 发行包](https://github.com/code-yeongyu/go-claude-code-comment-checker/releases/tag/v0.8.0)。Windows x64 使用 `comment-checker.exe`，macOS 和 Linux 的 x64、arm64 使用 `comment-checker`，并需具备执行权限。把解压目录加入启动 DSH 的 PATH 后重启。插件经 DSH subprocess 服务发现并核对固定版文件摘要。缺少依赖或版本不符时跳过检查。不会下载、修改旧版安装目录或单独启动后台服务。编辑成功后按上游 new_string 增量规则检查，只有 content 的写入不会触发。普通编辑按会话在 30 秒内去重。可用 commentChecker.customPrompt 配置含 {{comments}} 的自定义模板，设置 commentChecker.enabled 为 false 或停用 comment-checker 钩子即可关闭。

### 可选的 OpenClaw 事件通知

默认关闭。只在需要时，使用 DSH 配置层声明可信的目标和要触发的事件。启用会把事件名、时间、会话 ID、项目名称和路径及填写的指令发给指定目标，不会附加聊天内容。下面的示例保留关闭状态。

```yaml
- id: dsh-omo
  config:
    openClaw:
      enabled: false
      gateways:
        local:
          type: http
          url: http://127.0.0.1:8765/events
          method: POST
          timeout: 10000
      hooks:
        session-start:
          gateway: local
          instruction: "{{projectName}} 的会话 {{sessionId}} 已创建"
        stop:
          gateway: local
          instruction: "{{projectName}} 的会话 {{sessionId}} 已空闲"
```

`session.created`、`session.idle` 分别优先于 `session-start`、`stop`。HTTP 支持 POST、PUT、PATCH 及 `headers`。仅允许 HTTPS 与本机回环 HTTP，不跟随重定向。配置能在宿主设置中读取，避免在请求头、地址或命令中写入凭据。

`type: command` 的目标以 `command` 数组指定程序和参数。程序名必须固定，参数支持与指令相同的变量和 `{{instruction}}`。命令交给当前智能体的 DSH 原生 pwsh 或 bash，服从角色限制和宿主审批。会话创建的命令在首次执行前触发。超时单位为毫秒，HTTP 默认 10000，命令默认 5000。Windows 冷启动较慢时可显式设为 30000。尚未对接永久删除事件、聊天平台回信或独立守护进程。

## 按路径加载规则与行锚点编辑

已有的 AGENTS.md 和 CLAUDE.md 由 DSH 负责。OMO 会在本地文件操作成功后，按最近的项目根目录查找工作区内的 `.cursor/rules`、`.claude/rules`、`.github/instructions/*.instructions.md` 和 `.github/copilot-instructions.md`。支持 globs、paths、applyTo、alwaysApply 和排除模式。相同内容在同一会话去重。用 `disabledHooks: [rules-injector]` 可关闭。仅在角色有读权限时执行，单份规则文件最大 256 KiB，每次最多补充约 12000 字符。旧 OmO 用户和项目配置目录均不加载。

原生配置中的 `hashlineEdit: true` 为可选开关，默认关闭。启用后，先用 DSH 的 read 在同一窗口中读取要修改的完整行，再给 edit 传入 file_path 和 edits。例如读取结果为 `2#BB|second` 时，可使用以下参数。

```json
{"file_path":"sample.txt","edits":[{"op":"replace","pos":"2#BB","lines":["new"]}]}
```

支持 replace、append、prepend 及同一快照的批量操作。多行替换使用 end 指定末行。删除整行使用空数组。每次修改后重新读取文件。只处理未截断的本地文本，最多缓存最近 16 个路径的读取窗口。锚点在记录和审批之前转成原生替换参数，沿用 DSH 的审批、版本检查、差异展示和权限策略。直接使用 old_string 和 new_string 仍然有效。新建文件使用原生 write，移动或删除文件使用 DSH 已有的文件工具。可用 `disabledHooks: [hashline-read-enhancer]` 停用锚点。

运行 `npm run test:hashline`、`npm run test:rules` 和 `npm run test:metadata` 可分别复核文件编辑、项目规则和工具结果中的原生子会话关联。这些测试使用独立的临时配置。原生计划的进程重启与任务接续由 `npm run test:plan-goal` 验证。
