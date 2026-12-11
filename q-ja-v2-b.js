/* ほしの学園 — v1.19 国語 小3〜中3（漢字の手書き・「漢字の書き」以外）を「書いて答える」中心に
   書く・線つなぎ（ことばと意味）・なかま分け・並べかえ・文字カード。図：こそあど言葉・短歌と俳句の音・返り点 */
(function (root) {
  "use strict";
  const HM = root.HM, U = HM.U, { R, pick, shuf } = U, JT = HM.JT;
  const { itemsOf, matchGen, mix, strip } = HM.JA2;
  const put = HM.v17Put("ja");
  const SUB = (s) => '<span class="kj-sub">' + s + "</span>";
  const txt = (q, a, ex, opt) => U.txt(q, a, ex || "", opt || {});
  const stepOf = (g, un, sn) => { const u = HM.SUBJECTS.ja[g].find((x) => x.n === un); const s = u && u.steps.find((x) => x.n === sn); if (!s) throw new Error("国語 ステップがない " + g + " " + un + " " + sn); return s; };
  const bankItems = (g, un, sn) => itemsOf(stepOf(g, un, sn));
  const tablesOf = (src) => { const out = []; const walk = (f) => { if (!f) return; if (f.table) out.push(f.table); (f.parts || []).forEach(walk); }; walk(src); return out; };
  const quoted = (s) => { const m = strip(s).match(/[「『](.+?)[」』]/); return m ? m[1] : null; };
  const kata2hira = (s) => JT.kata2hira(String(s));

  // ===== 汎用：バンクの4択 → 書く／線つなぎ =====
  // pairsOf(q) が [左, 右] を返せば、意味のような長い答えは線つなぎにする
  function bankConv(items, o = {}) {
    const list = [], pairs = [];
    for (const q0 of items) {
      const q = Object.assign({}, q0); if (typeof q.q !== "string") continue;
      if (q.t && q.t !== "ch") { list.push(() => Object.assign({}, q)); continue; }
      const rw = o.rewrite && o.rewrite(q);
      if (rw) { list.push(rw); continue; }
      const p = o.pairOf && o.pairOf(q);
      if (p) { if (!pairs.some((x) => x[0] === p[0] || x[1] === p[1])) pairs.push(p); continue; }
      let a = String(q.a), qq = strip(q.q), acc = [];
      if (o.qfix) qq = o.qfix(qq, q);
      if (/^\d+$/.test(a)) { list.push(() => U.num(qq.replace(/は？$/, "は？"), +a, q.ex, { unit: o.unit || "", chk: a })); continue; }
      const h = kata2hira(a); if (h !== a) acc.push(h);
      if (o.acc && o.acc[a]) acc = acc.concat(o.acc[a]);
      list.push(() => txt(qq, a, q.ex, acc.length ? { acc } : {}));
    }
    const gens = list.slice();
    if (pairs.length >= 3) { const m = matchGen(pairs, o.matchTitle || "ことばと意味を線でつなごう。"); gens.push(m, m); }
    if (!gens.length) throw new Error("変換できる問題がない");
    return (d, i) => pick(gens)(d, i);
  }
  // 表（pairs）→ 書く（用語の答え）＋線つなぎ
  function tableConv(src, o = {}) {
    const Ts = tablesOf(src).filter((t) => t.kind === "pairs");
    const gens = [];
    for (const T of Ts) {
      const P = T.o;
      for (const r of T.rows) {
        const ex = r[2] || (P.ex ? P.ex(r[0], r[1]) : "");
        if (P.back) { const qq = P.back(r[1], r[0]); const acc = (o.acc && o.acc[r[0]]) || []; gens.push(() => txt(qq.replace(/？$/, "？") + (o.subBack || ""), r[0], ex, acc.length ? { acc } : {})); }
        if (P.fwd && HM.G17.termy(r[1]) && !(o.fwdMatch)) { const qq = P.fwd(r[0], r[1]); const acc = ((o.acc && o.acc[r[1]]) || []).slice(); const h = kata2hira(r[1]); if (h !== r[1]) acc.push(h); gens.push(() => txt(qq, r[1], ex, acc.length ? { acc } : {})); }
      }
      const fwdLong = P.fwd && (o.fwdMatch || !T.rows.every((r) => HM.G17.termy(r[1])));
      if (fwdLong || o.matchAlways) { const m = matchGen(T.rows.map((r) => [r[0], r[1]]), o.matchTitle || "左と右で、合うものを線でつなごう。"); gens.push(m, m, m); }
      else { const m = matchGen(T.rows.map((r) => [r[0], r[1]]), o.matchTitle || "左と右で、合うものを線でつなごう。"); gens.push(m); }
    }
    return (d, i) => pick(gens)(d, i);
  }
  // 分類表 → 「〇〇は何？」を書く＋なかま分け＋ぜんぶえらぶ
  function groupConv(src, o = {}) {
    const T = tablesOf(src).find((t) => t.kind === "groups");
    const g1 = HM.G17.grpTxt(src, T.o.toLabel, o), g2 = HM.G17.grpSortMulti(src, {});
    return mix(g1, g1, g2, g2);
  }

  // ===== 図 =====
  const FG = HM.FIG, { fig, T, L, f1 } = FG;
  const Rc = (x, y, w, h, fill, o = {}) => '<rect x="' + f1(x) + '" y="' + f1(y) + '" width="' + f1(w) + '" height="' + f1(h) + '" rx="' + (o.rx || 0) + '" fill="' + fill + '" stroke="' + (o.color || "none") + '" stroke-width="' + (o.w || 0) + '"/>';
  function kosoadoSvg() {
    // 話す人・聞く人・とおい所 の位置と、こそあど
    let s = Rc(0, 0, 320, 170, "#f8f9fa");
    const person = (x, y, col, lab) => '<circle cx="' + x + '" cy="' + (y - 14) + '" r="9" fill="' + col + '"/><path d="M' + (x - 13) + " " + (y + 12) + " Q" + x + " " + (y - 8) + " " + (x + 13) + " " + (y + 12) + ' Z" fill="' + col + '"/>' + T(x, y + 28, lab, { size: 11 });
    s += Rc(14, 30, 130, 110, "#e7f5ff", { rx: 10, color: "#74c0fc", w: 1.5 }) + Rc(176, 30, 130, 110, "#fff4e6", { rx: 10, color: "#ffa94d", w: 1.5 });
    s += person(50, 80, "#1c7ed6", "話す人") + person(108, 80, "#e8590c", "聞く人（相手）");
    s += T(79, 52, "近い", { size: 10, color: "#495057" });
    s += '<path d="M232 70 l9 -16 l9 16 z" fill="#2f9e44"/>' + Rc(238, 70, 6, 12, "#8d5524") + T(241, 108, "とおい所", { size: 11 });
    s += T(160, 160, "こそあど言葉：話す人に近い・相手に近い・話す人からも聞く人からも遠い・わからない", { size: 9, color: "#868e96" });
    return fig(320, 170, s);
  }
  function onsuSvg(kind) {
    // kind: "tanka" 五・七・五・七・七 / "haiku" 五・七・五
    const rows = kind === "tanka" ? [5, 7, 5, 7, 7] : [5, 7, 5];
    const W = 300, H = rows.length * 26 + 30;
    let s = Rc(0, 0, W, H, "#fff");
    rows.forEach((n, i) => { const y = 16 + i * 26; for (let k = 0; k < n; k++) s += Rc(70 + k * 22, y, 18, 18, i % 2 ? "#ffd8a8" : "#a5d8ff", { rx: 3, color: "#495057", w: 1 }); s += T(60, y + 14, (i + 1) + "句目", { size: 10, anchor: "end", color: "#495057" }); s += T(76 + n * 22, y + 14, "？音", { size: 11, anchor: "start", color: "#e03131" }); });
    s += T(W / 2, H - 6, (kind === "tanka" ? "短歌（和歌）" : "俳句") + "の形（□1つが1音）", { size: 10, color: "#868e96" });
    return fig(W, H, s);
  }
  function kaeriSvg(kind) {
    // 漢文の返り点：レ点（すぐ下の字から返る）／一・二点
    const W = 300, H = 120; let s = Rc(0, 0, W, H, "#fff");
    const ch = (x, y, c) => { s += T(x, y, c, { size: 26 }); };
    if (kind === "nara") {
      // 学而時習之：習レ之 →「之を習ふ」
      const cs = ["学", "而", "時", "習", "之"];
      cs.forEach((c, i) => ch(70 + i * 40, 46, c));
      s += T(206, 58, "レ", { size: 13, color: "#e03131" });
      s += '<path d="M230 68 Q210 90 192 68" fill="none" stroke="#1c7ed6" stroke-width="2" marker-end="url(#ar3)"/>';
      s += '<defs><marker id="ar3" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="#1c7ed6"/></marker></defs>';
      s += T(150, 110, "「習」の左下のレ点で、「之」から「習」へ返って読む", { size: 11, color: "#e03131" });
    } else if (kind === "re") {
      ch(120, 50, "不"); ch(170, 50, "知");
      s += T(186, 60, "レ", { size: 13, color: "#e03131" });
      s += '<path d="M170 70 Q145 92 122 70" fill="none" stroke="#1c7ed6" stroke-width="2" marker-end="url(#ar)"/>';
      s += '<defs><marker id="ar" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="#1c7ed6"/></marker></defs>';
      s += T(150, 110, "レ点", { size: 12, color: "#e03131" });
    } else {
      // 不二亦説一乎 →「また説ばしからずや」（二の「不」は、一の「説」まで読んでから返って読む）
      const cs = ["不", "亦", "説", "乎"];
      cs.forEach((c, i) => ch(90 + i * 40, 44, c));
      s += T(104, 56, "二", { size: 12, color: "#e03131" }) + T(184, 56, "一", { size: 12, color: "#e03131" });
      s += '<path d="M170 66 Q150 90 92 66" fill="none" stroke="#1c7ed6" stroke-width="2" marker-end="url(#ar2)"/>';
      s += '<defs><marker id="ar2" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="#1c7ed6"/></marker></defs>';
      s += T(150, 112, "一・二点（れい）：「また説ばしからずや」と読む", { size: 12, color: "#e03131" });
    }
    return fig(W, H, s);
  }


  // ================= 小3 =================
  put(3, "ローマ字", [["ローマ字を書こう", HM.JA2F.romaTxt("ローマ字を書こう"), 10], ["ローマ字 読み書き", HM.JA2F.romaTxt("ローマ字 読み書き"), 12]]);
  put(3, "ことばのきまり", [
    ["こそあど言葉", (() => { const items = bankItems(3, "ことばのきまり", "こそあど言葉"); return () => { const q = pick(items); const qq = strip(q.q).replace("どちらからも遠く", "話す人からも聞く人からも遠く");
      if (/（　）/.test(qq)) return U.fill(qq.replace("（　）に合うのは？", "［　］に入ることばを書こう。").replace(/（　）/g, "［　］") + kosoadoSvg(), q.a, q.ex);
      return txt(qq + kosoadoSvg(), q.a, q.ex); }; })(), 5],
    ["国語辞典の使い方", (() => {
      const items = bankItems(3, "ことばのきまり", "国語辞典の使い方");
      const order = items.filter((q) => /先に出てくる/.test(q.q)).map((q) => [q.a].concat(q.o || []));
      const dict = items.filter((q) => /引くとき/.test(q.q));
      const ordQ = () => {
        const ws = pick(order);
        const sorted = ORDER.find((o) => o.includes(ws[0]));
        return HM.F.ord("国語辞典に出てくるじゅんに、ならべよう。", sorted, "国語辞典は五十音じゅん。1字目が同じなら2字目でくらべ、点（゛）や丸（゜）のちがいは後回しにしてくらべる。" );
      };
      const dictQ = () => { const q = pick(dict); return txt(strip(q.q).replace(/、どの形で引く？$/, "、言い切りの形に直して書こう。"), q.a, q.ex); };
      return mix(ordQ, ordQ, dictQ);
    })(), 6],
  ]);
  const ORDER = [["あめ", "いぬ", "うし", "えき"], ["かさ", "かに", "かめ", "かわ"], ["はし", "ばしょ", "ぱん", "ひる"]];
  function kata(w) { return String(w).replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60)).replace(/[がぎぐげござじずぜぞだぢづでどばびぶべぼ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 1)).replace(/[ぱぴぷぺぽ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 2)); }
  put(3, "文章を読もう", [["古い時計", HM.JA2F.passage(3, "文章を読もう", "古い時計"), 5]]);
  const kotowaza = (g) => tableConv(stepOf(g, "ことばの力（表）", "ことわざ").src, { matchTitle: "ことわざと意味を線でつなごう。" });
  put(3, "ことばの力（表）", [["ことわざ", kotowaza(3), 10]]);

  // ================= 小4 =================

  // ================= 小4 =================
  const bushuStep = stepOf(4, "漢字の部首", "部首を見つけよう");
  const bushuGen = (() => {
    const items = itemsOf(bushuStep).filter((q) => q.t === "ch");
    const byB = {}; items.forEach((q) => { const k = quoted(q.q); (byB[q.a] = byB[q.a] || []).push(k); });
    const txtQ = () => { const q = pick(items); return txt(strip(q.q).replace(/は？$/, "の名前を書こう。"), q.a, q.ex); };
    const labs = Object.keys(byB).filter((b) => byB[b].length >= 2);
    const sortQ = () => {
      const nb = R(0, 1) ? 3 : 2, bins = shuf(labs).slice(0, nb), per = nb === 3 ? 2 : 2, its = [];
      bins.forEach((b, bi) => shuf(byB[b]).slice(0, per).forEach((k) => its.push([k, bi])));
      return HM.V15.sortQ("同じ部首のなかまに分けよう。", bins, its, bins.map((b) => b + "：" + byB[b].join("・")).join("。") + "。");
    };
    const matchQ = matchGen(items.map((q) => [quoted(q.q), q.a]), "漢字と部首の名前を線でつなごう。");
    return mix(txtQ, txtQ, sortQ, matchQ);
  })();
  put(4, "漢字の部首", [["部首を見つけよう", bushuGen, 10]]);
  const idiomPair = (q) => (/の意味は？$/.test(strip(q.q)) ? [quoted(q.q), q.a] : /という意味の/.test(q.q) ? [q.a, strip(q.q).match(/^「(.+?)」という意味/)[1]] : null);
  const kanyoBank = bankConv(bankItems(4, "ことばの広がり", "慣用句"), { pairOf: idiomPair, matchTitle: "慣用句と意味を線でつなごう。" });
  const tsunagi = (() => {
    const items = bankItems(4, "ことばの広がり", "つなぎ言葉");
    return () => { const q = pick(items); return U.fill(strip(q.q).replace(/（　）/, "［　］"), q.a, q.ex, q.a === "さて" ? { acc: ["ところで"] } : {}); };
  })();
  const tanka = (() => {
    const items = bankItems(4, "ことばの広がり", "短歌・俳句に親しむ");
    const list = [];
    for (const q of items) {
      const qq = strip(q.q);
      if (/俳句の音の数/.test(qq)) list.push(() => txt("俳句の音の数を、句ごとに「・」で区切って書こう（例：七・五・七）。" + onsuSvg("haiku"), "五・七・五", q.ex, { acc: ["575", "ごしちご"] }));
      else if (/短歌の音の数/.test(qq)) list.push(() => txt("短歌の音の数を、句ごとに「・」で区切って書こう（例：七・五・七）。" + onsuSvg("tanka"), "五・七・五・七・七", q.ex, { acc: ["57577", "ごしちごしちしち"] }));
      else list.push(() => txt(qq.replace(/は？$/, "を書こう。").replace(/の作者は？$/, "の作者を書こう。"), q.a, q.ex));
    }
    const season = matchGen([["蛙（かえる）", "春"], ["柿", "秋"], ["菜の花", "春"], ["せみ", "夏"], ["雪", "冬"]], "季語と季節を線でつなごう。");
    return mix(...list, season);
  })();
  put(4, "ことばの広がり", [["慣用句", kanyoBank, 8], ["つなぎ言葉", tsunagi, 6], ["短歌・俳句に親しむ", tanka, 8]]);
  put(4, "文章を読もう", [["紙と森", HM.JA2F.passage(4, "文章を読もう", "紙と森"), 5]]);
  const kanyoTbl = (g) => tableConv(stepOf(g, "ことばの力（表）", "慣用句").src, { fwdMatch: true, matchTitle: "慣用句と意味を線でつなごう。" });
  put(4, "ことばの力（表）", [["慣用句", kanyoTbl(4), 10], ["ことわざ", kotowaza(4), 10]]);


  // ================= 小5 =================
  const keigo5 = (() => {
    const items = bankItems(5, "敬語", "敬語の種類");
    const list = [];
    for (const q of items) {
      const qq = strip(q.q);
      if (/先生に言う言葉として正しいのは/.test(qq)) { list.push(() => U.fill("先生が［　　　　］とおりにしました。", "おっしゃった", q.ex, { acc: ["おっしゃった", "言われた"] })); continue; }
      if (/お客様に言う言葉として正しいのは/.test(qq)) { list.push(() => U.fill("どうぞ［　　　　］ください。", "めしあがって", q.ex, { acc: ["召し上がって"] })); continue; }
      list.push(() => txt(qq.replace(/は？$/, "を書こう。"), q.a, q.ex, q.a === "けんじょう語" ? { acc: ["謙譲語", "けんじょうご"] } : {}));
    }
    const kinds = HM.V15.sortQ;
    const sortQ = () => kinds("敬語のなかま分けをしよう。", ["尊敬語", "けんじょう語", "丁寧語"], shuf([["いらっしゃる", 0], ["おっしゃる", 0], ["うかがう", 1], ["申す", 1], ["です", 2], ["ます", 2]]), "尊敬語：いらっしゃる・おっしゃる（相手を高める）。けんじょう語：うかがう・申す（自分をへりくだる）。丁寧語：です・ます（ていねいに言う）。");
    return mix(...list, sortQ, sortQ);
  })();
  const wago = (() => {
    const G3 = { "和語": ["はやさ", "たび", "きまり", "宿屋", "くだもの", "はなし", "山", "川"], "漢語": ["速度", "速力", "旅行", "規則", "旅館", "果実", "学校", "読書"], "外来語": ["スピード", "トラベル", "ツアー", "ルール", "ホテル", "フルーツ", "パン", "ボタン", "カステラ"] };
    const items = bankItems(5, "敬語", "和語・漢語・外来語");
    const ask = () => { const l = pick(Object.keys(G3)); const w = pick(G3[l]); return txt("「" + w + "」は、和語・漢語・外来語のうちの何？", l, "和語：もとから日本にあったことば。漢語：中国から伝わった音読みのことば。外来語：中国以外の外国から入ったことば（ふつうカタカナ）。", { okOptWord: 1 }); };
    const sortQ = () => { const bins = shuf(Object.keys(G3)), its = []; bins.forEach((b, bi) => shuf(G3[b]).slice(0, 2).forEach((w) => its.push([w, bi]))); return HM.V15.sortQ("「和語」「漢語」「外来語」のなかまに分けよう。", bins, its, "和語：もとから日本にあったことば。漢語：中国から伝わった音読みのことば。外来語：中国以外の外国から入ったことば。"); };
    const fruit = () => { const q = items.find((x) => /漢語は？$/.test(strip(x.q)) && /くだもの/.test(x.q)); return txt("「くだもの」と同じ意味の漢語を書こう。", "果実", q ? q.ex : ""); };
    return mix(sortQ, sortQ, sortQ, fruit);
  })();
  const jukugo = (() => {
    const TYPE = { "高低": "反対の意味の漢字", "大小": "反対の意味の漢字", "強弱": "反対の意味の漢字", "善悪": "反対の意味の漢字", "長短": "反対の意味の漢字", "森林": "にた意味の漢字", "道路": "にた意味の漢字", "岩石": "にた意味の漢字", "読書": "下の字が「〜を」にあたる", "登山": "下の字が「〜を」にあたる", "消火": "下の字が「〜を」にあたる", "開会": "下の字が「〜を」にあたる", "洗顔": "下の字が「〜を」にあたる", "白紙": "上の字が下の字をくわしくする", "青空": "上の字が下の字をくわしくする", "白線": "上の字が下の字をくわしくする", "深海": "上の字が下の字をくわしくする", "国立": "上が主語・下が述語", "日没": "上が主語・下が述語", "前後": "反対の意味の漢字" };
    const labs = [...new Set(Object.values(TYPE))];
    const sortQ = () => { const bins = shuf(labs).slice(0, R(0, 1) ? 3 : 2), its = []; bins.forEach((b, bi) => shuf(Object.keys(TYPE).filter((w) => TYPE[w] === b)).slice(0, 2).forEach((w) => its.push([w, bi]))); return HM.V15.sortQ("熟語を、組み立てのなかまに分けよう。", bins, its, bins.map((b) => b + "：" + Object.keys(TYPE).filter((w) => TYPE[w] === b).join("・")).join("。") + "。"); };
    const mu = () => txt("「無人」「非常」「未来」などの「無・非・未」には、どんな働きがある？", "下の字を打ち消す", "「無・不・非・未」は下の字を打ち消す。", { acc: ["打ち消し", "下の字を打ち消す働き", "うちけし"] });
    return mix(sortQ, sortQ, sortQ, mu);
  })();
  put(5, "敬語", [["敬語の種類", keigo5, 8], ["和語・漢語・外来語", wago, 6], ["熟語の組み立て", jukugo, 6]]);
  put(5, "文章を読もう", [["失敗は成功のもと？", HM.JA2F.passage(5, "文章を読もう", "失敗は成功のもと？"), 5]]);
  const kobun5 = bankConv(bankItems(5, "ことばの力（表）", "古文・漢文に親しむ"), { acc: { "徒然草": ["つれづれぐさ"], "清少納言": ["せいしょうなごん"] } });
  put(5, "ことばの力（表）", [["古文・漢文に親しむ", kobun5, 8], ["類義語", tableConv(stepOf(5, "ことばの力（表）", "類義語").src, { matchTitle: "類義語どうしを線でつなごう。" }), 10], ["慣用句", kanyoTbl(5), 10]]);


  // ================= 小6 =================
  const yojiPair = (q) => { const qq = strip(q.q); if (/の意味は？$/.test(qq)) return [quoted(qq), q.a]; const m = qq.match(/^「(.+?)」という意味の/); return m ? [q.a, m[1]] : null; };
  const oppPair = (q) => { const qq = strip(q.q); const m = qq.match(/「(.+?)」の(対義語|類義語)/); return m ? [m[1], q.a] : null; };
  put(6, "ことばの広がり", [
    ["四字熟語", bankConv(bankItems(6, "ことばの広がり", "四字熟語"), { pairOf: yojiPair, matchTitle: "四字熟語と意味を線でつなごう。" }), 8],
    ["対義語", bankConv(bankItems(6, "ことばの広がり", "対義語"), { pairOf: oppPair, matchTitle: "対義語どうしを線でつなごう。" }), 8],
    ["古典に親しむ", bankConv(bankItems(6, "ことばの広がり", "古典に親しむ"), { pairOf: (q) => { const qq = strip(q.q); if (/で始まる作品は/.test(qq)) return [qq.replace(/で始まる作品は？$/, ""), q.a]; if (/書いた人|よんだ人/.test(qq)) return [quoted(qq), q.a]; return null; }, matchTitle: "古典の作品・作者を線でつなごう。" }), 5],
  ]);
  put(6, "文章を読もう", [["調べることと考えること", HM.JA2F.passage(6, "文章を読もう", "調べることと考えること"), 5]]);
  put(6, "ことばの力（表）", [
    ["古典に親しむ（狂言・漢文・古文）", bankConv(bankItems(6, "ことばの力（表）", "古典に親しむ（狂言・漢文・古文）"), { pairOf: (q) => { const qq = strip(q.q); return /の意味は？$/.test(qq) ? [quoted(qq), q.a] : null; }, matchTitle: "ことばと意味を線でつなごう。", acc: { "夕暮れ": ["ゆうぐれ", "夕ぐれ"] }, rewrite: (q) => (/書き下し文/.test(q.q) ? () => txt(strip(q.q).replace(/すると？$/, "して書こう。") + kaeriSvg("nara"), q.a, q.ex, { acc: ["学びて時にこれを習う", "まなびてときにこれをならう"] }) : null) }), 8],
    ["対義語", tableConv(stepOf(6, "ことばの力（表）", "対義語").src, { matchTitle: "対義語どうしを線でつなごう。" }), 10],
    ["四字熟語", tableConv(stepOf(6, "ことばの力（表）", "四字熟語").src, { fwdMatch: true, matchTitle: "四字熟語と意味を線でつなごう。" }), 10],
  ]);

  // ================= 中1 =================
  const kigo = (() => {
    const s = stepOf(7, "俳句と季語", "季語の季節");
    const items = itemsOf(s).filter((q) => q.t === "ch");
    const byS = {}; items.forEach((q) => { const k = quoted(q.q); (byS[q.a] = byS[q.a] || []).push(k); });
    const txtQ = () => { const q = pick(items); return txt(strip(q.q).replace(/は？$/, "を書こう。"), q.a, q.ex); };
    const sortQ = () => { const bins = shuf(["春", "夏", "秋", "冬"]).slice(0, R(0, 1) ? 3 : 2), its = []; bins.forEach((b, bi) => shuf(byS[b] || []).slice(0, 3).forEach((k) => its.push([k, bi]))); if (bins.some((b) => !(byS[b] || []).length)) return txtQ(); return HM.V15.sortQ("季語を、季節のなかまに分けよう。", bins, its, bins.map((b) => b + "：" + (byS[b] || []).slice(0, 6).join("・")).join("。") + "。"); };
    return mix(txtQ, txtQ, sortQ, sortQ);
  })();
  put(7, "俳句と季語", [["季語の季節", kigo, 10]]);
  const bunsetsu = (() => {
    const items = bankItems(7, "文法の基礎", "文節と単語");
    const list = [];
    for (const q of items) {
      const qq = strip(q.q);
      if (/数は？$/.test(qq)) { list.push(() => U.num(qq.replace(/は？$/, "を、数字で答えよう。"), +q.a, q.ex, { unit: "", chk: String(+q.a) })); continue; }
      if (/一語で文節を作る/.test(qq)) { list.push(() => txt("名詞・動詞・形容詞などのように、一語で文節を作ることができる語を何という？", "自立語", q.ex, { acc: ["じりつご"] })); continue; }
      list.push(() => txt(qq.replace(/は？$/, "を書こう。"), q.a, q.ex));
    }
    return mix(...list);
  })();
  put(7, "文法の基礎", [["文節と単語", bunsetsu, 8]]);
  const kanaConv = (items) => () => { const q = pick(items); return txt(strip(q.q).replace(/すると？$/, "して書こう。"), q.a, q.ex); };
  put(7, "古文の基礎", [
    ["歴史的仮名遣い", kanaConv(bankItems(7, "古文の基礎", "歴史的仮名遣い")), 8],
    ["古文を読む（竹取物語）", HM.JA2F.passage(7, "古文の基礎", "古文を読む（竹取物語）"), 5],
  ]);
  put(7, "文章を読もう", [["祖母の縁側", HM.JA2F.passage(7, "文章を読もう", "祖母の縁側"), 5]]);
  put(7, "文法と語句（表）", [
    ["品詞", groupConv(stepOf(7, "文法と語句（表）", "品詞").src), 10],
    ["古語の意味", tableConv(stepOf(7, "文法と語句（表）", "古語の意味").src, { fwdMatch: true, matchTitle: "古語と意味を線でつなごう。" }), 10],
    ["歴史的仮名遣い", tableConv(stepOf(7, "文法と語句（表）", "歴史的仮名遣い").src, { matchTitle: "歴史的仮名遣いと現代仮名遣いを線でつなごう。" }), 8],
  ]);

  // ================= 中2 =================
  put(8, "用言の活用", [["動詞の活用", bankConv(bankItems(8, "用言の活用", "動詞の活用"), {}), 8]]);
  const keigo8 = (() => {
    const items = bankItems(8, "敬語", "敬語を正しく使う");
    return () => {
      const q = pick(items), qq = strip(q.q);
      if (/を正しい敬語にすると？$/.test(qq) || /を尊敬語にすると？$/.test(qq) || /をけんじょう語にすると？$/.test(qq)) return txt(qq.replace(/すると？$/, /文全体/.test(String(q.a)) || /が/.test(String(q.a)) ? "して、文全体を書こう。" : "して書こう。"), q.a, q.ex, { acc: [String(q.a).replace(/っ$/, "")] .filter((x) => x !== q.a) });
      return txt(qq.replace(/は？$/, "を書こう。"), q.a, q.ex);
    };
  })();
  const kanbun8 = bankConv(bankItems(8, "敬語", "漢文と故事成語"), { pairOf: (q) => (/の意味は？$/.test(strip(q.q)) ? [quoted(q.q), q.a] : null), matchTitle: "故事成語と意味を線でつなごう。", rewrite: (q) => {
    if (/「レ点」の読み方/.test(q.q)) return () => txt("漢文の「レ点」は、どのように読むことを表す？　書き表し方を書こう。" + kaeriSvg("re"), "すぐ下の一字から上に返って読む", q.ex, { acc: ["下の一字から上に返って読む", "すぐ下の字から上に返って読む", "下から上に返って読む"] });
    if (/一・二点/.test(q.q)) return () => txt("漢文の「一・二点」は、どのように読むことを表す？　書き表し方を書こう。" + kaeriSvg("ichi"), "二字以上はなれた字に返って読む", q.ex, { acc: ["二字以上離れた字に返って読む", "はなれた字に返って読む"] });
    return null;
  } });
  put(8, "敬語", [["敬語を正しく使う", keigo8, 6], ["漢文と故事成語", kanbun8, 6]]);
  put(8, "文章を読もう", [["周りに合わせる心理", HM.JA2F.passage(8, "文章を読もう", "周りに合わせる心理"), 5]]);
  put(8, "文法と語句（表）", [
    ["敬語", groupConv(stepOf(8, "文法と語句（表）", "敬語").src), 10],
    ["四字熟語", tableConv(stepOf(8, "文法と語句（表）", "四字熟語").src, { fwdMatch: true, matchTitle: "四字熟語と意味を線でつなごう。" }), 10],
    ["対義語・類義語", mix(tableConv(stepOf(8, "文法と語句（表）", "対義語・類義語").src, { matchTitle: "対義語・類義語どうしを線でつなごう。" })), 10],
  ]);

  // ================= 中3 =================
  put(9, "文法", [["助詞・助動詞", bankConv(bankItems(9, "文法", "助詞・助動詞"), { rewrite: (q) => {
    const m = String(q.a).match(/^(様態|伝聞|受け身|可能|自発|尊敬|断定|打ち消し|推量|過去)/);
    if (m && /の意味は？$/.test(strip(q.q))) return () => txt(strip(q.q).replace(/は？$/, "を書こう。"), m[1], q.ex);
    return null;
  } }), 6]]);
  put(9, "古典", [["和歌と俳句・古典の名作", bankConv(bankItems(9, "古典", "和歌と俳句・古典の名作"), { rewrite: (q) => {
    const qq = strip(q.q);
    if (/古い順に並べると/.test(qq)) return () => HM.F.ord("『万葉集』『古今和歌集』『新古今和歌集』を、古い順にならべよう。", ["万葉集", "古今和歌集", "新古今和歌集"], "万葉集（奈良時代）→古今和歌集（平安時代のはじめ）→新古今和歌集（鎌倉時代）。");
    if (/音の数/.test(qq)) return () => txt("和歌（短歌）の音の数を、句ごとに「・」で区切って書こう（例：七・五・七）。" + onsuSvg("tanka"), "五・七・五・七・七", q.ex, { acc: ["57577", "ごしちごしちしち"] });
    return null;
  } }), 6]]);
  put(9, "ことばの広がり", [["故事成語・類義語", bankConv(bankItems(9, "ことばの広がり", "故事成語・類義語"), { pairOf: (q) => { const qq = strip(q.q); if (/の意味は？$/.test(qq)) return [quoted(qq), q.a]; return oppPair(q); }, matchTitle: "故事成語と意味、対義語・類義語を線でつなごう。" }), 8]]);
  put(9, "文法と語句（表）", [
    ["品詞の総まとめ", groupConv(stepOf(9, "文法と語句（表）", "品詞の総まとめ").src), 10],
    ["敬語の総まとめ", groupConv(stepOf(9, "文法と語句（表）", "敬語の総まとめ").src), 10],
    ["古語の総まとめ", tableConv(stepOf(9, "文法と語句（表）", "古語の総まとめ").src, { fwdMatch: true, matchTitle: "古語と意味を線でつなごう。" }), 10],
  ]);

  HM.JA2B = { bankConv, tableConv, groupConv, bankItems, stepOf, txt, SUB, kosoadoSvg, onsuSvg, kaeriSvg, quoted, put, matchGen, mix, strip, tablesOf };
})(typeof window !== "undefined" ? window : globalThis);
