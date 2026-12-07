/* ほしの学園 — 教科・学年ごとの「4択」のわりあい（1周＝全ステップを1回ずつ）。
   node tools/format_stats.js            … 表を出す
   node tools/format_stats.js --max soc=10,sci=10   … その教科の4択%（教科全体と各学年）が上限をこえたら終了コード1 */
"use strict";
const fs = require("fs"), path = require("path"); const ROOT = path.join(__dirname, "..");
global.window = undefined; require(path.join(ROOT, "q-util.js"));
const seen = new Set(); for (const f of fs.readFileSync(path.join(ROOT, "index.html"), "utf8").match(/q-[a-z0-9-]+\.js/g)) { if (f === "q-util.js" || seen.has(f)) continue; seen.add(f); require(path.join(ROOT, f)); }
HM.finalize();
const NAME = { ja: "国語", math: "算数/数学", life: "生活", sci: "理科", soc: "社会", en: "英語", tech: "技術", home: "家庭", music: "音楽", art: "美術", pe: "保健体育" };
const GN = (g) => (g <= 6 ? "小" + g : "中" + (g - 6));
const ai = process.argv.indexOf("--max"); const MAX = {}; if (ai > 0) process.argv[ai + 1].split(",").forEach((kv) => { const [k, v] = kv.split("="); MAX[k] = +v; });
const SEEDS = [13, 7, 21];
const nOpt = (q) => (q.t === "ch" || q.t === "mc" ? (q.opts || [q.a].concat(q.o || [])).length : 0);
const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 0);
let bad = 0; const rows = [];
for (const s of Object.keys(NAME)) { if (!HM.SUBJECTS[s]) continue; const T = { n: 0, c4: 0, ch: 0, tf: 0, types: {} };
  for (const g of Object.keys(HM.SUBJECTS[s]).map(Number).sort((a, b) => a - b)) { const r = { n: 0, c4: 0, ch: 0, tf: 0 };
    for (const seed of SEEDS) HM.SUBJECTS[s][g].forEach((u) => u.steps.forEach((st) => HM.makeSet(st, seed).forEach((q) => { r.n++; T.types[q.t] = (T.types[q.t] || 0) + 1; const k = nOpt(q); if (k) r.ch++; if (k === 4) r.c4++; if (q.t === "tf") r.tf++; })));
    const p = pct(r.c4, r.n); rows.push([NAME[s], GN(g), Math.round(r.n / SEEDS.length), p + "%", pct(r.ch, r.n) + "%", pct(r.tf, r.n) + "%"].join("\t"));
    if (MAX[s] != null && p > MAX[s]) { bad++; rows.push("  ↑ 上限 " + MAX[s] + "% をこえた"); }
    T.n += r.n; T.c4 += r.c4; T.ch += r.ch; T.tf += r.tf; }
  const p = pct(T.c4, T.n); rows.push([">> " + NAME[s], "計", Math.round(T.n / SEEDS.length), p + "%", pct(T.ch, T.n) + "%", pct(T.tf, T.n) + "%", JSON.stringify(T.types)].join("\t"));
  if (MAX[s] != null && p > MAX[s]) { bad++; rows.push("  ↑ 上限 " + MAX[s] + "% をこえた"); } }
console.log(["教科", "学年", "1周の問題数", "4択", "択一ぜんぶ", "〇×"].join("\t") + "\n" + rows.join("\n"));
process.exit(bad ? 1 : 0);
