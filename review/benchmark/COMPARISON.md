# OMO ULW 与关闭 OMO 的实测对比

在同一 DSH 模型与推理等级下，关闭 OMO 通过 36/36，ULW 通过 36/36。ULW 总 Token 相对关闭模式变化 +74.50%（+877,896），总耗时变化 +22.44%（+198.16 秒）。

| 任务 | 关闭 / ULW 通过 | 关闭 Token | ULW Token | Token 变化 | 关闭秒 | ULW 秒 | 耗时变化 |
|---|---|---:|---:|---:|---:|---:|---:|
| 多约束时刻表路径搜索 | 12/12 · 12/12 | 535,957 | 841,951 | +57.09% | 352.75 | 454.19 | +28.76% |
| 幂等转账与冲正账本 | 12/12 · 12/12 | 264,382 | 655,091 | +147.78% | 251.16 | 322.96 | +28.59% |
| 流式 CSV 状态机与错误定位 | 12/12 · 12/12 | 377,999 | 559,192 | +47.93% | 278.99 | 303.91 | +8.93% |
| 合计 | 36/36 · 36/36 | 1,178,338 | 2,056,234 | +74.50% | 882.90 | 1081.06 | +22.44% |

变化率以关闭 OMO 为基准。合计按六次运行的原始数值求和后计算。每项各运行一次，差值也受生成随机性、缓存命中、服务负载和网络影响。

## 如何理解结果

- 三组任务中，ULW 用时更短的有 0 组，总 Token 更少的有 0 组。关闭 OMO 共耗时 14 分 42.90 秒，ULW 共耗时 18 分 1.06 秒。
- 关闭 OMO 收到 45 次模型响应，ULW 收到 41 次。每次重新提交的历史内容也会计入总量。两组缓存读取量相差 +810,752 Token。
- 单独扣除缓存读取后，关闭 OMO 为 100,834 Token，ULW 为 167,978 Token，差异为 +66.59%。此项保留缓存写入，用于解释差异，不能代替提供商的计费数据。
- 如果目标是尽快通过这三道题的独立测试，关闭 OMO 更合适。测试没有给规划文档、过程说明或额外自测单独计分。不能据此判断长周期工程任务或多人协作的收益。

## 用量明细

| 任务 | 模式 | 输入 | 缓存读 | 缓存写 | 输出 | 模型响应 | 子会话 | 子会话 Token |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 多约束时刻表路径搜索 | 关闭 | 13,092 | 494,592 | 0 | 28,273 | 18 | 0 | 0 |
| 多约束时刻表路径搜索 | ULW | 44,939 | 752,128 | 0 | 44,884 | 15 | 0 | 0 |
| 幂等转账与冲正账本 | 关闭 | 10,182 | 238,080 | 0 | 16,120 | 13 | 0 | 0 |
| 幂等转账与冲正账本 | ULW | 7,926 | 620,800 | 0 | 26,365 | 15 | 0 | 0 |
| 流式 CSV 状态机与错误定位 | 关闭 | 7,115 | 344,832 | 0 | 26,052 | 14 | 0 | 0 |
| 流式 CSV 状态机与错误定位 | ULW | 6,197 | 515,328 | 0 | 37,667 | 11 | 0 | 0 |
| 合计 | 关闭 | 30,389 | 1,077,504 | 0 | 70,445 | 45 | 0 | 0 |
| 合计 | ULW | 59,062 | 1,888,256 | 0 | 108,916 | 41 | 0 | 0 |

DSH 的 totalTokens 已含缓存读取与写入。上表各项经原生记录逐会话加总，主会话用量另与 CLI 的 step_end 交叉核对。Token 总数不能直接换算成账单金额。六次均未派生子会话，本轮只能评价单主会话下的工作方式，不能推断并行委派的速度。

## 运行条件

- 本轮开始于 2026/12/24 00:42:22（北京时间）。DSH 0.3.0-rc.4，实测包 [dsh-omo 0.1.0](dsh-omo-0.1.0.tgz)，Host SHA-256 为 c5350b3e4a2fb0073c6f88e596c32cc70ddc2a7fe3444e62faf36f9b92a9f426。此结论仅对应这一构建。
- 同一 DSH 原生模型 ylzrt/deepseek-v4-flash，推理等级 high。每次均在新目录和独立会话中执行。两组共享同一 profile，关闭模式为会话角色 off，启用模式为 Sisyphus 加 ulw 前缀。未强制委派，未强制开启 Goal。两组使用相同原生权限与工具配置。
- 依次执行 routes OFF → routes ULW → ledger ULW → ledger OFF → csv OFF → csv ULW。墙钟时间从启动 DSH 到 CLI 进程退出，含模型、工具、求解者自测与启动时间，不含外部评测。每轮要求模型自行补充边界测试。
- 外部验证检查两组初始文件摘要、原始题面及冒烟测试未被改写，另在限制文件读取范围、禁止联网及子进程的 Node 权限模式中复跑每份提交的冒烟和 12 项外部判题。
- 只统计 DSH 主会话和子会话的 assistant/message 用量，不含标题生成、准备探测或未返回用量的尝试。幂等转账与冲正账本 ULW 有 1 次 assistant/attempt，幂等转账与冲正账本 OFF 有 1 次 assistant/attempt。这部分耗时已计入，无法从原生记录推算用量。

## 题目和复核

