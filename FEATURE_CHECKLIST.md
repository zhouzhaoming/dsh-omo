# dsh-omo 功能验收清单

## 0.8.31 文件交付与核验

- [x] [文件交付测试](tests/file-delivery.test.mjs)覆盖文件版本、权限、首次保存统计与交付范围。
- [x] [取证测试](tests/coordination-evidence.test.mjs)覆盖统计范围和工作流配置核验。

## 0.8.29 至 0.8.30 本地协作与核查

- [x] [取证测试](tests/coordination-evidence.test.mjs)逐项覆盖权限、结果变更、取消、重复查询、统计口径、异常计数与配置证据。
- [x] 单次列举分别返回文件、目录和其他条目。分组按页统计文件数、命中目录数和未核实项。两个真实目录已做独立枚举核对。
- [x] [DSH 桌面记录](docs/desktop-coordination-0.8.30.md)记录简单查询直答、复杂任务并行、空结果在原子会话补交和复核发现的问题。
- [x] 0.8.30 在本机通过类型检查、构建、435 项单测、79 项历史校验及 21 项打包检查。
- [ ] 当前包在 macOS 和 Linux 的原生 DSH 桌面验证尚无本次运行记录。

## 0.8.25 至 0.8.28 本地协作与交付

- [x] [本地测试](tests/file-delivery.test.mjs)覆盖复合调研、续接本人、跨代理授权、目标核对、同条件拒绝及分段用量。
- [x] [目录测试](tests/delegation.test.mjs)覆盖离线、主代理独立工作及规划提示约束。
- [x] [DSH 桌面实测及验收表](docs/desktop-coordination-0.8.28.md)覆盖 GitHub 原题 4 次、20 道业务题、16 次复测及 2 次原会话追问。[逐次统计](docs/desktop-coordination-0.8.28.json)另列 0.8.24 历史同题。
- [x] 0.8.26、0.8.27、0.8.28 的桌面报告均经 DSH 单次审批写入，分别与工作区原件核对 SHA-256。
- [ ] Node 版本边界、隐藏目录与业务影响推断仍需独立核验。尚未在 0.8.28 同一版本重复整套 20 题。

## 0.8.24 多智能体协作

- [x] [桌面验收记录](docs/desktop-collaboration-0.8.24.md)中，本版六项定向回归通过。最近一次完整的 20 题回归使用 0.8.21。
- [ ] 全套成本目标仍未达到。切回原 GLM 线路后，额外的第 32 题在首条回复前断流。

## 0.8.15 主智能体回归

- [x] 关闭自动模式，Sisyphus、Hephaestus、Prometheus、Atlas 各 50 组通过。见[逐项清单和复现方法](docs/primary-agent-audit-0.8.15.md)及[逐组记录](docs/primary-agent-results-0.8.15.json)。
- [x] 验证两套看板工具名称的映射、规划只读、等待审批时的权限和审批后恢复。对照用例从 19/40 提升到 40/40。
- [x] 共核对 200 个主会话、65 个直接子会话和 20 次原生审批。使用可重复的回环模型，未评估线上模型的自主分工正确率。
- [x] 371 项项目单测、79 项历史记录断言、16 套专项回归及此前可移植的 379 项上游测试通过。已校验本机安装文件并重启桌面端。
- [ ] 52 个主角色关联的上游测试文件全部直接通过。目前 1 个通过，51 个因宿主或测试依赖差异无法构建。

## 0.8.14 OpenCode 对照与 DSH 回归

- [x] 已执行 46 组注册套件和 6 组补充场景。逐组结论、复测结果及联网依赖见[对照报告](docs/opencode-test-audit-0.8.14.md)。
- [x] 322 项单测通过，包含 46 项 OmO 行为、8 项 OpenCode 核心行为、2 项异步停止和 1 项裁剪回归。另有 79 项历史记录断言通过。
- [x] 可直接运行的 31 个原版测试文件共 379 项通过。逐文件结果见[数据表](docs/opencode-test-results-0.8.14.json)。
- [ ] 全部 38 个对应的原版文件直接通过。7 个文件仍有宿主接口、测试依赖或 Windows 环境差异，保留原始失败结果。
- [x] 21 个安装文件匹配归档，桌面重启后已验证 OMO 入口和主代理选择框。

## 0.8.12 桌面实测

