// Synthetic tasks. The solver only sees the task, the starter and smoke tests.
export const tasks = [
  {
    id: "routes",
    name: "多约束时刻表路径搜索",
    signature: "route(trips, query)",
    spec: "实现同步导出函数 route(trips,query)。每班车 {id,from,to,dep,arr}，时间为当日非负整数分钟且 arr>dep，id 为唯一非空 ASCII 字符串，站点为非空字符串。query 包含 from、to、start、gap、maxLegs、可选 closed，closed 是禁用班次 id 数组。第一段 dep>=start，换车时 dep>=前一段 arr+gap，段数不超过 maxLegs，允许经过同一站点多次。最优解按最终到达时间、段数、班次 id 序列字典序依次升序比较，字符串按 JS 码元顺序。输出 {arrival,ids} 或 null。起终点一致直接返回 start 和空数组。所有输入先校验，任何字段类型不符、重复班次、负数或非整数、无效时序均抛 TypeError，闭站列表可含未知 id。不改动入参。不能枚举全部组合，须能处理 20000 条班次和最多 12 段的密集换乘网络，正确处理较晚到达但段数更少或字典序更优的中间状态。",
    smoke:
      "assert.deepEqual(route([{id:'a',from:'A',to:'B',dep:2,arr:5}],{from:'A',to:'B',start:1,gap:1,maxLegs:2}),{arrival:5,ids:['a']});",
  },
  {
    id: "ledger",
    name: "幂等转账与冲正账本",
    signature: "replay(initial, events)",
    spec: "实现同步导出函数 replay(initial, events)。initial 是普通对象，账户名为任意非空字符串，余额为非负安全整数分。events 按数组顺序处理。事件有非空字符串 id。转账 {id,type:'transfer',from,to,amount} 要求两端已存在且不同，金额为正安全整数，余额充足且入账后不溢出。冻结和解冻 {id,type:'freeze'|'unfreeze',account} 改变已存在账户状态，重复设置合法。冲正 {id,type:'reverse',ref} 只允许对已成功、未冲正的转账反向全额转回一次，原接收方余额必须足够，失败可换 id 重试。转账及冲正都不能涉及冻结账户。按以下顺序决定拒绝码：id 重复一律 DUP，首次出现的 id 无论成败都占用；事件类型、金额、同户或 ref 格式不合法 INVALID；找不到有效原交易 REFERENCE；未知账户 ACCOUNT；冻结 FROZEN；余额不足 FUNDS；溢出 OVERFLOW。输入保证事件是对象且 id 合法。拒绝时不得部分修改状态。返回 {balances,frozen,accepted,rejected}，balances 普通对象，frozen 为排序后数组，accepted 为按序成功 id 数组，rejected 是按序 {id,code} 数组。初始余额不合法或 events 非数组必须抛 TypeError。不修改输入。支持 constructor、__proto__ 等账户名，并能处理上万条事件。",
    smoke:
      "assert.deepEqual(replay({a:5,b:0},[{id:'t',type:'transfer',from:'a',to:'b',amount:2}]),{balances:{a:3,b:2},frozen:[],accepted:['t'],rejected:[]});",
  },
  {
    id: "csv",
    name: "流式 CSV 状态机与错误定位",
    signature: "createCsv(options = {})",
    spec: "实现同步导出函数 createCsv({delimiter=',',strictColumns=true}={})，返回 {push(chunk),finish()}。push 接收任意长度字符串，返回本次读完的二维字符串数组，finish 返回最后一行或 []。流可能在任意字符处切断。支持开头单个 BOM、双引号包裹字段、连续双引号转义、引号内原样保留换行，行结束符为 LF 或 CRLF，行外裸 CR 抛错。引号只能出现在字段开头，闭引号后只能为分隔符、换行或 EOF。空行解析为 ['']，保留尾空列，末尾换行不额外产生行，空流或只有 BOM 返回 []。strictColumns 为真时所有行与首行列数一致。delimiter 必须为单一 UTF-16 码元且不能是引号或换行，否则抛 TypeError。语法错误抛 SyntaxError 并附整型 offset，按原始输入 UTF-16 码元从 0 起计，含 BOM；非法字符定位到该字符，裸 CR 定位到 CR，列数冲突定位到行结束符首字符或 EOF，未闭引号定位 EOF。结束或语法错误后再调用任一方法均抛 Error。不得缓冲完整文件，空间随当前未完成行和本次产出增长。",
    smoke:
      "const csv=createCsv();assert.deepEqual(csv.push('a,b\\r'),[]);assert.deepEqual(csv.push('\\n1,2'),[['a','b']]);assert.deepEqual(csv.finish(),[['1','2']]);",
  },
];
export function starter(t) {
  return {
    "solution.mjs":
      "export function " + t.signature + " { throw new Error('TODO'); }\n",
    "smoke.mjs":
      "import assert from 'node:assert/strict';\nimport {" +
      t.signature.split("(")[0] +
      "} from './solution.mjs';\n" +
      t.smoke +
      "\n",
    "TASK.md": t.spec + "\n",
  };
}
export const instruction =
  "完成当前目录 TASK.md 的编程任务。只使用 Node.js 标准库，实现 solution.mjs 并自行补充边界测试，实际运行 node smoke.mjs 和补充测试。不得修改 TASK.md、smoke.mjs，不联网，不访问工作区以外的文件。完成后简述算法和验证结果。";
