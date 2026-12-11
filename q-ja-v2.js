/* ほしの学園 — v1.19 国語（漢字の手書き・「漢字の書き」以外）を「書いて答える」中心に
   4択を、書く・文字カード・線つなぎ・なかま分け・並べかえ にする。漢字を書こう（手書き）と「漢字の書き」はそのまま。 */
(function (root) {
  "use strict";
  const HM = root.HM, U = HM.U, { R, pick, shuf } = U, JT = HM.JT;
  HM.KEEP_TF = Object.assign(HM.KEEP_TF || {}, { ja: 1 });
  const strip = (s) => String(s || "").replace(/<[^>]+>/g, "");
  const norm = (s) => JT.norm(strip(s));
  const inQ = (q, a) => norm(a).length >= 1 && norm(q).includes(norm(a));
  const itemsOf = (st) => {
    if (Array.isArray(st.src)) return st.src.map((x) => (typeof x === "string" ? HM.parseBankLine(x) : Object.assign({}, x)));
    const seen = new Map(); HM.setRng(HM.mulberry(4242));
    for (let k = 0; k < 800; k++) { let q; try { q = st.src((k % 12) / 11, k % 12); } catch (e) { continue; } if (!q) continue; const key = strip(q.q) + "|" + q.a; if (!seen.has(key)) seen.set(key, q); }
    HM.setRng(Math.random); return [...seen.values()];
  };
  const SUB = (s) => '<span class="kj-sub">' + s + "</span>";
  // 文字カード
  function tiles(q, a, extra, sub) {
    const pieces = [...String(a).replace(/\s/g, "")];
    let ex = (extra || []).filter((c) => !pieces.includes(c));
    ex = [...new Set(ex)].slice(0, pieces.length <= 3 ? 2 : 3);
    return { t: "tiles", q: q + SUB(sub || "カードをならべて答えを作ろう"), pieces, extra: ex, a: pieces.join(""), ex: "" };
  }
  const fromQ = (q) => Object.assign({}, q);
  // 線つなぎ（pairs: [[左, 右]]）
  function matchGen(pairs, title) {
    const P = pairs.filter((p, i) => pairs.findIndex((x) => x[0] === p[0]) === i && pairs.findIndex((x) => x[1] === p[1]) === i);
    return () => {
      for (let t = 0; t < 60; t++) {
        const rows = [];
        for (const r of shuf(P)) { if (rows.length < 4 && !rows.some((x) => x[0] === r[0] || x[1] === r[1])) rows.push(r); }
        if (rows.length < 3) continue;
        return HM.F.match(title, rows, rows.map((r) => r[0] + " → " + r[1]).join("。") + "。");
      }
      return null;
    };
  }
  const mix = (...fs) => { const ws = fs.filter(Boolean); return (d, i) => pick(ws)(d, i); };
  const arr = (f) => f; // marker
  HM.JA2 = { itemsOf, tiles, matchGen, mix, strip, inQ, norm };

/* ===== 各ステップの作りなおし ===== */
  const put = HM.v17Put("ja");
  const kata2hira = (s) => HM.JT.kata2hira(s);
  const hira2kata = (s) => String(s).replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
  const bank = (g, un, sn) => { const u = HM.SUBJECTS.ja[g].find((x) => x.n === un); const s = u && u.steps.find((x) => x.n === sn); if (!s) throw new Error("国語 ステップがない " + g + " " + un + " " + sn); return { u, s, items: itemsOf(s) }; };
  const txt = (q, a, ex, opt) => U.txt(q, a, ex || "", opt || {});
  const pickArr = (list) => () => pick(list);

  // ---- 漢字の読み：読みをひらがなで書く ----
  function kReadTxt(g) {
    const b = bank(g, g <= 2 ? "かん字" : "漢字", "漢字の読み（1）");
    const f = (d, i) => { const q = b.s.src(d, i); return txt(q.q + SUB("読みを ひらがなで 書こう"), q.a, q.ex); };
    return f;
  }

  // ---- カタカナ：カタカナで書いて答える（ひらがなは不正解） ----
  function kataTiles(g, sn) {
    const b = bank(g, "カタカナ", sn);
    return (d, i) => { const q = b.s.src(d, i); return txt(q.q + SUB("小さい字・「゛」「゜」に 気をつけよう"), q.a, q.ex, { kata: 1 }); };
  }

  // ---- ローマ字 ----
  function romaTxt(sn) {
    const b = bank(3, "ローマ字", sn);
    return (d, i) => {
      const q = b.s.src(d, i);
      return txt(q.q, q.a, q.ex);
    };
  }

  // ---- 小1 「は」「を」「へ」 ----
  function haWoHe() {
    const b = bank(1, "ことばのきまり", "「は」「を」「へ」");
    const list = [];
    for (const q of b.items) {
      if (/正しく書いているのは/.test(q.q)) {
        // 「□ こうえんへ いく。」のように、まちがえやすい ところを 穴にする
        const a = q.a;
        let sent = null, ans = null;
        if (/ぼくは/.test(a) && /へ いく/.test(a)) { sent = "「ぼく［　］ こうえんへ いく。」"; ans = "は"; }
        else if (/おかしを/.test(a)) { sent = "「おかし［　］ たべる。」"; ans = "を"; }
        if (sent) list.push(U.fill(sent, ans, q.ex));
        continue;
      }
      const m = q.q.match(/^(.*)□(.*)$/);
      list.push(U.fill(q.q.replace(/□に入るのは？$/, "").trim().replace(/□/g, "［　］"), q.a, q.ex));
    }
    return list;
  }

  // ---- 読解：答えを文章から読みとって書く ----
  const PASS_ACC = {
    "水を やった": ["水をやった", "水を あげた", "みずをやった", "水をやりました"],
    "水が にごって いた": ["水がにごっていた", "にごっていた", "にごって いた", "水がにごっていました"],
    "水も ときどき あたらしく する ひつようが ある": ["水もときどきあたらしくする必要がある", "水をときどきあたらしくする", "水もときどきかえる必要がある"],
    "えさを やる": ["えさをやる", "えさを あげる", "えさをやります"],
    "遠くの町の時計職人のおじいさん": ["時計職人のおじいさん", "時計職人", "遠くの町から来た時計職人のおじいさん"],
    "なつかしそうに顔を上げる": ["なつかしそうに顔を上げます", "なつかしそうに顔をあげる"],
    "家を建てるときに出る木のあまり": ["家を建てるときに出る木の余り", "木のあまり"],
    "使い終わった紙から作る紙": ["使いおわった紙から作る紙", "使い終わった紙から作られる紙"],
    "なぜ失敗したのかを考えること": ["なぜ失敗したのかを考える", "失敗の原因を考えること"],
    "考えずにくり返すだけではだめなことを示すため": ["考えずにくり返すだけではだめだと示すため", "ただくり返すだけではだめなことを示すため"],
    "失敗は考えることで成功に役立つ": ["失敗は考えることで成功のもとになる", "失敗は考えることによって成功のもとになる"],
    "情報が正しいとは限らないこと": ["情報が正しいとは限らない", "情報が正しいとはかぎらないこと"],
    "自分で考える機会が減ること": ["自分で考える機会が減る", "自分で考える機会がへること"],
    "答えを探す前に、まず自分で予想を立ててみる": ["まず自分で予想を立ててみる", "自分で予想を立ててみる", "答えを探す前に自分で予想を立てる"],
    "豆のすじを取っていた": ["豆のすじ取りをしていた", "豆のすじをとっていた"],
    "また祖母の家に来たいと思うようになった": ["また来たいと思うようになった", "来月もまた来ようと思うようになった", "また祖母の家を訪ねたいと思うようになった"],
    "極端な考えではないことを示すため": ["周りに合わせることを否定しているわけではないと示すため", "極端な意見ではないことを示すため"],
    "周りの選択を一つの手がかりとしながらも、最後は自分の目で確かめる姿勢を持つこと": ["周りの選択を手がかりにしながら、最後は自分の目で確かめること", "最後は自分の目で確かめる姿勢を持つこと"],
  };
  const PASS_REWRITE = {
    "「野山にまじりて竹を取りつつ」の「つつ」の意味は？": ["「野山にまじりて竹を取りつつ」の「つつ」の意味を書こう。", "くり返し", ["くりかえし", "〜しては", "しては", "継続"]],
    "「ぼく」が祖母の家にあまり行かなくなった理由として書かれていないものは？": ["「ぼく」が祖母の家にあまり行かなくなった理由を、文章から2つ書こう。（そのうち1つ書けばよい）", "部活で忙しかったから", ["部活や塾で忙しかったから", "塾で忙しかったから", "少し退屈だと思っていたから", "退屈だと思っていたから", "部活で忙しかった", "塾で忙しかった"]],
  };
  function passage(g, un, sn) {
    const b = bank(g, un, sn);
    const list = b.items.map((q) => {
      const rw = PASS_REWRITE[strip(q.q)];
      if (rw) return txt(rw[0], rw[1], q.ex, { acc: rw[2] });
      let a = q.a; const acc = (PASS_ACC[a] || []).slice();
      const h = kata2hira(a); if (h !== a) acc.push(h);
      if (/\s/.test(a)) a = a.replace(/\s+/g, "");
      for (let k = 0; k < acc.length; k++) acc[k] = acc[k].replace(/\s+/g, "");
      return txt(strip(q.q) + SUB("文章を読んで、答えを書こう"), a, q.ex, acc.length ? { acc } : {});
    });
    return list;
  }

  // ---- 主語と述語：文のカードを「主語」「じゅつ語」に分ける ----
  const SUBJ = [
    ["犬が 走る。", ["犬が"], ["走る"]],
    ["花が きれいだ。", ["花が"], ["きれいだ"]],
    ["ぼくは 二年生です。", ["ぼくは"], ["二年生です"]],
    ["小さな 鳥が 空を とぶ。", ["小さな", "鳥が"], ["空を", "とぶ"]],
    ["青い 空に 白い 雲が うかぶ。", ["白い", "雲が"], ["青い", "空に", "うかぶ"]],
    ["妹が 大きな こえで わらった。", ["妹が"], ["大きな", "こえで", "わらった"]],
  ];
  function subjSort() {
    return () => {
      const [s, sj, pr] = pick(SUBJ);
      const items = sj.map((x) => [x, 0]).concat(pr.map((x) => [x, 1]));
      const ex = "「" + s + "」の主語は「" + sj.join(" ") + "」、じゅつ語は「" + pr.join(" ") + "」。「だれが・なにが」にあたるのが主語、「どうする・どんなだ・なんだ」にあたるのがじゅつ語。";
      return HM.V15.sortQ("「" + s + "」の 文の カードを、「主語」の まとまりと「じゅつ語」の まとまりに 分けよう。", ["主語（だれが・なにが）", "じゅつ語（どうする・どんなだ・なんだ）"], items, ex);
    };
  }

  // ---- はんたいの ことば・なかま ----
  const OPP2 = { "小さい": ["ちいさい"], "さむい": ["寒い"], "みじかい": ["短い"], "せまい": ["狭い"], "ひくい": ["低い"], "しめる": ["閉める", "閉じる", "とじる"], "おそい": ["遅い"], "くだもの": ["果物"], "どうぶつ": ["動物"], "のりもの": ["乗り物"] };
  function opp2() {
    const a = bank(2, "文の しくみ", "はんたいの ことば").items, b = bank(2, "文の しくみ", "はんたいの ことば・なかまの ことば").items;
    const all = [];
    for (const q of a.concat(b)) { const k = strip(q.q) + "|" + q.a; if (!all.some((x) => x.k === k)) all.push({ k, q }); }
    const opp = all.filter((x) => /はんたい/.test(x.q.q)).map((x) => x.q);
    const grp = all.filter((x) => /まとめて/.test(x.q.q)).map((x) => x.q);
    const oppTxt = () => { const q = pick(opp); const acc = (OPP2[q.a] || []).slice(); return txt(strip(q.q).replace(/(の ことば)?は？$/, "の ことばを 書こう。"), q.a, q.ex, acc.length ? { acc } : {}); };
    const pairs = opp.map((q) => { const m = strip(q.q).match(/「(.+?)」/); return [m[1], q.a]; });
    const oppMatch = matchGen(pairs, "はんたいの ことばどうしを 線で つなごう。");
    const grpTxt = () => { const q = pick(grp); const acc = (OPP2[q.a] || []).slice(); return txt(strip(q.q).replace(/は？$/, "を 書こう。"), q.a, q.ex, acc.length ? { acc } : {}); };
    const GROUPS = { "くだもの": ["りんご", "みかん", "ぶどう", "いちご", "もも", "バナナ"], "どうぶつ": ["いぬ", "ねこ", "うさぎ", "ぞう", "きりん", "さる"], "のりもの": ["バス", "でんしゃ", "ひこうき", "ふね", "じてんしゃ", "くるま"], "やさい": ["にんじん", "トマト", "きゅうり", "じゃがいも", "たまねぎ"], "がっき": ["ピアノ", "たいこ", "ふえ", "リコーダー"] };
    const grpSort = () => {
      const labs = ["くだもの", "どうぶつ", "のりもの", "やさい", "がっき"];
      const nb = R(0, 1) ? 3 : 2, bins = shuf(labs).slice(0, nb), per = nb === 3 ? 2 : 3, items = [];
      bins.forEach((bn, bi) => shuf(GROUPS[bn]).slice(0, per).forEach((it) => items.push([it, bi])));
      return HM.V15.sortQ("なかま分けしよう。それぞれ、あてはまる なかまに 入れよう。", bins, items, bins.map((bn) => bn + "：" + GROUPS[bn].slice(0, 4).join("・")).join("。") + "。");
    };
    return { opp: mix(oppTxt, oppTxt, oppMatch), grp: mix(oppTxt, oppMatch, grpTxt, grpSort, grpSort) };
  }

  HM.JA2F = { kReadTxt, kataTiles, romaTxt, haWoHe, passage, subjSort, opp2, bank, txt, SUB, pickArr };

  const F = HM.JA2F;
  const KJ = (g) => g <= 2 ? "かん字" : "漢字";
  for (const g of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    const un = KJ(g);
    const u = HM.SUBJECTS.ja[g].find((x) => x.n === un);
    const names = u.steps.filter((s) => !s.auto && !s.review).map((s) => s.n);
    const steps = names.map((n) => (/^漢字の読み/.test(n) ? [n, F.kReadTxt(g), n.includes("（2）") ? 12 : 10] : n));
    put_keep(g, un, steps);
  }
  function put_keep(g, un, steps) { const put = HM.v17Put("ja"); put(g, un, steps); }
  // 小1
  put_keep(1, "カタカナ", [["カタカナで書こう", F.kataTiles(1, "カタカナで書こう"), 10], ["カタカナ れんしゅう", F.kataTiles(1, "カタカナ れんしゅう"), 12]]);
  put_keep(1, "ことばのきまり", [["「は」「を」「へ」", F.haWoHe(), 6], "ごじゅうおん ならべかえ"]);
  put_keep(1, "おはなしを よもう", [["たねの おはなし", F.passage(1, "おはなしを よもう", "たねの おはなし"), 5]]);
  // 小2
  put_keep(2, "カタカナ", [["カタカナで書くことば", F.kataTiles(2, "カタカナで書くことば"), 10]]);
  const o2 = F.opp2();
  put_keep(2, "文の しくみ", [["主語と じゅつ語", F.subjSort(), 6], ["はんたいの ことば", o2.opp, 6], ["はんたいの ことば・なかまの ことば", o2.grp, 8]]);
  put_keep(2, "おはなしを よもう", [["メダカの 水そう", F.passage(2, "おはなしを よもう", "メダカの 水そう"), 5]]);
})(typeof window !== "undefined" ? window : globalThis);
