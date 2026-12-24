// Standalone, offline report. All totals come from the checked trial data.
const fmt = (value) => value.toLocaleString("en-US");
const percent = (n) => (n >= 0 ? "+" : "") + (n * 100).toFixed(2) + "%";
const escape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const metrics = [
  ["tokens", "总 Token"],
  ["net", "扣除缓存读取"],
  ["seconds", "耗时（秒）"],
  ["calls", "模型响应次数"],
];
function plot(trial, metric, title) {
  const show = (value) =>
    metric === "seconds" ? value.toFixed(2) : fmt(value);
  const a = trial.off[metric],
    b = trial.ulw[metric];
  const max = Math.max(
    ...trial.pairs.flatMap((p) => [p.off[metric], p.ulw[metric]]),
  );
  const line = (mode, amount) =>
    `<div class="bar ${mode}"><span>${mode === "off" ? "关闭" : "ULW"}</span><div><i style="width:${((100 * amount) / max).toFixed(4)}%"></i></div><strong>${show(amount)}</strong></div>`;
  return `<section class="plot ${metric}" aria-label="${title}">
 <header><div><small>三项合计 · ${title}</small><div class="totals"><b>${show(a)}</b><b>${show(b)}</b></div></div>
 <div class="delta"><small>ULW 相对关闭 OMO</small><strong>${percent(b / a - 1)}</strong></div></header>
 ${trial.pairs.map((p, i) => `<div class="task"><h3><span>0${i + 1}</span>${escape(p.name)}<em>${percent(p.ulw[metric] / p.off[metric] - 1)}</em></h3>${line("off", p.off[metric])}${line("ulw", p.ulw[metric])}</div>`).join("")}
 </section>`;
}
function trialReport(trial, index) {
  const { off, ulw, data } = trial;
  const share = (ulw.cacheReads - off.cacheReads) / (ulw.tokens - off.tokens);
  return `<article class="trial t${index}">${metrics.map((m) => plot(trial, ...m)).join("")}
 <aside><h2>读缓存对结果有什么影响？</h2><p>ULW 多计入 ${fmt(ulw.tokens - off.tokens)} Token，其中读取缓存增加 ${fmt(ulw.cacheReads - off.cacheReads)} Token，占差额的 ${(share * 100).toFixed(2)}%。扣除缓存读取后，两组相差 ${fmt(ulw.net - off.net)} Token（${percent(ulw.net / off.net - 1)}）。Token 数不能直接换算为费用。</p>
 <details><summary>查看 6 次运行明细</summary><div class="scroll"><table><thead><tr><th>任务</th><th>模式</th><th>输入</th><th>缓存读</th><th>缓存写</th><th>输出</th><th>总 Token</th><th>耗时（秒）</th></tr></thead>
 <tbody>${trial.pairs.map((p, i) => [p.off, p.ulw].map((r) => `<tr><td>0${i + 1}</td><td>${r.mode === "OFF" ? "关闭" : "ULW"}</td>${["inputs", "cacheReads", "cacheWrites", "outputs", "tokens"].map((key) => `<td>${fmt(r[key])}</td>`).join("")}<td>${r.seconds.toFixed(2)}</td></tr>`).join("")).join("")}</tbody></table></div></details>
 <p class="source">实测版本 ${escape(data.plugin)} · <a href="${trial.folder}/COMPARISON.md">任务与方法</a> · <a href="${trial.folder}/usage.json">原始用量</a></p></aside></article>`;
}
function choice(group, key, title, checked) {
  return `<input type="radio" id="${key}" name="${group}" ${checked ? "checked" : ""}><label for="${key}">${escape(title)}</label>`;
}
export function reportPage(trials) {
  const { identity, dsh } = trials[0].data;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
 <title>OMO ULW 与关闭 OMO · 模型实测</title><style>
 *{box-sizing:border-box}body{--off:#176c64;--ulw:#ae4b24;margin:0;background:#f5f6f4;color:#182c31;font:15px/1.6 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}main{max-width:970px;margin:auto;padding:36px 28px}
 h1,h2,h3,p{margin:0}h1{font-size:clamp(23px,4vw,35px);letter-spacing:-.02em}h2{font-size:17px}small,.source,footer{color:#53636a;font-size:13px}
 p{margin:7px 0 14px}.kicker{font-weight:700;letter-spacing:.08em;font-size:12px;color:var(--off)}.filters{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:18px 0}
 .filters>span{color:#526167;font-size:13px}.filters>span:nth-of-type(2){margin-left:auto}label{cursor:pointer;padding:5px 11px;border:1px solid #cad1d0;border-radius:7px;font-size:14px;background:white}
 input{position:absolute;clip-path:inset(50%);width:1px;height:1px}input:checked+label{background:#173c40;color:#fff;border-color:#173c40}input:focus-visible+label{outline:3px solid #566ee6;outline-offset:3px}
 .trial,.plot{display:none}${trials.map((_, i) => `main:has(#v${i}:checked) .t${i}`).join(",")},${metrics.map(([key]) => `main:has(#${key}:checked) .${key}`).join(",")}{display:block}
 .trial{background:white;border:1px solid #dce1df;border-radius:14px;padding:22px 28px}header,.totals,h3,.bar{display:flex;align-items:center}header{justify-content:space-between;gap:10px;padding-bottom:17px}b,.delta strong{font-size:clamp(19px,3vw,32px);line-height:1.45}b{display:flex;flex-direction:column}
 b:first-child{color:var(--off)}b:last-child{color:var(--ulw)}b:after{font-size:12px;font-weight:600}b:first-child:after{content:"关闭 OMO"}b:last-child:after{content:"开启 ULW"}.totals{gap:28px}.delta{text-align:right}.delta strong{display:block}
 .task,aside{border-top:1px solid #e4e8e7;padding:14px 0}h3{font-size:15px;margin-bottom:7px;gap:12px}h3 span{font-size:12px;color:#708382}em{margin-left:auto;font-style:normal;font-weight:600;font-size:14px}
 .bar{font-size:13px;gap:10px;line-height:1.9}.bar span{width:36px}.bar div{flex:1;background:#f0f3f2;border-radius:3px}.bar i{height:10px;border-radius:3px;display:block;background:currentColor}.off{color:var(--off)}.ulw{color:var(--ulw)}.bar strong{min-width:80px;text-align:right}
 aside{font-size:14px;padding:17px 0 0}aside p{margin-bottom:8px}summary{cursor:pointer;color:var(--off);font-weight:600}a{color:var(--off)}.scroll{overflow:auto}table{font-size:13px;white-space:nowrap;width:100%;border-collapse:collapse}td,th{padding:5px 7px;text-align:right;border-bottom:1px solid #e5e9e8}footer{margin:16px 0}
 @media(max-width:790px){.filters>span:nth-of-type(2){margin:0;width:100%}main{padding:18px 12px}.trial{padding:15px}label{padding:5px 8px;font-size:13px}.filters{gap:5px}.totals{gap:12px}.bar strong{min-width:62px}.task h3{font-size:14px;gap:7px}em{font-size:13px}header{flex-wrap:wrap}.delta{text-align:left}.delta strong{display:inline;margin-left:9px} }
 </style></head><body><main>
 <div class="kicker">DEEPSEEK HARNESS　/　3 项任务 · 12 次实测</div>
 <h1>开启 ULW 后，多花了多少时间和 Token？</h1>
 <p>两轮测试中，关闭 OMO 和开启 ULW 均通过每轮 36 项检查。六组成对比较中，关闭 OMO 均更快，总 Token 也更少。</p>
 <small>DSH ${escape(dsh)}　·　${escape(identity.model)}　·　推理等级 ${escape(identity.reasoningEffort)}</small>
 <div class="filters"><span>版本</span>${trials.map((t, i) => choice("version", "v" + i, t.data.plugin, !i)).join("")}
 <span>指标</span>${metrics.map(([key, title], i) => choice("metric", key, title, !i)).join("")}</div>
 ${trials.map(trialReport).join("")}
 <footer>各版本的每个任务、每种模式只测一次。所有条形共用当前指标下三项任务中的最大值。运行耗时受缓存、生成随机性和服务负载影响。未启动子代理，无法据此推断并行效率。当前安装包的本机功能回归不计入模型用量。</footer>
 </main></body></html>`;
}
