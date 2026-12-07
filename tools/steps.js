// ステップ一覧: node tools/steps.js sci 5 [src]  → 単元/ステップごとに出る形式の数（40回分）。src を付けると問題の例も出す
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
require(path.join(ROOT, "q-util.js"));
[...new Set(fs.readFileSync(path.join(ROOT, "index.html"), "utf8").match(/q-[a-z0-9-]+\.js/g).filter((f) => f !== "q-util.js"))].forEach((f) => require(path.join(ROOT, f)));
const [subj, g, mode] = process.argv.slice(2);
if (HM.finalize) HM.finalize();
for (const u of HM.SUBJECTS[subj][g]) {
  console.log("## " + u.n + (u.v17 ? " [v17]" : ""));
  for (const s of u.steps) {
    const c = {}; let ex = [];
    for (let k = 0; k < 20; k++) for (const q of HM.makeSet(s, k * 7 + 1)) { c[q.t || "?"] = (c[q.t || "?"] || 0) + 1; if (mode && ex.length < 3 && !ex.some((e) => e.q === q.q)) ex.push(q); }
    console.log("  - " + s.n + " cnt" + s.cnt + " " + JSON.stringify(c));
    ex.forEach((q) => console.log("      " + (q.t || "") + " | " + String(q.q).replace(/<svg[\s\S]*?<\/svg>/g, "[図]").slice(0, 110) + " => " + q.a + (q.o ? " / " + q.o.join(",") : "")));
  }
}
