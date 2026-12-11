/* ほしの学園 — v1.17 日本語で答えを打つ問題（記述・穴うめ）と年表ならべの共通部品。ブラウザとNode検証の両方で使う。
   判定のきまり（くわしくは tools/test_txt.js）：
   ・全角/半角、カタカナ/ひらがな、空白・「・」「＝」・かっこ、ヶ/が はそろえてからくらべる
   ・漢字の答えは、読み（ひらがな）でも正解。漢字のかたまりごとに「漢字」か「読み」かを選べる（例：大化のかいしん）
   ・別の言い方は acc（別解）にあるものだけ正解。あいまい一致（1文字ちがいでも正解）はしない。1文字ちがいは「おしい」と伝えるだけ */
(function (root) {
  "use strict";
  const HM = (root.HM = root.HM || {});
  const KANJI = /[\u3400-\u9fff\uf900-\ufaff々〆ヵヶ]/;
  // 読みの辞書：語 → ["よみ", "別のよみ", ...]
  HM.YOMI = HM.YOMI || {};
  HM.addYomi = function (txt) {
    String(txt).split("\n").map((l) => l.trim()).filter(Boolean).forEach((l) => {
      const p = l.split("|"); const w = p[0].trim(), ys = (p[1] || "").split("/").map((x) => x.trim()).filter(Boolean);
      if (!w || !ys.length) throw new Error("読みの行がおかしい: " + l);
      ys.forEach((y) => { if (!/^[ぁ-ゖー]+$/.test(y)) throw new Error("読みがひらがなでない: " + l); });
      const old = HM.YOMI[w]; if (old && old.join("/") !== ys.join("/")) throw new Error("読みが2通り登録された: " + w + " " + old.join("/") + " / " + ys.join("/"));
      HM.YOMI[w] = ys;
    });
  };
  const kata2hira = (s) => s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  // くらべるための形
  function norm(s) {
    let t = String(s == null ? "" : s).normalize("NFKC").toLowerCase();
    t = t.replace(/ヶ|ケ(?=[\u3400-\u9fff])/g, "が").replace(/ヵ/g, "か");
    t = t.replace(/ｰ/g, "ー").replace(/(?<=[\u3041-\u30ff])[-‐‑–—―−~〜](?=[\u3041-\u30ff])/g, "ー");
    t = kata2hira(t);
    t = t.replace(/[\s\u3000・･=＝「」『』()（）\[\]［］【】〈〉《》、。,.!?！？"'“”‘’]/g, "");
    return t;
  }
  // 漢字のかたまりと、それ以外の部分に分ける
  function runs(w) { const out = [], cs = [...String(w)]; for (let i = 0; i < cs.length; i++) { const ch = cs[i]; const k = KANJI.test(ch) || (ch === "ケ" && i > 0 && KANJI.test(cs[i - 1]) && KANJI.test(cs[i + 1] || "")); const last = out[out.length - 1]; if (last && last.k === k) last.s += ch; else out.push({ k, s: ch }); } return out; }
  // 語と読みから、漢字のかたまりごとの読みを求める（読みと語のかなが合わなければ null）
  function segment(w, y) {
    const rs0 = runs(w); if (!rs0.some((r) => r.k)) return null;
    // 「楽市・楽座」のように、消える記号だけをはさんだ漢字は1つのかたまりとして読む
    const rs = []; rs0.forEach((r, i) => { const L = rs[rs.length - 1]; if (L && L.k && (r.k ? L.glue : !norm(r.s) && rs0[i + 1] && rs0[i + 1].k)) { L.s += r.s; L.glue = !r.k; } else rs.push({ k: r.k, s: r.s }); });
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp("^" + rs.map((r) => (r.k ? "(.+?)" : esc(norm(r.s)))).join("") + "$");
    const m = norm(y).match(re); if (!m) return null;
    let gi = 1; return rs.map((r) => (r.k ? { k: true, s: r.s, y: m[gi++] } : { k: false, s: r.s }));
  }
  // 1つの語から、正解にする形をすべて作る
  function formsOf(w, extraYomi) {
    const out = new Set([norm(w)]);
    const ys = (HM.YOMI[w] || []).concat(extraYomi || []);
    if (KANJI.test(w)) {
      for (const y of ys) {
        out.add(norm(y));
        const seg = segment(w, y); if (!seg) continue;
        const ks = seg.filter((x) => x.k); if (ks.length > 5) continue;
        for (let mask = 0; mask < 1 << ks.length; mask++) { let j = 0; out.add(norm(seg.map((x) => (x.k ? ((mask >> j++) & 1 ? x.y : x.s) : x.s)).join(""))); }
      }
    }
    return out;
  }
  // 問題1つの「正解の形」
  function acceptSet(q) {
    if (q.__acc) return q.__acc;
    const all = new Set();
    [q.a].concat(q.acc || []).forEach((w, i) => formsOf(w, i === 0 ? q.yomi : null).forEach((f) => all.add(f)));
    all.delete("");
    Object.defineProperty(q, "__acc", { value: all, enumerable: false, configurable: true });
    return all;
  }
  function lev(a, b) { const m = a.length, n = b.length; if (Math.abs(m - n) > 1) return 9; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; }
  // 判定：{ ok, empty, close（1文字ちがい・まちがいとして数える）}
  function judge(input, q) {
    // カタカナで書く問題（q.kata）：カタカナで書いたときだけ正解（ひらがなは不正解）
    if (q && q.kata) {
      const t = String(input == null ? "" : input).normalize("NFKC").replace(/[\s\u3000]/g, "");
      if (!t) return { ok: false, empty: true };
      return { ok: [q.a].concat(q.acc || []).map((w) => String(w).normalize("NFKC")).includes(t) };
    }
    const t = norm(input); if (!t) return { ok: false, empty: true };
    const acc = acceptSet(q);
    if (acc.has(t)) return { ok: true };
    let close = false; for (const f of acc) if ([...f].length >= 5 && lev([...t], [...f]) === 1) { close = true; break; }
    return { ok: false, close };
  }
  // 正解の読みの表示（漢字があるときだけ）
  function yomiOf(q) { if (!KANJI.test(q.a)) return ""; const ys = (q.yomi ? [q.yomi] : []).concat(HM.YOMI[q.a] || []); return ys[0] || ""; }
  HM.JT = { norm, kata2hira, runs, segment, formsOf, acceptSet, judge, yomiOf, KANJI };

  // ===== 問題の形 =====
  // 記述：{ t:"txt", q, a, acc:[別解], yomi?, ex }
  //  ・答えに漢字があれば、読みは HM.YOMI（または q.yomi）に必ずある（tools/verify.js で検査）
  HM.U = HM.U || {};
  HM.U.txt = (q, a, ex, opt = {}) => Object.assign({ t: "txt", q, a: String(a), ex }, opt);
  // 穴うめ：文の中の［　］に入ることばを打つ
  HM.U.fill = (sent, a, ex, opt = {}) => Object.assign({ t: "txt", fill: 1, q: sent, a: String(a), ex }, opt);
  // 年表ならべ：items = [[できごと, 年(数), 年の表し方?], ...]（古い順に答える）
  HM.U.chrono = (q, items, ex, opt = {}) => { const s = items.slice().sort((x, y) => x[1] - y[1]); return Object.assign({ t: "chrono", q, items: s.map((x) => [String(x[0]), x[1], x[2] || x[1] + "年"]), a: s.map((x) => x[0]).join(" → "), ex }, opt); };

  // 文字の行「問題|答え|別解1,別解2|解説」→ 記述。「穴:」で始まる行は穴うめ（問題の中に［　］）
  HM.txtLine = function (line) {
    const p = String(line).split("|"); if (p.length < 4) throw new Error("記述の行が短い: " + line);
    let q = p[0].trim(); const a = p[1].trim(), acc = p[2].split(/[,，]/).map((x) => x.trim()).filter(Boolean), ex = p.slice(3).join("|").trim();
    if (/^穴[:：]/.test(q)) { q = q.replace(/^穴[:：]\s*/, ""); return HM.U.fill(q, a, ex, acc.length ? { acc } : {}); }
    return HM.U.txt(q, a, ex, acc.length ? { acc } : {});
  };
  HM.txtBank = (txt) => (Array.isArray(txt) ? txt : String(txt).split("\n")).map((x) => x.trim()).filter(Boolean).map(HM.txtLine);
})(typeof window !== "undefined" ? window : globalThis);