两组共同指令为「完成当前目录 TASK.md 的编程任务。只使用 Node.js 标准库，实现 solution.mjs 并自行补充边界测试，实际运行 node smoke.mjs 和补充测试。不得修改 TASK.md、smoke.mjs，不联网，不访问工作区以外的文件。完成后简述算法和验证结果。」

### 多约束时刻表路径搜索

实现同步导出函数 route(trips,query)。每班车 {id,from,to,dep,arr}，时间为当日非负整数分钟且 arr>dep，id 为唯一非空 ASCII 字符串，站点为非空字符串。query 包含 from、to、start、gap、maxLegs、可选 closed，closed 是禁用班次 id 数组。第一段 dep>=start，换车时 dep>=前一段 arr+gap，段数不超过 maxLegs，允许经过同一站点多次。最优解按最终到达时间、段数、班次 id 序列字典序依次升序比较，字符串按 JS 码元顺序。输出 {arrival,ids} 或 null。起终点一致直接返回 start 和空数组。所有输入先校验，任何字段类型不符、重复班次、负数或非整数、无效时序均抛 TypeError，闭站列表可含未知 id。不改动入参。不能枚举全部组合，须能处理 20000 条班次和最多 12 段的密集换乘网络，正确处理较晚到达但段数更少或字典序更优的中间状态。

- [OFF 的提交](solutions/routes/OFF/solution.mjs) · 12/12 · SHA-256 6da043d5fb79304119a4f44f7e2ff63a75e2dd6d36f57c67278ea71ccfa97b84
- [ULW 的提交](solutions/routes/ULW/solution.mjs) · 12/12 · SHA-256 ad0af8c2600a93e4c19d9ea823e2de88f5b61cd42872524e06ab65542da87700

### 幂等转账与冲正账本

实现同步导出函数 replay(initial, events)。initial 是普通对象，账户名为任意非空字符串，余额为非负安全整数分。events 按数组顺序处理。事件有非空字符串 id。转账 {id,type:'transfer',from,to,amount} 要求两端已存在且不同，金额为正安全整数，余额充足且入账后不溢出。冻结和解冻 {id,type:'freeze'|'unfreeze',account} 改变已存在账户状态，重复设置合法。冲正 {id,type:'reverse',ref} 只允许对已成功、未冲正的转账反向全额转回一次，原接收方余额必须足够，失败可换 id 重试。转账及冲正都不能涉及冻结账户。按以下顺序决定拒绝码：id 重复一律 DUP，首次出现的 id 无论成败都占用；事件类型、金额、同户或 ref 格式不合法 INVALID；找不到有效原交易 REFERENCE；未知账户 ACCOUNT；冻结 FROZEN；余额不足 FUNDS；溢出 OVERFLOW。输入保证事件是对象且 id 合法。拒绝时不得部分修改状态。返回 {balances,frozen,accepted,rejected}，balances 普通对象，frozen 为排序后数组，accepted 为按序成功 id 数组，rejected 是按序 {id,code} 数组。初始余额不合法或 events 非数组必须抛 TypeError。不修改输入。支持 constructor、__proto__ 等账户名，并能处理上万条事件。

- [ULW 的提交](solutions/ledger/ULW/solution.mjs) · 12/12 · SHA-256 0d61a7b3ee55caac671a27613cbed20ab8b04d9b314201997cbc2b286a822a29
- [OFF 的提交](solutions/ledger/OFF/solution.mjs) · 12/12 · SHA-256 3d1acf3e87f4431e4ecb06fd4b0f744036c224837b9d2896e1e95a5e99946737

### 流式 CSV 状态机与错误定位

实现同步导出函数 createCsv({delimiter=',',strictColumns=true}={})，返回 {push(chunk),finish()}。push 接收任意长度字符串，返回本次读完的二维字符串数组，finish 返回最后一行或 []。流可能在任意字符处切断。支持开头单个 BOM、双引号包裹字段、连续双引号转义、引号内原样保留换行，行结束符为 LF 或 CRLF，行外裸 CR 抛错。引号只能出现在字段开头，闭引号后只能为分隔符、换行或 EOF。空行解析为 ['']，保留尾空列，末尾换行不额外产生行，空流或只有 BOM 返回 []。strictColumns 为真时所有行与首行列数一致。delimiter 必须为单一 UTF-16 码元且不能是引号或换行，否则抛 TypeError。语法错误抛 SyntaxError 并附整型 offset，按原始输入 UTF-16 码元从 0 起计，含 BOM；非法字符定位到该字符，裸 CR 定位到 CR，列数冲突定位到行结束符首字符或 EOF，未闭引号定位 EOF。结束或语法错误后再调用任一方法均抛 Error。不得缓冲完整文件，空间随当前未完成行和本次产出增长。

- [OFF 的提交](solutions/csv/OFF/solution.mjs) · 12/12 · SHA-256 8a138dd38a6d0075c256d799668bd2642855264ae7b2f431ce1f3c3721086328
- [ULW 的提交](solutions/csv/ULW/solution.mjs) · 12/12 · SHA-256 0e4b5e6e1cc3c0400bc25592976e445d92cd5c1fea4d0db5495bf9ba5087fdfa

脱敏记录参见 [results.json](results.json) 和 [usage.json](usage.json)。[任务生成器](../../tests/benchmark/tasks.mjs) 与 [独立判题器](../../tests/benchmark/judge.mjs) 均保留在源码中。项目根目录运行 `node tests/benchmark/report.mjs --historical` 可离线复核，不会再次调用模型。
