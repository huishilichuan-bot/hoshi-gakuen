/* ほしの学園 — v1.17 社会（小6・中学）を「書いて答える」中心に作りなおす
   4択をへらし、用語は自分で書く（ひらがなでもOK）・穴うめ・年表ならべ・線つなぎ・なかま分け・年を数で答える にする。
   ステップの名前は前と同じものを使う（進み具合はそのまま）。
   行の書き方： 問題|答え|別解（,区切り）|解説
     「穴:」で始まる行は穴うめ（文の中の［　］に入る語を書く）。「数:」で始まる行は 数:問題|答え|単位|解説 */
(function (root) {
  "use strict";
  const HM = root.HM, U = HM.U, { R, pick, shuf } = U;
  const S = HM.SUBJECTS.soc;
  // ---- 行 → 問題 ----
  function line(l) {
    if (/^数[:：]/.test(l)) { const [q, a, unit, ex] = l.replace(/^数[:：]\s*/, "").split("|"); return U.num(q, +a, ex, { unit: unit || "", chk: String(+a) }); }
    return HM.txtLine(l);
  }
  const B = (txt) => String(txt).split("\n").map((x) => x.trim()).filter(Boolean).map(line);
  HM.socLine = line;
  // ---- 単元のステップを入れかえる ----
  // 教科ごとの「単元のステップを入れかえる」関数を作る（社会・理科などで共通）
  HM.v17Put = function (subj) {
    const SS = HM.SUBJECTS[subj], JN = { soc: "社会", sci: "理科", life: "生活", tech: "技術", home: "家庭", music: "音楽", art: "美術", pe: "保健体育", ja: "国語", math: "数学", en: "英語" }[subj] || subj;
    const unitOf = (g, n) => { const u = (SS[g] || []).find((x) => x.n === n); if (!u) throw new Error(JN + " " + g + " に単元がない: " + n); return u; };
    return function put(g, n, steps, keep = []) {
      const u = unitOf(g, n), old = u.steps;
      if (!u.oldBase) u.oldBase = old.filter((x) => !x.review && !x.pass && !x.gen15); // 〇×を前と同じ問題から作る教科のため（HM.KEEP_TF）
      const st = [];
      for (const s of steps) {
        if (typeof s === "string") { const o = old.find((x) => x.n === s); if (!o) throw new Error(JN + " " + g + " " + n + " にステップがない: " + s); st.push(o); continue; }
        const [nm, src, cnt, ex] = s;
        st.push(Object.assign({ n: nm, src, cnt: cnt || (Array.isArray(src) ? Math.min(8, src.length) : 8) }, ex || {}));
      }
      keep.forEach((k) => { const o = old.find((x) => x.n === k); if (o && !st.includes(o)) st.push(o); });
      const pool = []; st.forEach((s) => { if (Array.isArray(s.src) && !s.pass) pool.push(...s.src); });
      if (pool.length >= 12) st.push({ n: "まとめテスト（ランダム）", src: pool, cnt: 10, review: true, shuffle: true });
      u.steps = st; u.v17 = true;
    };
  };
  const put = HM.v17Put("soc");
  HM.socPut = put;
  // ---- 表から作る問題 ----
  // 対応表 rows=[[説明やきっかけ, 答え]] → 書いて答える。線つなぎ用の表もつける
  function pairTxt(rows, mkQ, mkEx, opt = {}) {
    const f = () => { const r = pick(rows); return U.txt(mkQ(r), r[1], mkEx(r), Object.assign({}, r[2] ? { acc: r[2] } : {}, opt)); };
    f.table = { kind: "pairs", rows: rows.map((r) => [r[0], r[1]]), o: {} };
    return f;
  }
  // 分類表 obj={ラベル:[もの]} → 「〇〇は何？」と書いて答える。なかま分け用の表もつける
  function groupTxt(obj, mkQ, mkEx, accOf) {
    const items = []; Object.entries(obj).forEach(([l, xs]) => xs.forEach((x) => items.push([x, l])));
    const f = () => { const [x, l] = pick(items); const acc = accOf ? accOf(l) : null; return U.txt(mkQ(x), l, mkEx(x, l), acc ? { acc } : {}); };
    f.table = { kind: "groups", obj, o: {} };
    return f;
  }
  // 年表：k個のできごとを古い順に（年がはなれているものをえらぶ）
  function chronoGen(evs, kOf, gap, title) {
    return (d) => {
      const k = kOf(d);
      for (let t = 0; t < 60; t++) {
        const s = shuf(evs).slice(0, k).sort((a, b) => a[0] - b[0]);
        if (s.some((e, i) => i && e[0] - s[i - 1][0] < gap)) continue;
        return U.chrono(title || "できごとを、古いじゅんにならべよう。", s.map((e) => [e[1], e[0]]), s.map((e) => e[0] + "年 " + e[1]).join(" → ") + "。");
      }
      return null;
    };
  }
  // 年を数で答える
  const yearQ = (evs) => () => { const [y, e] = pick(evs); return U.num("「" + e + "」は、西暦何年のできごと？", y, e + "のは " + y + "年。", { unit: "年", chk: String(y) }); };
  HM.socGen = { pairTxt, groupTxt, chronoGen, yearQ, B };

  // ===== 年表のデータ（年・できごと） =====
  const EV = `239:卑弥呼が魏に使いを送る
593:聖徳太子が推古天皇の摂政になる
607:小野妹子を遣隋使として送る
645:大化の改新が始まる
701:大宝律令が定められる
710:都が平城京に移る
743:墾田永年私財法が出される
752:東大寺の大仏が完成する
794:都が平安京に移る
894:遣唐使が停止される
1016:藤原道長が摂政になる
1086:白河上皇が院政を始める
1167:平清盛が太政大臣になる
1185:壇ノ浦の戦いで平氏がほろびる
1192:源頼朝が征夷大将軍になる
1221:承久の乱が起こる
1232:御成敗式目が定められる
1274:元がせめてくる（文永の役）
1281:元が再びせめてくる（弘安の役）
1333:鎌倉幕府がほろびる
1338:足利尊氏が征夷大将軍になる
1404:日明貿易（勘合貿易）が始まる
1467:応仁の乱が始まる
1543:種子島に鉄砲が伝わる
1549:ザビエルがキリスト教を伝える
1573:室町幕府がほろびる
1575:長篠の戦い
1582:本能寺の変
1588:刀狩令が出される
1590:豊臣秀吉が全国を統一する
1600:関ヶ原の戦い
1603:江戸幕府が開かれる
1615:武家諸法度が定められる
1635:参勤交代が制度化される
1637:島原・天草一揆が起こる
1639:ポルトガル船の来航を禁止する
1716:享保の改革が始まる
1787:寛政の改革が始まる
1841:天保の改革が始まる
1853:ペリーが浦賀に来航する
1854:日米和親条約が結ばれる
1858:日米修好通商条約が結ばれる
1867:大政奉還
1868:五箇条の御誓文が出される
1871:廃藩置県
1873:徴兵令が出される
1877:西南戦争が起こる
1889:大日本帝国憲法が発布される
1890:第1回帝国議会が開かれる
1894:日清戦争が始まる
1902:日英同盟が結ばれる
1904:日露戦争が始まる
1910:韓国併合
1911:関税自主権を回復する
1914:第一次世界大戦が始まる
1918:米騒動が起こる
1920:国際連盟が発足する
1923:関東大震災が起こる
1925:普通選挙法が成立する
1929:世界恐慌が始まる
1931:満州事変が始まる
1932:五・一五事件が起こる
1933:国際連盟から脱退を通告する
1936:二・二六事件が起こる
1937:日中戦争が始まる
1939:第二次世界大戦が始まる
1941:太平洋戦争が始まる
1945:第二次世界大戦が終わる
1946:日本国憲法が公布される
1951:サンフランシスコ平和条約が結ばれる
1956:日本が国際連合に加盟する
1964:東京オリンピックが開かれる
1972:沖縄が日本に返還される
1973:石油危機が起こる
1978:日中平和友好条約が結ばれる
1989:ベルリンの壁が取りこわされる
1991:ソ連が解体する
1995:阪神・淡路大震災が起こる
2011:東日本大震災が起こる`.split("\n").map((s) => { const i = s.indexOf(":"); return [+s.slice(0, i), s.slice(i + 1)]; });
  HM.SOC_EV = EV;
  const ev = (a, b) => EV.filter((e) => e[0] >= a && e[0] <= b);
  // 小6でよく出るもの
  const E6Y = [607, 645, 710, 752, 794, 1192, 1274, 1333, 1467, 1543, 1549, 1582, 1590, 1600, 1603, 1853, 1867, 1871, 1889, 1894, 1904, 1911, 1914, 1941, 1945, 1946, 1951, 1956, 1964, 1972];
  const E6 = EV.filter((e) => E6Y.includes(e[0]));
  HM.socEv = ev; HM.SOC_E6 = E6;
  HM.socReady = true;
})(typeof window !== "undefined" ? window : globalThis);
