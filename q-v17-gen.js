/* ほしの学園 — v1.17 どの教科でも使う「4択をへらす」部品
   ・choose→書く：選ぶ問題を、答えが用語なら書いて答える形にする（acc で別解）
   ・表（HM.pairs / HM.groups）から 書く・なかま分け・ぜんぶえらぶ を作る */
(function (root) {
  "use strict";
  const HM = root.HM, U = HM.U, { pick, shuf } = U, V = HM.V15;
  // 書いて答えられる用語か（文になっている答えは書かせない）
  const termy = (a) => typeof a === "string" && a.length >= 1 && a.length <= 14 && !/[、。，．,.!！?？（）()「」→＝=…・〜~]/.test(a.replace(/^[^（]+（[^）]+）$/, "x")) && !/\s/.test(a);
  const OPTW = /次のうち、?|つぎのうち、?/g;
  // gen が出す ch を txt にする。acc: {答え: [別解]}、qfix: 問題文の言いかえ
  function chToTxt(gen, o = {}) {
    const f = (d, i) => {
      for (let t = 0; t < 8; t++) {
        const q = gen(d, i); if (!q) return null;
        if (q.t !== "ch" && q.t !== "mc") return q;
        const a = String(q.a);
        if (!termy(a) || (o.only && !o.only(a))) { if (o.keepCh) return q; continue; }
        let qq = String(q.q).replace(OPTW, ""); if (o.qfix) qq = o.qfix(qq, a);
        if (/どれ[？?]|どちら|えらぼう|選ぼう/.test(qq.replace(/<[^>]+>/g, ""))) continue;
        const acc = (o.acc && o.acc[a]) || [];
        return { t: "txt", q: qq, a, ex: q.ex, acc };
      }
      return null;
    };
    if (gen.table) f.table = gen.table;
    return f;
  }
  // 対応表 → 書く（fwd/back の文を使う）。dirs: "f"=左→右を書く, "b"=右→左を書く
  function tabTxt(fn, o = {}) {
    const T = fn.table, R = T.rows, P = T.o, dirs = o.dirs || "fb";
    const ok = (s) => termy(s);
    const f = () => {
      for (let t = 0; t < 20; t++) {
        const r = pick(R), dir = pick(dirs.split(""));
        const ex = r[2] || (P.ex ? P.ex(r[0], r[1]) : "「" + r[0] + "」は「" + r[1] + "」。");
        if (dir === "f" && P.fwd && ok(r[1])) return U.txt(P.fwd(r[0], r[1]).replace(OPTW, ""), r[1], ex, { acc: (o.acc && o.acc[r[1]]) || [] });
        if (dir === "b" && P.back && ok(r[0])) return U.txt(P.back(r[1], r[0]).replace(OPTW, ""), r[0], ex, { acc: (o.acc && o.acc[r[0]]) || [] });
      }
      return null;
    };
    f.table = T; return f;
  }
  // 分類表 → 「〇〇は何のなかま？」を書く（ラベルが用語のとき）
  function grpTxt(fn, mkQ, o = {}) {
    const T = fn.table, items = []; Object.entries(T.obj).forEach(([l, xs]) => xs.forEach((x) => items.push([x, l])));
    const f = () => { const [x, l] = pick(items); return U.txt(mkQ(x, l), o.ans ? o.ans(l) : l, T.o.ex ? T.o.ex(x, l) : x + "は" + l + "。", { acc: (o.acc && o.acc[l]) || [] }); };
    f.table = T; return f;
  }
  // 分類表 → なかま分け（sort）と ぜんぶえらぼう（multi）
  function grpSortMulti(fn, o = {}) {
    const T = fn.table, labs = Object.keys(T.obj).filter((l) => T.obj[l].length >= 2), nots = (T.o && T.o.not) || [];
    const lab = o.label || ((l) => l);
    const sortQ = () => {
      const nb = labs.length >= 3 && U.rng() < 0.4 ? 3 : 2, bins = shuf(labs).slice(0, nb);
      if (bins.some((x) => bins.some((y) => nots.includes(x + ">" + y)))) return null;
      const per = nb === 3 ? 2 : 3, items = [];
      bins.forEach((b, bi) => shuf(T.obj[b]).slice(0, per).forEach((it) => items.push([it, bi])));
      return V.sortQ("なかま分けしよう。それぞれ、あてはまる方に入れよう。", bins.map(lab), items, bins.map((b) => lab(b) + "：" + T.obj[b].slice(0, 6).join("・")).join("。") + "。");
    };
    const multiQ = () => {
      const l = pick(labs), k = Math.min(T.obj[l].length, pick([1, 2, 2, 3])), yes = shuf(T.obj[l]).slice(0, k);
      const others = shuf(labs.filter((x) => x !== l && !nots.includes(x + ">" + l) && !nots.includes(l + ">" + x)).flatMap((x) => T.obj[x])).slice(0, 5 - k);
      if (others.length < 2) return null;
      return Object.assign(V.multi("「" + lab(l) + "」にあてはまるものを、ぜんぶえらぼう。", yes.concat(others), yes, "「" + lab(l) + "」は " + T.obj[l].join("・") + "。"), { multiSrc: { yes: T.obj[l] } });
    };
    const f = () => (U.rng() < (o.sortRate == null ? 0.5 : o.sortRate) ? sortQ() || multiQ() : multiQ() || sortQ());
    f.table = T; return f;
  }
  const mix = (...fs) => { const f = (d, i) => pick(fs)(d, i); f.parts = fs; const t = fs.find((x) => x.table); if (t) f.table = t.table; return f; };
  HM.G17 = { termy, chToTxt, tabTxt, grpTxt, grpSortMulti, mix };
})(typeof window !== "undefined" ? window : globalThis);
