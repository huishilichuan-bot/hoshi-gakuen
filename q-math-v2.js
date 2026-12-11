/* ほしの学園 — v1.20 算数・数学：4択を「式を書く（数学キーボード）・数を入れる・ことばを書く」に
   問題の中身（数・式・答え）はそのままで、答え方だけを変える。〇×はそのまま。 */
(function (root) {
  "use strict";
  const HM = root.HM;
  HM.MATH_ODD_TXT = 1;
  const UNIT = /\s*(cm²|cm³|cm|m²|m³|km|kg|mL|dL|L|円|人|こ|個|本|°|度|g|m|倍|秒|通り|試合|ページ|まい|枚|袋|％|%|点|回|日|週|か月|才|歳|つ|割|月)$/u;
  const MATHCH = /^[0-9a-zπ√²³()+\-−＋×÷＝=/{},、：:±. □]+$/;
  const TIME = /^\d+(時間|時|じ)(\d+(分|ふん|ぷん)|はん)?$|^\d+(分|ふん|ぷん)$/, MIXED = /^\d+と\d+\/\d+$/;
  // ことばで答える問題 → 書いて答える（読みは q-math-yomi.js／もとの辞書。かなだけの語はそのまま）
  const TERMS = new Set("一億 千万 三角すい 三角形 三角柱 中央値 中心角 二等辺三角形 五角柱 代表値 六角柱 円 円すい 円柱 半径 原点 双曲線 反比例 台形 右上 右下 左上 左下 合同 四分位範囲 四角すい 四角形 四角柱 回転移動 垂直 垂直二等分線 定理 定義 対称移動 平行 平行四辺形 平行移動 座標軸の上 弦 弧 折れ線グラフ 放物線 斜辺 最大値 最小値 月曜日 火曜日 水曜日 木曜日 正三角形 正五角形 正八角形 正六角形 正方形 比例 球 直径 直方体 直角 直角三角形 相似 相似比 確率 立方体 結論 角 角の二等分線 長方形 ひし形 まる さんかく しかく ぼうグラフ".split(" "));
  const ACC = { 月曜日: ["月曜"], 火曜日: ["火曜"], 水曜日: ["水曜"], 木曜日: ["木曜"], まる: ["円"], さんかく: ["三角", "三角形"], しかく: ["四角", "四角形"], 折れ線グラフ: ["折線グラフ"], ぼうグラフ: ["棒グラフ"] };
  const OPTQ = /どれ|次の|つぎの|選|えらび|正しいもの|まちがっているもの|あてはまるもの|ふさわしい|正しいのは|まちがいは|どちら/;
  const split = (s) => { s = String(s).trim(); const m = UNIT.exec(s); return m && s.length > m[0].length ? [s.slice(0, s.length - m[0].length).trim(), m[1]] : [s, ""]; };
  const isNum = (s) => /^[−-]?\d+(\.\d+)?$/.test(s) || /^[−-]?\d+\/\d+$/.test(s);
  const strip = (s) => String(s || "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "");
  // 4択などの「えらぶ」→ 書く形に。変えられないものは null
  function conv(q) {
    if (!q || q.t !== "ch" || q.keepCh || q.pass || q.listen) return null;
    let o = q.o || (q.opts || []).filter((x) => x !== q.a);
    if (/の式はどれ[？?]/.test(q.q)) q = Object.assign({}, q, { q: q.q.replace(/の式はどれ[？?]/, "の式は？") });
    // 「1π」→「π」（係数の1は書かない）
    const one = (x) => String(x).replace(/(^|[^0-9./])1π/g, "$1π");
    if (/(^|[^0-9./])1π/.test(q.a)) { o = o.map(one); q = Object.assign({}, q, { a: one(q.a), o, ex: one(q.ex || "") }); }
    // 2つの数をくらべる問題：問題に出ている2つの数からえらぶ（ほかの選択肢は出さない）
    if (/(大きい|おおきい|小さい|ちいさい)(の|ほう)/.test(strip(q.q))) { const pq = strip(q.q), inq = (x) => pq.includes(x) || pq.includes("{" + x + "}"); const oo = o.filter(inq); if (inq(q.a) && oo.length === 1) { const b = Object.assign({}, q, { o: oo }); delete b.opts; return b; } }
    if (OPTQ.test(strip(q.q))) return null;
    const base0 = () => { const b = Object.assign({}, q); delete b.o; delete b.opts; delete b.optsFixed; b.fromCh = 1; return b; };
    if (TERMS.has(q.a)) { const JT = HM.JT, pq = JT.norm(strip(q.q)); if (pq.includes(JT.norm(q.a))) return null; if (/[一-龥]/.test(q.a) && !HM.YOMI[q.a]) return null; return Object.assign(base0(), { t: "txt", a: q.a }, ACC[q.a] ? { acc: ACC[q.a] } : {}); }
    if (TIME.test(q.a) || MIXED.test(q.a)) return Object.assign(base0(), { t: "mx", a: q.a, wr: o.filter((x) => TIME.test(x) || MIXED.test(x)) });
    const [core, unit] = split(q.a);
    if (!MATHCH.test(core) || !/[0-9a-zπ√]/.test(core)) return null;
    const plainQ = HM.MX.norm(strip(q.q)), na = HM.MX.norm(core);
    if (na.length >= 2 && plainQ.includes(na) && /[a-zπ√]/.test(na)) return null; // 答えが問題文に出ている
    const wr = o.map((x) => split(x)).filter((x) => x[1] === unit).map((x) => x[0]);
    const base = Object.assign({}, q); delete base.o; delete base.opts; delete base.optsFixed;
    if (isNum(core.replace(/−/g, "-")) && !/^0\d/.test(core)) return Object.assign(base, { t: "num", a: core.replace(/−/g, "-"), unit: unit || undefined, fromCh: 1, frac: /\//.test(core) ? 1 : undefined });
    return Object.assign(base, { t: "mx", a: core, unit: unit || undefined, wr, fromCh: 1 });
  }
  HM.mathConv = conv;
  // ---- 小1 なんばんめ：どうぶつの列をタップ ----
  const ANIN = { "🐶": "いぬ", "🐱": "ねこ", "🐰": "うさぎ", "🐻": "くま", "🐼": "パンダ", "🦊": "きつね", "🐸": "かえる", "🐵": "さる", "🐷": "ぶた", "🐨": "コアラ" };
  function rowSvg(a, back) {
    const n = a.length, W = 340, cw = Math.min(46, (W - 20) / n), x0 = (W - cw * n) / 2;
    let s = '<svg viewBox="0 0 ' + W + ' 96" class="nbfig" role="img" aria-label="どうぶつの れつ">';
    s += '<text x="' + (x0 - 2) + '" y="88" font-size="13" fill="#5b5675" font-weight="700">← まえ</text>' + (back ? '<text x="' + (x0 + cw * n + 2) + '" y="88" font-size="13" fill="#5b5675" font-weight="700" text-anchor="end">うしろ →</text>' : "");
    a.forEach((e, i) => { const x = x0 + cw * i; s += '<g data-hit="p' + i + '"><rect x="' + (x + 2) + '" y="14" width="' + (cw - 4) + '" height="52" rx="10" fill="#fff" stroke="#d6d1ea" stroke-width="1.5"/><text x="' + (x + cw / 2) + '" y="50" font-size="' + Math.round(cw * 0.62) + '" text-anchor="middle">' + e + "</text></g>"; });
    return s + "</svg>";
  }
  function nbQ(d, back) {
    const U = HM.U, n = (back ? 6 : 5) + Math.round(d * (back ? 2 : 3)), a = U.shuf(Object.keys(ANIN)).slice(0, n), k = U.R(1, n), idx = back ? n - k : k - 1;
    const hits = a.map((e, i) => ["p" + i, ANIN[e]]);
    return HM.F.tap((back ? "うしろ" : "まえ") + "から " + k + "ばんめの どうぶつを タップしよう。", rowSvg(a, back), hits, "p" + idx, back ? "みぎが うしろ。うしろ（みぎ）から 1、2、…と かぞえて " + k + "ばんめは " + ANIN[a[idx]] + "。" : "ひだりが まえ。まえから 1、2、…と かぞえて " + k + "ばんめは " + ANIN[a[idx]] + "。");
  }
  const wrapF = (f) => { const g = function (d, i) { const q = f(d, i); return conv(q) || q; }; Object.keys(f).forEach((k) => (g[k] = f[k])); return g; };
  HM.finalizers = HM.finalizers || [];
  HM.finalizers.push(() => {
    const u1 = (HM.SUBJECTS.math[1] || []).find((u) => u.n === "なんばんめ");
    if (u1) u1.steps.forEach((st) => { if (st.n === "まえから なんばんめ") st.src = (d) => nbQ(d, false); else if (st.n === "まえ・うしろ・みぎ・ひだり") st.src = (d) => nbQ(d, true); });
    for (const [g, us] of Object.entries(HM.SUBJECTS.math || {})) for (const u of us) for (const st of u.steps) {
      if (st.mx2) continue; st.mx2 = 1;
      if (typeof st.src === "function") st.src = wrapF(st.src);
      else if (Array.isArray(st.src)) st.src = st.src.map((x) => { const q = typeof x === "string" ? HM.parseBankLine(x) : x; return conv(q) || x; });
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