- [x] 检索范围提示按原生工具能力提供。主代理和 Explore 在检索超时或输出超限后都收到范围提示，未替换原生结果。
- [x] 本地构建和类型检查通过。265 项单测、79 项记录断言和 9 项原生注册场景通过。离线安装后 21 个文件与归档一致，已重启 DSH。
- [x] 启动后完成最后 15 轮真实任务。7 次工作区授权失败均没有在同一请求内再次触发相同失败，没有发起审批。
- [ ] 所有模型交付均达到要求。第 30 轮未通过，另有 28 轮部分通过。保留原始交付结果，详见[逐轮交付核验](docs/desktop-real-checks.md#逐轮交付核验)。

## 0.8.8 至 0.8.11 桌面反馈

- [x] 用桌面实际错误格式核验工作区授权失败。普通拒绝访问、审批拒绝、命令输出与工具超时不触发。0.8.8 桌面复测确认命令工具收到提示后停止在原代理内反复尝试。
- [x] 0.8.9 增加代码工具的同类错误识别。单测覆盖父子请求共享、工作区隔离、新请求和续接代理重置。
- [x] 0.8.9 构建、类型检查、262 项单测、79 项记录断言及原生 ULW、编排、搜索、12 项分析场景通过。离线安装文件与包内 21 项逐一匹配。
- [x] 0.8.10 重启桌面后复测第 18 轮。子代理的 Shell 遇到工作区授权错误，代码工具在审批前被拦截，没有重复启动沙箱。详见[桌面实测记录](docs/desktop-real-checks.md)。
- [x] 0.8.11 检索与交付核对提示覆盖有名额和无名额两种状态。264 项单测、79 项记录断言及原生 ULW 套件通过，21 个包文件和本机安装一致。

## 0.8.7 ULW 按需分工

- [x] 21 个隔离主会话与 16 个直属子会话验证了手动关键词、默认自动模式、零委派、一名代理、并行、串行、受限和恢复场景。仅汇总主模型实际派出的任务。
- [x] 28 个原生编排场景覆盖独立分工、单人补证、依赖交接、拒绝重复任务和并发上限。允许只有一个起点的任务链。
- [x] 原生 Goal 允许直接完成，委派人数不再参与完成校验。
- [x] 自动模式说明、通用指令与恢复后的 ULW 指令均改为优先考虑 DSH 原生子代理。
- [x] 完成桌面真实模型 50 轮逐项验收，21 轮通过、28 轮部分通过、1 轮未通过。详见[任务实测与修复记录](docs/desktop-real-checks.md)。6 次中断重测及模拟会话不重复计数。

下文保留历史版本的测试结果，当前行为以上述说明为准。

## 0.8.4 十个场景的回归

Windows 本地版通过类型检查、261 项单测、79 项会话记录断言和 21 个包文件的逐项校验。隔离编排套件 27 项通过。并发纠正用例在容量 6 下实测 4 个子会话重叠。桌面配置已从 0.8.3 离线更新至 0.8.4，校验过全部 21 个文件，其他依赖和两份配置的摘要一致。

复测原始十题及对照、重复运行共 14 份本地记录，复用当时的用户输入与工具参数。回放可以判断路由、约束、重复任务和引用，不能衡量新版本真实模型的成功率或耗时。隔离测试使用本地模拟模型和实际 DSH 工具、会话及权限。

| 场景 | 检查项 | 验证依据 |
| --- | --- | --- |
| 01 本地调用链 | [x] 点名 Explore 时只启动所选角色 | [OWNER](tests/check-wave.mjs) 核对自动模式的原生会话数和角色 |
| 02 单项公开查询 | [x] 排除“无需读取本地项目”的否定项 | [请求分类](tests/orchestration.test.mjs) 和两份输入回放 |
| 03 变更通知 | [x] 单作者汇总、写入及回读 | [Writing](tests/native-smoke.ps1) 覆盖新文件、已有目标和作者续接 |
| 04 独立对账 | [x] 派发前指出顶层与 parallel 的重复任务 | [批次校验](src/host/assignments.ts) 和 DUP 子会话记录 |
| 05 离线 Word 与 Excel | [x] 按资料类型取证、限制临时文件读取、只读防写 | [原生转换](tests/check-analysis.mjs) 核对正文、工作表和原件哈希，OFFICE 检查越界脚本 |
| 06 受限字数调查 | [x] 15 条旧命令中两次计入测量，其余 13 次命中重复保护 | [LENGTH](tests/check-wave.mjs) 核对下一轮恢复，单独验证构建和文件统计 |
| 07 本地依赖与公开数据 | [x] 引导先查本地版本，再据缺口查线上 | [路由检查](tests/orchestration.test.mjs) 覆盖回执提醒、直接查询和离线限制 |
| 08 并行修改 | [x] 兄弟任务互斥写，统一验收 | [分工检查](tests/orchestration.test.mjs) 验证写入范围、并行期阻止命令、结束后放行 |
| 09 多源汇总 | [x] 拦截首轮单派，并发纠正为四名 Explore | [PARTITION 与 SHARE](tests/check-wave.mjs) 分别核对并发及四份定向交接 |
| 10 合同修订 | [x] 续接时校验版本和授权范围 | [REVISION](tests/check-wave.mjs) 和[交接断言](tests/handoffs.test.mjs) 检查旧版拒绝及新版交接 |

## 0.8.3 主代理指定成果交接

本地 Windows 构建。253 项单元测试、79 项脱敏记录回归和 44 个 DSH 隔离场景通过。隔离用例使用 DSH 0.3.0-rc.5 和本地模拟模型。本文中的引用数、传递字符数和通知延时不代表真实模型的效果、费用或典型耗时。复测步骤见[开发指南](docs/development.md)。

| 验收 | 功能 | 核对方法 |
| --- | --- | --- |
| [x] | 主代理按任务选择整份结果、分节条目与多个来源 | [定向交接测试](tests/handoffs.test.mjs) 验证四份长材料只转交指定节 |
| [x] | Writing 直接接收四路资料并保留来源 | [SHARE](tests/check-wave.mjs) 核对 DSH 子会话、四个完整网址和落盘报告，排除未选节与推理块 |
| [x] | 代码契约更新后拒绝旧依据，允许原负责人继续 | [REVISION](tests/check-wave.mjs) 两个子会话各运行两次，旧版验证结果被拒，新版契约送达原会话 |
| [x] | 数据对账按分区独立委派，同范围重复请求被拒 | [定向交接测试](tests/handoffs.test.mjs) 两个分区使用相同检查指令，分别核对条目 |
| [x] | 下游结果按修订失效，互不依赖的成果保留 | [定向交接测试](tests/handoffs.test.mjs) 检查排队中的旧引用、两级依赖和循环 |
| [x] | 必要项失效拦截，可选项缺失明确告知 | [定向交接测试](tests/handoffs.test.mjs) 同时核对未知、过期、跨请求、权限变化和伪造编号 |
| [x] | 单条或合计超限均不截断，表格和代码块保留 | [定向交接测试](tests/handoffs.test.mjs) 核对 24,000 字符上限和原文拼回一致性 |
| [x] | 已识别的凭据、拒绝、失败、部分交付和进度文本无共享编号 | [定向交接测试](tests/handoffs.test.mjs) 与[质量判定](tests/quality.test.mjs) |
| [x] | 受限接收者不能用已识别的联网工具或向同级成员转发 | [定向交接测试](tests/handoffs.test.mjs) 保留本地读取和向主代理报告 |
| [x] | Markdown 检查原始链接与内部编号，修订后重新检查 | [定向交接测试](tests/handoffs.test.mjs) 核对缺失、部分保留、完整保留与编辑后的结果 |
| [x] | 续接按本次运行及输入消息核对，避免迟到或重复结算 | [续接测试](tests/resume-watch.test.mjs) 覆盖先结束后回执、重复通知、取消、超时清理和激活更替 |
| [x] | 模拟结束回调丢失时用新通知和原生状态补核 | [续接测试](tests/resume-watch.test.mjs) 和隔离故障注入。临时包在 SINGLE、BOTH 跳过结束回调，三次从子会话结束至父工具回报为 312–324 ms，公开正文各一次 |
| [x] | 交接计数不含来源正文或地址 | [定向交接测试](tests/handoffs.test.mjs)，用 `/omo stats` 查看引用、体积、缺项和失效 |
| [x] | 原生并发上限、同批依赖、关闭 OMO、修订及跨批交接 | [23 个编排场景](tests/check-wave.mjs) |
| [x] | 单人、离线、保留已有文件、禁用分类与自定义角色 | [12 个写作场景](tests/native-smoke.ps1) 中的 WritingOnly 组 |
| [x] | Goal 状态、扩展会话工具、原生工具和作用域过滤 | [9 个注册场景](tests/check-registry.mjs) |
| [x] | 桌面配置安装校验 | 从 0.8.2 升级到 0.8.3，逐一核对 21 个包内文件，其他依赖声明及两份 Cordis 配置保持不变。没有强制重启运行中的客户端 |
| [ ] | 真实模型选材正确率、总 Token 和实际耗时收益 | 需固定工作量和模型配对实测。保留主模型的完整结果 |
| [ ] | macOS 和 Linux 本次安装包实机回归 | 本地仅验证 Windows |

## 0.8.2 成果交接、增量汇总与检索

0.8.2 安装包在 Windows 上通过类型检查、构建、240 项自动化测试、21 个 DSH 隔离编排场景和 9 个工具注册与目标管理场景。编排测试使用本地模拟模型，复用真实 DSH 会话、子代理、通知和上下文裁剪。历史样本仅在本机只读回放，仓库中保留脱敏测试用例。

### 交接与补交

- [x] 成稿后只收到成功作业通知和确认语时，复用本次委派的公开正文。原样本从 148 字符的确认语恢复到 5,283 字符的正文。
- [x] 更正、撤回、失败、携带新数据的通知和有工具调用的候选文本不会触发旧稿恢复。
- [x] 仅承诺提交的 23 字符回复判为缺交。版本、路径、限定范围的零命中和明确受阻按实际内容处理。
- [x] 原只读会话最多自动补交一次。前台慢任务仍在执行时，缺交分支可先完成补交。未交付成功时保留缺口。
- [x] 前台回报、原生通知按子会话匹配，双路补交不重复转发。不同请求、权限拒绝和失效引用不能复用原稿。
- [x] 取消、失败和写入任务不自动重做。真实故障样本中一次传输重试、五次空响应重试均计入宿主重试，最终失败未触发 OMO 补交。

### 检索与并发

- [x] 四来源 ULW 场景在主模型未主动拆分时分别派出四个 Explore，峰值并发 4。追加来源时两路独立取材和核查，峰值并发 2。
- [x] 并发受 DSH 名额限制。五项任务在上限 2 时峰值为 2。关闭 OMO 后测试任务没有 OMO 委派。
- [x] DSH 原生工具、扩展会话工具的注册与过滤、Goal 生命周期和关闭 OMO 的对照场景通过。扩展会话工具仍需显式启用。
- [x] 追加本地材料时只继承同会话、工作区和角色的有限引用及时间基准。原文、权限和其它工作区的引用不继承。
- [x] 活动查询纳入早先创建的会话，排除当前任务和独立子会话。空页继续翻页，112 条候选完整遍历。读取前校验工作区，拒绝越界或归属变化。
- [x] 按日期和事件序号定位正文，保留默认创建日期查询行为。对照原始事件核实了安装日期、跨日验收时间和文档实际位置。
- [x] 同一工具结果内的重复受限语言诊断按完整错误块合并。保留正常输出、不同位置和计数。五段历史输出从 234,233 字符缩到 14,899 字符，减少 93.64%。
- [x] 长 JSON 行保留文件、行号和命中附近片段。重复查询可看全文。隔离 DSH 中确认保留原始事件并生成缩短的上下文，未覆盖原始工具记录。
- [x] 两次相同查询受限且无输出或超时后，拦截原样重试。改变范围、明确要求完整输出和写入角色不会沿用该限制。
- [x] `/omo stats` 区分首次交付、成果复用、宿主重试、分支用量和续接用量，重叠等待时间只算一次。缺失用量保留“未上报”。
- [ ] 同一主子模型、推理等级、权限和并发条件下的线上配对测试尚未执行。输入 Token 中位数降低 40%、耗时中位数降低 25% 仍为试验目标。

复核入口包括[交接测试](tests/handoff.test.mjs)、[诊断和统计测试](tests/diagnostics.test.mjs)、[活动查询与增量测试](tests/evidence.test.mjs)、[原生编排断言](tests/check-wave.mjs)和[配置指南](docs/configuration.md#如何读懂统计结果)。

## 0.8.1 多智能体编排优化

验收使用 Windows 上的 DSH 隔离配置、本地模拟模型和合成资料。[实测对照与验收设计](docs/orchestration-optimization.md)记录了测试口径。下列通过项与历史迁移清单分开统计。

- [x] 普通委派、ULW、后台通知能识别空承诺。正式答案缺失时原只读子会话最多补交一次，连续无结果会停下。
- [x] 双路同时补交后，主会话保留两条 DSH 原生通知，两份正文各出现一次。仅匹配同一子会话已交付的完全相同正文。
- [x] 模拟推理标记保留在子会话，主会话工具结果和通知不含该标记。有效短答、带范围的零命中、明确受阻分别处理。
- [x] 补交不开放工具，取消、失败、写入型任务不自动重放。拒绝和关闭状态保持宿主边界。
- [x] 同一请求中，相同指令、角色、技能和范围的已完成任务提示复用，文件版本变化后可重新执行。接续用原会话。
- [x] 并行任务依赖按前序编号校验，前置证据不足时阻止依赖项。五个任务在两个名额下排队，峰值为二。
- [x] Writing 分工提醒和交付回执独立。回执包含实际文件操作与回读情况。最后一次变更会使旧检查失效。
- [x] 同一版本的多条代码检查分别记录，另一条检查通过不能掩盖已失败的命令。
- [x] 同一代理近期重复的长正文按工具、参数和实际内容比对。上下文变化或内容更新后返回全文。
- [x] 已知在线渲染命令拦截和用户授权、离线优先规则通过本地单测。该功能不提供通用网络隔离。
- [x] 统计按事件序号去重，不在统计正文中记录文件路径。可用 `/omo stats` 查询本次插件加载期间最近一次请求。
- [ ] 真实模型交替运行基准，评估大型混合任务的主模型非缓存输入、交稿后耗时、全链路用量及小任务回退。
- [ ] macOS 和 Linux 原生 DSH 集成复测。

## 0.8.1 Librarian 只读分析

- [x] 直接委派给 Librarian 后，`skill`、`web_fetch` 和 `pwsh` 同时可用。子代理能加载 DSH 原生 office 技能，从 Word 中提取指定内容。
- [x] Librarian 在只读沙箱中运行 Python 读取样本，写入源文件、提权和后台命令均被拒绝，主会话保留工作区写权限。

## 0.8.1 文档分析

在 Windows 11、DSH 0.3.0-rc.5 的隔离配置中验证。模型请求由本地模拟服务生成，文档转换、附件、沙箱和子会话均使用实际的 DSH 服务。见[文档分析验收脚本](tests/check-analysis.mjs)和[视觉委派验收脚本](tests/check-visual.mjs)。

- [x] Explore 加载原生 office 技能，纯文本模型读到 Word 第二页的标记。
- [x] Explore 提取 Excel 指定工作表，结果未混入另一工作表的数据。
- [x] Explore 渲染 PDF，直接委派的 Multimodal-Looker 加载技能并渲染 Word 指定页。
- [x] `look_at` 自动加载 office，把选定的 Word 页和 Excel 区域交给对应的视觉子会话，附件路径不重复读取。
- [x] Explore 在只读沙箱中运行 Python，写源文件、提权和后台命令均被拒绝，主会话权限与三个测试源文件的校验值不变。
- [x] Oracle 保持原只读范围。外部目录、禁用工具、文档重算和额外转换格式的限制生效。

## 0.8.0 智能编排 V2

以下逐项对应 V2 方案。在 Windows 11、DSH 0.3.0-rc.5 上用隔离配置验证。勾选表示列出的用例已通过，模拟模型用于稳定复现工具调用。真实模型表现见[对照记录](docs/delivery-results.md)。

- [x] **短任务**　5 次短问答均只有 1 个主模型步骤，没有子会话或工具调用。小稿在确认体量和字数要求后本地完成。简单问题不自动建 Goal。
- [x] **三稿 V2**　长稿 5 次均由同一 Writing 子会话读三份原稿、成稿并回读。主模型没有重读原稿。[写作回归](tests/check-smoke.mjs)还验证了已存在的 V2.md 即使先读后写也不会被自动整理流程覆盖。
- [x] **大目录**　真实模型处理 80 个合成文件，包含 75 份名称相近的资料、重复稿、作废稿和损坏附件。核对了参数、原始文件名、版本冲突和不可解析项。[可复现输入](tests/benchmark/delivery.mjs)
- [x] **混合调研**　[原生并行测试](tests/check-wave.mjs)中 Explore 和 Librarian 有实际执行重叠。真实模型查本地依赖和 npm registry 的 5 份结果均命中版本、字节数和链接。禁网用例拒绝联网角色及已识别的联网工具。
- [x] **局部缺陷**　5 次分页修复结果均通过独立边界测试。将各自新增的回归测试放回旧实现均出现断言失败，改回修复版均通过。
- [x] **前后端并行**　模拟模型经 DSH 启动 3 个同时运行的子会话，各写一个真实模块。前端、服务端、独立契约测试完成后一起运行，覆盖正常、空数据、无权限、失败与重试。
- [x] **共享资源**　[范围测试](tests/orchestration.test.mjs)验证父目录、别名、补丁移动、相同端口、在途写入、空范围和取消。原生子会话越界写失败后能写入获准文件。
- [x] **中断续接**　核对启动失败释放、过期结束事件、重复通知、请求切换和原会话续接。只读结果缺失时在同一子会话做一次恢复。已结束的旧请求不会计入新请求。
- [x] **独立验收**　缺少落盘记录、无效回执、未闭合代码围栏、测试失败及验证期间再次修改分别处理。提醒只触发一次，不能把旧版本检查结果沿用到新版本。
- [x] **角色与模式**　验证显式指派、自定义同名角色、停用分类、分类模型与推理等级。ULW 21 个主会话和 26 个直属子会话覆盖了角色、拒绝与最低分工。并行测试中 5 项工作在宿主上限 2 下峰值为 2。
- [x] **原生边界**　验证计划限制、关闭 OMO、Goal 关闭与手动路径。保留 DSH 原生任务管理、审批和模型。桌面安装前后配置文件哈希相同。
- [x] **真实模型**　普通模式的短答、小稿、大稿、局部缺陷和本地加联网核对均按版本各 5 次。另测 GPT 主模型、ULW、关闭 OMO 以及大目录，逐类列出用量和等待时间。

### 仍待验证

- [ ] 在真实业务项目中验证复杂前后端契约变更、重启恢复和外部进程并写。插件内存中的范围协调不提供跨进程排他保证。
- [ ] 完成 GPT、ULW、关闭 OMO 和大目录各至少 5 次的交替配对，控制冷热缓存、排队和网络波动。当前样本不能证明这些组合稳定提速或减少账单。
- [ ] 对引用是否支持结论、任意脚本产生的网络和文件副作用做独立审计。现有检查仅覆盖已列明的工具、文件和场景。

## 0.7.28 Writing 分类与快捷写作

使用 DSH 0.3.0-rc.5 隔离配置和本地模拟模型。覆盖调用链和提示词，不代表真实模型的委派率或 Token 节省比例。

| 验收项 | 结果 | 验证依据 |
| --- | --- | --- |
| 输入框快捷入口 | ✅ | [界面测试](tests/ui-writing.py) 在 @ 菜单点选 Writing，保持 Sisyphus 主角色，只写一次 guide.md。 |
| 分类模型和提示词 | ✅ | [会话测试](tests/check-smoke.mjs) 检查模型、推理等级、模板变量、正文与简短回执。 |
| 多阶段报告 | ✅ | 模拟模型先委派 Librarian，再把核实的材料交给 Writing。工作区生成报告，父会话未包含报告正文标记。 |
| 禁用和名称冲突 | ✅ | 停用分类后不启动写作子代理，已有同名 writer 使用用户自己的绑定。 |
| 会话材料与长度 | ✅ | [上下文测试](tests/writing.test.mjs) 验证按需附加可见文字和数量限制，排除工具日志、推理和系统提示。 |
| 自动委派与 ULW | ✅ | [委派测试](tests/delegation.test.mjs) 验证分阶段提示、短答例外和禁用分类后的提示。 |

## 0.7.26 发布验收

本版汇总 0.7.19 至 0.7.25 的功能改动。以下记录使用正式打包文件、Windows 11、DSH 0.3.0-rc.5、隔离配置和本地模拟模型。

| 验收项 | 结果 | 验证依据 |
| --- | --- | --- |
| 构建和回归 | ✅ | TypeScript 检查、191 项单元测试、79 项历史记录校验通过。 |
| Goal 开关 | ✅ | `test:goal-switch` 验证默认开启、关闭后手动创建并完成目标、关闭 OMO 恢复原生工具和重新开启。 |
| 目标策略 | ✅ | `test:goals` 验证 7 个原生场景、6 个直属子会话，覆盖简单请求、ULW、明确拒绝、手动管理和停用。 |
| 委派提醒 | ✅ | `test:reminders` 验证侧栏排查、连续搜索、禁用提醒三个场景。 |
| 安装包和许可 | ✅ | `test:package` 校验 21 个文件，包括 SUL-1.0 正文、上游原件和第三方许可。原生测试完成安装、移除及重新安装。 |

## 0.7.25 自动创建 Goal

在 DSH 0.3.0-rc.5 隔离环境执行[开关界面测试](tests/ui-plan-goal.py)和[原生会话测试](tests/check-smoke.mjs)，使用本地模拟模型。

| 验收项 | 结果 | 验证依据 |
| --- | --- | --- |
| 默认开启 | ✅ | 新配置默认勾选，模型能调用 create_goal，ULW 命中后只创建一次目标。 |
| 关闭后仅可手动创建 | ✅ | 界面保存后，主代理和 ULW 子代理均无 create_goal。ULW 并行分工正常，未发生目标创建事件。 |
| 手动创建与完成 | ✅ | 关闭开关后通过 /goal 创建，模型可用 get_goal 和 update_goal 完成该目标。 |
| 关闭 OMO | ✅ | 保持开关关闭，切换到 OMO 关闭模式。DSH 恢复原生 create_goal 工具且未注入 OMO 创建策略。 |
| 重新开启 | ✅ | 再次进入设置确认已保存关闭值，打开后主代理恢复 create_goal。 |

## 0.7.24 通用模型提示词

本次仅合并模型专属指令。下文早期迁移记录保留当时的验收结果。当前行为以此表和[配置指南](docs/configuration.md)为准。

| 验收项 | 结果 | 验证依据 |
| --- | --- | --- |
| 共享基础指令 | ✅ | [9 个模型标识与 11 个内置角色交叉测试](tests/universal.test.mjs)。排除引用标识、模型与环境数据后，同一角色的指令逐字相同。 |
| 尽量保持原文 | ✅ | 对比改动前中英文默认预览，去除基础段后 10 个角色逐字相同，Sisyphus 仅去除标题中的模型限定。运行时移除了仅针对非 Claude 模型强制指定通用分类的段落。三个原本独立的检索和多模态角色没有新增基础段。 |
| 分类原文和帮助 | ✅ | 8 个分类原有通用正文和中文译文逐字不变。预览、恢复与委派使用相同版本。见[设置测试](tests/settings.test.mjs)。 |
| 旧版及手改模板 | ✅ | 对 8 个带基础段的旧模板逐一验证。匹配完整旧基础段时预览和执行按需更新，用户修改的基础段和角色正文保留。没有批量改写配置。见[模板测试](tests/prompt-template.test.mjs)。 |
| 模型绑定和推理等级 | ✅ | [原生工作流](tests/check-workflow.mjs) 24 个用例通过。旧 GPT 型号保留 Sisyphus，已选等级保持，未选等级交给宿主。 |
| ULW 和组合关键词 | ✅ | 普通 ULW、Hyperplan 组合与续接统一。[原生 ULW](tests/check-ulw.mjs) 覆盖 21 个主会话和 26 个直接子会话，包括权限、容量和可用代理不足时的预期阻断。 |
| 子代理并发限制 | ✅ | [10 个并行用例](tests/check-wave.mjs)通过。4 个独立任务峰值为 4，宿主限制为 2 时 5 个任务峰值为 2。 |

原生测试使用 DSH 0.3.0-rc.5、独立配置和本地模拟模型。结果验证插件的指令生成、路由与执行控制，不代表在线模型的答案质量或速度。

## 0.7.23 原生 Goal 创建策略

在 DSH 0.3.0-rc.5 隔离环境使用本地模拟模型。详见[策略测试](tests/goal-policy.test.mjs)和[原生会话断言](tests/check-smoke.mjs)。

| 验收项 | 结果 | 依据 |
| --- | --- | --- |
| 普通问答与跨轮任务 | ✅ | 主代理提示词区分直接回答与持续工作，普通问答测试没有产生目标。 |
| 明确要求创建 | ✅ | 主代理使用原生 create_goal、get_goal、update_goal，目标仅创建一次并完成。 |
| ULW 多阶段执行 | ✅ | 先并行委派两个子代理，再创建、读取和完成一个目标。子代理不注入建目标策略。 |
| 明确拒绝创建 | ✅ | 开启关键词建目标后仍可拒绝。并行分工正常，模拟模型强行调用 create_goal 被拦截，目标事件为零。 |
| 复用已有目标 | ✅ | 关键词创建后只读取并更新原生目标，没有二次创建。 |
| 禁用目标工具 | ✅ | 不暴露 create_goal，也不注入创建策略。 |
| 关闭 OMO | ✅ | 不注入 OMO 创建策略。 |

## 0.7.20 委派与技能提醒

| 验收项 | 结果 | 依据 |
| --- | --- | --- |
| 侧边栏排查场景 | ✅ | [DSH 会话测试](tests/check-smoke.mjs) 先加载原生技能和 OMO 技能，再读取四次。第三次读取后只出现一条「OMO · 委派与技能提醒」。 |
| 技能匹配与复用 | ✅ | [提醒单元测试](tests/reminders.test.mjs) 验证跳过已加载技能、别名与不可用技能，不再用列表首项或固定分类举例。 |
| 按工具建议分工 | ✅ | 本地检索、公开资料、离线请求分别验证。简单工作可直接完成，提醒不发起委派。 |
| 提醒范围与开关 | ✅ | 会话内保留次数上限，换请求清除旧线索。已委派、停用角色和关闭提醒分别验证。 |

## 0.7.19 委派验收

对照上游 OmO 5.1.164。测试位置为 [委派单元测试](tests/delegation.test.mjs) 和 [DSH 批量委派测试](tests/check-wave.mjs)。

| 验收项 | 结果 | 依据 |
| --- | --- | --- |
| 内置辅助角色完整说明 | ✅ | 七个角色使用原版工厂描述，工具保留全文，用户自定义描述优先。 |
| 动态触发条件 | ✅ | 主提示词包含上游 Librarian 触发条件，工具目录排除停用和仅主角色。 |
| 委派决策表 | ✅ | 核验原版先检查专业角色、再考虑分类的顺序及动态委派表。 |
| 分类适用范围 | ✅ | 工具包含启用分类的说明和上游调用方提示。Junior 不可用时不提供分类。 |
| task 工具语义 | ✅ | 原生 subagent 说明覆盖角色、分类、技能、后台与会话续接。ULW 并行数组使用相同的角色与分类列表。 |
| 模型差异 | ✅ | 测试 GPT、GLM 和 Claude 的提示词构造分支。区分实施任务的分解要求和调研取证。 |
| 角色与分类模型 | ✅ | 角色与分类沿用各自绑定，分类会话在 DSH 显示分类名称。 |
| 真实分工与回归 | ✅ | 普通 Sisyphus 实测并行启动三个 Librarian。隔离 DSH 的十项 ULW 场景覆盖混合委派、并发上限、补充、去重和关闭。 |

## 0.7.18 DSH 兼容范围

| 验收 | 项目 | 结果与依据 |
| --- | --- | --- |
| ✅ | 最低版本 | `engines.dsh`、四项 DSH 运行时依赖、锁文件和测试插件统一为 `>=0.3.0-rc.4`。`test:package` 检查声明一致性。 |
| ✅ | 版本边界 | 使用 DSH 内置 semver 和宿主的 `includePrerelease` 选项。0.2.9 和 0.3.0-rc.3 被拒绝，0.3.0-rc.4、rc.5、rc.10、0.3.0、0.3.1-rc.1、0.4.0 和 1.0.0 通过。此项只测试版本匹配。 |
| ✅ | 实际安装 | 在 DSH 0.3.0-rc.5 的隔离配置安装新版，`test:editor` 复核了设置、删除、提示词、推理等级和配置重载。 |
| ✅ | 回归与打包 | 类型检查、174 项单元测试、79 项历史记录和 20 个安装包文件校验通过。 |

## 0.7.17 发布验收

本轮在 Windows 11、Node.js 26 和 DSH 0.3.0-rc.5 上复测，使用临时 profile、本机模拟模型与测试服务。下表只记录实测范围。此前在 rc.4 上的记录、历史全量移植清单和旧文件计划证据按原版本保留。

| 验收 | 功能 | 复核方法与结果 |
| --- | --- | --- |
| ✅ | 安装与兼容声明 | DSH 在隔离 profile 正常安装并加载。对照 rc.4 与 rc.5 的 llm、storage-domain、tools 共 34 份类型声明，内容一致。 |
| ✅ | 主智能体切换 | `test:primary` 轮换四个主角色和关闭 OMO，核对实际模型请求。 |
| ✅ | 新建和删除 | `test:editor` 复核辅助智能体及分类的弹窗、确认删除和重载。 |
| ✅ | 提示词和等级 | `test:editor` 验证双语原文、中文默认帮助、恢复及原生推理等级。 |
| ✅ | 动态变量 | `test:templates` 验证角色与分类模板、变量保存、模型切换和默认角色仅影响新会话。 |
| ✅ | 断线重连 | `test:reconnect` 验证自动重试上限、手动重试、丢失响应和切换被拒绝。 |
| ✅ | Plan 与 Goal | `test:plan-goal` 实测审批、修改、退出、模型恢复、目标交接及关闭 OMO。 |
| ✅ | Atlas 接续 | 同一套测试重启 DSH，复核原生计划和任务历史，未重复派发。 |
| ✅ | 历史 ULW 下限（已移除） | `test:ulw` 覆盖 21 个主会话、26 个直属子会话，包含权限拒绝和规划例外。 |
| ✅ | 并行分工 | `test:wave` 的 NEWS 和 ARCH 都创建 4 个子会话。SLOTS 分派 5 项任务，实测并发峰值受限为 2。 |
| ✅ | 技能注册 | `test:skills` 验证原生技能目录、模型、角色、工具和生效范围。 |
| ✅ | 预置服务 | `test:presets` 在 13 个会话验证工作区 LSP、Playwright MCP 驱动本机 Edge 访问测试页、14 份技能模板及禁用路径。 |
| ✅ | 搜索路由 | `test:search` 覆盖用户 Exa 复用、显式提供商、401 恢复、429 抑制、停用和关闭。 |
| ✅ | 精简构建 | `npm run build` 对比实际入口和上游清单。移除 21 份未使用的上游源码，保留 8 份直接复制的技能正文。 |
| ✅ | 自动回归 | `npm run check`、174 项单元测试和 79 项脱敏历史记录校验通过。历史记录校验不代表重新调用线上服务。 |
| ✅ | 分发内容 | `test:package` 核对 20 个安装包文件及内容、技能副本、入口、截图、文档链接和历史清单。 |

[使用说明](README.md) · [运行机制](docs/architecture.md) · [复测步骤](docs/development.md)

## 0.7.15 Atlas 执行 DSH 原生计划

Windows 11 和 DSH 0.3.0-rc.4。原生界面测试使用隔离的 DSH 配置和本地模拟模型，覆盖真实审批、工具调用、子会话和进程重启。下表逐项列出本次改动。旧版文件计划相关条目仅作历史记录。

| 验收 | 操作 | 结果与依据 |
|---|---|---|
| ✅ | Atlas → Prometheus → 同意执行 | 回到 Atlas 和执行模型，直接使用已批准的原生 Markdown。界面用例 `REVIEW_ATLAS`。 |
| ✅ | 批准后的首步委派 Explore | DSH 创建一个子会话，主会话收到结果，后续步骤未重复派发。界面用例 `ATLAS_WORKER`。 |
| ✅ | 从其他主角色规划 | 批准后恢复原主角色。稍后选择 Atlas 可接续本会话的计划。界面用例 `REVIEW_ROLE` 和 `LATER`。 |
| ✅ | 关闭 OMO 时用 DSH 审批，再选 Atlas | 读取同一会话的原生批准记录和正文。界面用例 `REVIEW_NATIVE` 和 `ADOPT`。 |
| ✅ | 未批准时尝试写入 | 拦截写入，测试工作区无目标文件。界面用例 `NO_PLAN`。 |
| ✅ | 要求修改、手动退出、重新进入 Plan | 无有效批准时不执行，重新规划后不回退至旧批准。界面用例 `DECLINED` 和 `SUPERSEDED`。 |
| ✅ | 取消审阅、错配调用、聊天中伪造批准、继承父会话 | 不作为授权。单元测试覆盖原生工具和嵌套工具的事件关联。 |
| ✅ | 关闭测试进程后恢复同一会话 | 正文和待办可见，重启未发起新工具调用。界面用例 `REVIEW_COLD` 和 `RESTORED`。 |
| ✅ | 上下文压缩移除正文 | 单元测试验证按原生事件序号读取原文及最近的待办，已有正文时不重复注入。 |
| ✅ | Momus 审查草稿 | 直接接收正文，子会话只读，审批权保留给用户。界面用例 `CONSULT` 和 `READONLY`。 |
| ✅ | 退出文件计划工作流 | 不注册 `/ulw-execute`，不创建 `.omo`，不再索引目录、修正计划格式、更新文件进度、保存独立评审或自动提交。 |

复验入口为 [Atlas 单元测试](tests/atlas.test.mjs)、[原生界面用例](tests/ui-plan-goal.py) 和 [启动及重启脚本](tests/native-ui-modes.ps1)。安装包 SHA-256 为 `7D6AD4AC40BFEEF2ED204D1A9E4F2D3AE5CFE468F084A94EFEA32E9F7F729308`。

## 0.7.13 原生 Plan 与 Goal 验收

本节单独记录本次变更，不计入下方上游功能统计。测试环境为 Windows 11、DSH 0.3.0-rc.4 和隔离的 Web 配置。使用本地模拟模型验证真实请求、原生工具和审批界面，不评价在线模型的规划质量。

| 验收 | 操作 | 已验证的结果 |
|---|---|---|
| ✅ | 选择 Prometheus | 进入 DSH 原生计划模式，用绑定的模型和 High 推理等级发起请求。 |
| ✅ | 输入 `/plan` 并附上任务 | 使用同一个原生审阅界面和 Prometheus 模板。 |
| ✅ | 将 Prometheus 设为默认角色 | 新会话直接进入 Plan，审批后恢复执行角色。 |
| ✅ | 要求修改 | 后续反馈仍在 Plan 内处理。 |
| ✅ | 同意执行 | DSH 下一步退出 Plan，恢复原执行模型、推理等级和主智能体。 |
| ✅ | 从 Hephaestus 规划并手动退出 | 恢复 Hephaestus，`/plan off` 不产生审批结果。 |
| ✅ | 规划中委派 Momus | 原生子会话可审查内联草稿，没有写入、编辑、Shell 或再次委派工具。 |
| ✅ | Plan 中创建 Goal | 审批前不消耗目标轮次，审批后由 DSH 续行。 |
| ✅ | 暂停、手动退出、编辑、替换、清除或重新加载目标 | 临时恢复权与原目标及版本绑定，不自动启动其他目标。该项通过状态单元测试验证。 |
| ✅ | 输入 `/goal` 并附上目标 | 执行角色收到 Goal 增强，调用原生 get_goal 和 update_goal 后停止续行，结束消息撤回目标增强。 |
| ✅ | 编辑 Goal 模板 | 中文预览、保存和恢复默认生效。请求按当次模型与角色展开变量。 |
| ✅ | 输入 `/goal ulw` | 两轮目标执行只有一次首批分工，启动 Explore 和 Metis 两个独立的原生子会话。 |
| ✅ | 规划中关闭 OMO | DSH 计划仍有效，保留原生审批工具。手动退出后可运行无 OMO 增强的原生 Goal。 |
| ✅ | 普通计划审阅 | 无需创建 `.omo/plans` 文件或运行 Atlas 命令。 |

复验入口为 [原生界面测试](tests/ui-plan-goal.py)、[模式状态测试](tests/native-modes.test.mjs) 和 [主角色切换测试](tests/ui-switch.py)。安装包 SHA-256 为 `331563517D95D493DD0FDED26A1376419BE548B191CAA3A90212B00CEEDD9650`。

## 上游功能对照（历史基线）

旧版的 `HOOK-033/034/039/040/047/054/055`、`CMD-003`、`FEATURE-012`、`CONFIG-042/247` 和 `DSH-046` 所述文件计划行为已在 0.7.15 退役或改由原生 Plan 处理。下方统计保留原验收时的口径，本版实际行为见顶部验收表。

上游 OpenCode 插件固定提交 `47bb0e9d769837029f81b6f54f094d7c3ff85bdd`（根 package.json 版本 5.1.164），DSH 本机 `0.3.0-rc.4`。
已确认 UI 和计划。按上游入口逐项核对。证据编号 V1 至 V58 见 [Windows 与 DSH 验收记录](review/NATIVE_VERIFICATION.md)，会话断言见 [脱敏记录](review/native-evidence.json)。
勾选表示该条目所列行为已有可核对的运行结果。命令、技能、完整工作流分别计数。未勾选项包括未实现、部分实现和有待实测三类。
源配置字段名仅作上游行为索引，实际配置统一使用 DSH 标准 Bundle schema、原生 Settings 与存储。旧 OmO 配置文件、目录、字段别名及迁移范围外，单独记录的兼容条目不计入验收总数。
上游源码 [固定版本](https://github.com/code-yeongyu/oh-my-openagent/tree/47bb0e9d769837029f81b6f54f094d7c3ff85bdd)。

历史基线已建立 492 条。通过 380 条。待验证 112 条。

| 类别 | 条目数 | 已通过 |
|---|---:|---:|
| 智能体 | 11 | 11 |
| 事件钩子 | 62 | 54 |
| 工具 | 38 | 36 |
| 技能 | 15 | 15 |
| 命令 | 7 | 7 |
| 分类 | 8 | 8 |
| 内置 MCP 接入 | 4 | 4 |
| 独立功能模块 | 21 | 8 |
| 配置行为 | 261 | 174 |
| 独立行为路径 | 18 | 18 |
| DSH 集成及界面 | 47 | 45 |

勾选要求

- 每项补齐实际实现文件/配置及真实 DSH 验收证据。
- 原生/内置复用经验证等效后可勾选。
- 兼容性受限保留未勾选，记录证据和处理结论。
- 不能使用代码存在代替运行验证。

## 智能体

- [x] **AGENT-001** `sisyphus`
  - 来源 [packages/omo-opencode/src/config/schema/agent-names.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-names.ts)
  - 对照 原生 + 适配，在已有 DSH preset/Agent 上管理 OmO scoped 提示词、原生 tools.restrict 和主角色选择。
  - 验收 使用该角色完成代表性任务；检查可见性、原始提示词、选模、工具权限及真实任务。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。主角色切换及模型请求见 V2。Prometheus 另见 V7 的工作区写入验证。

- [x] **AGENT-002** `hephaestus`
  - 来源 [packages/omo-opencode/src/config/schema/agent-names.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-names.ts)
  - 对照 原生 + 适配，在已有 DSH preset/Agent 上管理 OmO scoped 提示词、原生 tools.restrict 和主角色选择。
  - 验收 使用该角色完成代表性任务；检查可见性、原始提示词、选模、工具权限及真实任务。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。主角色切换及模型请求见 V2。Prometheus 另见 V7 的工作区写入验证。

- [x] **AGENT-003** `prometheus`
  - 来源 [packages/omo-opencode/src/config/schema/agent-names.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-names.ts)
  - 对照 原生 + 适配，在已有 DSH preset/Agent 上管理 OmO scoped 提示词、原生 tools.restrict 和主角色选择。
  - 验收 使用该角色完成代表性任务；检查可见性、原始提示词、选模、工具权限及真实任务。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。主角色切换及模型请求见 V2。Prometheus 另见 V7 的工作区写入验证。

- [x] **AGENT-004** `atlas`
  - 来源 [packages/omo-opencode/src/config/schema/agent-names.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-names.ts)
  - 对照 原生 + 适配，在已有 DSH preset/Agent 上管理 OmO scoped 提示词、原生 tools.restrict 和主角色选择。
  - 验收 使用该角色完成代表性任务；检查可见性、原始提示词、选模、工具权限及真实任务。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。主角色切换及模型请求见 V2。Prometheus 另见 V7 的工作区写入验证。

- [x] **AGENT-005** `oracle`
  - 来源 [packages/omo-opencode/src/config/schema/agent-names.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-names.ts)
  - 对照 原生 + 适配，原生 spawn、角色路由、限制和子会话；按需唤醒。
  - 验收 使用该角色完成代表性任务；检查可见性、原始提示词、选模、工具权限及真实任务。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V3 已核对该角色的子会话、首个系统提示词前缀、模型和工具权限，按角色 ID 查 originalRolePrefixes。

- [x] **AGENT-006** `librarian`
  - 来源 [packages/omo-opencode/src/config/schema/agent-names.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-names.ts)
  - 对照 原生 + 适配，原生 spawn、角色路由、限制和子会话；按需唤醒。
  - 验收 使用该角色完成代表性任务；检查可见性、原始提示词、选模、工具权限及真实任务。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V3 已核对该角色的子会话、首个系统提示词前缀、模型和工具权限，按角色 ID 查 originalRolePrefixes。

- [x] **AGENT-007** `explore`
  - 来源 [packages/omo-opencode/src/config/schema/agent-names.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-names.ts)
  - 对照 原生 + 适配，原生 spawn、角色路由、限制和子会话；按需唤醒。
  - 验收 使用该角色完成代表性任务；检查可见性、原始提示词、选模、工具权限及真实任务。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V3 已核对该角色的子会话、首个系统提示词前缀、模型和工具权限，按角色 ID 查 originalRolePrefixes。

- [x] **AGENT-008** `multimodal-looker`
  - 来源 [packages/omo-opencode/src/config/schema/agent-names.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-names.ts)
  - 对照 原生 + 适配，原生 spawn、角色路由、限制和子会话；按需唤醒。
  - 验收 使用该角色完成代表性任务；检查可见性、原始提示词、选模、工具权限及真实任务。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V3 已核对该角色的子会话、首个系统提示词前缀、模型和工具权限，按角色 ID 查 originalRolePrefixes。

- [x] **AGENT-009** `metis`
  - 来源 [packages/omo-opencode/src/config/schema/agent-names.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-names.ts)
  - 对照 原生 + 适配，原生 spawn、角色路由、限制和子会话；按需唤醒。
  - 验收 使用该角色完成代表性任务；检查可见性、原始提示词、选模、工具权限及真实任务。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V3 已核对该角色的子会话、首个系统提示词前缀、模型和工具权限，按角色 ID 查 originalRolePrefixes。

- [x] **AGENT-010** `momus`
  - 来源 [packages/omo-opencode/src/config/schema/agent-names.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-names.ts)
  - 对照 原生 + 适配，原生 spawn、角色路由、限制和子会话；按需唤醒。
  - 验收 使用该角色完成代表性任务；检查可见性、原始提示词、选模、工具权限及真实任务。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V3 已核对该角色的子会话、首个系统提示词前缀、模型和工具权限，按角色 ID 查 originalRolePrefixes。

- [x] **AGENT-011** `sisyphus-junior`
  - 来源 [packages/omo-opencode/src/config/schema/agent-names.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-names.ts)
  - 对照 原生 + 适配，原生 spawn、角色路由、限制和子会话；按需唤醒。
  - 验收 使用该角色完成代表性任务；检查可见性、原始提示词、选模、工具权限及真实任务。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V3 已核对该角色的子会话、首个系统提示词前缀、模型和工具权限，按角色 ID 查 originalRolePrefixes。

## 事件钩子

- [x] **HOOK-001** `todo-continuation-enforcer`
  - 来源 [packages/omo-opencode/src/hooks/todo-continuation-enforcer/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/todo-continuation-enforcer/index.ts)
  - 对照 原生 + 适配，dsh-goal、dsh-tool-goal、dsh-tool-todo、dsh-agent-loop；计划接续差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/continuation.ts`。V5 真实 todo/write 生成未完成项，三次无进展后停止。

- [ ] **HOOK-002** `session-notification`
  - 来源 [packages/omo-opencode/src/hooks/session-notification.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/session-notification.ts)
  - 对照 内置 + 适配，DSH session status、plugin-manager、通知/原生 UI；核对同等提示。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 尚未验证对应事件的触发条件、关闭路径和最终输出。按上游入口与宿主事件对照后再勾选。

- [x] **HOOK-003** `comment-checker`
  - 来源 [packages/omo-opencode/src/hooks/comment-checker/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/comment-checker/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/comment-checker.ts` · `tests/check-comments.mjs`。V54 在 DSH 中实调官方 0.8.0 检查器，新增注释时产生原生提醒。已有注释、错误、拒绝、关闭和连续修改验证通过。

- [x] **HOOK-004** `tool-output-truncator`
  - 来源 [packages/omo-opencode/src/hooks/tool-output-truncator.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/tool-output-truncator.ts)
  - 对照 原生 + 适配，dsh-compaction、spill/retention、llm retry、attachment；校准上游触发条件。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH 原生大输出留存`。V6 visual-qa 工具消息按宿主限制截断，完整留存文本与上游模板一致。

- [x] **HOOK-005** `question-label-truncator`
  - 来源 [packages/omo-opencode/src/hooks/question-label-truncator/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/question-label-truncator/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/tool-input.ts` · `tests/check-inputs.mjs`。V25 已核对超长选项、描述保留、关闭开关和截断后重名的处理。

- [x] **HOOK-006** `directory-agents-injector`
  - 来源 [packages/omo-opencode/src/hooks/directory-agents-injector/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/directory-agents-injector/index.ts)
  - 对照 原生 + 适配，dsh-agent-instructions、dsh-system-prompt；补装配语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH agent-instructions` · `tests/native-smoke.ps1`。V11 PROJECT 在 DSH 原生候选中加入 README.md。连续读取同一子目录两次，AGENTS 和 README 各产生一次原生上下文。

- [x] **HOOK-007** `directory-readme-injector`
  - 来源 [packages/omo-opencode/src/hooks/directory-readme-injector/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/directory-readme-injector/index.ts)
  - 对照 原生 + 适配，dsh-agent-instructions、dsh-system-prompt；补装配语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH agent-instructions` · `tests/native-smoke.ps1`。V11 PROJECT 在 DSH 原生候选中加入 README.md。连续读取同一子目录两次，AGENTS 和 README 各产生一次原生上下文。

- [x] **HOOK-008** `empty-task-response-detector`
  - 来源 [packages/omo-opencode/src/hooks/empty-task-response-detector.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/empty-task-response-detector.ts)
  - 对照 原生 + 适配，dsh-subagent、dsh-agent-team、dsh-tool-subagent-control、dsh-jobs；按事件补行为。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts`。V12 EMPTY 的真实子会话仅返回空白，父会话获得原版空响应警告和可续接的会话 ID。

- [x] **HOOK-009** `think-mode`
  - 来源 [packages/omo-opencode/src/hooks/think-mode/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/think-mode/index.ts)
  - 对照 原生 + 适配，dsh-llm、dsh-llm-retry、原生模型 catalog 和 session model；补角色回退策略。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V15 原版多语言触发词和代码过滤，DSH 支持 high 且未指定等级时临时升档，随后恢复。显式 low、未支持、禁用均未升档。

- [x] **HOOK-010** `model-fallback`
  - 来源 [packages/omo-opencode/src/hooks/model-fallback/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/model-fallback/index.ts)
  - 对照 原生 + 适配，dsh-llm、dsh-llm-retry、原生模型 catalog 和 session model；补角色回退策略。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/host/watchdog.ts` · `src/upstream/entry.ts`。V20 用户链优先于内置偏好，跳过同名、缺失和停用路由。核对上游分类器、内置目录、独立开关、等级及两种回退的优先级。

- [x] **HOOK-011** `anthropic-context-window-limit-recovery`
  - 来源 [packages/omo-opencode/src/hooks/anthropic-context-window-limit-recovery/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/anthropic-context-window-limit-recovery/index.ts)
  - 对照 原生 + 适配，dsh-compaction、spill/retention、llm retry、attachment；校准上游触发条件。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/host/truncation.ts` · `tests/check-pruning.mjs`。V52 原生 anthropic-messages 适配器收到本机 400 超限。核对工具配对、重试、再次超限后原生摘要接管及关闭路径。

- [x] **HOOK-012** `preemptive-compaction`
  - 来源 [packages/omo-opencode/src/hooks/preemptive-compaction.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/preemptive-compaction.ts)
  - 对照 原生 + 适配，dsh-compaction、spill/retention、llm retry、attachment；校准上游触发条件。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH compaction-basic` · `tests/native-policies.ps1`。V14 压力阈值触发摘要，关闭 auto 时同样指令未触发。摘要后保留 OMO 角色和原生会话。

- [x] **HOOK-013** `rules-injector`
  - 来源 [packages/omo-opencode/src/hooks/rules-injector/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/rules-injector/index.ts)
  - 对照 原生 + 适配，dsh-agent-instructions、dsh-system-prompt；补装配语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/project-rules.ts` · `tests/check-rules.mjs`。V45 项目规则按目录、正负模式和来源优先级匹配。已验证真实读取、编辑、写入和补丁、跨进程去重、停用和禁读。DSH 接管 AGENTS.md，不扫描旧配置或用户主目录。

- [x] **HOOK-014** `background-notification`
  - 来源 [packages/omo-opencode/src/hooks/background-notification/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/background-notification/index.ts)
  - 对照 原生 + 适配，dsh-subagent、dsh-agent-team、dsh-tool-subagent-control、dsh-jobs；按事件补行为。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `DSH subagents`。V4 后台完成后父会话收到 subagent-settled 通知。

- [ ] **HOOK-015** `auto-update-checker`
  - 来源 [packages/omo-opencode/src/hooks/auto-update-checker/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/auto-update-checker/index.ts)
  - 对照 内置 + 适配，DSH session status、plugin-manager、通知/原生 UI；核对同等提示。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 尚未验证对应事件的触发条件、关闭路径和最终输出。按上游入口与宿主事件对照后再勾选。

- [ ] **HOOK-016** `ast-grep-sg-provision`
  - 来源 [packages/omo-opencode/src/hooks/ast-grep-sg-provision/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/ast-grep-sg-provision/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 尚未验证对应事件的触发条件、关闭路径和最终输出。按上游入口与宿主事件对照后再勾选。

- [ ] **HOOK-017** `startup-toast`
  - 来源 [packages/omo-opencode/src/config/schema/hooks.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/hooks.ts)
  - 对照 内置 + 适配，DSH session status、plugin-manager、通知/原生 UI；核对同等提示。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 尚未验证对应事件的触发条件、关闭路径和最终输出。按上游入口与宿主事件对照后再勾选。

- [x] **HOOK-018** `keyword-detector`
  - 来源 [packages/omo-opencode/src/hooks/keyword-detector/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/keyword-detector/index.ts)
  - 对照 原生 + 适配，dsh-commands、DSH 输入/agent 事件、dsh-system-prompt、原生 role 切换。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/index.ts` · `src/host/ulw.ts` · `tests/check-ulw.mjs`。V5 原版词、中文词、组合模式、停止和关闭的系统段记录已核对。 0.8.7 起 ULW 优先按需使用原生子代理，不设最低人数。

- [x] **HOOK-019** `agent-usage-reminder`
  - 来源 [packages/omo-opencode/src/hooks/agent-usage-reminder/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/agent-usage-reminder/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/reminders.ts` · `src/upstream/entry.ts`。V12 REMINDERS 连续四次搜索，收到 3 条代理提示及 1 条分类技能提示。NO_REMINDERS 同序列无提醒。

- [x] **HOOK-020** `non-interactive-env`
  - 来源 [packages/omo-opencode/src/hooks/non-interactive-env/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/non-interactive-env/index.ts)
  - 对照 内置 + 适配，dsh-terminal、dsh-tool-terminal、dsh-tool-pwsh-persistent/bash-persistent；Windows 路径。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/tool-input.ts` · `tests/check-inputs.mjs`。V51 真实 DSH 命令验证 Git 直接调用、管道、多行、文字与停用。注入环境不会改变原权限决策。

- [ ] **HOOK-021** `interactive-bash-session`
  - 来源 [packages/omo-opencode/src/hooks/interactive-bash-session/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/interactive-bash-session/index.ts)
  - 对照 内置 + 适配，dsh-terminal、dsh-tool-terminal、dsh-tool-pwsh-persistent/bash-persistent；Windows 路径。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 V17 隔离终端无法完成输入、输出和关闭。启动和清理失败已保留，不修改用户的默认权限。

- [x] **HOOK-022** `tool-pair-validator`
  - 来源 [packages/omo-opencode/src/hooks/tool-pair-validator/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/tool-pair-validator/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH dsh-session/repair.ts` · `tests/native-recovery.ps1` · `tests/check-pairs.mjs`。V26、V29 实测取消、冷恢复和正常会话，缺失结果由 DSH 补齐。未开始、已启动但结果未知的提示不同，已有结果不重复补写。

- [x] **HOOK-023** `monitor-status-injector`
  - 来源 [packages/omo-opencode/src/hooks/monitor-status-injector/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/monitor-status-injector/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/monitor.ts` · `src/upstream/entry.ts`。V19 在 STOP 打开状态注入，部署后实际模型请求带有作业编号和匹配数。HOOK 场景禁用后不再注入。

- [x] **HOOK-024** `goal`
  - 来源 [packages/omo-opencode/src/hooks/goal/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/goal/index.ts)
  - 对照 原生 + 适配，dsh-goal、dsh-tool-goal、dsh-tool-todo、dsh-agent-loop；计划接续差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/host/tool-pool.ts` · `tests/check-registry.mjs`。V5、V34 启用后自动创建，get_goal 和 update_goal 记录状态 complete。停用钩子保留手动工具但不自动创建。

- [x] **HOOK-025** `category-skill-reminder`
  - 来源 [packages/omo-opencode/src/hooks/category-skill-reminder/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/category-skill-reminder/index.ts)
  - 对照 内置 + 适配，dsh-skill、dsh-tool-skill、dsh-system-prompt。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/reminders.ts` · `src/upstream/entry.ts`。V12 REMINDERS 连续四次搜索，收到 3 条代理提示及 1 条分类技能提示。NO_REMINDERS 同序列无提醒。

- [x] **HOOK-026** `compaction-context-injector`
  - 来源 [packages/omo-opencode/src/hooks/compaction-context-injector/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/compaction-context-injector/index.ts)
  - 对照 原生 + 适配，dsh-compaction、spill/retention、llm retry、attachment；校准上游触发条件。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/compaction.ts` · `src/host/index.ts` · `tests/check-summaries.mjs`。V50 通过 DSH 原生摘要请求附加上游八节模板和直属 Oracle 的任务 ID。验证关闭、冷恢复第二轮压缩、对话模型及工具保留。

- [x] **HOOK-027** `compaction-todo-preserver`
  - 来源 [packages/omo-opencode/src/hooks/compaction-todo-preserver/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/compaction-todo-preserver/index.ts)
  - 对照 原生 + 适配，dsh-compaction、spill/retention、llm retry、attachment；校准上游触发条件。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/continuation.ts` · `src/host/tool-input.ts` · `DSH todos 投影`。V41 原生超限压缩后保留明细，避免占位覆盖。切换为新明细、空列表、关闭钩子和关闭 OMO 均按预期。

- [ ] **HOOK-028** `claude-code-hooks`
  - 来源 [packages/omo-opencode/src/hooks/claude-code-hooks/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/claude-code-hooks/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 尚未验证对应事件的触发条件、关闭路径和最终输出。按上游入口与宿主事件对照后再勾选。

- [x] **HOOK-029** `auto-slash-command`
  - 来源 [packages/omo-opencode/src/hooks/auto-slash-command/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/auto-slash-command/index.ts)
  - 对照 原生 + 适配，dsh-commands、DSH 输入/agent 事件、dsh-system-prompt、原生 role 切换。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `tests/check-slash.mjs`。V24、V48 使用 DSH 原生指令和技能注入，同条引用去重，后续消息可重新触发。已验证未知指令保留原文、引用隔离、停用后不覆盖模型或派发子代理，DSH 自带技能和显式工具仍可用。

- [x] **HOOK-030** `edit-error-recovery`
  - 来源 [packages/omo-opencode/src/hooks/edit-error-recovery/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/edit-error-recovery/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V7 EDIT_ERROR 的原生 edit 失败结果包含上游修复提示。

- [x] **HOOK-031** `json-error-recovery`
  - 来源 [packages/omo-opencode/src/hooks/json-error-recovery/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/json-error-recovery/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts`。V12 MCP_JSON 由 MCP 客户端实际返回 Invalid JSON 错误，下一步可见上游 JSON 修复提醒。

- [x] **HOOK-032** `delegate-task-retry`
  - 来源 [packages/omo-opencode/src/hooks/delegate-task-retry/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/delegate-task-retry/index.ts)
  - 对照 原生 + 适配，dsh-subagent、dsh-agent-team、dsh-tool-subagent-control、dsh-jobs；按事件补行为。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/reminders.ts`。V12 INVALID 请求未知子角色，被拒绝后附上游参数纠错提示。

- [x] **HOOK-033** `prometheus-md-only`
  - 来源 [packages/omo-opencode/src/hooks/prometheus-md-only/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/prometheus-md-only/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/policy.ts`。V7 规划 Markdown 可写，越界代码文件被拒绝。

- [x] **HOOK-034** `sisyphus-junior-notepad`
  - 来源 [packages/omo-opencode/src/hooks/sisyphus-junior-notepad/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/sisyphus-junior-notepad/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V7 Atlas 委派的子任务收到原始 NOTEPAD_DIRECTIVE。

- [x] **HOOK-035** `team-tool-gating`
  - 来源 [packages/omo-opencode/src/hooks/team-tool-gating/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/team-tool-gating/index.ts)
  - 对照 原生 + 适配，dsh-subagent、dsh-agent-team、dsh-tool-subagent-control、dsh-jobs；按事件补行为。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `DSH agentTeams`。V5 进入 team mode 后可创建共享任务，退出后原生团队工具从请求中移除。

- [x] **HOOK-036** `no-sisyphus-gpt`
  - 来源 [packages/omo-opencode/src/hooks/no-sisyphus-gpt/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/no-sisyphus-gpt/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V28 历史验证覆盖旧版 GPT 重定向和建议等级。0.7.24 起统一基础指令，移除重定向与按型号推断等级的逻辑，当前行为见页首验收。

- [x] **HOOK-037** `no-hephaestus-non-gpt`
  - 来源 [packages/omo-opencode/src/hooks/no-hephaestus-non-gpt/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/no-hephaestus-non-gpt/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V2 HEPHAESTUS_BLOCKED 无有效 GPT 模型时回到原生模式。受支持模型运行通过。

- [x] **HOOK-038** `hephaestus-agents-md-injector`
  - 来源 [packages/omo-opencode/src/hooks/hephaestus-agents-md-injector/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/hephaestus-agents-md-injector/index.ts)
  - 对照 原生 + 适配，dsh-agent-instructions、dsh-system-prompt；补装配语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH agent-instructions` · `tests/check-reviews.mjs`。V37 Hephaestus 的真实模型请求覆盖工作区 AGENTS.md。首次、工具返回及重启后均只有一份，沿用原生指令配置。

- [x] **HOOK-039** `ulw-execute`
  - 来源 [packages/omo-opencode/src/hooks/ulw-execute/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/ulw-execute/index.ts)
  - 对照 原生 + 适配，dsh-commands、DSH 输入/agent 事件、dsh-system-prompt、原生 role 切换。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/plans.ts` · `src/host/index.ts`。V9 解析计划参数，定位当前计划，补充 DSH 会话上下文并排除已完成及阻塞项。

- [x] **HOOK-040** `atlas`
  - 来源 [packages/omo-opencode/src/hooks/atlas/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/atlas/index.ts)
  - 对照 原生 + 适配，dsh-goal、dsh-tool-goal、dsh-tool-todo、dsh-agent-loop；计划接续差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/atlas.ts` · `src/host/index.ts` · `tests/check-atlas.mjs`。V9、V36、V39 实测计划接续、同步与后台验收、阻止自动续写、三种终审结论、进程重启和内容变化重计。任务级计时归 FEATURE-012。

- [x] **HOOK-041** `unstable-agent-babysitter`
  - 来源 [packages/omo-opencode/src/hooks/unstable-agent-babysitter/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/unstable-agent-babysitter/index.ts)
  - 对照 原生 + 适配，dsh-subagent、dsh-agent-team、dsh-tool-subagent-control、dsh-jobs；按事件补行为。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/supervision.ts` · `src/host/index.ts` · `tests/check-supervision.mjs`。V32 父会话在结束前收到一次原生提示，子会话继续并交付一次。停用 hook 无提醒。不读取私有推理。

- [x] **HOOK-042** `task-resume-info`
  - 来源 [packages/omo-opencode/src/hooks/task-resume-info/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/task-resume-info/index.ts)
  - 对照 原生 + 适配，dsh-subagent、dsh-agent-team、dsh-tool-subagent-control、dsh-jobs；按事件补行为。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/host/child-resume.ts`。V4、V31 同 ID 续接、不同角色实例、独立主会话拒绝、失败重试和同批重复请求均经原生会话验证。

- [x] **HOOK-043** `stop-continuation-guard`
  - 来源 [packages/omo-opencode/src/hooks/stop-continuation-guard/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/stop-continuation-guard/index.ts)
  - 对照 原生 + 适配，dsh-goal、dsh-tool-goal、dsh-tool-todo、dsh-agent-loop；计划接续差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/index.ts`。V5 原版词、中文词、组合模式、停止和关闭的系统段记录已核对。

- [x] **HOOK-044** `tasks-todowrite-disabler`
  - 来源 [packages/omo-opencode/src/hooks/tasks-todowrite-disabler/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/tasks-todowrite-disabler/index.ts)
  - 对照 原生 + 适配，dsh-goal、dsh-tool-goal、dsh-tool-todo、dsh-agent-loop；计划接续差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `DSH tool-todo` · `tests/check-workflow.mjs`。V27 读取按共享看板可用性和钩子开关限制，原生 todo_write 写入待办，标题格式指引仅在启用时生效。

- [x] **HOOK-045** `runtime-fallback`
  - 来源 [packages/omo-opencode/src/hooks/runtime-fallback/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/runtime-fallback/index.ts)
  - 对照 原生 + 适配，dsh-llm、dsh-llm-retry、原生模型 catalog 和 session model；补角色回退策略。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/routing.ts` · `src/host/index.ts`。V8 本地注入 503，备用模型成功接续，冷却后恢复原绑定。

- [x] **HOOK-046** `write-existing-file-guard`
  - 来源 [packages/omo-opencode/src/hooks/write-existing-file-guard/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/write-existing-file-guard/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/files.ts` · `src/host/policy.ts`。V7 实际文件内容与工具拒绝记录核对通过，未读拒写、读后可写、笔记拒绝覆盖。

- [x] **HOOK-047** `notepad-write-guard`
  - 来源 [packages/omo-opencode/src/hooks/notepad-write-guard/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/notepad-write-guard/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/files.ts` · `src/host/policy.ts`。V7 实际文件内容与工具拒绝记录核对通过，未读拒写、读后可写、笔记拒绝覆盖。

- [x] **HOOK-048** `bash-file-read-guard`
  - 来源 [packages/omo-opencode/src/hooks/bash-file-read-guard.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/bash-file-read-guard.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `scripts/build-upstream.mjs` · `src/host/index.ts`。V15 对简单 shell 读文件给出提示，关闭后同一操作无提示。复用上游识别并补充 PowerShell Get-Content。

- [x] **HOOK-049** `hashline-read-enhancer`
  - 来源 [packages/omo-opencode/src/hooks/hashline-read-enhancer/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/hashline-read-enhancer/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/hashline.ts` · `tests/check-hashline.mjs`。V44 实测读窗口的绝对行号与 OmO 锚点、截断行跳过、成功写入行数与关闭恢复。原生文件卡片和差异仍由 DSH 记录。

- [x] **HOOK-050** `read-image-resizer`
  - 来源 [packages/omo-opencode/src/hooks/read-image-resizer/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/read-image-resizer/index.ts)
  - 对照 原生 + 适配，dsh-compaction、spill/retention、llm retry、attachment；校准上游触发条件。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH read_image` · `tests/check-services.mjs`。V13 对照原图与实际发送的请求，1024×512 按宿主原生配置等比例缩放至 256×128，原始文件未变。

- [x] **HOOK-051** `todo-description-override`
  - 来源 [packages/omo-opencode/src/hooks/todo-description-override/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/todo-description-override/index.ts)
  - 对照 原生 + 适配，dsh-goal、dsh-tool-goal、dsh-tool-todo、dsh-agent-loop；计划接续差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `DSH tool-todo` · `tests/check-workflow.mjs`。V27 读取按共享看板可用性和钩子开关限制，原生 todo_write 写入待办，标题格式指引仅在启用时生效。

- [x] **HOOK-052** `webfetch-redirect-guard`
  - 来源 [packages/omo-opencode/src/hooks/webfetch-redirect-guard/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/webfetch-redirect-guard/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH web-fetch-http` · `tests/check-adapters.mjs`。V42 验证同源 5 跳、宿主配置 10 跳、超限、跨源与缺少 Location。默认采用 DSH 上限，关闭 OMO 仍生效。

- [ ] **HOOK-053** `fsync-skip-warning`
  - 来源 [packages/omo-opencode/src/hooks/fsync-skip-warning/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/fsync-skip-warning/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 尚未验证对应事件的触发条件、关闭路径和最终输出。按上游入口与宿主事件对照后再勾选。

- [x] **HOOK-054** `plan-format-validator`
  - 来源 [packages/omo-opencode/src/hooks/plan-format-validator/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/plan-format-validator/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/plans.ts` · `src/host/index.ts`。V21 6 个原生场景检查写入、编辑、权限、停用、重复行和合法档位。主回归同时验证异常编号反馈。

- [x] **HOOK-055** `momus-review-persistence`
  - 来源 [packages/omo-opencode/src/hooks/momus-review-persistence/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/momus-review-persistence/index.ts)
  - 对照 差异适配，DSH scoped tool/agent/session lifecycle、tools.restrict；补 OmO 专属规则。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/momus.ts` · `src/host/session-tools.ts` · `tests/check-reviews.mjs`。V38 通过和拒绝的审查均与子会话一起保存，父会话重启后可读回。越界、歧义、错误角色、无结论和停用均不生成记录。

- [ ] **HOOK-057** `context-injector-messages-transform`
  - 来源 [packages/omo-opencode/src/plugin/hooks/create-transform-hooks.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/hooks/create-transform-hooks.ts)
  - 对照 原生 + 适配，dsh-agent-instructions、dsh-system-prompt；补装配语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 尚未验证对应事件的触发条件、关闭路径和最终输出。按上游入口与宿主事件对照后再勾选。

- [x] **HOOK-058** `team-mode-status-injector`
  - 来源 [packages/omo-opencode/src/hooks/team-mode-status-injector/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/team-mode-status-injector/index.ts)
  - 对照 原生 + 适配，dsh-subagent、dsh-agent-team、dsh-tool-subagent-control、dsh-jobs；按事件补行为。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/team.ts` · `DSH subagents`。V22 KEYWORD 和 NAMED 请求包含固定提交的状态提示，HOOK 关闭后不注入，原生操作仍有效。

- [x] **HOOK-059** `team-mailbox-injector`
  - 来源 [packages/omo-opencode/src/hooks/team-mailbox-injector/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/team-mailbox-injector/index.ts)
  - 对照 原生 + 适配，dsh-subagent、dsh-agent-team、dsh-tool-subagent-control、dsh-jobs；按事件补行为。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/team.ts` · `DSH subagents`。V22 原生 inbox 注入两次不同的请求，目标回复经 agent-message 回传。主会话未收到其它成员的审批。

- [x] **HOOK-060** `team-idle-wake-hint`
  - 来源 [packages/omo-opencode/src/plugin/event.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/event.ts)
  - 对照 原生 + 适配，dsh-subagent、dsh-agent-team、dsh-tool-subagent-control、dsh-jobs；按事件补行为。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/team.ts` · `DSH subagents`。V22 MAIL 向已空闲的子会话发送短消息，原会话新增一轮。重复请求不重复唤醒，DSH 直接投递。

- [x] **HOOK-061** `team-lead-orphan-handler`
  - 来源 [packages/omo-opencode/src/plugin/event.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/event.ts)
  - 对照 原生 + 适配，dsh-subagent、dsh-agent-team、dsh-tool-subagent-control、dsh-jobs；按事件补行为。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/session-presence.ts` · `src/host/team.ts` · `tests/check-orphan.mjs`。V57 两个隔离 DSH profile 复核四组团队。仅负责人持久化记录缺失且直属成员归属可核实时标记 OMO 团队已删除。普通退出、成员缺失、空目录、三个关闭路径均保留，未删除原生日志。

- [x] **HOOK-062** `team-member-error-handler`
  - 来源 [packages/omo-opencode/src/plugin/event.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/event.ts)
  - 对照 原生 + 适配，dsh-subagent、dsh-agent-team、dsh-tool-subagent-control、dsh-jobs；按事件补行为。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/team.ts` · `DSH subagents`。V22 FAILED 注入子模型错误，原生子会话以 error 结束，主会话查询得 errored，可正常关闭。

- [x] **HOOK-063** `team-member-status-handler`
  - 来源 [packages/omo-opencode/src/plugin/event.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/event.ts)
  - 对照 原生 + 适配，dsh-subagent、dsh-agent-team、dsh-tool-subagent-control、dsh-jobs；按事件补行为。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/team.ts` · `DSH subagents`。V22 原生 subagent/end 更新成员结果，FLOW 与 NAMED 查询得到 completed。重新唤醒仍使用原子会话。

## 工具

- [x] **TOOL-001** `grep`
  - 来源 [packages/omo-opencode/src/tools/grep/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/grep/index.ts)
  - 对照 原生/内置 + 适配，dsh-tool-fs-search。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH tool-fs-search` · `tool-fs`。V7 由 DSH 工具完成临时工作区查找、读取和定向替换，校验落盘内容。

- [x] **TOOL-002** `glob`
  - 来源 [packages/omo-opencode/src/tools/glob/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/glob/index.ts)
  - 对照 原生/内置 + 适配，dsh-tool-fs-search。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH tool-fs-search` · `tool-fs`。V7 由 DSH 工具完成临时工作区查找、读取和定向替换，校验落盘内容。

- [x] **TOOL-003** `session_list`
  - 来源 [packages/omo-opencode/src/tools/session-manager/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/session-manager/index.ts)
  - 对照 原生/内置 + 适配，dsh-tool-session-query。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/session-query.ts` · `src/host/session-tools.ts`。V4 当前工作区 DSH sessionQuery 真实查询成功，跨目录拒绝另有单测。

- [x] **TOOL-004** `session_read`
  - 来源 [packages/omo-opencode/src/tools/session-manager/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/session-manager/index.ts)
  - 对照 原生/内置 + 适配，dsh-tool-session-query。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/session-query.ts` · `src/host/session-tools.ts`。V4 当前工作区 DSH sessionQuery 真实查询成功，跨目录拒绝另有单测。

- [x] **TOOL-005** `session_search`
  - 来源 [packages/omo-opencode/src/tools/session-manager/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/session-manager/index.ts)
  - 对照 原生/内置 + 适配，dsh-tool-session-query。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/session-query.ts` · `src/host/session-tools.ts`。V4 当前工作区 DSH sessionQuery 真实查询成功，跨目录拒绝另有单测。

- [x] **TOOL-006** `session_info`
  - 来源 [packages/omo-opencode/src/tools/session-manager/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/session-manager/index.ts)
  - 对照 原生/内置 + 适配，dsh-tool-session-query。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/session-query.ts` · `src/host/session-tools.ts`。V4 当前工作区 DSH sessionQuery 真实查询成功，跨目录拒绝另有单测。

- [x] **TOOL-007** `background_output`
  - 来源 [packages/omo-opencode/src/tools/background-task/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/background-task/index.ts)
  - 对照 原生/内置 + 适配，dsh-subagent 管理与原生 session 结果。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/background.ts`。V4 按原生 ID 核对完成、错误和取消结果，拒绝非直属会话。

- [x] **TOOL-008** `background_cancel`
  - 来源 [packages/omo-opencode/src/tools/background-task/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/background-task/index.ts)
  - 对照 原生/内置 + 适配，dsh-tool-subagent-control。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/background.ts`。V4 按原生 ID 核对完成、错误和取消结果，拒绝非直属会话。

- [x] **TOOL-009** `task`
  - 来源 [packages/omo-opencode/src/tools/delegate-task/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/delegate-task/index.ts)
  - 对照 原生/内置 + 适配，dsh-subagent.startActivation、spawn、模型绑定与 category 适配。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `DSH subagents`。V3、V4 固定角色与分类均走原生 subagent，原生会话和返回值已核对。

- [x] **TOOL-010** `call_omo_agent`
  - 来源 [packages/omo-opencode/src/tools/call-omo-agent/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/call-omo-agent/index.ts)
  - 对照 原生/内置 + 适配，dsh-subagent.startActivation、具名 role。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `DSH subagents`。V3、V4 固定角色与分类均走原生 subagent，原生会话和返回值已核对。

- [x] **TOOL-011** `skill`
  - 来源 [packages/omo-opencode/src/tools/skill/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/skill/index.ts)
  - 对照 原生/内置 + 适配，dsh-tool-skill、dsh-commands。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `DSH skill`。V6 原生工具可读取 15 个上游模板及同名项目技能。

- [ ] **TOOL-012** `skill_mcp`
  - 来源 [packages/omo-opencode/src/tools/skill-mcp/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/skill-mcp/index.ts)
  - 对照 原生/内置 + 适配，dsh-mcp-manager、dsh-mcp-client。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 尚未证明 DSH 当前工具具备该入口的完整参数、权限和结果语义，保留待验收。

- [x] **TOOL-013** `look_at`
  - 来源 [packages/omo-opencode/src/tools/look-at/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/look-at/index.ts)
  - 对照 原生/内置 + 适配，dsh-attachment、原生模型能力与子智能体。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/look-at.ts` · `src/host/index.ts` · `tests/check-visual.mjs`。V53 通过 DSH 原生附件、读取及委派，在 Multimodal-Looker 子会话收到有序图片、JSON 和 PDF 页。格式、权限、缺少插件及关闭对应错误和工具可见性通过检查。

- [ ] **TOOL-014** `interactive_bash`
  - 来源 [packages/omo-opencode/src/tools/interactive-bash/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/interactive-bash/index.ts)
  - 对照 原生/内置 + 适配，dsh-terminal、dsh-tool-terminal、原生持久 shell。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 V11 非交互作业可用。V17 原生终端拒绝规则通过。允许时原生 PTY 提前退出或未返回预期结果，关闭时也出现错误。

- [x] **TOOL-015** `task_create`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-gated-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-gated-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-tool-todo/jobs；任务状态对齐。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/board.ts` · `DSH team_task_create`。V27、V43 创建原生任务并保存来源、父任务、活动说明、仓库和附加字段。无效字段未产生任务，关闭时保留原生格式。

- [x] **TOOL-016** `task_get`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-gated-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-gated-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-tool-todo/jobs；任务状态对齐。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/board.ts` · `DSH team_task_get`。V43 同号跨根会话隔离、子角色共享、删除后读回和进程重启验证。

- [x] **TOOL-017** `task_list`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-gated-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-gated-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-tool-todo/jobs；任务状态对齐。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/board.ts` · `DSH team_task_list`。V43 默认仅列活动任务和未解决阻塞项。实测已完成过滤、删除、游标和跨页结果。

- [x] **TOOL-018** `task_update`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-gated-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-gated-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-tool-todo/jobs；任务状态对齐。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/board.ts` · `DSH team_task_update`。V27、V43 验证角色权限、成员归属、领取与完成、版本冲突、元数据增删和依赖追加。blocks 为声明，blocked_by 由原生看板执行。

- [x] **TOOL-019** `monitor_start`
  - 来源 [packages/omo-opencode/src/tools/monitor/create-monitor-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/monitor/create-monitor-tools.ts)
  - 对照 待定适配，dsh-jobs、dsh-terminal；缺少等效 watcher 时仅补能力差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/monitor.ts` · `src/host/monitor-stream.ts`。V19 在 DSH 中以 pwsh 登记所属会话的作业。验证允许、角色拒绝、原生工具拒绝、非法过滤式及容量限制。

- [x] **TOOL-020** `monitor_stop`
  - 来源 [packages/omo-opencode/src/tools/monitor/create-monitor-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/monitor/create-monitor-tools.ts)
  - 对照 待定适配，dsh-jobs、dsh-terminal；缺少等效 watcher 时仅补能力差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/monitor.ts` · `src/host/monitor-stream.ts`。V19 STOP、LIMIT、HOOK 测试先停止再重复停止，DSH 记录 killed。跨会话隔离另见 monitor.test.mjs。

- [x] **TOOL-021** `monitor_list`
  - 来源 [packages/omo-opencode/src/tools/monitor/create-monitor-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/monitor/create-monitor-tools.ts)
  - 对照 待定适配，dsh-jobs、dsh-terminal；缺少等效 watcher 时仅补能力差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/monitor.ts` · `src/host/monitor-stream.ts`。V19 验证活动记录、包含已退出的记录、匹配计数和标签。列表中没有原命令。

- [x] **TOOL-022** `monitor_output`
  - 来源 [packages/omo-opencode/src/tools/monitor/create-monitor-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/monitor/create-monitor-tools.ts)
  - 对照 待定适配，dsh-jobs、dsh-terminal；缺少等效 watcher 时仅补能力差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/monitor.ts` · `src/host/monitor-stream.ts`。V19 MATCH 读取匹配、未匹配和全部三类窗口，按序号与上限过滤。未知编号返回 not_found。原生 job_output 游标仍可读取。

- [x] **TOOL-023** `edit`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-gated-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-gated-tools.ts)
  - 对照 内置 + 适配，dsh-tool-fs/dsh-fs-patch、dsh-tool-str-replace-editor；hashline 前置/后置语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH tool-fs-search` · `tool-fs`。V7 由 DSH 工具完成临时工作区查找、读取和定向替换，校验落盘内容。

- [x] **TOOL-024** `create_goal`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-core-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-core-tools.ts)
  - 对照 内置 + 适配，dsh-goal、dsh-tool-goal。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH tool-goal`。V5 原生 Goal 新建、读取、更新到 complete 的工具及事件均已验证。

- [x] **TOOL-025** `update_goal`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-core-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-core-tools.ts)
  - 对照 内置 + 适配，dsh-goal、dsh-tool-goal。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH tool-goal`。V5 原生 Goal 新建、读取、更新到 complete 的工具及事件均已验证。

- [x] **TOOL-026** `get_goal`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-core-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-core-tools.ts)
  - 对照 内置 + 适配，dsh-goal、dsh-tool-goal。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH tool-goal`。V5 原生 Goal 新建、读取、更新到 complete 的工具及事件均已验证。

- [x] **TOOL-027** `team_create`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-team-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-team-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-subagent、原生队伍/任务 UI。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/team.ts` · `tests/check-teams.mjs`。V22 FLOW、NAMED 和 KEYWORD 用固定分类和 Atlas 创建原生子会话。重复创建复用同一运行 ID，拒绝只读成员与越权委派。

- [x] **TOOL-028** `team_delete`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-team-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-team-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-subagent、原生队伍/任务 UI。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/team.ts` · `tests/check-teams.mjs`。V22 FLOW 在拒绝关闭后禁止普通删除。FORCE 只中止本次运行成员，NAMED 删除后仍可访问既有 DSH 看板。

- [x] **TOOL-029** `team_shutdown_request`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-team-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-team-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-subagent、原生队伍/任务 UI。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/team.ts` · `tests/check-teams.mjs`。V22 主会话请求经原生 send_message 投递。两次重复请求只产生一次消息。GUARD 的权限拒绝没有遗留待审批项。

- [x] **TOOL-030** `team_approve_shutdown`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-team-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-team-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-subagent、原生队伍/任务 UI。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/team.ts` · `tests/check-teams.mjs`。V22 MEMBER 由目标成员回复批准，主会话原生收件箱收到结果。FLOW 的重复批准没有新增记录。

- [x] **TOOL-031** `team_reject_shutdown`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-team-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-team-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-subagent、原生队伍/任务 UI。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/team.ts` · `tests/check-teams.mjs`。V22 FLOW 保留拒绝原因，拒绝后再次请求可批准，拒绝期间普通删除失败。

- [x] **TOOL-032** `team_send_message`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-team-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-team-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-subagent、原生队伍/任务 UI。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH send_message`。V4 消息送达指定 Explore 既有会话，记录包含 OMO_TEST_RECEIVED。

- [x] **TOOL-033** `team_task_create`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-team-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-team-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-subagent、原生队伍/任务 UI。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH agentTeams` · `原生团队任务`。V5 task-1 创建、列出、获取、认领成功，revision 从 1 到 2。

- [x] **TOOL-034** `team_task_list`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-team-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-team-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-subagent、原生队伍/任务 UI。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH agentTeams` · `原生团队任务`。V5 task-1 创建、列出、获取、认领成功，revision 从 1 到 2。

- [x] **TOOL-035** `team_task_update`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-team-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-team-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-subagent、原生队伍/任务 UI。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH agentTeams` · `原生团队任务`。V5 task-1 创建、列出、获取、认领成功，revision 从 1 到 2。

- [x] **TOOL-036** `team_task_get`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-team-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-team-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-subagent、原生队伍/任务 UI。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH agentTeams` · `原生团队任务`。V5 task-1 创建、列出、获取、认领成功，revision 从 1 到 2。

- [x] **TOOL-037** `team_status`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-team-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-team-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-subagent、原生队伍/任务 UI。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/team.ts` · `tests/check-teams.mjs`。V22 原生 task-1 纳入待办计数。FAILED 的错误与 MEMBER 的关闭批准分别出现在对应子会话状态，外部 ID 被拒绝。

- [x] **TOOL-038** `team_list`
  - 来源 [packages/omo-opencode/src/plugin/tool-registry-team-tools.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/tool-registry-team-tools.ts)
  - 对照 原生/内置 + 适配，dsh-agent-team、dsh-tool-agent-team、dsh-subagent、原生队伍/任务 UI。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/team.ts` · `tests/check-teams.mjs`。V22 NAMED 在 user 范围从活动转为未启动，FLOW 对 project 过滤且关闭后列表为空。

## 技能

- [x] **SKILL-001** `playwright`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-002** `playwright-cli`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-003** `dev-browser`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-004** `frontend`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-005** `git`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-006** `git-master (alias)`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-007** `review-work`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-008** `remove-ai-slops`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-009** `init-deep`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-010** `debugging`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-011** `security-research`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-012** `security-review`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-013** `hyperplan`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-014** `visual-qa`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

- [x] **SKILL-015** `team-mode`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 内置 + 适配，dsh-skill-filesystem、dsh-tool-skill；上游插件 skill 内容/浏览器或队伍原生能力映射。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6 通过 DSH skill 读取，并逐一匹配固定版本模板全文，按名称查 originalSkills。

## 命令

- [x] **CMD-001** `/goal`
  - 来源 [packages/omo-opencode/src/features/builtin-commands/commands.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/builtin-commands/commands.ts)
  - 对照 内置 + 适配，dsh-commands、dsh-native-command；保留插件命令模板及调度/目标语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `DSH 原生 goal`。V5 原生命令接收目标，get_goal 和 update_goal 完成原生目标。

- [x] **CMD-002** `/refactor`
  - 来源 [packages/omo-opencode/src/features/builtin-commands/commands.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/builtin-commands/commands.ts)
  - 对照 内置 + 适配，dsh-commands、dsh-native-command；保留插件命令模板及调度/目标语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V6 原生命令返回成功，原始模板及本次参数进入 DSH 请求。仅验证命令调度，任务质量另计。

- [x] **CMD-003** `/ulw-execute`
  - 来源 [packages/omo-opencode/src/features/builtin-commands/commands.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/builtin-commands/commands.ts)
  - 对照 内置 + 适配，dsh-commands、dsh-native-command；保留插件命令模板及调度/目标语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/plans.ts` · `src/host/index.ts`。V9 执行 /ulw-execute example，切换 Atlas，重启后依原地进度接续。多计划歧义和越界参数被拒绝。

- [x] **CMD-004** `/stop-continuation`
  - 来源 [packages/omo-opencode/src/features/builtin-commands/commands.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/builtin-commands/commands.ts)
  - 对照 内置 + 适配，dsh-commands、dsh-native-command；保留插件命令模板及调度/目标语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts`。V5 调用后新输入不再带 ULW，插件开启的 Team 退出。

- [x] **CMD-005** `/remove-ai-slops`
  - 来源 [packages/omo-opencode/src/features/builtin-commands/commands.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/builtin-commands/commands.ts)
  - 对照 内置 + 适配，dsh-commands、dsh-native-command；保留插件命令模板及调度/目标语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V6 原生命令返回成功，原始模板及本次参数进入 DSH 请求。仅验证命令调度，任务质量另计。

- [x] **CMD-006** `/hyperplan`
  - 来源 [packages/omo-opencode/src/features/builtin-commands/commands.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/builtin-commands/commands.ts)
  - 对照 内置 + 适配，dsh-commands、dsh-native-command；保留插件命令模板及调度/目标语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V6 原生命令返回成功，原始模板及本次参数进入 DSH 请求。仅验证命令调度，任务质量另计。

- [x] **CMD-007** `/handoff`
  - 来源 [packages/omo-opencode/src/features/builtin-commands/commands.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/builtin-commands/commands.ts)
  - 对照 内置 + 适配，dsh-commands、dsh-native-command；保留插件命令模板及调度/目标语义。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V6 原生命令返回成功，原始模板及本次参数进入 DSH 请求。仅验证命令调度，任务质量另计。

## 分类

- [x] **CATEGORY-001** `visual-engineering`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生 + 适配，保持 category 角色说明、模型门槛、prompt_append；DSH catalog 与原生 spawn 对应。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/config.ts` · `src/upstream/entry.ts`。V3 按分类 ID 查 originalCategories，对应 Sisyphus-Junior 的原文匹配次数为 1。

- [x] **CATEGORY-002** `ultrabrain`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生 + 适配，保持 category 角色说明、模型门槛、prompt_append；DSH catalog 与原生 spawn 对应。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/config.ts` · `src/upstream/entry.ts`。V3 按分类 ID 查 originalCategories，对应 Sisyphus-Junior 的原文匹配次数为 1。

- [x] **CATEGORY-003** `deep`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生 + 适配，保持 category 角色说明、模型门槛、prompt_append；DSH catalog 与原生 spawn 对应。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/config.ts` · `src/upstream/entry.ts`。V3 按分类 ID 查 originalCategories，对应 Sisyphus-Junior 的原文匹配次数为 1。

- [x] **CATEGORY-004** `artistry`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生 + 适配，保持 category 角色说明、模型门槛、prompt_append；DSH catalog 与原生 spawn 对应。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/config.ts` · `src/upstream/entry.ts`。V3 按分类 ID 查 originalCategories，对应 Sisyphus-Junior 的原文匹配次数为 1。

- [x] **CATEGORY-005** `quick`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生 + 适配，保持 category 角色说明、模型门槛、prompt_append；DSH catalog 与原生 spawn 对应。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/config.ts` · `src/upstream/entry.ts`。V3 按分类 ID 查 originalCategories，对应 Sisyphus-Junior 的原文匹配次数为 1。

- [x] **CATEGORY-006** `unspecified-low`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生 + 适配，保持 category 角色说明、模型门槛、prompt_append；DSH catalog 与原生 spawn 对应。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/config.ts` · `src/upstream/entry.ts`。V3 按分类 ID 查 originalCategories，对应 Sisyphus-Junior 的原文匹配次数为 1。

- [x] **CATEGORY-007** `unspecified-high`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生 + 适配，保持 category 角色说明、模型门槛、prompt_append；DSH catalog 与原生 spawn 对应。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/config.ts` · `src/upstream/entry.ts`。V3 按分类 ID 查 originalCategories，对应 Sisyphus-Junior 的原文匹配次数为 1。

- [x] **CATEGORY-008** `writing`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生 + 适配，保持 category 角色说明、模型门槛、prompt_append；DSH catalog 与原生 spawn 对应。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/config.ts` · `src/upstream/entry.ts`。V3 按分类 ID 查 originalCategories，对应 Sisyphus-Junior 的原文匹配次数为 1。

## 内置 MCP 接入

- [x] **MCP-001** `websearch`
  - 来源 [packages/omo-opencode/src/mcp/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/mcp/index.ts)
  - 对照 内置 + 适配，dsh-web-search / dsh-mcp-manager；复用已配置 MCP 或需明确启用的等效服务。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/native-tools.ts` · `DSH mcp-manager`。V11、V13 实测 DSH 发现与限制、错误回传，以及 Exa、Context7、grep.app 的真实公开查询。由宿主负责连接。

- [x] **MCP-002** `context7`
  - 来源 [packages/omo-opencode/src/mcp/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/mcp/index.ts)
  - 对照 内置 + 适配，dsh-web-search / dsh-mcp-manager；复用已配置 MCP 或需明确启用的等效服务。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/native-tools.ts` · `DSH mcp-manager`。V11、V13 实测 DSH 发现与限制、错误回传，以及 Exa、Context7、grep.app 的真实公开查询。由宿主负责连接。

- [x] **MCP-003** `grep_app`
  - 来源 [packages/omo-opencode/src/mcp/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/mcp/index.ts)
  - 对照 内置 + 适配，dsh-web-search / dsh-mcp-manager；复用已配置 MCP 或需明确启用的等效服务。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/native-tools.ts` · `DSH mcp-manager`。V11、V13 实测 DSH 发现与限制、错误回传，以及 Exa、Context7、grep.app 的真实公开查询。由宿主负责连接。

- [x] **MCP-004** `lsp`
  - 来源 [packages/omo-opencode/src/mcp/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/mcp/index.ts)
  - 对照 内置 + 适配，dsh-web-search / dsh-mcp-manager；复用已配置 MCP 或需明确启用的等效服务。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/native-tools.ts` · `tests/build-lsp-test.mjs`。V11、V13 使用上游 stdio 服务，主角色和 Explore 均获取诊断、定位定义，只读角色无修改接口。

## 独立功能模块

- [ ] **FEATURE-001** `team-mode`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 V5、V13、V22 已实测原生启停、任务、固定成员、状态与审批。负责人永久删除后的孤立运行及其它后端分支待核验。

- [ ] **FEATURE-002** `background-agent`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 V4、V15、V31、V32、V49 验证原生投递、超时、取消、冷恢复、重复请求、重试和容量释放。非活跃过期和永久失联仅有受控时钟验证。

- [ ] **FEATURE-003** `btw-side`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 未完成该模块从注册到实际运行的全部验证，保留待验收。

- [ ] **FEATURE-004** `tmux-subagent`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 未完成该模块从注册到实际运行的全部验证，保留待验收。

- [x] **FEATURE-005** `opencode-skill-loader`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 复用 DSH 原生技能注册与文件系统发现机制，加载已配置的工作区技能及 Bundle 提供的技能。
  - 验收 在真实 DSH 会话中发现、调用并执行对应技能，核对可见性及有效权限。
  - 实现位置及证据 `src/host/index.ts` · `DSH skills`。V6 项目同名技能优先，加载与模型委派使用 DSH 原生技能目录。

- [ ] **FEATURE-006** `skill-mcp-manager`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 未完成该模块从注册到实际运行的全部验证，保留待验收。

- [x] **FEATURE-007** `builtin-commands`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/upstream/entry.ts` · `src/host/index.ts`。V6、V9 全部 7 项命令已通过 DSH 注册和调度。

- [ ] **FEATURE-008** `mcp-oauth`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 未完成该模块从注册到实际运行的全部验证，保留待验收。

- [ ] **FEATURE-009** `claude-code-agent-loader`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 复用 DSH 原生 Agent/preset 能力及 OMO 配置中的自定义子角色定义；旧 OpenCode/OmO 目录及格式的解析范围外。
  - 验收 DSH 已有 Agent 能力及自定义角色按声明进入适用的原生执行路径，验证角色标识、配置及权限。
  - 实现位置及证据 未完成该模块从注册到实际运行的全部验证，保留待验收。

- [ ] **FEATURE-010** `claude-code-mcp-loader`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 复用 DSH 原生 MCP manager/client 的已配置服务及工具发现机制。
  - 验收 在真实 DSH 会话中发现并调用已启用 MCP 服务的工具，禁用后按原生规则处理。
  - 实现位置及证据 未完成该模块从注册到实际运行的全部验证，保留待验收。

- [x] **FEATURE-011** `tool-metadata-store`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/host/background.ts` · `DSH tool/result.meta`。V44 读写、差异元数据及 V46 前后台委派、查询、分类、冷续接都以 DSH 的调用 ID 关联。伪造的子任务正文不改变宿主记录，失败不附加错误链接。

- [x] **FEATURE-012** `boulder-state`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 沿用原版计划推进和任务接续的有效行为，计划与运行状态交由 DSH 原生 Session、Goal、任务及存储服务。
  - 验收 创建计划、部分执行、退出并冷恢复，核对同一计划和任务进度以及接续结果。
  - 实现位置及证据 `src/host/plan-work.ts` · `src/host/plans.ts` · `tests/check-work.mjs`。V9、V47 实测计划选择、原生工作树切换、冷恢复原子会话、分项计时、暂停和单次汇总。终审独立计票。运行记录按 DSH 会话、工作目录和计划文件分开。

- [x] **FEATURE-013** `context-injector`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `DSH systemPrompt`。V5 原生系统段和通知消息承载关键词与继续待办，退出后退休。

- [x] **FEATURE-014** `hook-message-injector`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `DSH systemPrompt`。V5 原生系统段和通知消息承载关键词与继续待办，退出后退休。

- [x] **FEATURE-016** `opencode-runtime-skills`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `DSH skills`。V6 项目同名技能优先，加载与模型委派使用 DSH 原生技能目录。

- [ ] **FEATURE-017** `claude-code-command-loader`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 复用 DSH 原生命令注册和发现，适配 OmO 命令参数及执行语义。
  - 验收 实际注册并调用命令，核对参数提示、权限、任务及结果。
  - 实现位置及证据 未完成该模块从注册到实际运行的全部验证，保留待验收。

- [ ] **FEATURE-018** `claude-tasks`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 V27、V43 验证 DSH 共享任务及附加字段。DSH 以根会话为边界，未跨根共享同一任务列表。

- [ ] **FEATURE-019** `task-toast-manager`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 未完成该模块从注册到实际运行的全部验证，保留待验收。

- [ ] **FEATURE-020** `claude-code-session-state`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 未完成该模块从注册到实际运行的全部验证，保留待验收。

- [x] **FEATURE-021** `monitor`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/monitor.ts` · `src/host/monitor-stream.ts`。V19 以 DSH 作业生命周期替代进程管理，覆盖启动、实时投递、终态、查询、超时、退出释放和关闭。空闲与实时投递均使用 DSH 收件箱。

- [ ] **FEATURE-022** `tui-sidebar`
  - 来源 [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md)
  - 对照 内置 + 适配，为 OpenCode 插件可观察行为核对对应 DSH 现有插件、会话/任务机制；只适配差异。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 未完成该模块从注册到实际运行的全部验证，保留待验收。

## 配置行为（上游字段索引）

- [ ] **CONFIG-001** `new_task_system_enabled`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 固定版本的 shared/task-system-enabled.ts 仅读取 experimental.task_system。此字段在 schema 保留，未发现独立运行入口。DSH 等效开关见 V27、CONFIG-143。

- [x] **CONFIG-002** `agent_order`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx`。V10 新进程读取 agentOrder，Atlas 排在首位。无效项、重复项和停用角色未进入选择栏。

- [x] **CONFIG-004** `disabled_mcps`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/native-tools.ts` · `src/host/index.ts`。V11 MCP_RESTRICTED 中 Context7 和 LSP 不可用。MCP_NATIVE 关闭 OMO 后同配置服务均可用。

- [x] **CONFIG-005** `disabled_agents`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V2、V3 实机修改主辅角色属性、编辑提示词、关闭或恢复启用，重启后核对选择及子会话。

- [x] **CONFIG-006** `disabled_skills`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/index.ts`。V6 禁用 debugging 后原生工具拒绝读取；在独立项目启用同名技能时命中原生版本。

- [x] **CONFIG-007** `disabled_hooks`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/schema.ts`。V5 DISABLED_HOOK、DISABLED_KEYWORD 和 EXPANSION_FILTER 三例分别限制 ULW 触发。

- [x] **CONFIG-008** `disabled_commands`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/index.ts` · `DSH commands`。V6 关闭 refactor 后重新启动 profile，原生指令不再分发该模板。

- [x] **CONFIG-009** `disabled_tools`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/host/schema.ts`。V8 原生请求中核对 Oracle 预载技能与追加文本，禁用 grep、edit、job_kill 的各层工具目录。

- [x] **CONFIG-010** `disabled_providers`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/controls.ts`。V10 DENIED_PROVIDER 禁止主角色的提供商后保留原生模式。LIMITED 禁止全部子任务提供商，ROLE_CATEGORY 允许指定提供商。

- [ ] **CONFIG-011** `mcp_env_allowlist`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [x] **CONFIG-012** `hashline_edit`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/schema.ts` · `hashlineEdit`。V44 原生默认关闭，开启及重启后均生效。原生 edit 前校验批量替换、插入、范围和过期窗口。新建、移动和删除文件走 DSH 原生工具。

- [ ] **CONFIG-013** `telemetry`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [x] **CONFIG-014** `model_fallback`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/index.ts`。V20 MODEL、BUILTIN、DISABLED、PRECEDENCE 逐项对照用户配置链、上游默认链、禁用及 runtimeFallback 优先。

- [x] **CONFIG-015** `agents`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V2、V3 实机修改主辅角色属性、编辑提示词、关闭或恢复启用，重启后核对选择及子会话。

- [x] **CONFIG-016** `categories`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V3 独立分类模型、等级和描述持久化，自定义 qa-check 启停后路由符合预期。

- [ ] **CONFIG-017** `claude_code`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原版外部扩展启用行为映射到 DSH 现有技能、命令、Agent、MCP 及插件服务的标准配置。
  - 验收 验证外部扩展按 DSH 原生配置正确参与 OmO 会话并遵守宿主权限。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [ ] **CONFIG-018** `sisyphus_agent`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 V28 已验证规划开关、plan 委派与 TDD。额外默认构建角色尚未验证。

- [x] **CONFIG-019** `comment_checker`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/comment-checker.ts` · `tests/check-comments.mjs`。V54 原生配置区分默认和自定义警告。{{comments}} 在实际请求里替换为对应的新增注释。停用时无提醒。

- [ ] **CONFIG-020** `experimental`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [ ] **CONFIG-021** `auto_update`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [x] **CONFIG-022** `skills`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `DSH skills`。V24 验证 DSH 技能注册、属性、原生同名优先、禁用与允许列表、显式委派和工具限制。按 skills-0.4.1.json 对应场景复核。

- [x] **CONFIG-023** `goal`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/index.ts` · `DSH goals`。V5 GOAL_GET 的关键词触发原生目标，maxGoalRounds 为 1，关闭触发时无该目标。

- [x] **CONFIG-025** `runtime_fallback`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/routing.ts` · `src/host/index.ts`。V8 备用模型在 SERVER 503 后接续，冷却期后恢复，配置经独立 profile 加载。

- [ ] **CONFIG-026** `background_task`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [x] **CONFIG-027** `task`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/controls.ts`。V10 DENIED_PROVIDER 禁止主角色的提供商后保留原生模式。LIMITED 禁止全部子任务提供商，ROLE_CATEGORY 允许指定提供商。

- [ ] **CONFIG-028** `notification`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [ ] **CONFIG-029** `model_capabilities`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [ ] **CONFIG-030** `openclaw`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 V30 已在临时测试环境验证 HTTP 和命令事件通知。会话永久删除事件与外部回复监听尚未通过。

- [ ] **CONFIG-031** `i18n`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [x] **CONFIG-032** `monitor`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/monitor.ts`。V19 隔离 profile 在不同 DSH 进程中分别设置启用、默认关闭、停用角色。核对实际请求工具列表和作业记录。

- [ ] **CONFIG-033** `team_mode`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 V22 支持命名团队、内联定义、原生并发和审批，终端可视化及剩余选项未通过。

- [x] **CONFIG-034** `keyword_detector`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/schema.ts`。V5 DISABLED_HOOK、DISABLED_KEYWORD 和 EXPANSION_FILTER 三例分别限制 ULW 触发。

- [x] **CONFIG-035** `babysitting`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/supervision.ts` · `src/host/index.ts` · `tests/check-supervision.mjs`。V32 DSH profile 分别设置 200 毫秒和默认两分钟。原生子任务静默 4.2 秒时，前者提醒一次，后者不提醒。

- [x] **CONFIG-036** `git_master`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/schema.ts` · `src/upstream/entry.ts`。V15 从 DSH 技能入口核对原始默认署名、自定义页脚和 Windows 环境前缀，额外检查非法前缀被拒绝。

- [ ] **CONFIG-037** `browser_automation_engine`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 V15 已验证浏览器技能筛选，外部 MCP 的启动参数和实际浏览器操作仍由 DSH 配置，未实测。

- [ ] **CONFIG-038** `websearch`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 V13 通过 DSH 配置 Exa 查询，未切换上游全部搜索后端。

- [ ] **CONFIG-039** `tmux`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [ ] **CONFIG-040** `tui`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [ ] **CONFIG-041** `sisyphus`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 V43 实测 DSH 以根会话为看板边界，未按自定义列表名在多个根会话间共享。原目录和存储路径仍在范围外。

- [x] **CONFIG-042** `ulw_execute`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/host/atlas.ts` · `src/host/index.ts` · `tests/check-atlas.mjs`。V36 原生 /ulw-execute 进入活动计划。默认提醒包含提交和后续第 8 步，关闭后不包含提交步骤且后续改为第 7 步。未执行 Git 提交。

- [x] **CONFIG-044** `default_mode`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生/内置 + 适配，以 DSH 原生 settings/插件配置为统一入口；保留适用的上游配置行为。
  - 验收 配置设置、读取、重启恢复、正常执行时实际生效。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/keywords.ts`。V5 设置自动工作、重新打开页面、新建会话、停止和退出确认。

- [x] **CONFIG-045** `agents.*.model`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V2、V3 实机修改主辅角色属性、编辑提示词、关闭或恢复启用，重启后核对选择及子会话。

- [x] **CONFIG-046** `agents.*.models`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/routing.ts` · `src/host/index.ts`。V8 MODEL_CHAIN 让第一项等级无效，实际使用下一项 omo-think / high。

- [x] **CONFIG-047** `agents.*.models_distribution`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/routing.ts`。V10 ROTATE 的两次 Oracle 实际请求依次使用同一 DSH 模型 low 和 high。

- [x] **CONFIG-048** `agents.*.fallback_models`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/routing.ts` · `src/host/index.ts`。V8 备用模型在 SERVER 503 后接续，冷却期后恢复，配置经独立 profile 加载。

- [x] **CONFIG-049** `agents.*.reasoning`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V2、V3 实机修改主辅角色属性、编辑提示词、关闭或恢复启用，重启后核对选择及子会话。

- [x] **CONFIG-051** `agents.*.category`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/controls.ts` · `src/upstream/entry.ts`。V10 ROLE_CATEGORY 和 BUDGET 分别验证 Oracle 继承分类及显式类别委派，温度 0.27、输出上限 1777。上游预算截断标记存在，尾段未进入实际请求。

- [x] **CONFIG-052** `agents.*.skills`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/schema.ts`。V8 原生请求中核对 Oracle 预载技能与追加文本，禁用 grep、edit、job_kill 的各层工具目录。

- [x] **CONFIG-053** `agents.*.temperature`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/controls.ts`。V10 切换 Sisyphus、Atlas 和关闭状态，原生请求头及回环实际接收的 temperature、maxTokens 逐一相同，退出后恢复 DSH 默认。

- [ ] **CONFIG-054** `agents.*.top_p`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [x] **CONFIG-055** `agents.*.prompt`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V2、V3 实机修改主辅角色属性、编辑提示词、关闭或恢复启用，重启后核对选择及子会话。

- [x] **CONFIG-056** `agents.*.prompt_append`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/schema.ts`。V8 原生请求中核对 Oracle 预载技能与追加文本，禁用 grep、edit、job_kill 的各层工具目录。

- [x] **CONFIG-057** `agents.*.tools`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/schema.ts`。V8 原生请求中核对 Oracle 预载技能与追加文本，禁用 grep、edit、job_kill 的各层工具目录。

- [x] **CONFIG-058** `agents.*.disable`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V2、V3 实机修改主辅角色属性、编辑提示词、关闭或恢复启用，重启后核对选择及子会话。

- [x] **CONFIG-059** `agents.*.description`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V2、V3 实机修改主辅角色属性、编辑提示词、关闭或恢复启用，重启后核对选择及子会话。

- [x] **CONFIG-060** `agents.*.mode`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/host/index.ts` · `tests/check-modes.mjs`。V58 Web 菜单与八组原生根会话验证 primary、subagent 和 all，覆盖真实委派、只读权限、ULW 替补及关闭恢复。

- [x] **CONFIG-061** `agents.*.color`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/schema.ts` · `src/client/index.tsx` · `tests/ui-modes.py`。V58 在 DSH Web 实测三个角色的六位 HEX 色条，切换至关闭时清除。设置与刷新后核对，非法颜色由原生配置拒绝。

- [x] **CONFIG-062** `agents.*.displayName`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V2、V3 实机修改主辅角色属性、编辑提示词、关闭或恢复启用，重启后核对选择及子会话。

- [x] **CONFIG-063** `agents.*.permission`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/permissions.ts` · `src/host/index.ts`。V12 PERMISSIONS 真实读写、命令通配、网页、委派和指定工具策略生效。ask 受 DSH 审批限制，allow 不扩大宿主权限，@ 与命令不可越过 task 禁止。

- [x] **CONFIG-064** `agents.*.maxTokens`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/controls.ts`。V10 切换 Sisyphus、Atlas 和关闭状态，原生请求头及回环实际接收的 temperature、maxTokens 逐一相同，退出后恢复 DSH 默认。

- [ ] **CONFIG-065** `agents.*.thinking`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [ ] **CONFIG-067** `agents.*.textVerbosity`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [ ] **CONFIG-068** `agents.*.providerOptions`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [x] **CONFIG-069** `agents.*.ultrawork`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/schema.ts`。V8 ULW_MODEL 首请求临时选中 gpt-5.5-omo-test / medium，下一次普通输入恢复。

- [x] **CONFIG-070** `agents.*.compaction`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/compaction.ts` · `src/host/index.ts` · `tests/check-summaries.mjs`。V50 主角色和 Oracle 的摘要使用独立 DSH 模型，未配置或不可达时沿用宿主摘要模型。压缩及冷恢复后原对话模型不变。

- [ ] **CONFIG-071** `agents.*.thinking.type`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [ ] **CONFIG-072** `agents.*.thinking.budgetTokens`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [x] **CONFIG-073** `agents.*.ultrawork.model`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/schema.ts`。V8 ULW_MODEL 首请求临时选中 gpt-5.5-omo-test / medium，下一次普通输入恢复。

- [x] **CONFIG-074** `agents.*.ultrawork.reasoning`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/schema.ts`。V8 ULW_MODEL 首请求临时选中 gpt-5.5-omo-test / medium，下一次普通输入恢复。

- [x] **CONFIG-076** `agents.*.compaction.model`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/compaction.ts` · `src/host/index.ts` · `tests/check-summaries.mjs`。V50 主角色和 Oracle 的摘要使用独立 DSH 模型，未配置或不可达时沿用宿主摘要模型。压缩及冷恢复后原对话模型不变。

- [x] **CONFIG-077** `agents.*.compaction.reasoning`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/compaction.ts` · `src/host/index.ts` · `tests/check-summaries.mjs`。V50 本机请求实测 high、low、medium 和未设置四种情况。无效的等级回到 DSH 摘要配置，未影响对话等级。

- [x] **CONFIG-079** `categories.*.description`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V3 独立分类模型、等级和描述持久化，自定义 qa-check 启停后路由符合预期。

- [x] **CONFIG-080** `categories.*.model`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V3 独立分类模型、等级和描述持久化，自定义 qa-check 启停后路由符合预期。

- [x] **CONFIG-081** `categories.*.models`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/routing.ts` · `src/host/index.ts`。V8 Deep 的两个模型轮换，连续两次原生请求都采用 maxTokens 2456。

- [x] **CONFIG-082** `categories.*.models_distribution`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/routing.ts` · `src/host/index.ts`。V8 Deep 的两个模型轮换，连续两次原生请求都采用 maxTokens 2456。

- [x] **CONFIG-084** `categories.*.reasoning`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V3 独立分类模型、等级和描述持久化，自定义 qa-check 启停后路由符合预期。

- [x] **CONFIG-086** `categories.*.temperature`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/controls.ts` · `src/upstream/entry.ts`。V10 ROLE_CATEGORY 和 BUDGET 分别验证 Oracle 继承分类及显式类别委派，温度 0.27、输出上限 1777。上游预算截断标记存在，尾段未进入实际请求。

- [ ] **CONFIG-087** `categories.*.top_p`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [x] **CONFIG-088** `categories.*.max_tokens`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/routing.ts` · `src/host/index.ts`。V8 Deep 的两个模型轮换，连续两次原生请求都采用 maxTokens 2456。

- [ ] **CONFIG-089** `categories.*.provider_options`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [ ] **CONFIG-091** `categories.*.thinking`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [ ] **CONFIG-093** `categories.*.textVerbosity`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [x] **CONFIG-094** `categories.*.tools`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/schema.ts`。V8 原生请求中核对 Oracle 预载技能与追加文本，禁用 grep、edit、job_kill 的各层工具目录。

- [x] **CONFIG-095** `categories.*.prompt_append`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/schema.ts`。V8 原生请求中核对 Oracle 预载技能与追加文本，禁用 grep、edit、job_kill 的各层工具目录。

- [x] **CONFIG-096** `categories.*.max_prompt_tokens`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/controls.ts` · `src/upstream/entry.ts`。V10 ROLE_CATEGORY 和 BUDGET 分别验证 Oracle 继承分类及显式类别委派，温度 0.27、输出上限 1777。上游预算截断标记存在，尾段未进入实际请求。

- [x] **CONFIG-097** `categories.*.is_unstable_agent`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/supervision.ts` · `src/host/index.ts` · `tests/check-supervision.mjs`。V32 quick 可显式开启，自动识别 Gemini，设置 false 后同一模型不再触发。同步任务只交付一份结果。

- [x] **CONFIG-098** `categories.*.disable`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/client/index.tsx` · `src/host/index.ts`。V3 独立分类模型、等级和描述持久化，自定义 qa-check 启停后路由符合预期。

- [ ] **CONFIG-099** `categories.*.warn_unavailable`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 固定版本的 OpenCode 插件只在配置 schema 声明此字段。实际分类警告读取位于适用范围外的 omo-senpi，未将声明算作运行验证。

- [ ] **CONFIG-100** `categories.*.thinking.type`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [ ] **CONFIG-101** `categories.*.thinking.budgetTokens`
  - 来源 [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [x] **CONFIG-102** `background_task.enabled`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/child-guard.ts` · `src/host/index.ts`。V15 复用上游 loop-detector。连续相同参数 5 次和累计不同参数 10 次触发原生中止。停用重复检测后 7 次重复可完成。

- [x] **CONFIG-103** `background_task.maxToolCalls`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/child-guard.ts` · `src/host/index.ts`。V15 复用上游 loop-detector。连续相同参数 5 次和累计不同参数 10 次触发原生中止。停用重复检测后 7 次重复可完成。

- [x] **CONFIG-104** `background_task.consecutiveThreshold`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/child-guard.ts` · `src/host/index.ts`。V15 复用上游 loop-detector。连续相同参数 5 次和累计不同参数 10 次触发原生中止。停用重复检测后 7 次重复可完成。

- [x] **CONFIG-105** `background_task.defaultConcurrency`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 沿用 DSH 原生子智能体的有效 maxActiveSubagents 及容量管理，执行限制配置统一从 DSH 读取。
  - 验收 修改宿主原生并行设置并执行后台委派，核对原生容量接纳、到达上限和后续容量释放。
  - 实现位置及证据 `DSH subagent 原生配置`。V4 独立 profile 的原生 depth 0/1/2、并行上限 1 与释放后派发通过。

- [ ] **CONFIG-106** `background_task.providerConcurrency`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 使用 DSH 原生模型提供商的有效并发能力及原生子代理 admission，具体限制遵循宿主原生设置。
  - 验收 执行同一及不同提供商的并行任务，核对原生容量与提供商相关实际行为，记录宿主支持的粒度。
  - 实现位置及证据 原生容量与深度测试已完成。其余后台调度项需先核对 DSH 原生能力，再测本项的独立行为。

- [ ] **CONFIG-107** `background_task.modelConcurrency`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 使用 DSH 原生模型并发能力及原生子代理 admission，具体限制遵循宿主原生设置。
  - 验收 执行同一及不同模型的并行任务，核对原生容量及模型相关实际行为，记录宿主支持的粒度。
  - 实现位置及证据 原生容量与深度测试已完成。其余后台调度项需先核对 DSH 原生能力，再测本项的独立行为。

- [x] **CONFIG-108** `background_task.maxDepth`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 直接读取 DSH 原生子智能体 maxDepth，所有 OmO 委派路径统一遵守该值。
  - 验收 修改 DSH 原生设置，测试深度 0、1 和多级嵌套，核对超限拒绝及即时生效。
  - 实现位置及证据 `DSH subagent 原生配置`。V4 独立 profile 的原生 depth 0/1/2、并行上限 1 与释放后派发通过。

- [ ] **CONFIG-109** `background_task.maxLiveDescendantsPerRoot`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 使用 DSH 原生每棵会话树的 maxActiveSubagents 与 admission 容量管理。
  - 验收 在真实并行执行中达到、超过并释放容量，核对包含嵌套及冷恢复的原生限制。
  - 实现位置及证据 原生容量与深度测试已完成。其余后台调度项需先核对 DSH 原生能力，再测本项的独立行为。

- [x] **CONFIG-110** `background_task.staleTimeoutMs`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/background-lifecycle.ts` · `tests/check-lifetime.mjs`。V49 Oracle 调用 glob 后无新进展，超过配置的 60000 毫秒后由 DSH 中止。持续输出的对照任务完成。

- [x] **CONFIG-111** `background_task.messageStalenessTimeoutMs`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/background-lifecycle.ts` · `tests/check-lifetime.mjs`。V49 从启动起没有活动的 Oracle 触发独立首响应超时。原生通知和工具结果均指出同一项配置。

- [ ] **CONFIG-112** `background_task.taskTtlMs`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V49 运行中与团队成员豁免、按最后活动计算和边界值已通过可控时钟测试。尚缺真实 DSH 非活跃状态持续过期的完整观测。

- [ ] **CONFIG-113** `background_task.sessionGoneTimeoutMs`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V49 连续三次缺失、查询失败保护、已落盘会话及异步恢复已通过可控时钟测试。尚未复现宿主后台运行途中会话确实消失的条件。

- [x] **CONFIG-114** `background_task.taskCleanupDelayMs`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/background-lifecycle.ts` · `tests/check-lifetime.mjs`。V49 清除计时后，从原生会话读回相同结果。重启后仍能读取，未残留耗时或过期原因。

- [x] **CONFIG-115** `background_task.syncPollTimeoutMs`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/supervision.ts` · `src/host/index.ts` · `tests/check-supervision.mjs`。V32 syncPollTimeoutMs 设置为 60000。模拟 69 秒延迟，子会话 aborted、主会话 completed，超时错误保留子会话 ID。

- [x] **CONFIG-116** `background_task.circuitBreaker`
  - 来源 [packages/omo-opencode/src/config/schema/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/background-task.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/child-guard.ts` · `src/host/index.ts`。V15 复用上游 loop-detector。连续相同参数 5 次和累计不同参数 10 次触发原生中止。停用重复检测后 7 次重复可完成。

- [x] **CONFIG-117** `babysitting.timeout_ms`
  - 来源 [packages/omo-opencode/src/config/schema/babysitting.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/babysitting.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/supervision.ts` · `src/host/index.ts` · `tests/check-supervision.mjs`。V32 DSH profile 分别设置 200 毫秒和默认两分钟。原生子任务静默 4.2 秒时，前者提醒一次，后者不提醒。

- [x] **CONFIG-118** `browser_automation_engine.provider`
  - 来源 [packages/omo-opencode/src/config/schema/browser-automation.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/browser-automation.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/schema.ts`。V15 browserProvider 设为 dev-browser 时，DSH 接受对应技能，拒绝未选的内置 playwright。已有宿主技能不受此筛选影响。

- [ ] **CONFIG-119** `browser_automation_engine.playwright_mcp_args`
  - 来源 [packages/omo-opencode/src/config/schema/browser-automation.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/browser-automation.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [ ] **CONFIG-120** `claude_code.mcp`
  - 来源 [packages/omo-opencode/src/config/schema/claude-code.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/claude-code.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 DSH 已承担技能发现，尚未核验该扩展字段的加载及优先级行为。

- [ ] **CONFIG-121** `claude_code.commands`
  - 来源 [packages/omo-opencode/src/config/schema/claude-code.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/claude-code.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 DSH 已承担技能发现，尚未核验该扩展字段的加载及优先级行为。

- [ ] **CONFIG-122** `claude_code.skills`
  - 来源 [packages/omo-opencode/src/config/schema/claude-code.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/claude-code.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 DSH 已承担技能发现，尚未核验该扩展字段的加载及优先级行为。

- [ ] **CONFIG-123** `claude_code.agents`
  - 来源 [packages/omo-opencode/src/config/schema/claude-code.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/claude-code.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 DSH 已承担技能发现，尚未核验该扩展字段的加载及优先级行为。

- [ ] **CONFIG-124** `claude_code.hooks`
  - 来源 [packages/omo-opencode/src/config/schema/claude-code.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/claude-code.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 DSH 已承担技能发现，尚未核验该扩展字段的加载及优先级行为。

- [ ] **CONFIG-125** `claude_code.plugins`
  - 来源 [packages/omo-opencode/src/config/schema/claude-code.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/claude-code.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 DSH 已承担技能发现，尚未核验该扩展字段的加载及优先级行为。

- [ ] **CONFIG-126** `claude_code.plugins_override`
  - 来源 [packages/omo-opencode/src/config/schema/claude-code.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/claude-code.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 DSH 已承担技能发现，尚未核验该扩展字段的加载及优先级行为。

- [ ] **CONFIG-127** `claude_code.anthropic_provider`
  - 来源 [packages/omo-opencode/src/config/schema/claude-code.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/claude-code.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 DSH 已承担技能发现，尚未核验该扩展字段的加载及优先级行为。

- [x] **CONFIG-128** `comment_checker.custom_prompt`
  - 来源 [packages/omo-opencode/src/config/schema/comment-checker.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/comment-checker.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/comment-checker.ts` · `tests/check-comments.mjs`。V54 原生配置区分默认和自定义警告。{{comments}} 在实际请求里替换为对应的新增注释。停用时无提醒。

- [x] **CONFIG-129** `default_mode.ultrawork`
  - 来源 [packages/omo-opencode/src/config/schema/default-mode.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/default-mode.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/keywords.ts`。V5 设置自动工作、重新打开页面、新建会话、停止和退出确认。

- [x] **CONFIG-130** `default_mode.goal`
  - 来源 [packages/omo-opencode/src/config/schema/default-mode.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/default-mode.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `DSH goals`。V5 GOAL_GET 的关键词触发原生目标，maxGoalRounds 为 1，关闭触发时无该目标。

- [x] **CONFIG-131** `experimental.dynamic_context_pruning.enabled`
  - 来源 [packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/pruning.ts` · `src/host/index.ts` · `tests/check-pruning.mjs`。V33 开启后仅替换较早的重复纯文本结果，同一原生会话冷启动复查成功。停用、关闭 OMO 和再次超限时交回宿主恢复。

- [x] **CONFIG-132** `experimental.dynamic_context_pruning.notification`
  - 来源 [packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/pruning.ts` · `src/host/index.ts` · `tests/check-pruning.mjs`。V33 对照 detailed、minimal、off 三种原生工具结果标记，均保留最新结果和工具调用 ID。

- [x] **CONFIG-133** `experimental.dynamic_context_pruning.turn_protection`
  - 来源 [packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/pruning.ts` · `src/host/index.ts` · `tests/check-pruning.mjs`。V33 配置保护最近 3 步时不去重，1 步只替换第一次结果。禁用后同一请求可正常去重。

- [x] **CONFIG-134** `experimental.dynamic_context_pruning.protected_tools`
  - 来源 [packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/pruning.ts` · `src/host/index.ts` · `tests/check-pruning.mjs`。V33 protectedTools 加入 read 后跳过去重。由宿主独立决定是否裁剪和摘要。

- [x] **CONFIG-135** `experimental.dynamic_context_pruning.strategies`
  - 来源 [packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/pruning.ts` · `src/host/index.ts` · `tests/check-pruning.mjs`。V33 上游实际调用的策略为 deduplication。设置为 false 后不再发送重复标记，使用宿主超限恢复。

- [x] **CONFIG-136** `experimental.dynamic_context_pruning.turn_protection.enabled`
  - 来源 [packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/pruning.ts` · `src/host/index.ts` · `tests/check-pruning.mjs`。V33 配置保护最近 3 步时不去重，1 步只替换第一次结果。禁用后同一请求可正常去重。

- [x] **CONFIG-137** `experimental.dynamic_context_pruning.turn_protection.turns`
  - 来源 [packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/pruning.ts` · `src/host/index.ts` · `tests/check-pruning.mjs`。V33 配置保护最近 3 步时不去重，1 步只替换第一次结果。禁用后同一请求可正常去重。

- [x] **CONFIG-138** `experimental.dynamic_context_pruning.strategies.deduplication`
  - 来源 [packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/dynamic-context-pruning.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/pruning.ts` · `src/host/index.ts` · `tests/check-pruning.mjs`。V33 上游实际调用的策略为 deduplication。设置为 false 后不再发送重复标记，使用宿主超限恢复。

- [x] **CONFIG-139** `experimental.aggressive_truncation`
  - 来源 [packages/omo-opencode/src/config/schema/experimental.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/experimental.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/truncation.ts` · `src/host/pruning.ts` · `tests/check-pruning.mjs`。V52 6030/5200 超限时先裁剪第二条较大的结果，按 DSH 实际节省量决定是否继续压缩，覆盖关闭和统计未知。

- [x] **CONFIG-140** `experimental.preemptive_compaction`
  - 来源 [packages/omo-opencode/src/config/schema/experimental.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/experimental.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `DSH compaction-basic` · `tests/native-policies.ps1`。V14 验证宿主 auto 开关、压力阈值及摘要模型，开关作用于 DSH profile。

- [x] **CONFIG-141** `experimental.truncate_all_tool_outputs`
  - 来源 [packages/omo-opencode/src/config/schema/experimental.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/experimental.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/pruning.ts` · `src/host/index.ts` · `tests/check-pruning.mjs`。V33 ALL 在正常请求前对两次大结果分别执行 DSH 原生裁剪。停用或关闭工具截断钩子后保留原文。

- [x] **CONFIG-142** `experimental.dynamic_context_pruning`
  - 来源 [packages/omo-opencode/src/config/schema/experimental.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/experimental.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/pruning.ts` · `src/host/index.ts` · `tests/check-pruning.mjs`。V33 开启后仅替换较早的重复纯文本结果，同一原生会话冷启动复查成功。停用、关闭 OMO 和再次超限时交回宿主恢复。

- [x] **CONFIG-143** `experimental.task_system`
  - 来源 [packages/omo-opencode/src/config/schema/experimental.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/experimental.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/schema.ts` · `src/upstream/entry.ts` · `DSH agentTeams`。V27 可选 taskSystem 按可用看板启用上游任务提示，直接复用 DSH 原生任务、权限及版本检查。

- [ ] **CONFIG-144** `experimental.plugin_load_timeout_ms`
  - 来源 [packages/omo-opencode/src/config/schema/experimental.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/experimental.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [ ] **CONFIG-145** `experimental.safe_hook_creation`
  - 来源 [packages/omo-opencode/src/config/schema/experimental.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/experimental.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [x] **CONFIG-146** `experimental.disable_omo_env`
  - 来源 [packages/omo-opencode/src/config/schema/experimental.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/experimental.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V37 模型请求实测 Sisyphus、Hephaestus、Librarian 默认各一份环境段。关闭后移除，Oracle 和 Atlas 不添加。

- [x] **CONFIG-147** `experimental.hashline_edit`
  - 来源 [packages/omo-opencode/src/config/schema/experimental.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/experimental.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/schema.ts` · `hashlineEdit`。V44 固定源码中的实验字段仅作声明。真实注册和读增强都取顶层开关。与 CONFIG-012 共用同一已实测的 DSH 行为，不另设旧别名。

- [x] **CONFIG-148** `experimental.model_fallback_title`
  - 来源 [packages/omo-opencode/src/config/schema/experimental.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/experimental.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/fallback-title.ts` · `tests/check-atlas.mjs`。V37 真实回退后标题含新模型和等级。默认关闭，手工标题在开关开启时仍保留。

- [x] **CONFIG-149** `experimental.max_tools`
  - 来源 [packages/omo-opencode/src/config/schema/experimental.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/experimental.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/tool-pool.ts` · `tests/check-registry.mjs`。V34 复用固定提交 trimToolsToCap。验证 1、3、4 和不限量的实际模型请求，原生工具不占用 OMO 限额。

- [ ] **CONFIG-150** `experimental.disable_live_parent_wake_routing`
  - 来源 [packages/omo-opencode/src/config/schema/experimental.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/experimental.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [x] **CONFIG-151** `fallback_models.*.model`
  - 来源 [packages/omo-opencode/src/config/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/fallback-models.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/routing.ts` · `src/host/index.ts`。V8 备用模型在 SERVER 503 后接续，冷却期后恢复，配置经独立 profile 加载。

- [x] **CONFIG-152** `fallback_models.*.reasoning`
  - 来源 [packages/omo-opencode/src/config/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/fallback-models.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/controls.ts` · `src/host/index.ts`。V10 FALLBACK_OPTIONS 主路由返回 503 后切换到备用候选，实际 DSH 请求携带 medium、0.39 及 2321 的配置。

- [x] **CONFIG-155** `fallback_models.*.temperature`
  - 来源 [packages/omo-opencode/src/config/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/fallback-models.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/controls.ts` · `src/host/index.ts`。V10 FALLBACK_OPTIONS 主路由返回 503 后切换到备用候选，实际 DSH 请求携带 medium、0.39 及 2321 的配置。

- [ ] **CONFIG-156** `fallback_models.*.top_p`
  - 来源 [packages/omo-opencode/src/config/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/fallback-models.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [x] **CONFIG-157** `fallback_models.*.maxTokens`
  - 来源 [packages/omo-opencode/src/config/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/fallback-models.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/controls.ts` · `src/host/index.ts`。V10 FALLBACK_OPTIONS 主路由返回 503 后切换到备用候选，实际 DSH 请求携带 medium、0.39 及 2321 的配置。

- [ ] **CONFIG-158** `fallback_models.*.thinking`
  - 来源 [packages/omo-opencode/src/config/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/fallback-models.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [ ] **CONFIG-159** `fallback_models.*.thinking.type`
  - 来源 [packages/omo-opencode/src/config/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/fallback-models.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [ ] **CONFIG-160** `fallback_models.*.thinking.budgetTokens`
  - 来源 [packages/omo-opencode/src/config/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/fallback-models.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [x] **CONFIG-161** `git_master.commit_footer`
  - 来源 [packages/omo-opencode/src/config/schema/git-master.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/git-master.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/schema.ts` · `src/upstream/entry.ts`。V15 从 DSH 技能入口核对原始默认署名、自定义页脚和 Windows 环境前缀，额外检查非法前缀被拒绝。

- [x] **CONFIG-162** `git_master.include_co_authored_by`
  - 来源 [packages/omo-opencode/src/config/schema/git-master.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/git-master.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/schema.ts` · `src/upstream/entry.ts`。V15 从 DSH 技能入口核对原始默认署名、自定义页脚和 Windows 环境前缀，额外检查非法前缀被拒绝。

- [x] **CONFIG-163** `git_master.git_env_prefix`
  - 来源 [packages/omo-opencode/src/config/schema/git-master.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/git-master.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/schema.ts` · `src/upstream/entry.ts`。V15 从 DSH 技能入口核对原始默认署名、自定义页脚和 Windows 环境前缀，额外检查非法前缀被拒绝。

- [x] **CONFIG-164** `goal.enabled`
  - 来源 [packages/omo-opencode/src/config/schema/goal.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/goal.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/tool-pool.ts` · `tests/check-registry.mjs`。V34 goalTools 显式关闭后停用三项工具与自动目标。关闭插件恢复原生工具，原生 /goal 命令由 DSH 管理。

- [x] **CONFIG-165** `goal.auto_start`
  - 来源 [packages/omo-opencode/src/config/schema/goal.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/goal.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `DSH goals`。V5 GOAL_GET 的关键词触发原生目标，maxGoalRounds 为 1，关闭触发时无该目标。

- [x] **CONFIG-166** `goal.default_max_iterations`
  - 来源 [packages/omo-opencode/src/config/schema/goal.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/goal.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `DSH goals`。V5 GOAL_GET 的关键词触发原生目标，maxGoalRounds 为 1，关闭触发时无该目标。

- [ ] **CONFIG-167** `i18n.locale`
  - 来源 [packages/omo-opencode/src/config/schema/i18n.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/i18n.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [ ] **CONFIG-168** `model_capabilities.*.enabled`
  - 来源 [packages/omo-opencode/src/config/schema/model-capabilities.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/model-capabilities.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [ ] **CONFIG-169** `model_capabilities.*.auto_refresh_on_start`
  - 来源 [packages/omo-opencode/src/config/schema/model-capabilities.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/model-capabilities.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [ ] **CONFIG-170** `model_capabilities.*.refresh_timeout_ms`
  - 来源 [packages/omo-opencode/src/config/schema/model-capabilities.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/model-capabilities.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [ ] **CONFIG-171** `model_capabilities.*.source_url`
  - 来源 [packages/omo-opencode/src/config/schema/model-capabilities.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/model-capabilities.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [x] **CONFIG-172** `monitor.enabled`
  - 来源 [packages/omo-opencode/src/config/schema/monitor.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/monitor.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/monitor.ts`。V19 隔离 profile 在不同 DSH 进程中分别设置启用、默认关闭、停用角色。核对实际请求工具列表和作业记录。

- [x] **CONFIG-173** `monitor.live_mode_enabled`
  - 来源 [packages/omo-opencode/src/config/schema/monitor.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/monitor.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/monitor.ts`。V19 STOP 在实时开关关闭时降为 idle，LIVE 在原生作业未退出时收到匹配输出。

- [x] **CONFIG-174** `monitor.allowed_commands`
  - 来源 [packages/omo-opencode/src/config/schema/monitor.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/monitor.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/monitor.ts`。V19 ALLOW、MATCH、REJECT 分别核对程序名、完整命令和拒绝。追加准入条件始终服从 DSH 工具审批。

- [x] **CONFIG-175** `monitor.max_monitors_per_session`
  - 来源 [packages/omo-opencode/src/config/schema/monitor.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/monitor.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/monitor.ts`。V19 LIMIT 配置单会话上限为 1，第二次启动被拒。另验证并发预占和释放后可重用。

- [x] **CONFIG-176** `monitor.max_runtime_ms`
  - 来源 [packages/omo-opencode/src/config/schema/monitor.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/monitor.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/monitor.ts`。V19 TIMEOUT 配置 1100 毫秒，由 DSH 回收作业并记录 max_runtime_ms 原因。

- [x] **CONFIG-177** `monitor.batch_max_lines`
  - 来源 [packages/omo-opencode/src/config/schema/monitor.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/monitor.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/monitor.ts` · `src/host/monitor-stream.ts`。V19 MATCH 设置 2 行分批，模型收到分批通知。单测分别验证数量、长度和定时条件。

- [x] **CONFIG-178** `monitor.batch_max_bytes`
  - 来源 [packages/omo-opencode/src/config/schema/monitor.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/monitor.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/monitor.ts` · `src/host/monitor-stream.ts`。V19 设置 1024 阈值。上游批处理器对 1023 个 ASCII 字符不发送，追加一字符后发送，行数及时间均未到阈值。

- [x] **CONFIG-179** `monitor.flush_interval_ms`
  - 来源 [packages/omo-opencode/src/config/schema/monitor.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/monitor.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/monitor.ts` · `src/host/monitor-stream.ts`。V19 LIVE 设置 250 毫秒，原生进程仍在执行时投递。单测验证等待和销毁时取消。

- [x] **CONFIG-180** `monitor.ring_max_lines`
  - 来源 [packages/omo-opencode/src/config/schema/monitor.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/monitor.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/monitor.ts` · `src/host/monitor-stream.ts`。V19 MATCH 每类保留 2 行，三条匹配淘汰一条，未匹配行仍可独立查询。

- [x] **CONFIG-181** `monitor.line_max_bytes`
  - 来源 [packages/omo-opencode/src/config/schema/monitor.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/monitor.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/monitor.ts` · `src/host/monitor-stream.ts`。V19 DSH 解析 256 字节阈值。监控单测在同一分行代码上验证 300 字节长行标注截断并保留 256 字节。

- [x] **CONFIG-182** `monitor.pattern_max_length`
  - 来源 [packages/omo-opencode/src/config/schema/monitor.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/monitor.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/monitor.ts` · `src/host/monitor-stream.ts`。V19 PATTERN 的 5 字符上限和 BAD 的危险嵌套量词均在作业创建前拒绝。

- [ ] **CONFIG-183** `notification.force_enable`
  - 来源 [packages/omo-opencode/src/config/schema/notification.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/notification.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [x] **CONFIG-184** `openclaw.type`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/gateway.ts` · `src/host/schema.ts` · `tests/check-gateway.mjs`。V30 在隔离 DSH 配置中实测事件、映射、参数、开关、回环 POST 和 PUT、请求头、超时与原生命令权限。未发送外部消息。

- [x] **CONFIG-185** `openclaw.url`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/gateway.ts` · `src/host/schema.ts` · `tests/check-gateway.mjs`。V30 在隔离 DSH 配置中实测事件、映射、参数、开关、回环 POST 和 PUT、请求头、超时与原生命令权限。未发送外部消息。

- [x] **CONFIG-186** `openclaw.method`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/gateway.ts` · `src/host/schema.ts` · `tests/check-gateway.mjs`。V30 在隔离 DSH 配置中实测事件、映射、参数、开关、回环 POST 和 PUT、请求头、超时与原生命令权限。未发送外部消息。

- [x] **CONFIG-187** `openclaw.headers`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/gateway.ts` · `src/host/schema.ts` · `tests/check-gateway.mjs`。V30 在隔离 DSH 配置中实测事件、映射、参数、开关、回环 POST 和 PUT、请求头、超时与原生命令权限。未发送外部消息。

- [x] **CONFIG-188** `openclaw.command`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/gateway.ts` · `src/host/schema.ts` · `tests/check-gateway.mjs`。V30 在隔离 DSH 配置中实测事件、映射、参数、开关、回环 POST 和 PUT、请求头、超时与原生命令权限。未发送外部消息。

- [x] **CONFIG-189** `openclaw.timeout`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/gateway.ts` · `src/host/schema.ts` · `tests/check-gateway.mjs`。V30 在隔离 DSH 配置中实测事件、映射、参数、开关、回环 POST 和 PUT、请求头、超时与原生命令权限。未发送外部消息。

- [x] **CONFIG-190** `openclaw.enabled`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/gateway.ts` · `src/host/schema.ts` · `tests/check-gateway.mjs`。V30 在隔离 DSH 配置中实测事件、映射、参数、开关、回环 POST 和 PUT、请求头、超时与原生命令权限。未发送外部消息。

- [x] **CONFIG-191** `openclaw.gateway`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/gateway.ts` · `src/host/schema.ts` · `tests/check-gateway.mjs`。V30 在隔离 DSH 配置中实测事件、映射、参数、开关、回环 POST 和 PUT、请求头、超时与原生命令权限。未发送外部消息。

- [x] **CONFIG-192** `openclaw.instruction`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/gateway.ts` · `src/host/schema.ts` · `tests/check-gateway.mjs`。V30 在隔离 DSH 配置中实测事件、映射、参数、开关、回环 POST 和 PUT、请求头、超时与原生命令权限。未发送外部消息。

- [ ] **CONFIG-193** `openclaw.discordBotToken`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V30 已验证发出通知的本机回环路径。未启用外部平台监听或测试从外部回复到原生会话。

- [ ] **CONFIG-194** `openclaw.discordChannelId`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V30 已验证发出通知的本机回环路径。未启用外部平台监听或测试从外部回复到原生会话。

- [ ] **CONFIG-195** `openclaw.discordMention`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V30 已验证发出通知的本机回环路径。未启用外部平台监听或测试从外部回复到原生会话。

- [ ] **CONFIG-196** `openclaw.authorizedDiscordUserIds`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V30 已验证发出通知的本机回环路径。未启用外部平台监听或测试从外部回复到原生会话。

- [ ] **CONFIG-197** `openclaw.telegramBotToken`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V30 已验证发出通知的本机回环路径。未启用外部平台监听或测试从外部回复到原生会话。

- [ ] **CONFIG-198** `openclaw.telegramChatId`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V30 已验证发出通知的本机回环路径。未启用外部平台监听或测试从外部回复到原生会话。

- [ ] **CONFIG-199** `openclaw.pollIntervalMs`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V30 已验证发出通知的本机回环路径。未启用外部平台监听或测试从外部回复到原生会话。

- [ ] **CONFIG-200** `openclaw.rateLimitPerMinute`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V30 已验证发出通知的本机回环路径。未启用外部平台监听或测试从外部回复到原生会话。

- [ ] **CONFIG-201** `openclaw.maxMessageLength`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V30 已验证发出通知的本机回环路径。未启用外部平台监听或测试从外部回复到原生会话。

- [ ] **CONFIG-202** `openclaw.includePrefix`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V30 已验证发出通知的本机回环路径。未启用外部平台监听或测试从外部回复到原生会话。

- [x] **CONFIG-203** `openclaw.gateways`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/gateway.ts` · `src/host/schema.ts` · `tests/check-gateway.mjs`。V30 在隔离 DSH 配置中实测事件、映射、参数、开关、回环 POST 和 PUT、请求头、超时与原生命令权限。未发送外部消息。

- [x] **CONFIG-204** `openclaw.hooks`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/gateway.ts` · `src/host/schema.ts` · `tests/check-gateway.mjs`。V30 在隔离 DSH 配置中实测事件、映射、参数、开关、回环 POST 和 PUT、请求头、超时与原生命令权限。未发送外部消息。

- [ ] **CONFIG-205** `openclaw.replyListener`
  - 来源 [packages/omo-opencode/src/config/schema/openclaw.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/openclaw.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V30 已验证发出通知的本机回环路径。未启用外部平台监听或测试从外部回复到原生会话。

- [x] **CONFIG-210** `runtime_fallback.enabled`
  - 来源 [packages/omo-opencode/src/config/schema/runtime-fallback.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/runtime-fallback.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/routing.ts` · `src/host/index.ts`。V8 备用模型在 SERVER 503 后接续，冷却期后恢复，配置经独立 profile 加载。

- [x] **CONFIG-211** `runtime_fallback.retry_on_errors`
  - 来源 [packages/omo-opencode/src/config/schema/runtime-fallback.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/runtime-fallback.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/routing.ts`。V14 模拟 503，关闭回退或仅允许 429 时未回退。分别限制 1、2 次，第三个模型仅在第二种设置下开始工作。

- [x] **CONFIG-212** `runtime_fallback.max_fallback_attempts`
  - 来源 [packages/omo-opencode/src/config/schema/runtime-fallback.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/runtime-fallback.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/host/routing.ts`。V14 模拟 503，关闭回退或仅允许 429 时未回退。分别限制 1、2 次，第三个模型仅在第二种设置下开始工作。

- [x] **CONFIG-213** `runtime_fallback.cooldown_seconds`
  - 来源 [packages/omo-opencode/src/config/schema/runtime-fallback.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/runtime-fallback.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/routing.ts` · `src/host/index.ts`。V8 备用模型在 SERVER 503 后接续，冷却期后恢复，配置经独立 profile 加载。

- [x] **CONFIG-214** `runtime_fallback.timeout_seconds`
  - 来源 [packages/omo-opencode/src/config/schema/runtime-fallback.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/runtime-fallback.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/watchdog.ts` · `src/host/index.ts`。V20 WAIT 确认静默超时后在同一会话切换，设置 0 和无可用候选时不取消原请求。

- [x] **CONFIG-215** `runtime_fallback.first_prompt_timeout_seconds`
  - 来源 [packages/omo-opencode/src/config/schema/runtime-fallback.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/runtime-fallback.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/watchdog.ts` · `src/host/index.ts`。V20 CHILD 仅第一次请求超时，在同一 Oracle 子会话换模并向原父会话提交结果。CHILD_OFF 等待原请求完成。

- [x] **CONFIG-216** `runtime_fallback.notify_on_fallback`
  - 来源 [packages/omo-opencode/src/config/schema/runtime-fallback.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/runtime-fallback.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/index.ts`。V20 MODEL 有独立 DSH 模型通知，SILENT 不产生通知，两条路径均完成换模。

- [x] **CONFIG-217** `runtime_fallback.restore_primary_after_cooldown`
  - 来源 [packages/omo-opencode/src/config/schema/runtime-fallback.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/runtime-fallback.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/routing.ts` · `src/host/index.ts`。V8 备用模型在 SERVER 503 后接续，冷却期后恢复，配置经独立 profile 加载。

- [x] **CONFIG-218** `sisyphus_agent.disabled`
  - 来源 [packages/omo-opencode/src/config/schema/sisyphus-agent.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/sisyphus-agent.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V10 SISYPHUS_DISABLED、HEPHAESTUS_BLOCKED、HEPHAESTUS_OVERRIDE 分别验证主角色停用、GPT 默认门槛和非 GPT 显式开放。

- [ ] **CONFIG-219** `sisyphus_agent.default_builder_enabled`
  - 来源 [packages/omo-opencode/src/config/schema/sisyphus-agent.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/sisyphus-agent.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [x] **CONFIG-220** `sisyphus_agent.planner_enabled`
  - 来源 [packages/omo-opencode/src/config/schema/sisyphus-agent.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/sisyphus-agent.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/host/index.ts` · `src/upstream/entry.ts`。V28 规划开启、禁用、委派别名、自定义优先、默认 TDD 和关闭 TDD 均从实际请求与子会话记录复核。

- [x] **CONFIG-221** `sisyphus_agent.replace_plan`
  - 来源 [packages/omo-opencode/src/config/schema/sisyphus-agent.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/sisyphus-agent.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/host/index.ts` · `src/upstream/entry.ts`。V28 规划开启、禁用、委派别名、自定义优先、默认 TDD 和关闭 TDD 均从实际请求与子会话记录复核。

- [x] **CONFIG-222** `sisyphus_agent.tdd`
  - 来源 [packages/omo-opencode/src/config/schema/sisyphus-agent.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/sisyphus-agent.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/config.ts` · `src/host/index.ts` · `src/upstream/entry.ts`。V28 规划开启、禁用、委派别名、自定义优先、默认 TDD 和关闭 TDD 均从实际请求与子会话记录复核。

- [ ] **CONFIG-224** `sisyphus.task_list_id`
  - 来源 [packages/omo-opencode/src/config/schema/sisyphus.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/sisyphus.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V43 实测 DSH 以根会话为看板边界，未按自定义列表名在多个根会话间共享。原目录和存储路径仍在范围外。

- [ ] **CONFIG-226** `sisyphus.tasks`
  - 来源 [packages/omo-opencode/src/config/schema/sisyphus.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/sisyphus.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V43 实测 DSH 以根会话为看板边界，未按自定义列表名在多个根会话间共享。原目录和存储路径仍在范围外。

- [x] **CONFIG-227** `skills.description`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `DSH skill-filesystem` · `tests/native-policies.ps1`。V14 使用 DSH customSkillDirs 和 SKILL.md，在真实请求中核对技能描述、正文与模型调用禁用，V6 对照项目目录的同名技能优先级。

- [x] **CONFIG-228** `skills.template`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `DSH skill-filesystem` · `tests/native-policies.ps1`。V14 使用 DSH customSkillDirs 和 SKILL.md，在真实请求中核对技能描述、正文与模型调用禁用，V6 对照项目目录的同名技能优先级。

- [x] **CONFIG-229** `skills.from`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `DSH skill-filesystem` · `tests/native-policies.ps1`。V14 使用 DSH customSkillDirs 和 SKILL.md，在真实请求中核对技能描述、正文与模型调用禁用，V6 对照项目目录的同名技能优先级。

- [x] **CONFIG-230** `skills.model`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `DSH skills`。V24 验证 DSH 技能注册、属性、原生同名优先、禁用与允许列表、显式委派和工具限制。按 skills-0.4.1.json 对应场景复核。

- [x] **CONFIG-231** `skills.agent`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `DSH skills`。V24 验证 DSH 技能注册、属性、原生同名优先、禁用与允许列表、显式委派和工具限制。按 skills-0.4.1.json 对应场景复核。

- [x] **CONFIG-232** `skills.subtask`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `DSH skills`。V24 验证 DSH 技能注册、属性、原生同名优先、禁用与允许列表、显式委派和工具限制。按 skills-0.4.1.json 对应场景复核。

- [x] **CONFIG-233** `skills.argument-hint`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `DSH skills`。V24 验证 DSH 技能注册、属性、原生同名优先、禁用与允许列表、显式委派和工具限制。按 skills-0.4.1.json 对应场景复核。

- [x] **CONFIG-234** `skills.license`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `DSH skills`。V24 验证 DSH 技能注册、属性、原生同名优先、禁用与允许列表、显式委派和工具限制。按 skills-0.4.1.json 对应场景复核。

- [x] **CONFIG-235** `skills.compatibility`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `DSH skills`。V24 验证 DSH 技能注册、属性、原生同名优先、禁用与允许列表、显式委派和工具限制。按 skills-0.4.1.json 对应场景复核。

- [x] **CONFIG-236** `skills.metadata`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `DSH skills`。V24 验证 DSH 技能注册、属性、原生同名优先、禁用与允许列表、显式委派和工具限制。按 skills-0.4.1.json 对应场景复核。

- [x] **CONFIG-237** `skills.allowed-tools`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `DSH skills`。V24 验证 DSH 技能注册、属性、原生同名优先、禁用与允许列表、显式委派和工具限制。按 skills-0.4.1.json 对应场景复核。

- [x] **CONFIG-238** `skills.disable`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `DSH skills`。V24 验证 DSH 技能注册、属性、原生同名优先、禁用与允许列表、显式委派和工具限制。按 skills-0.4.1.json 对应场景复核。

- [ ] **CONFIG-239** `tmux.enabled`
  - 来源 [packages/omo-opencode/src/config/schema/tmux.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/tmux.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 桌面端使用现有任务树。尚未验证终端布局或会话隔离的对应行为。

- [ ] **CONFIG-240** `tmux.layout`
  - 来源 [packages/omo-opencode/src/config/schema/tmux.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/tmux.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 桌面端使用现有任务树。尚未验证终端布局或会话隔离的对应行为。

- [ ] **CONFIG-241** `tmux.main_pane_size`
  - 来源 [packages/omo-opencode/src/config/schema/tmux.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/tmux.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 桌面端使用现有任务树。尚未验证终端布局或会话隔离的对应行为。

- [ ] **CONFIG-242** `tmux.main_pane_min_width`
  - 来源 [packages/omo-opencode/src/config/schema/tmux.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/tmux.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 桌面端使用现有任务树。尚未验证终端布局或会话隔离的对应行为。

- [ ] **CONFIG-243** `tmux.agent_pane_min_width`
  - 来源 [packages/omo-opencode/src/config/schema/tmux.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/tmux.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 桌面端使用现有任务树。尚未验证终端布局或会话隔离的对应行为。

- [ ] **CONFIG-244** `tmux.isolation`
  - 来源 [packages/omo-opencode/src/config/schema/tmux.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/tmux.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 桌面端使用现有任务树。尚未验证终端布局或会话隔离的对应行为。

- [ ] **CONFIG-245** `tui.enabled`
  - 来源 [packages/omo-opencode/src/config/schema/tui.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/tui.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 桌面端使用现有任务树。尚未验证终端布局或会话隔离的对应行为。

- [ ] **CONFIG-246** `tui.sidebar`
  - 来源 [packages/omo-opencode/src/config/schema/tui.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/tui.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 桌面端使用现有任务树。尚未验证终端布局或会话隔离的对应行为。

- [x] **CONFIG-247** `ulw_execute.auto_commit`
  - 来源 [packages/omo-opencode/src/config/schema/ulw-execute.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/ulw-execute.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 `src/host/atlas.ts` · `src/host/index.ts` · `tests/check-atlas.mjs`。V36 原生 /ulw-execute 进入活动计划。默认提醒包含提交和后续第 8 步，关闭后不包含提交步骤且后续改为第 7 步。未执行 Git 提交。

- [ ] **CONFIG-248** `websearch.provider`
  - 来源 [packages/omo-opencode/src/config/schema/websearch.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/websearch.ts)
  - 对照 原生/内置 + 适配，对照同版本 DSH 配置能力；实际验证适用行为。
  - 验收 设置后验证真实行为；平台能力差异记录具体原因。
  - 实现位置及证据 V13 查询 Exa 成功，未验证其他提供商的参数或切换语义。

- [x] **CONFIG-249** `task.allowedProviders`
  - 来源 [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts)
  - 对照 原生 + 适配，实际插件可达共享模块；按所选上游行为和 DSH 配置确定。。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/controls.ts`。V10 DENIED_PROVIDER 禁止主角色的提供商后保留原生模式。LIMITED 禁止全部子任务提供商，ROLE_CATEGORY 允许指定提供商。

- [x] **CONFIG-250** `agents.hephaestus.allow_non_gpt_model`
  - 来源 [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts)
  - 对照 原生 + 适配，实际插件可达共享模块；按所选上游行为和 DSH 配置确定。。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V10 SISYPHUS_DISABLED、HEPHAESTUS_BLOCKED、HEPHAESTUS_OVERRIDE 分别验证主角色停用、GPT 默认门槛和非 GPT 显式开放。

- [x] **CONFIG-251** `skills.sources`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生 + 适配，实际插件可达共享模块；按所选上游行为和 DSH 配置确定。。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `DSH skill-filesystem` · `tests/native-policies.ps1`。V14 使用 DSH customSkillDirs 和 SKILL.md，在真实请求中核对技能描述、正文与模型调用禁用，V6 对照项目目录的同名技能优先级。

- [x] **CONFIG-252** `skills.enable`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生 + 适配，实际插件可达共享模块；按所选上游行为和 DSH 配置确定。。
  - 验收 真实 DSH 场景触发该项，核对上游行为、权限、状态与输出。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `DSH skills`。V24 验证 DSH 技能注册、属性、原生同名优先、禁用与允许列表、显式委派和工具限制。按 skills-0.4.1.json 对应场景复核。

- [x] **CONFIG-253** `keyword_detector.enabled_expansions`
  - 来源 [packages/omo-config-core/src/schema/keyword-detector.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/keyword-detector.ts)
  - 对照 映射原版模式启用/禁用列表及 DSH 输入扩展。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/schema.ts`。V5 DISABLED_HOOK、DISABLED_KEYWORD 和 EXPANSION_FILTER 三例分别限制 ULW 触发。

- [x] **CONFIG-254** `keyword_detector.disabled_keywords`
  - 来源 [packages/omo-config-core/src/schema/keyword-detector.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/keyword-detector.ts)
  - 对照 映射原版模式启用/禁用列表及 DSH 输入扩展。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/schema.ts`。V5 DISABLED_HOOK、DISABLED_KEYWORD 和 EXPANSION_FILTER 三例分别限制 ULW 触发。

- [x] **CONFIG-255** `team_mode.enabled`
  - 来源 [packages/team-core/src/config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/team-core/src/config.ts)
  - 对照 原生团队、任务、并行限制机制优先复用；补参数语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `DSH agent-team` · `tests/native-services.ps1`。V5、V13 校验原生默认、关键词启停及 profile 的 defaultEnabled，实际完成两项有依赖的团队任务。

- [ ] **CONFIG-256** `team_mode.tmux_visualization`
  - 来源 [packages/team-core/src/config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/team-core/src/config.ts)
  - 对照 原生团队、任务、并行限制机制优先复用；补参数语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 未取得该配置在原生 profile 中设置、重启及实际行为变化的完整证据。按本项验收场景继续核对。

- [x] **CONFIG-257** `team_mode.max_parallel_members`
  - 来源 [packages/team-core/src/config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/team-core/src/config.ts)
  - 对照 原生团队、任务、并行限制机制优先复用；补参数语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/team.ts`。V22 CAPACITY 将 DSH 原生并行限制设为 1，两个成员均未启动。MAIL 的运行记录与 DSH 容量一致。

- [x] **CONFIG-258** `team_mode.max_members`
  - 来源 [packages/team-core/src/config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/team-core/src/config.ts)
  - 对照 原生团队、任务、并行限制机制优先复用；补参数语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/team.ts`。V22 LIMIT 设置含负责人的总人数 1，启动前拒绝新增成员。默认 8 并由固定提交校验。

- [x] **CONFIG-259** `team_mode.max_messages_per_run`
  - 来源 [packages/team-core/src/config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/team-core/src/config.ts)
  - 对照 原生团队、任务、并行限制机制优先复用；补参数语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/team.ts`。V22 MAIL 实机读取 bounds.maxMessagesPerRun 为 42。固定提交用作运行快照，无额外计数中止逻辑。

- [x] **CONFIG-260** `team_mode.max_wall_clock_minutes`
  - 来源 [packages/team-core/src/config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/team-core/src/config.ts)
  - 对照 原生团队、任务、并行限制机制优先复用；补参数语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/team.ts`。V22 MAIL 记录 17 分钟，单测模拟超过 1 分钟启动期限，下一个成员未启动，已启动成员被回收。

- [x] **CONFIG-261** `team_mode.max_member_turns`
  - 来源 [packages/team-core/src/config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/team-core/src/config.ts)
  - 对照 原生团队、任务、并行限制机制优先复用；补参数语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/team.ts`。V22 MAIL 实机读取 bounds.maxMemberTurns 为 27。固定提交写入运行快照，不强制中止原生会话。

- [x] **CONFIG-263** `team_mode.message_payload_max_bytes`
  - 来源 [packages/team-core/src/config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/team-core/src/config.ts)
  - 对照 原生团队、任务、并行限制机制优先复用；补参数语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/team.ts`。V22 MAIL 限制 2048 字节，700 个三字节中文字符被拒绝，普通短消息送达。

- [x] **CONFIG-264** `team_mode.recipient_unread_max_bytes`
  - 来源 [packages/team-core/src/config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/team-core/src/config.ts)
  - 对照 原生团队、任务、并行限制机制优先复用；补参数语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/schema.ts` · `src/host/team.ts`。V22 MAIL 在单条限制内触发 1024 字节收件上限，护栏拦截，短消息可达。按 DSH 当前待消费队列快照计算。

- [ ] **CONFIG-265** `team_mode.mailbox_poll_interval_ms`
  - 来源 [packages/team-core/src/config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/team-core/src/config.ts)
  - 对照 原生团队、任务、并行限制机制优先复用；补参数语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 V22 使用原生收件箱即时唤醒，无目录轮询。未额外开发轮询器。

- [x] **CONFIG-266** `agents.*.permission.edit`
  - 来源 [packages/omo-opencode/src/config/schema/internal/permission.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/internal/permission.ts)
  - 对照 DSH 原生权限与工具限制。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/permissions.ts` · `src/host/index.ts`。V12 PERMISSIONS 真实读写、命令通配、网页、委派和指定工具策略生效。ask 受 DSH 审批限制，allow 不扩大宿主权限，@ 与命令不可越过 task 禁止。

- [x] **CONFIG-267** `agents.*.permission.bash`
  - 来源 [packages/omo-opencode/src/config/schema/internal/permission.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/internal/permission.ts)
  - 对照 DSH 原生权限与工具限制。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/permissions.ts` · `src/host/index.ts`。V12 PERMISSIONS 真实读写、命令通配、网页、委派和指定工具策略生效。ask 受 DSH 审批限制，allow 不扩大宿主权限，@ 与命令不可越过 task 禁止。

- [x] **CONFIG-268** `agents.*.permission.webfetch`
  - 来源 [packages/omo-opencode/src/config/schema/internal/permission.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/internal/permission.ts)
  - 对照 DSH 原生权限与工具限制。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/permissions.ts` · `src/host/index.ts`。V12 PERMISSIONS 真实读写、命令通配、网页、委派和指定工具策略生效。ask 受 DSH 审批限制，allow 不扩大宿主权限，@ 与命令不可越过 task 禁止。

- [x] **CONFIG-269** `agents.*.permission.task`
  - 来源 [packages/omo-opencode/src/config/schema/internal/permission.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/internal/permission.ts)
  - 对照 DSH 原生权限与工具限制。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/permissions.ts` · `src/host/index.ts`。V12 PERMISSIONS 真实读写、命令通配、网页、委派和指定工具策略生效。ask 受 DSH 审批限制，allow 不扩大宿主权限，@ 与命令不可越过 task 禁止。

- [x] **CONFIG-270** `agents.*.permission.doom_loop`
  - 来源 [packages/omo-opencode/src/config/schema/internal/permission.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/internal/permission.ts)
  - 对照 DSH 原生权限与工具限制。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/permissions.ts` · `DSH tools/pre-execute`。V40 同轮第三次重复触发，覆盖允许、询问与拒绝以及变更参数和关闭插件模式。对应 DSH 字段 permission.doomLoop。

- [x] **CONFIG-271** `agents.*.permission.external_directory`
  - 来源 [packages/omo-opencode/src/config/schema/internal/permission.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/internal/permission.ts)
  - 对照 DSH 原生权限与工具限制。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/permissions.ts` · `DSH fs.resolve / contains`。V40 工作区内外读、补丁移动目标与原生审批。仅针对文件工具显式目标，宿主沙箱仍有效。对应 permission.externalDirectory。

- [x] **CONFIG-272** `agents.*.permission.*`
  - 来源 [packages/omo-opencode/src/config/schema/internal/permission.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/internal/permission.ts)
  - 对照 DSH 原生权限与工具限制。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/permissions.ts` · `src/host/index.ts`。V12 PERMISSIONS 真实读写、命令通配、网页、委派和指定工具策略生效。ask 受 DSH 审批限制，allow 不扩大宿主权限，@ 与命令不可越过 task 禁止。

- [x] **CONFIG-273** `skills.disable`
  - 来源 [packages/omo-opencode/src/config/schema/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/skills.ts)
  - 对照 原生技能注册与禁用。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/skill-config.ts` · `src/host/index.ts` · `DSH skills`。V24 验证 DSH 技能注册、属性、原生同名优先、禁用与允许列表、显式委派和工具限制。按 skills-0.4.1.json 对应场景复核。

- [x] **CONFIG-274** `fallback_models.entry.model`
  - 来源 [packages/omo-config-core/src/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/fallback-models.ts)
  - 对照 将模型回退的有效行为映射到 DSH 原生目录及标准配置，按 DSH 支持情况验证对应请求参数。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/routing.ts` · `src/host/index.ts`。V8 备用模型在 SERVER 503 后接续，冷却期后恢复，配置经独立 profile 加载。

- [x] **CONFIG-275** `fallback_models.entry.reasoning`
  - 来源 [packages/omo-config-core/src/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/fallback-models.ts)
  - 对照 将模型回退的有效行为映射到 DSH 原生目录及标准配置，按 DSH 支持情况验证对应请求参数。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/controls.ts` · `src/host/index.ts`。V10 FALLBACK_OPTIONS 主路由返回 503 后切换到备用候选，实际 DSH 请求携带 medium、0.39 及 2321 的配置。

- [x] **CONFIG-276** `fallback_models.entry.temperature`
  - 来源 [packages/omo-config-core/src/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/fallback-models.ts)
  - 对照 将模型回退的有效行为映射到 DSH 原生目录及标准配置，按 DSH 支持情况验证对应请求参数。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/controls.ts` · `src/host/index.ts`。V10 FALLBACK_OPTIONS 主路由返回 503 后切换到备用候选，实际 DSH 请求携带 medium、0.39 及 2321 的配置。

- [ ] **CONFIG-277** `fallback_models.entry.top_p`
  - 来源 [packages/omo-config-core/src/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/fallback-models.ts)
  - 对照 将模型回退的有效行为映射到 DSH 原生目录及标准配置，按 DSH 支持情况验证对应请求参数。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [x] **CONFIG-278** `fallback_models.entry.max_tokens`
  - 来源 [packages/omo-config-core/src/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/fallback-models.ts)
  - 对照 将模型回退的有效行为映射到 DSH 原生目录及标准配置，按 DSH 支持情况验证对应请求参数。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/controls.ts` · `src/host/index.ts`。V10 FALLBACK_OPTIONS 主路由返回 503 后切换到备用候选，实际 DSH 请求携带 medium、0.39 及 2321 的配置。

- [ ] **CONFIG-279** `fallback_models.entry.provider_options`
  - 来源 [packages/omo-config-core/src/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/fallback-models.ts)
  - 对照 将模型回退的有效行为映射到 DSH 原生目录及标准配置，按 DSH 支持情况验证对应请求参数。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [ ] **CONFIG-282** `fallback_models.entry.thinking`
  - 来源 [packages/omo-config-core/src/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/fallback-models.ts)
  - 对照 将模型回退的有效行为映射到 DSH 原生目录及标准配置，按 DSH 支持情况验证对应请求参数。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

- [ ] **CONFIG-283** `fallback_models.entry.textVerbosity`
  - 来源 [packages/omo-config-core/src/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/fallback-models.ts)
  - 对照 将模型回退的有效行为映射到 DSH 原生目录及标准配置，按 DSH 支持情况验证对应请求参数。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 V35 DSH 0.3.0-rc.4 的逐请求接口未提供此独立参数。保留原生 reasoningEffort、temperature 和 maxTokens，不更改提供商配置。

## 独立行为路径

- [x] **BEHAVIOR-001** `ultrawork 扩展`
  - 来源 [packages/omo-config-core/src/schema/keyword-detector.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/keyword-detector.ts)
  - 对照 DSH 原生输入流程 + OmO 关键词及动态提示。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/index.ts` · `src/host/ulw.ts` · `tests/check-ulw.mjs`。V5 真实输入后检查对应系统段和原生团队事件。 0.8.7 起 ULW 优先按需使用原生子代理，不设最低人数。


- [x] **BEHAVIOR-002** `team 扩展`
  - 来源 [packages/omo-config-core/src/schema/keyword-detector.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/keyword-detector.ts)
  - 对照 DSH 原生 team/service + mode expansion。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/index.ts`。V5 真实输入后检查对应系统段和原生团队事件。


- [x] **BEHAVIOR-003** `hyperplan 扩展`
  - 来源 [packages/omo-config-core/src/schema/keyword-detector.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/keyword-detector.ts)
  - 对照 DSH 原生任务/agent + 上游计划模式语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/index.ts`。V5 真实输入后检查对应系统段和原生团队事件。


- [x] **BEHAVIOR-004** `hyperplan-ultrawork 扩展`
  - 来源 [packages/omo-config-core/src/schema/keyword-detector.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/keyword-detector.ts)
  - 对照 原生任务与两个模式组合语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/index.ts`。V5 真实输入后检查对应系统段和原生团队事件。


- [x] **BEHAVIOR-005** `同步任务委派`
  - 来源 [packages/omo-opencode/src/tools/delegate-task/sync-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/delegate-task/sync-task.ts)
  - 对照 native startActivation delivery caller 和结果。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/host/background.ts`。V4 真实 DSH 委派和续接，按 session_id 核对所属关系、返回及失败。


- [x] **BEHAVIOR-006** `后台任务委派`
  - 来源 [packages/omo-opencode/src/tools/delegate-task/background-task.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/delegate-task/background-task.ts)
  - 对照 native startActivation delivery parent 和完成通知。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/host/background.ts`。V4 真实 DSH 委派和续接，按 session_id 核对所属关系、返回及失败。


- [x] **BEHAVIOR-007** `同步任务续接`
  - 来源 [packages/omo-opencode/src/tools/delegate-task/sync-continuation.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/delegate-task/sync-continuation.ts)
  - 对照 native childId 与续接消息。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/host/background.ts`。V4 真实 DSH 委派和续接，按 session_id 核对所属关系、返回及失败。


- [x] **BEHAVIOR-008** `后台任务续接`
  - 来源 [packages/omo-opencode/src/tools/delegate-task/background-continuation.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/delegate-task/background-continuation.ts)
  - 对照 native childId、session 恢复和输入。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/host/background.ts`。V4 真实 DSH 委派和续接，按 session_id 核对所属关系、返回及失败。


- [x] **BEHAVIOR-009** `类别解析`
  - 来源 [packages/omo-opencode/src/tools/delegate-task/category-resolver.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/delegate-task/category-resolver.ts)
  - 对照 上游 category 选择和 native model catalog。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/host/routing.ts`。V2、V3 原生日志与按所选模型生成的角色和分类前缀及权限匹配。


- [x] **BEHAVIOR-010** `子智能体模型解析`
  - 来源 [packages/omo-opencode/src/tools/delegate-task/subagent-model-resolution.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/delegate-task/subagent-model-resolution.ts)
  - 对照 原生模型绑定、回退及约束。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/host/routing.ts`。V2、V3 原生日志与按所选模型生成的角色和分类前缀及权限匹配。


- [x] **BEHAVIOR-011** `委派技能加载`
  - 来源 [packages/omo-opencode/src/tools/delegate-task/skill-resolver.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/delegate-task/skill-resolver.ts)
  - 对照 dsh-skill 与委派上下文。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `DSH skill`。V6 原生委派装载与 .dsh/skills 同名优先测试通过。


- [x] **BEHAVIOR-012** `委派提示词组装`
  - 来源 [packages/omo-opencode/src/tools/delegate-task/prompt-builder.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/delegate-task/prompt-builder.ts)
  - 对照 原生 scoped prompt + 上游角色装配。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/host/routing.ts`。V2、V3 原生日志与按所选模型生成的角色和分类前缀及权限匹配。


- [x] **BEHAVIOR-013** `主角色 / 子角色权限`
  - 来源 [packages/omo-opencode/src/plugin/session-tool-permissions.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/session-tool-permissions.ts)
  - 对照 工具允许/拒绝映射到 native tools.restrict。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/host/routing.ts`。V2、V3 原生日志与按所选模型生成的角色和分类前缀及权限匹配。


- [x] **BEHAVIOR-014** `按实际模型重建提示词`
  - 来源 [packages/omo-opencode/src/plugin/system-transform.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin/system-transform.ts)
  - 对照 DSH scoped system-prompt、上游模型语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/host/routing.ts`。V2、V3 原生日志与按所选模型生成的角色和分类前缀及权限匹配。


- [x] **BEHAVIOR-015** `Prometheus 默认提示词与追加`
  - 来源 [packages/omo-opencode/src/plugin-handlers/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/plugin-handlers/AGENTS.md)
  - 对照 保留 mandatory planner prompt 及编辑追加语义。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/upstream/entry.ts`。V7 PLANNER_ALLOW、PLANNER_DENY 的原版规划提示词均带 OMO_PLAN_APPEND。


- [x] **BEHAVIOR-016** `任务元数据和状态回传`
  - 来源 [packages/omo-opencode/src/tools/delegate-task/sync-task-metadata.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/delegate-task/sync-task-metadata.ts)
  - 对照 原生 child session/task ID、投影和完成事件。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/host/background.ts`。V4 真实 DSH 委派和续接，按 session_id 核对所属关系、返回及失败。


- [x] **BEHAVIOR-017** `委派错误处理`
  - 来源 [packages/omo-opencode/src/tools/delegate-task/error-formatting.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/tools/delegate-task/error-formatting.ts)
  - 对照 native 失败及取消、上游错误提示。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `src/host/background.ts`。V4 真实 DSH 委派和续接，按 session_id 核对所属关系、返回及失败。


- [x] **BEHAVIOR-018** `原生技能冲突去重`
  - 来源 [packages/skills-loader-core/src/features/builtin-skills/skills.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/skills-loader-core/src/features/builtin-skills/skills.ts)
  - 对照 native skill/MCP 已注册能力优先。
  - 验收 触发真实 DSH 场景并核对上游行为；配置实际生效。
  - 实现位置及证据 `src/host/index.ts` · `DSH skill`。V6 原生委派装载与 .dsh/skills 同名优先测试通过。


## DSH 集成及界面

- [x] **DSH-001** `Bundle 安装与加载`
  - 来源 `dsh-base / dsh-desktop-host`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 真实 DSH version 0.3.0-rc.4 安装、加载并验证卸载/启用路径
  - 实现位置及证据 `package.json` · `cordis.patch.yml` · `src/host/schema.ts`。V1 干净测试 profile 注册、重载、禁用、卸载和重装，配置及历史记录由 DSH 管理。

- [x] **DSH-002** `DSH 原生 Agent 注册和执行`
  - 来源 `dsh-agent-preset-registry、dsh-agent-loop、agent/created`
  - 对照 优先保留 DSH 原生 preset，通过 Agent scoped effect 装配角色及工具权限，Agent 与 Bundle 管理相应 disposer。
  - 验收 主角色使用真实 DSH Agent 和 Session，角色切换、会话关闭、Bundle 禁用和冷恢复时原生会话正常工作。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2 实机验证主角色、原生模型与等级、会话开关和重新载入。

- [ ] **DSH-003** `内置插件复用与依赖`
  - 来源 `dsh-base、dsh-web-app`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 逐项确认实际挂载的内置能力和等效行为
  - 实现位置及证据 V1 至 V58 覆盖已挂载的模型、任务、Goal、技能、MCP、语言服务、团队、图像、作业、压缩和可选的本机事件通知。交互终端、外部回复和完整团队协议仍待验证。

- [x] **DSH-004** `主智能体选择栏`
  - 来源 `conversation.input.right`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 显示 4 主角色，模型栏之前，切换时保持当前会话并同步原生模型及推理等级
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2 实机验证主角色、原生模型与等级、会话开关和重新载入。

- [x] **DSH-005** `辅助智能体快速唤醒`
  - 来源 `dsh-commands、dsh-subagent`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 从主对话按需唤醒 Oracle/Explore/Librarian，主选项无子角色
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V3、V4 通过原生 @ 建议、粘贴文本、命令和模型工具触发明确角色，错误标识被拒绝。

- [x] **DSH-006** `左边栏设置入口`
  - 来源 `sidebar.panellist`、keyed `main`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 顶部与插件及专家同一可自定义导航区域，可见名称为 OMO，点击打开设置面板
  - 实现位置及证据 `src/client/index.tsx` · `DSH sidebar.panellist`。V1 入口显示 OMO，原生取消固定、更多和重新固定都已操作。

- [x] **DSH-007** `每个智能体独立模型`
  - 来源 `remote.models.catalog、agent.model`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 切换主角色/子任务均使用绑定的 provider、model、reasoningEffort；重启保持
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2 实机验证主角色、原生模型与等级、会话开关和重新载入。

- [x] **DSH-008** `复用现有模型选择器`
  - 来源 `dsh-client-ui-model-selection`、`conversation.input.model`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 原生 ModelSelect 和二级模型/推理等级菜单正常运行，显示 native catalog，可修改和恢复
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2 实机验证主角色、原生模型与等级、会话开关和重新载入。

- [x] **DSH-009** `最大递归深度`
  - 来源 `settings subagent.maxDepth`
  - 对照 直接读取 DSH 原生当前有效深度设置，使用 native `resolveMaxDepth` 与委派深度检查。
  - 验收 在 DSH 原生设置分别调整为 0/1/2，验证真实子任务逐层派生受到相应限制
  - 实现位置及证据 `src/host/index.ts` · `DSH subagent`。V4 验证 maxDepth 0/1/2、maxActiveSubagents 1 及释放后再次创建。

- [x] **DSH-010** `子智能体最大并行数`
  - 来源 `subagent.maxActiveSubagents`
  - 对照 复用 DSH 当前原生并行容量设置及 native admission。
  - 验收 在 DSH 原生设置调整上限 N 后尝试 N+1，验证原生拒绝及容量释放
  - 实现位置及证据 `src/host/index.ts` · `DSH subagent`。V4 验证 maxDepth 0/1/2、maxActiveSubagents 1 及释放后再次创建。

- [x] **DSH-011** `原生执行限制配置读取`
  - 来源 `dsh-settings`
  - 对照 执行限制统一由 DSH 原生子智能体设置管理，OMO 每次委派读取当前有效值，智能体模型页仅配置模型和推理等级。
  - 验收 DSH 原生设置修改及重启后，OMO 新委派遵守当前有效配置；原型及正式 OMO 设置页仅保留模型绑定等 OmO 配置项
  - 实现位置及证据 `src/host/index.ts` · `DSH subagent`。V4 验证 maxDepth 0/1/2、maxActiveSubagents 1 及释放后再次创建。

- [x] **DSH-012** `每个智能体提示词查看`
  - 来源 `dsh-system-prompt`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 显示原始与有效提示词
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2、V3 编辑、回读、冲突、恢复默认和自定义角色实际委派，按原生请求校验。

- [x] **DSH-013** `提示词编辑及恢复`
  - 来源 `dsh-system-prompt`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 保存修改真实请求生效；恢复上游默认
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2、V3 编辑、回读、冲突、恢复默认和自定义角色实际委派，按原生请求校验。

- [x] **DSH-014** `原生子智能体执行提示`
  - 来源 `dsh-client-ui-subagent`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 调用时显示 DSH 原生已协调子智能体、创建子智能体行
  - 实现位置及证据 `src/host/index.ts` · `DSH subagents` · `Better Sidebar`。V4 原生创建折叠组与原生任务树均可查看对应子会话和转录。终态汇总差异见 DSH-017。

- [x] **DSH-015** `原生子智能体执行详情`
  - 来源 `dsh-client-ui-subagent、dsh-client-ui-session`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 通过现有 DSH 子会话入口查看对应 child session 工具和消息
  - 实现位置及证据 `src/host/index.ts` · `DSH subagents` · `Better Sidebar`。V4 原生创建折叠组与原生任务树均可查看对应子会话和转录。终态汇总差异见 DSH-017。

- [x] **DSH-016** `原生任务管理统一记录`
  - 来源 `dsh-client-ui-jobs、dsh-client-ui-agent-team、dsh-subagent`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 同一真实子会话/任务 ID、状态、父子关系
  - 实现位置及证据 `src/host/index.ts` · `DSH subagents` · `Better Sidebar`。V4 原生创建折叠组与原生任务树均可查看对应子会话和转录。终态汇总差异见 DSH-017。

- [ ] **DSH-017** `完成/失败/取消`
  - 来源 `dsh-tool-subagent-control`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 状态与 native 任务和结果一致
  - 实现位置及证据 V4 的三种原生终态正确。Better Sidebar 0.36.0 将已经结束的失败和取消子会话一并汇总为已完成，展示一致性暂未通过。

- [x] **DSH-018** `默认关键词`
  - 来源 `dsh-system-prompt、agent input`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 ulw/ultrawork 触发上游 mode
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/index.ts`。V5 验证默认词、自定义中文词、默认模式、团队、Goal 与停止自动执行。

- [x] **DSH-019** `自定义关键词`
  - 来源 `dsh-settings`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 设置自定义词后真正触发，上游规则匹配
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/index.ts` · `src/host/ulw.ts` · `tests/check-ulw.mjs`。V5 验证默认词、自定义中文词、默认模式、团队、Goal 与停止自动执行。 0.8.7 起 ULW 优先按需使用原生子代理，不设最低人数。

- [x] **DSH-020** `全局自动工作模式`
  - 来源 `dsh-goal、dsh-tool-todo`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 开启自动模式、规划、执行和停止，确保原生任务
  - 实现位置及证据 `src/host/keywords.ts` · `src/host/index.ts` · `src/host/ulw.ts` · `tests/check-ulw.mjs`。V5 验证默认词、自定义中文词、默认模式、团队、Goal 与停止自动执行。 0.8.7 起 ULW 优先按需使用原生子代理，不设最低人数。

- [x] **DSH-021** `UI 审阅通过`
  - 来源 `review/ui-prototype.html`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 用户明确确认，正式实现核对原型
  - 实现位置及证据 `review/ui-prototype.html` · `IMPLEMENTATION_PLAN.md`。用户已确认当前 UI 及实现计划并要求开始实现，实机核对见 V1 至 V4。

- [x] **DSH-022** `Windows 本机真实验证`
  - 来源 `DSH Desktop`
  - 对照 原生/内置 + 适配，经用户确认的 DSH 需求。
  - 验收 构建、安装、会话/子任务集成验证
  - 实现位置及证据 `package.json` · `cordis.patch.yml` · `src/host/schema.ts`。V1 干净测试 profile 注册、重载、禁用、卸载和重装，配置及历史记录由 DSH 管理。

- [x] **DSH-023** `原生入口自定义与固定`
  - 来源 `sidebar.panellist`、`sidebar.panellist.actions`、`dsh-client-ui-entry-customization`
  - 对照 原生复用，通过 native panel ID 加入顶部入口列表。
  - 验收 取消固定后在 DSH 原生「更多」中显示，打开和重新固定均正常，顺序和生命周期遵循 DSH。
  - 实现位置及证据 `src/client/index.tsx` · `DSH sidebar.panellist`。V1 入口显示 OMO，原生取消固定、更多和重新固定都已操作。

- [x] **DSH-024** `原生 Bundle 启用与关闭`
  - 来源 `dsh-plugin-manager.setBundleEnabled`、`dsh-client-ui-plugin-manager`
  - 对照 复用 DSH 原生 Bundle 开关及清理生命周期，优先采用可在 Bundle 卸载后保持原生会话可用的 Agent 扩展方案。
  - 验收 关闭 Bundle 并实际生效后，OmO 导航、角色入口与行为退出；原生模型、推理等级及已有会话冷恢复正常，重新启用可恢复 OmO。
  - 实现位置及证据 `package.json` · `cordis.patch.yml` · `src/host/schema.ts`。V1 干净测试 profile 注册、重载、禁用、卸载和重装，配置及历史记录由 DSH 管理。

- [x] **DSH-025** `原生模型与推理等级选择器`
  - 来源 `dsh-client-ui-model-selection/src/client/ModelSelect.tsx`、`conversation.input.model`
  - 对照 原生复用，主角色选择落在 `conversation.input.right`。
  - 验收 OmO 注册后原生模型框的模型及推理等级二级菜单和 caption 正常工作。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2 实机验证主角色、原生模型与等级、会话开关和重新载入。

- [x] **DSH-026** `按智能体绑定完整模型及推理等级`
  - 来源 `dsh-agent/src/runtime-types.ts`、native `ModelSelection` 和 `agentOptions`
  - 对照 保存 `provider`、`model`、可选 `reasoningEffort` 完整绑定，使用原生会话投影同步。
  - 验收 为不同主角色和辅助角色选择不同等级，切换后恢复各自模型和等级，真实请求使用对应选择，重启后保持。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2 实机验证主角色、原生模型与等级、会话开关和重新载入。

- [x] **DSH-027** `动态原生模型推理等级列表`
  - 来源 `remote.models.catalog`、`reasoning.efforts`、`defaultEffort`
  - 对照 原生复用不同模型的 provider-owned 等级 ID、名称、默认值和可用性。
  - 验收 模型变化后提供该模型实际支持的等级；不支持等级的模型使用 native 显示，旧选择按原生默认和验证策略处理。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2 实机验证主角色、原生模型与等级、会话开关和重新载入。

- [x] **DSH-028** `固定 OmO 子角色路由`
  - 来源 `OmO task / call_omo_agent`、`dsh-subagent.startActivation`
  - 对照 根据上游内置角色、已注册启用的自定义子 Agent 与类别校验，角色绑定到原生 child Session，限制 OmO 作用域内无角色委派路径。
  - 验收 主智能体自动委派及用户主动调用均为明确 OmO 角色（内置或已注册启用的自定义角色）；未知/缺失角色不产生随机子代理。角色的提示词、工具限制、模型与推理等级在真实调用中生效。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V3、V4 通过原生 @ 建议、粘贴文本、命令和模型工具触发明确角色，错误标识被拒绝。

- [x] **DSH-029** `原生子智能体对话折叠组`
  - 来源 `dsh-client-ui-chat/src/client/contract/turn-process.ts`、`dsh-tool-subagent`
  - 对照 沿用 native subagent/subagent_* 工具标识和原生 presentation contract，角色名通过 native label 展示。
  - 验收 原生「已协调子智能体」分组与「创建子智能体」行正常显示，原生展开/折叠行为及对应子会话关联正确。
  - 实现位置及证据 `src/host/index.ts` · `DSH subagents` · `Better Sidebar`。V4 原生创建折叠组与原生任务树均可查看对应子会话和转录。终态汇总差异见 DSH-017。

- [x] **DSH-030** `既有 Better Sidebar 任务树复用`
  - 来源 本机 `dsh-better-sidebar` 0.36.0 的 `tasks-model.ts`、`subagent-view.tsx` 及 DSH `subagentCatalog`、`subagents.live`
  - 对照 通过原生 child Session lineage 和投影供现有「任务管理」插件展示，沿用其树状图和工作流图。
  - 验收 现有树显示实际 OmO 子角色、任务、模型及运行状态，点击使用原生 subagentchat；无 OmO 专属任务页面、树或详情渲染器。
  - 实现位置及证据 `src/host/index.ts` · `DSH subagents` · `Better Sidebar`。V4 原生创建折叠组与原生任务树均可查看对应子会话和转录。终态汇总差异见 DSH-017。

- [x] **DSH-031** `原生入口主动调用固定角色`
  - 来源 `dsh-commands`、DSH 原生引用输入扩展、`dsh-subagent`
  - 对照 通过既有命令或 @ 引用扩展激活指定 OmO 角色，采用同一原生委派路径。
  - 验收 指定 Oracle/Explore/Librarian 后实际创建对应角色子代理、保留原生执行记录和任务树。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V3、V4 通过原生 @ 建议、粘贴文本、命令和模型工具触发明确角色，错误标识被拒绝。

- [x] **DSH-032** `当前会话关闭 OMO`
  - 来源 用户审阅需求、DSH 原生 Agent 及会话 scoped 扩展机制
  - 对照 主智能体选择栏提供关闭 OMO 的会话模式值，复用同一 DSH Agent。
  - 验收 关闭后使用 DSH 原生模型和工具体系，OmO 提示词、关键词触发、自动续接及固定角色委派均不再作用于该会话，已存在子会话仍可通过原生任务管理查看。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2 实机验证主角色、原生模型与等级、会话开关和重新载入。

- [x] **DSH-033** `会话模式恢复及独立性`
  - 来源 DSH 原生 storageDomain、SessionId、原生 ModelSelection 和 OmO 角色绑定配置
  - 对照 当前会话模式使用原生 storageDomain 按 SessionId 持久化，与 Bundle 启停、已保存的角色配置及其他会话模式独立。
  - 验收 在关闭 OMO 的会话中正常使用原生模型与级别；重新选择主角色恢复对应角色绑定及行为，保存的配置和其他会话不受此操作影响。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2 实机验证主角色、原生模型与等级、会话开关和重新载入。

- [x] **DSH-034** `分类模型配置页面`
  - 来源 OmO `config/schema/categories.ts`、`tools/delegate-task/builtin-categories.ts`
  - 对照 OMO 设置中的分类模型页，读取固定上游版本 8 个内置 Category。
  - 验收 8 个类别完整展示并可独立配置，与上游 ID 对应。
  - 实现位置及证据 `src/client/index.tsx` · `src/upstream/entry.ts` · `src/host/index.ts`。V3 原版及自定义分类、真实模型与推理等级、保存编辑和恢复的子会话均已核对。

- [x] **DSH-035** `分类独立模型与推理等级绑定`
  - 来源 OmO Category model config、DSH `remote.models.catalog`、native `ModelSelection`
  - 对照 每个分类独立持久化 provider、model 和 reasoningEffort，复用 DSH 原生目录及级别能力。
  - 验收 为不同 Category 配置不同模型与等级，保存和重启后实际分类委派使用相应选择，普通辅助角色模型配置保持独立。
  - 实现位置及证据 `src/client/index.tsx` · `src/upstream/entry.ts` · `src/host/index.ts`。V3 原版及自定义分类、真实模型与推理等级、保存编辑和恢复的子会话均已核对。

- [x] **DSH-036** `自定义分类及分类关闭`
  - 来源 OmO `CategoriesConfigSchema`、`CategoryConfigSchema.description`、`prompt_append`、`disable`
  - 对照 支持自定义分类、说明、附加提示词、启用关闭及 native 模型绑定。
  - 验收 新增的自定义分类参与对应分类路由，关闭分类按上游解析规则退出可用分类，恢复启用后可再次委派；附加提示词真实生效。
  - 实现位置及证据 `src/client/index.tsx` · `src/upstream/entry.ts` · `src/host/index.ts`。V3 原版及自定义分类、真实模型与推理等级、保存编辑和恢复的子会话均已核对。

- [x] **DSH-037** `原生子代理的 Category 委派路由`
  - 来源 OmO `tools/delegate-task/category-resolver.ts`、`category-prompt-append.ts`、`sisyphus-junior-agent.ts`
  - 对照 按原版 category 路由解析对应角色、模型和提示词，通过 DSH native startActivation 创建子会话。
  - 验收 不同分类的真实子代理使用其绑定模型与推理等级，按上游规则组合分类提示词与角色权限，在既有任务树中展示真实子会话。
  - 实现位置及证据 `src/client/index.tsx` · `src/upstream/entry.ts` · `src/host/index.ts`。V3 原版及自定义分类、真实模型与推理等级、保存编辑和恢复的子会话均已核对。

- [x] **DSH-038** `自定义子 Agent 新建`
  - 来源 OmO `AgentOverridesSchema` 的自定义定义、DSH `dsh-subagent/src/names.ts`
  - 对照 OMO 设置的辅助智能体分组提供「新建」按钮，支持稳定标识、显示名称、角色说明及固定 subagent 模式，通过 DSH 标准配置持久化。
  - 验收 按钮显示「新建」，创建后的定义仅出现在辅助智能体名册，标识有效且唯一，重启后可配置和委派。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2、V3 编辑、回读、冲突、恢复默认和自定义角色实际委派，按原生请求校验。

- [x] **DSH-039** `自定义子 Agent 模型与提示词配置`
  - 来源 native `ModelSelection`、OmO `AgentOverrideConfigSchema`
  - 对照 新建及编辑复用原生模型/推理等级，支持系统提示词保存、编辑及恢复创建时的默认内容。
  - 验收 为自定义子 Agent 设置模型、等级及提示词，真实委派请求使用该配置，编辑或还原后再次调用使用对应有效值。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2、V3 编辑、回读、冲突、恢复默认和自定义角色实际委派，按原生请求校验。

- [x] **DSH-040** `自定义子 Agent 原生唤醒及启停`
  - 来源 DSH native `startActivation`、现有命令或引用扩展、`tools.restrict` 与 `systemPrompt`
  - 对照 已启用的自定义角色与内置辅助角色进入同一显式注册表，并使用原生子代理和 native task rendering。
  - 验收 用户按标识唤醒、主智能体明确委派均创建实际 DSH 子会话；停用后从可用角色中移除，恢复启用可再次调用；历史子会话保留原生记录。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2、V3 编辑、回读、冲突、恢复默认和自定义角色实际委派，按原生请求校验。

- [x] **DSH-041** `分类原版默认提示词载入`
  - 来源 `CATEGORY_PROMPT_APPENDS`、`CATEGORY_PROMPT_APPEND_RESOLVERS`、`resolveCategoryPromptAppendForModel`
  - 对照 编辑器默认展示固定目标版本的 Category 原始有效默认提示词，依据实际模型处理动态分支。
  - 验收 8 个内置分类均载入对应原版默认内容，切换支持动态默认的模型后使用正确源文本；实际原生子代理收到对应分类提示词。
  - 实现位置及证据 `src/client/index.tsx` · `src/upstream/entry.ts` · `src/host/index.ts`。V3 原版及自定义分类、真实模型与推理等级、保存编辑和恢复的子会话均已核对。

- [x] **DSH-042** `分类提示词编辑及生效`
  - 来源 OmO Category prompt append 规则、用户自定义完整覆盖需求
  - 对照 在默认文本基础上直接编辑，通过 DSH Bundle 配置保存完整有效分类提示词覆盖值，沿用上游有效提示词组装规则。
  - 验收 编辑内容保存后重新进入页面一致，真实分类委派使用用户编辑的有效文本，类别默认内容不会重复注入。
  - 实现位置及证据 `src/client/index.tsx` · `src/upstream/entry.ts` · `src/host/index.ts`。V3 原版及自定义分类、真实模型与推理等级、保存编辑和恢复的子会话均已核对。

- [x] **DSH-043** `分类提示词恢复默认`
  - 来源 `CATEGORY_PROMPT_APPENDS` 与模型特定 resolver
  - 对照 恢复时清除用户覆盖值，由上游默认解析逻辑再次确定有效文本，自定义分类恢复创建时的原始文本。
  - 验收 编辑并保存后恢复默认，再次进入页面及实际分类委派均使用原始默认或当前模型对应动态默认，重启后保持恢复状态。
  - 实现位置及证据 `src/client/index.tsx` · `src/upstream/entry.ts` · `src/host/index.ts`。V3 原版及自定义分类、真实模型与推理等级、保存编辑和恢复的子会话均已核对。

- [x] **DSH-044** `DSH 标准 Bundle 与配置 schema`
  - 来源 `dsh-package-manifest`、Cordis 插件 `Config` 及 Bundle patch
  - 对照 使用标准 package.json manifest、dsh.bundle.patch 和 cordis.patch.yml 声明插件，以 DSH Config schema 定义配置、默认值及校验。
  - 验收 在干净的 DSH 测试 profile 中原生安装、加载并读取有效默认配置，校验非法配置及宿主版本，按原生方式管理配置层。
  - 实现位置及证据 `package.json` · `cordis.patch.yml` · `src/host/schema.ts`。V1 干净测试 profile 注册、重载、禁用、卸载和重装，配置及历史记录由 DSH 管理。

- [x] **DSH-045** `标准配置编辑与持久化`
  - 来源 `dsh-settings`、`dsh-config-editor`、`configuration.md`
  - 对照 OMO 设置复用 Settings 与 configEditor，volatile 字段遵循原生即时更新机制，使用原生配置层、校验和并发保护。
  - 验收 保存智能体/分类模型、等级、提示词、自定义角色和开关，重载后读取同一有效值；验证默认恢复、并发或过期提交及配置层覆盖反馈。
  - 实现位置及证据 `src/client/index.tsx` · `src/host/index.ts`。V2、V3 持久化、恢复、两窗口冲突和高优先级覆盖提示均经实际窗口验证。

- [x] **DSH-046** `原生 Session、任务及数据存储`
  - 来源 `dsh-storage-domain`、原生 Session 数据及投影、DSH Goal 和任务服务
  - 对照 会话 OMO 模式与角色关联使用原生 storageDomain 的 SessionId 关联记录，计划、任务及工作区持久化通过 DSH 原生服务。会话日志使用宿主支持的事件类型。
  - 验收 冷恢复同一会话、任务和计划，核对角色、原生任务进度、配置及有效状态，确认数据由原生服务持久化。
  - 实现位置及证据 `src/host/plans.ts` · `DSH storageDomain`。V9 重启后原生会话角色和选中的计划文件恢复，执行进度按工作区内容刷新，已有子会话关联由 DSH 保存。

- [x] **DSH-047** `独立于旧 OmO 目录和配置格式`
  - 来源 用户要求及 DSH 标准 Bundle 配置体系
  - 对照 插件运行仅依赖 DSH 配置和存储，所有角色和分类等设置均通过本 Bundle 原生 schema。
  - 验收 在不存在原 OmO/OpenCode 配置及目录的干净 profile/工作区，完成安装、配置编辑、提示词保存、角色及分类委派和重启恢复。检查实际持久化符合 DSH 标准。
  - 实现位置及证据 `package.json` · `cordis.patch.yml` · `src/host/schema.ts`。V1 干净测试 profile 注册、重载、禁用、卸载和重装，配置及历史记录由 DSH 管理。

## 范围外及基线说明

| 项目 | 来源 | 原因 |
|---|---|---|
| native-edition-nudge | `packages/omo-opencode/src/config/schema/hooks.ts` | 向其他宿主/Native 版本引流，非目标能力 |
| opengateway-provider | `packages/omo-opencode/src/features/AGENTS.md` | 专属 provider 注册及模型管理范围外；统一使用 DSH catalog |
| OmO Native / Codex / 独立 CLI | `package.json / packages/` | 其他宿主运行体；仅可达共享提示词/逻辑纳入 |
| unwired task-reminder / ralph-loop | `packages/omo-opencode/src/hooks/AGENTS.md` | 未注册的实现不算运行功能，当前 Goal 的实际行为仍列入 |
| config.$schema | `packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts` | 原配置元数据，DSH Bundle 使用自身标准 schema 和宿主配置机制 |
| config.default_run_agent | `packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts` | 仅独立 OmO run CLI 的默认参数；主界面 default role 单独验收 |
| config._migrations | `packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts` | 原配置元数据，DSH Bundle 使用自身标准 schema 和宿主配置机制 |
| `HOOK-056` `legacy-plugin-toast` | [packages/omo-opencode/src/hooks/legacy-plugin-toast/index.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/hooks/legacy-plugin-toast/index.ts) | 旧 OpenCode 插件提示由 DSH 原生插件管理替代，旧插件检测范围外。 |
| `FEATURE-015` `run-continuation-state` | [packages/omo-opencode/src/features/AGENTS.md](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/features/AGENTS.md) | 独立 OmO run CLI 状态，属于已约定的 CLI 范围外。 |
| `CONFIG-003` `agent_definitions` | [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts) | 旧 Agent 定义文件路径及读取格式范围外，自定义角色使用 DSH 标准配置，见 DSH-038 至 DSH-040。 |
| `CONFIG-024` `ralph_loop` | [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts) | 上游旧 ralph_loop 迁移入口，实际 Goal 行为见 CONFIG-023、CONFIG-164 至 CONFIG-166。 |
| `CONFIG-043` `start_work` | [packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/oh-my-opencode-config.ts) | 旧 start_work 迁移入口，实际 ulw_execute 行为见 CONFIG-042、CONFIG-247。 |
| `CONFIG-050` `agents.*.variant` | [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts) | 旧 variant 别名，推理等级行为由 CONFIG-049 和 DSH-025 至 DSH-027 覆盖。 |
| `CONFIG-066` `agents.*.reasoningEffort` | [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts) | 原 OmO 旧推理字段别名，DSH 原生 reasoningEffort 仍按 DSH-025 至 DSH-027 完整验收。 |
| `CONFIG-075` `agents.*.ultrawork.variant` | [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts) | 旧 variant 别名，Ultrawork 的推理等级见 CONFIG-074。 |
| `CONFIG-078` `agents.*.compaction.variant` | [packages/omo-opencode/src/config/schema/agent-overrides.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/agent-overrides.ts) | 旧 variant 别名，压缩模型的推理等级见 CONFIG-077。 |
| `CONFIG-083` `categories.*.fallback_models` | [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts) | 上游已弃用的分类回退字段格式，分类模型链及回退见 CONFIG-081、CONFIG-082、CONFIG-274 至 CONFIG-279。 |
| `CONFIG-085` `categories.*.variant` | [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts) | 旧 variant 别名，分类推理等级见 CONFIG-084、DSH-035。 |
| `CONFIG-090` `categories.*.maxTokens` | [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts) | 旧 maxTokens 别名，相应请求限制行为见 CONFIG-088。 |
| `CONFIG-092` `categories.*.reasoningEffort` | [packages/omo-opencode/src/config/schema/categories.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/categories.ts) | 原 OmO 旧推理字段别名，分类及 DSH 原生推理等级见 CONFIG-084、DSH-035。 |
| `CONFIG-153` `fallback_models.*.variant` | [packages/omo-opencode/src/config/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/fallback-models.ts) | 旧 variant 别名，模型回退时的推理等级见 CONFIG-152、CONFIG-275。 |
| `CONFIG-154` `fallback_models.*.reasoningEffort` | [packages/omo-opencode/src/config/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/fallback-models.ts) | 原 OmO 旧推理字段别名，模型回退时的推理等级见 CONFIG-152、CONFIG-275。 |
| `CONFIG-206` `ralph_loop.enabled` | [packages/omo-opencode/src/config/schema/ralph-loop.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/ralph-loop.ts) | 旧 ralph_loop 启用字段，实际 Goal 启用行为见 CONFIG-164。 |
| `CONFIG-207` `ralph_loop.default_max_iterations` | [packages/omo-opencode/src/config/schema/ralph-loop.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/ralph-loop.ts) | 旧 ralph_loop 上限字段，实际 Goal 迭代上限见 CONFIG-166。 |
| `CONFIG-208` `ralph_loop.state_dir` | [packages/omo-opencode/src/config/schema/ralph-loop.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/ralph-loop.ts) | 旧 Ralph 状态目录，实际 Goal 状态通过 DSH 原生服务存储，见 DSH-046。 |
| `CONFIG-209` `ralph_loop.default_strategy` | [packages/omo-opencode/src/config/schema/ralph-loop.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/ralph-loop.ts) | 已废弃的 Ralph 配置格式，当前目标版本的 Goal 策略及执行行为仍验收。 |
| `CONFIG-223` `sisyphus.storage_path` | [packages/omo-opencode/src/config/schema/sisyphus.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/sisyphus.ts) | 旧 Sisyphus 任务存储路径，自有任务状态由 DSH 原生任务或存储服务管理，见 DSH-046。 |
| `CONFIG-225` `sisyphus.claude_code_compat` | [packages/omo-opencode/src/config/schema/sisyphus.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-opencode/src/config/schema/sisyphus.ts) | 原版 Claude Code 任务目录兼容开关，任务按 DSH 原生机制处理。 |
| `CONFIG-262` `team_mode.base_dir` | [packages/team-core/src/config.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/team-core/src/config.ts) | 旧 team_mode 存储目录，Team 行为及原生团队状态仍验收，见 DSH-046。 |
| `CONFIG-280` `fallback_models.entry.variant` | [packages/omo-config-core/src/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/fallback-models.ts) | 旧 variant 别名，回退模型推理等级见 CONFIG-275。 |
| `CONFIG-281` `fallback_models.entry.reasoningEffort` | [packages/omo-config-core/src/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/fallback-models.ts) | 原 OmO 旧推理字段别名，回退模型推理等级见 CONFIG-275。 |
| `CONFIG-284` `fallback_models.entry.maxTokens` | [packages/omo-config-core/src/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/fallback-models.ts) | 旧 maxTokens 别名，相应请求限制行为见 CONFIG-278。 |
| `CONFIG-285` `fallback_models.entry.providerOptions` | [packages/omo-config-core/src/schema/fallback-models.ts](https://github.com/code-yeongyu/oh-my-openagent/blob/47bb0e9d769837029f81b6f54f094d7c3ff85bdd/packages/omo-config-core/src/schema/fallback-models.ts) | 旧 providerOptions 别名，相应请求选项行为见 CONFIG-279。 |

以上范围外记录保留旧索引及排除理由，统计仅包含上方带勾选框的 492 项。
