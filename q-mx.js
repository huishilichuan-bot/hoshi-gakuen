/* ほしの学園 — v1.20 算数・数学「式を書いて答える」（数学キーボード）
   q = { t:"mx", q, a:"−7x − 12", unit?:"cm", form?:"poly|factor|eq|sol|list|prime|exact", keys?:[...], acc?:[...], ex }
   判定：記号をそろえて、数を入れて同じ値か＋答えの形（同類項をまとめる・√の中を小さく・約分・因数分解の形）を確かめる */
(function (root) {
  "use strict";
  const HM = (root.HM = root.HM || {});
  const SUP = { "²": "^2", "³": "^3" };
  // 入力・答えの文字をそろえる
  function norm(s, unit) {
    let t = String(s == null ? "" : s).replace(/<[^>]+>/g, "").replace(/[²³]/g, (c) => SUP[c]);
    t = t.normalize("NFKC").replace(/[\s\u3000]/g, "").replace(/[−–—‐ー－]/g, "-").replace(/[×✕]/g, "*").replace(/÷/g, "/").replace(/[{]/g, "(").replace(/[}]/g, ")").replace(/[、，]/g, ",").replace(/\+-|-\+/g, "±").replace(/X/g, "x").replace(/Y/g, "y").replace(/□/g, "w");
    if (unit) { const u = String(unit).replace(/[²³]/g, (c) => SUP[c]).normalize("NFKC"); if (u && t.endsWith(u)) t = t.slice(0, -u.length); }
    return t;
  }
  // ---- 式を読む（暗黙のかけ算・√・π・^） ----
  function parse(src) {
    const s = src; let i = 0;
    const peek = () => s[i];
    function expr() { let n = term(); while (peek() === "+" || peek() === "-") { const o = s[i++]; const t = term(); n = { op: o, a: n, b: t }; } return n; }
    function term() { let n = unary(); for (;;) { const c = peek(); if (c === "*" || c === "/") { i++; const t = unary(); n = { op: c, a: n, b: t }; } else if (c && /[a-zπ√(]/.test(c)) { const t = power(); n = { op: "*", a: n, b: t, im: 1 }; } else if (c && /[0-9]/.test(c) && /[)]/.test(s[i - 1])) { const t = power(); n = { op: "*", a: n, b: t, im: 1 }; } else return n; } }
    function unary() { if (peek() === "-") { i++; return { op: "neg", a: unary() }; } if (peek() === "+") { i++; return unary(); } return power(); }
    function power() { const b = atom(); if (peek() === "^") { i++; const m = /^[0-9]+/.exec(s.slice(i)); if (!m) throw new Error("exp"); i += m[0].length; return { op: "^", a: b, e: +m[0] }; } return b; }
    function atom() {
      const c = peek();
      if (c === "(") { i++; const v = expr(); if (s[i++] !== ")") throw new Error("paren"); return { op: "()", a: v }; }
      if (c === "√") { i++; const v = atom(); return { op: "√", a: v }; }
      if (c === "π") { i++; return { op: "π" }; }
      let m = /^[0-9]+(\.[0-9]+)?/.exec(s.slice(i)); if (m) { i += m[0].length; if (/[0-9]/.test(peek() || "")) throw new Error("num"); return { op: "n", v: +m[0], s: m[0] }; }
      m = /^[a-z]/.exec(s.slice(i)); if (m) { i++; if (/[0-9.]/.test(peek() || "")) throw new Error("var-num"); return { op: "v", v: m[0] }; }
      throw new Error("parse at " + i);
    }
    const n = expr(); if (i < s.length) throw new Error("trailing"); return n;
  }
  function ev(n, env) {
    switch (n.op) {
      case "n": return n.v; case "v": return env[n.v] != null ? env[n.v] : (env[n.v] = 1.1 + Object.keys(env).length * 0.731); case "π": return Math.PI;
      case "()": return ev(n.a, env); case "neg": return -ev(n.a, env); case "√": { const v = ev(n.a, env); return v < 0 ? NaN : Math.sqrt(v); }
      case "^": return Math.pow(ev(n.a, env), n.e);
      case "+": return ev(n.a, env) + ev(n.b, env); case "-": return ev(n.a, env) - ev(n.b, env);
      case "*": return ev(n.a, env) * ev(n.b, env); case "/": return ev(n.a, env) / ev(n.b, env);
    }
    return NaN;
  }
  const PTS = [{ x: 1.37, y: -0.62, a: 2.21, b: -1.43, c: 0.77, m: 1.9, n: -2.6 }, { x: -2.13, y: 1.71, a: -0.58, b: 2.94, c: -1.27, m: -0.7, n: 1.3 }, { x: 0.41, y: 2.57, a: 1.63, b: 0.33, c: 2.08, m: 2.4, n: 0.6 }];
  const close = (p, q) => Number.isFinite(p) && Number.isFinite(q) && Math.abs(p - q) <= 1e-7 * Math.max(1, Math.abs(p), Math.abs(q));
  function sameVal(A, B) { for (const P of PTS) { const e1 = Object.assign({}, P), e2 = Object.assign({}, P); if (!close(ev(A, e1), ev(B, e2))) return false; } return true; }
  const tryParse = (s) => { try { return parse(s); } catch (e) { return null; } };
  // 一番外の + − で分けた項の数（先頭の符号・かっこの中・^ や * / のうしろの符号は数えない）
  function terms(s) { let d = 0, n = 1; for (let k = 0; k < s.length; k++) { const c = s[k]; if (c === "(") d++; else if (c === ")") d--; else if (d === 0 && (c === "+" || c === "-") && k > 0 && !/[(*/^=,:±]/.test(s[k - 1])) n++; } return n; }
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  const sqFree = (n) => { for (let k = 2; k * k <= n; k++) if (n % (k * k) === 0) return false; return n > 1; };
  // 答えの形のきまり（値が合っていても形がちがえば × にする）→ 問題があれば理由を返す
  function shapeWhy(inp, ans) {
    if (/\./.test(inp) && !/\./.test(ans)) return "小数ではなく、分数や整数で書こう";
    let m; const re = /(^|[^0-9.^])(\d+)\/(\d+)(?![0-9.])/g;
    while ((m = re.exec(inp))) { if (+m[3] === 1 || gcd(+m[2], +m[3]) > 1) return "分数はこれ以上約分できない形にしよう"; }
    const rr = /√(\d+)/g; while ((m = rr.exec(inp))) { if (!sqFree(+m[1])) return "√の中をできるだけ小さい自然数にしよう"; }
    if (/\/[(]?[^)]*√/.test(inp) && !/\/[(]?[^)]*√/.test(ans)) return "分母に√が残らないようにしよう（有理化）";
    if (/\(/.test(inp) && !/\(/.test(ans)) return "かっこをはずして書こう";
    if (terms(inp) !== terms(ans)) return terms(inp) > terms(ans) ? "同じ文字の項（同類項）をまとめよう" : "式の形が答えとちがうよ";
    if (/\*/.test(inp.replace(/\d\*\d/g, "")) && !/\*/.test(ans)) return "文字の式では「×」を書かずに表そう";
    return null;
  }
  // 因数（かっこ・文字・数）に分ける。かっこの ^n はくり返す
  function factors(s) {
    const out = []; let k = 0, coef = "";
    if (s[0] === "-") { coef = "-"; k = 1; }
    const numM = /^[0-9]+/.exec(s.slice(k)); if (numM) { coef += numM[0]; k += numM[0].length; }
    while (k < s.length) {
      const c = s[k];
      if (c === "(") { let d = 0, j = k; for (; j < s.length; j++) { if (s[j] === "(") d++; else if (s[j] === ")") { d--; if (!d) break; } } const inner = s.slice(k + 1, j); k = j + 1; let e = 1; const em = /^\^([0-9]+)/.exec(s.slice(k)); if (em) { e = +em[1]; k += em[0].length; } for (let r = 0; r < e; r++) out.push(inner); }
      else if (/[a-z]/.test(c)) { k++; let e = 1; const em = /^\^([0-9]+)/.exec(s.slice(k)); if (em) { e = +em[1]; k += em[0].length; } for (let r = 0; r < e; r++) out.push(c); }
      else return null;
    }
    return { coef: coef === "-" ? -1 : coef === "" ? 1 : +coef, fs: out };
  }
  function judgeFactor(inp, ans) {
    const A = factors(ans), B = factors(inp); if (!A) return null;
    const PA = tryParse(ans), PB = tryParse(inp), same = PA && PB && sameVal(PA, PB);
    if (!B) return same ? { ok: false, why: "かけ算の形（因数分解した形）で書こう", val: 1 } : { ok: false };
    if (A.coef !== B.coef || A.fs.length !== B.fs.length) return same ? { ok: false, why: B.fs.length < A.fs.length ? "まだ因数分解できるよ" : "式の形が答えとちがうよ", val: 1 } : { ok: false };
    const left = A.fs.map((f) => ({ f, n: tryParse(f) }));
    for (const f of B.fs) { const nf = tryParse(f); if (!nf) return { ok: false }; const j = left.findIndex((x) => x.n && sameVal(x.n, nf) && terms(x.f) === terms(f) && !shapeWhy(f, x.f)); if (j < 0) return { ok: false }; left.splice(j, 1); }
    return { ok: true };
  }
  function judgePoly(inp, ans) {
    if (inp === ans) return { ok: true };
    const A = tryParse(ans), B = tryParse(inp); if (!A) return { ok: false }; if (!B) return { ok: false, bad: 1 };
    if (!sameVal(A, B)) return { ok: false };
    const why = shapeWhy(inp, ans); return why ? { ok: false, why, val: 1 } : { ok: true };
  }
  function judgeSide(inp, ans) { return terms(ans) === 1 && /\([^)]*[a-z]/.test(ans) ? judgeFactor(inp, ans) || judgePoly(inp, ans) : judgePoly(inp, ans); }
  // 解：x=3,-5 / x=-1±√2 / x=±3 → 値の集まり
  function sols(s) {
    const t = s.replace(/[a-z]=/g, ""); if (!t) return null; const out = [];
    for (const p of t.split(",")) { if (!p) return null;
      if (p.includes("±")) { const m = /^\((.*)\)\/(\d+)$/.exec(p); const body = m ? m[1] : p, den = m ? "/" + m[2] : ""; const k = body.indexOf("±"); const L = body.slice(0, k), R = body.slice(k + 1); const w = (sg) => (m ? "(" + (L || "0") + sg + R + ")" + den : (L || "0") + sg + R); out.push({ s: w("+"), raw: p }, { s: w("-"), raw: p }); }
      else out.push({ s: p, raw: p }); }
    return out;
  }
  function judgeSol(inp, ans) {
    const A = sols(ans), B = sols(inp); if (!A || !B) return { ok: false };
    if (A.length !== B.length) return { ok: false, why: A.length > B.length ? "解はもう1つあるよ" : "解の数が多いよ" };
    const left = A.map((x) => ({ v: tryParse(x.s) })); if (left.some((x) => !x.v)) return { ok: false };
    for (const b of B) { const nb = tryParse(b.s); if (!nb) return { ok: false }; const j = left.findIndex((x) => sameVal(x.v, nb)); if (j < 0) return { ok: false }; left.splice(j, 1); }
    const why = shapeWhy(inp.replace(/[a-z]=/g, "").replace(/±/g, "+"), ans.replace(/[a-z]=/g, "").replace(/±/g, "+"));
    if (why && /√|約分|小数|有理化/.test(why)) return { ok: false, why, val: 1 };
    return { ok: true };
  }
  function judgePrime(inp, ans) {
    const pr = (s) => { const out = {}; for (const p of s.split("*")) { const m = /^(\d+)(?:\^(\d+))?$/.exec(p); if (!m) return null; if (out[m[1]]) return { dup: 1 }; out[m[1]] = +(m[2] || 1); } return out; };
    const A = pr(ans), B = pr(inp); if (!A) return null; if (!B) return { ok: false }; if (B.dup) return { ok: false, why: "同じ数のかけ算は、累乗（²・³）でまとめよう" };
    const ka = Object.keys(A).sort(), kb = Object.keys(B).sort();
    if (ka.join() === kb.join() && ka.every((k) => A[k] === B[k])) return { ok: true };
    const val = (o) => Object.entries(o).reduce((v, [p, e]) => v * Math.pow(+p, e), 1);
    if (val(A) === val(B)) return { ok: false, why: kb.some((k) => { const n = +k; for (let d = 2; d * d <= n; d++) if (n % d === 0) return true; return n < 2; }) ? "素数だけのかけ算にしよう" : "同じ数のかけ算は、累乗（²・³）でまとめよう", val: 1 };
    return { ok: false };
  }
  // 時こく・時間：7じ20ふん／7じはん／9時30分／1時間12分 → [時, 分, 時間か]
  function tparse(s) {
    const t = s.replace(/じかん/g, "時間").replace(/じ/g, "時").replace(/[ふぷ]ん/g, "分").replace(/はん$/, "30分");
    let m = /^(\d+)(時間|時)(?:(\d+)分)?$/.exec(t); if (m) return [+m[1], +(m[3] || 0), m[2] === "時間"];
    m = /^(\d+)分$/.exec(t); if (m) return [Math.floor(+m[1] / 60), +m[1] % 60, true, +m[1] >= 60];
    return null;
  }
  function judgeTime(inp, ans) {
    const A = tparse(ans), B = tparse(inp); if (!A || !B) return { ok: false };
    if (B[3]) return { ok: false, why: "60分は1時間。「何時間何分」で書こう" };
    if (B[1] >= 60) return { ok: false, why: "60分は1時間。分は59までだよ" };
    if (A[0] === B[0] && A[1] === B[1] && (A[2] === B[2] || (A[2] && A[0] === 0))) return { ok: true };
    return { ok: false };
  }
  function formOf(q, a) {
    if (q.form) return q.form;
    if (/^\d+(時間|時|じ)/.test(a) || /^\d+(分|ふん|ぷん)$/.test(a)) return "time";
    if (/^\d+と\d+\/\d+$/.test(a)) return "mixed";
    if (/^[0-9^*]+$/.test(a) && (/\*/.test(a) || /素因数分解/.test(q.q || ""))) return "prime";
    if (/^[a-z]=/.test(a) && (/[,±]/.test(a) || /^x=/.test(a) && !/[a-wyz]/.test(a.slice(2)))) return "sol";
    if (/±/.test(a) && !/=/.test(a)) return "sol";
    if (/=/.test(a)) return "eq";
    if (/[,:]/.test(a)) return "list";
    return "poly";
  }
  function judgeCore(t, a, form) {
    if (t === a) return { ok: true };
    if (form === "exact") return { ok: false };
    if (form === "time") return judgeTime(t, a);
    if (form === "mixed") { const mp = (x) => { const m = /^(\d+)と(\d+)\/(\d+)$/.exec(x); return m && +m[3] ? [+m[1], +m[2], +m[3]] : null; }; const A = mp(a), B = mp(t); if (!B) return { ok: false, why: /^\d+\/\d+$/.test(t) ? "帯分数（○と□/△）の形で書こう" : undefined }; if (B[1] >= B[2] || B[1] === 0) return { ok: false, why: "分数の部分は、分子が分母より小さくなるようにしよう" }; return { ok: Math.abs(A[0] + A[1] / A[2] - (B[0] + B[1] / B[2])) < 1e-9 }; }
    if (form === "prime") return judgePrime(t, a) || { ok: false };
    if (form === "sol") return judgeSol(t, a);
    if (form === "eq") { const [aL, aR] = a.split("="), p = t.split("="), one = /^[a-z]$/.test(aL); if (p.length !== 2) return { ok: false, why: one && !t.includes("=") ? "「" + aL + "＝」の形で書こう" : "「＝」を使った式で書こう" };
      if (one) return p[0] === aL ? judgeSide(p[1], aR) : p[1] === aL ? judgeSide(p[0], aR) : { ok: false, why: "「" + aL + "＝」の形で書こう" };
      const r1 = judgeSide(p[0], aL), r2 = judgeSide(p[1], aR); if (r1.ok && r2.ok) return { ok: true };
      const r3 = judgeSide(p[1], aL), r4 = judgeSide(p[0], aR); if (r3.ok && r4.ok) return { ok: true };
      return { ok: false, why: (r1.ok ? r2 : r1).why || (r3.ok ? r4 : r3).why }; }
    if (form === "list") { const sep = a.includes(":") ? ":" : ","; const strip = (s) => s.replace(/^\((.*)\)$/, "$1"); const A = strip(a).split(sep), B = strip(t).split(sep); if (A.length !== B.length) return { ok: false }; for (let k = 0; k < A.length; k++) { const r = judgePoly(B[k], A[k]); if (!r.ok) { if (sep === ":" && A.every((x) => /^\d+$/.test(x)) && B.every((x) => /^\d+$/.test(x)) && A.length === 2 && +A[0] * +B[1] === +A[1] * +B[0]) return { ok: false, why: "比はできるだけ小さい整数の比にしよう", val: 1 }; return r; } } return { ok: true }; }
    return judgeSide(t, a);
  }
  function judge(input, q) {
    const t = norm(input, q.unit); if (!t) return { ok: false, empty: true };
    const forms = [q.a].concat(q.acc || []);
    let best = { ok: false };
    for (const f of forms) { const a = norm(f, q.unit); const r = judgeCore(t, a, formOf(q, a)); if (r.ok) return { ok: true }; if (r.why && !best.why) best = r; }
    return best;
  }
  // ---- キーボードのキー ----
  const DISP = { "-": "−", "+": "＋", "*": "×", "=": "＝", "/": "/", ",": "，", ":": "：" };
  function keysOf(q) {
    if (q.keys) return q.keys;
    const a = norm(q.a, q.unit), f0 = formOf(q, a);
    if (f0 === "time") return /じ/.test(a) ? ["じ", "ふん", "はん"] : /時間/.test(a) ? ["時間", "分"] : ["時", "分"];
    if (f0 === "mixed") return ["と", "/"];
    if (f0 === "exact") return [...new Set([...a.replace(/[0-9]/g, "")])].concat(/と/.test(a) ? [] : []);
    const ks = new Set(["+", "-"]);
    const has = (re) => re.test(a);
    [...a.replace(/[0-9]/g, "").replace(/\^2/g, "²").replace(/\^3/g, "³")].forEach((c) => { if (c !== "^") ks.add(c); });
    if (has(/[a-z]/)) { ks.add("(").add(")").add("²"); const qs = String(q.q || "").normalize("NFKC").replace(/<[^>]+>/g, ""); ["x", "y", "a", "b"].forEach((v) => { if (new RegExp("(^|[^a-z])" + v + "([^a-z]|$)").test(qs)) ks.add(v); }); }
    if (has(/√/)) ks.add("/");
    if (has(/\//)) ks.add("/");
    if (has(/π/)) ks.add("/");
    if (formOf(q, a) === "prime") { ks.delete("+"); ks.delete("-"); ks.add("*").add("²").add("³"); }
    if (formOf(q, a) === "sol") { if (/=/.test(a)) ks.add("x").add("="); ks.add(",").add("±"); }
    if (ks.has("w")) { ["w", "²", "(", ")", "x", "y", "a", "b"].forEach((k) => ks.delete(k)); ks.add("□").add("*").add("÷"); }
    const order = ["□", "x", "y", "a", "b", "²", "³", "√", "π", "(", ")", "+", "-", "*", "/", "=", "±", ",", ":", "."];
    return order.filter((k) => ks.has(k)).concat([...ks].filter((k) => !order.includes(k)));
  }
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const show = (v) => esc(String(v || "").replace(/[-+*=,:]/g, (c) => DISP[c] || c));
  HM.MX = { norm, judge, keysOf, parse: tryParse, sameVal, formOf, show, DISP };

  // ---- 画面（q-ui.js の HMQ に足す） ----
  const F = root.HMQ && root.HMQ.fmt;
  if (F) F.mx = {
    init: () => ({ v: "" }),
    html(q) {
      const ks = keysOf(q), nums = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "0"];
      let h = '<div class="mx">' + (q.lead ? '<p class="tx-lead">' + esc(q.lead) + "</p>" : "") + '<div class="ans-box mx-box" id="mx-box"><span id="mx-val" class="mx-val"></span><span class="caret"></span>' + (q.unit ? '<span class="ans-unit">' + esc(q.unit) + "</span>" : "") + "</div>";
      h += '<div class="mx-pad"><div class="mx-num">' + nums.map((k) => '<button type="button" class="key" data-mk="' + k + '">' + k + "</button>").join("") + '<button type="button" class="key mx-del" data-mk="del" aria-label="1文字けす">⌫</button><button type="button" class="key mx-clr" data-mk="clr">けす</button></div>';
      h += '<div class="mx-sym">' + ks.map((k) => '<button type="button" class="key mx-s" data-mk="' + esc(k) + '">' + (DISP[k] || esc(k)) + "</button>").join("") + "</div></div>";
      h += '<div class="tx-meta"><button type="button" class="tx-idk" data-mx="idk">わからない</button></div></div>';
      return h;
    },
    mount(q, w, el, api) {
      const val = el.querySelector("#mx-val");
      const re = () => { val.innerHTML = show(w.v); api.ready(w.v.length > 0); };
      const press = (k) => { if (w.done) return; if (k === "del") w.v = [...w.v].slice(0, -1).join(""); else if (k === "clr") w.v = ""; else if ([...w.v].length < 40) w.v += k; api.sound("tap"); re(); };
      el.querySelector(".mx-pad").addEventListener("click", (e) => { const b = e.target.closest("[data-mk]"); if (b) press(b.dataset.mk); });
      const kd = (e) => { if (w.done || e.target.closest("input,textarea")) return; const map = { Backspace: "del", "^": "", "*": "*" }; let k = map[e.key] != null ? map[e.key] : e.key; if (e.key === "Enter") return; if (k && (/^[0-9a-z+\-*/=(),.:]$/.test(k) || /^[²³√π±]$/.test(k) || k === "del")) { e.preventDefault(); press(k); } };
      document.addEventListener("keydown", kd);
      el.querySelector('[data-mx="idk"]').addEventListener("click", () => { if (w.done) return; w.idk = true; w.v = ""; api.answer({ ok: false, text: "（わからない）" }); });
      w.cleanup = () => document.removeEventListener("keydown", kd);
      re();
    },
    result(q, w) { const r = judge(w.v, q); w.r = r; return { ok: !!r.ok, text: String(w.v || "").replace(/[-+*=,:]/g, (c) => DISP[c] || c) || "（空らん）" }; },
    show(q, w, el) {
      el.querySelectorAll("[data-mk]").forEach((b) => (b.disabled = true));
      const box = el.querySelector("#mx-box"); const r = w.r || {}; if (box) box.classList.add(r.ok ? "right" : "wrong"); const cr = el.querySelector("#mx-box .caret"); if (cr) cr.remove();
      const pad = el.querySelector(".mx-pad"); if (pad) pad.remove(); const m = el.querySelector(".tx-meta"); if (m) m.remove();
      let h = '<div class="tx-model">' + (!r.ok && r.why ? '<span class="tx-close">' + (r.val ? "値は合っているよ。" : "") + esc(r.why) + "</span>" : "") + "<span>正しい答え</span><b>" + esc(q.a) + (q.unit ? " " + esc(q.unit) : "") + "</b></div>";
      el.querySelector(".mx").insertAdjacentHTML("beforeend", h);
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
