/* ほしの学園 — 端末のデータ（ゲスト）とクラウドのデータを合わせる。⭐やなかまは「多い方・両方」をとり、へらさない */
(function (root) {
  "use strict";
  const num = (v) => (typeof v === "number" && isFinite(v) ? v : 0);
  const max = (a, b) => Math.max(num(a), num(b));
  const obj = (o) => (o && typeof o === "object" && !Array.isArray(o) ? o : {});
  const arr = (a) => (Array.isArray(a) ? a : []);
  function mergeDays(a, b) {
    const out = {};
    for (const k of new Set([...Object.keys(obj(a)), ...Object.keys(obj(b))])) {
      const x = obj(obj(a)[k]), y = obj(obj(b)[k]);
      const steps = Object.assign({}, obj(x.steps), obj(y.steps));
      out[k] = Object.assign({}, x, y, { stars: Math.max(num(x.stars), num(y.stars), Object.keys(steps).length), steps });
    }
    return out;
  }
  function mergeProgress(a, b) {
    const out = {};
    for (const k of new Set([...Object.keys(obj(a)), ...Object.keys(obj(b))])) {
      const x = obj(obj(a)[k]), y = obj(obj(b)[k]);
      out[k] = Object.assign({}, x, y, { best: max(x.best, y.best), plays: max(x.plays, y.plays), n: max(x.n, y.n), t: max(x.t, y.t), passed: !!(x.passed || y.passed), last: num(x.t) >= num(y.t) ? x.last : y.last });
      // 1学年以上下での合格（nc）は、どちらかが自分の学年以上で合格していれば消す
      if ((x.passed && !x.nc) || (y.passed && !y.nc)) delete out[k].nc; else if (x.nc || y.nc) out[k].nc = 1;
    }
    return out;
  }
  function mergeChars(a, b) {
    const out = {};
    for (const k of new Set([...Object.keys(obj(a)), ...Object.keys(obj(b))])) {
      const x = obj(obj(a)[k]), y = obj(obj(b)[k]);
      out[k] = Object.assign({}, x, y, { n: max(x.n, y.n), shards: max(x.shards, y.shards), star: max(x.star, y.star), t: Math.min(num(x.t) || Infinity, num(y.t) || Infinity) === Infinity ? 0 : Math.min(num(x.t) || Infinity, num(y.t) || Infinity) });
    }
    return out;
  }
  const unionBy = (a, b, key, cap) => { const m = new Map(); for (const it of [...arr(a), ...arr(b)]) { const k = key(it); if (!m.has(k)) m.set(k, it); } let out = [...m.values()]; if (cap && out.length > cap) out = out.slice(out.length - cap); return out; };
  // ゲームの記録（ゲーム → 強さ → {plays, wins, streak, maxStreak, m:{best, unit, lower}}）
  function mergeRec(x, y) {
    if (!x || typeof x !== "object") return y; if (!y || typeof y !== "object") return x;
    const o = Object.assign({}, x, y);
    for (const kk of Object.keys(o)) if (typeof x[kk] === "number" || typeof y[kk] === "number") o[kk] = max(x[kk], y[kk]);
    o.streak = num(x.plays) > num(y.plays) ? num(x.streak) : num(y.streak);
    const mx = x.m && x.m.best != null ? x.m : null, my = y.m && y.m.best != null ? y.m : null;
    if (mx && my) o.m = (mx.lower ? mx.best <= my.best : mx.best >= my.best) ? mx : my; else o.m = mx || my || undefined;
    if (!o.m) delete o.m;
    return o;
  }
  function mergeGames(a, b) {
    const out = {};
    for (const k of new Set([...Object.keys(obj(a)), ...Object.keys(obj(b))])) {
      const x = obj(a)[k], y = obj(b)[k];
      if (x && y && typeof x === "object" && typeof y === "object" && !Array.isArray(x)) { const o = {}; for (const d of new Set([...Object.keys(x), ...Object.keys(y)])) o[d] = mergeRec(x[d], y[d]); out[k] = o; }
      else out[k] = y != null ? y : x;
    }
    return out;
  }
  // 利用のようす（日ごと）：同じ日は項目ごとに大きい方（ふたつの端末で同じ記録を二重に数えない）
  function mergeColorTests(a, b) {
    const out = {};
    for (const k of new Set([...Object.keys(obj(a)), ...Object.keys(obj(b))])) {
      const x = obj(obj(a)[k]), y = obj(obj(b)[k]);
      out[k] = { best: max(x.best, y.best), last: num(x.t) >= num(y.t) ? x.last : y.last, plays: max(x.plays, y.plays), t: max(x.t, y.t), n: max(x.n, y.n), max: max(x.max, y.max) };
    }
    return out;
  }
  function mergeFlags(a, b) { return Object.assign({}, obj(a), obj(b)); }
  function mergeKjBest(a, b) {
    const out = {};
    for (const k of new Set([...Object.keys(obj(a)), ...Object.keys(obj(b))])) {
      const x = obj(obj(a)[k]), y = obj(obj(b)[k]);
      out[k] = { best: max(x.best, y.best), last: num(x.t) >= num(y.t) ? x.last : y.last, t: max(x.t, y.t), n: max(x.n, y.n) };
    }
    return out;
  }
  // 漢字テストの学期・回ごとの記録："学年|学期|回" か "M" ごとに、ベストは大きい方、前回は新しい方
  function mergeKjTerm(a, b) {
    const out = {};
    for (const k of new Set([...Object.keys(obj(a)), ...Object.keys(obj(b))])) {
      const x = obj(obj(a)[k]), y = obj(obj(b)[k]), nx = num(x.t) >= num(y.t) ? x : y;
      out[k] = { best: max(x.best, y.best), last: nx.last, ok: nx.ok, t: max(x.t, y.t), n: nx.n };
    }
    return out;
  }
  function mergeTests(a, b) {
    const m = new Map();
    for (const it of [...arr(a), ...arr(b)]) {
      if (!it || !it.id) continue;
      const prev = m.get(it.id);
      if (!prev || num(it.t) >= num(prev.t)) m.set(it.id, it);
    }
    return [...m.values()].sort((x, y) => String(x.date).localeCompare(String(y.date)) || num(x.t) - num(y.t)).slice(-30);
  }
  function mergeUse(a, b) {
    const out = {};
    for (const k of new Set([...Object.keys(obj(a)), ...Object.keys(obj(b))])) {
      const x = obj(obj(a)[k]), y = obj(obj(b)[k]), s = {};
      for (const sid of new Set([...Object.keys(obj(x.s)), ...Object.keys(obj(y.s))])) { const p = arr(obj(x.s)[sid]), q = arr(obj(y.s)[sid]); s[sid] = [max(p[0], q[0]), max(p[1], q[1])]; }
      out[k] = { ms: max(x.ms, y.ms), n: max(x.n, y.n), ok: max(x.ok, y.ok), s };
    }
    return out;
  }
  // ほしの学園の相棒データ：コインは「ためた合計」と「使った合計」をそれぞれ多い方に（へらさない・二重に使えない）
  function mergeGK(a, b, newerIsB) {
    const x = obj(a), y = obj(b);
    if (!Object.keys(x).length) return JSON.parse(JSON.stringify(y));
    if (!Object.keys(y).length) return JSON.parse(JSON.stringify(x));
    const nw = newerIsB ? y : x, od = newerIsB ? x : y;
    const out = Object.assign({}, od, nw);
    out.coins = { e: max(obj(x.coins).e, obj(y.coins).e), s: max(obj(x.coins).s, obj(y.coins).s) };
    out.correct = max(x.correct, y.correct);
    out.bond = {}; for (const k of new Set([...Object.keys(obj(x.bond)), ...Object.keys(obj(y.bond))])) out.bond[k] = max(obj(x.bond)[k], obj(y.bond)[k]);
    delete out.owned;
    delete out.wear;
    out.seen = Object.assign({}, obj(x.seen), obj(y.seen));
    out.rival = {}; for (const k of new Set([...Object.keys(obj(x.rival)), ...Object.keys(obj(y.rival))])) { const p = obj(obj(x.rival)[k]), q = obj(obj(y.rival)[k]); out.rival[k] = { best: max(p.best, q.best), won: p.won || q.won ? 1 : 0 }; }
    const lx = obj(x.login), ly = obj(y.login);
    out.login = String(lx.last || "") >= String(ly.last || "") ? Object.assign({}, lx) : Object.assign({}, ly);
    out.login.best = max(lx.best, ly.best);
    out.partner = nw.partner || od.partner || null;
    const gx = obj(x.gift), gy = obj(y.gift);
    const dx = String(gx.day || ""), dy = String(gy.day || "");
    if (dx || dy) {
      const pick = (dx > dy) ? gx : (dy > dx) ? gy : obj(nw.gift).day ? nw.gift : (gx.day ? gx : gy);
      out.gift = Object.assign({}, pick);
    } else delete out.gift;
    return out;
  }
  // レベル（XP）と日ごとの正解：XPは多い方、日ごとは項目ごとに多い方
  function mergeGrow(a, b) {
    const x = obj(a), y = obj(b), d = {};
    for (const k of new Set([...Object.keys(obj(x.d)), ...Object.keys(obj(y.d))])) { const p = obj(obj(x.d)[k]), q = obj(obj(y.d)[k]); d[k] = { ok: max(p.ok, q.ok), xp: max(p.xp, q.xp) }; if (p.goal || q.goal) d[k].goal = 1; }
    return { xp: max(x.xp, y.xp), best: max(x.best, y.best), d };
  }
  // まだ何もしていない端末（はじめて開いただけ）の記録か
  function isBlank(st) {
    const days = Object.values(obj(st.days));
    return !num(obj(obj(st.gk).coins).e) && !obj(st.gk).partner && !num(st.totalStars) && !num(st.pullsUsed) && !Object.keys(obj(st.progress)).length && !arr(st.wrongBox).length && !num(st.bestCombo) && !Object.keys(obj(st.chars)).some((k) => k !== "mori") && !Object.keys(obj(st.bossWins)).length && days.every((d) => !Object.keys(obj(d.steps)).length) && !(obj(st.settings).nick) && !arr(st.tests).length && !Object.keys(obj(st.colorTests)).length && !arr(st.kjWrong).length && !Object.keys(obj(st.kjTerm)).length;
  }
  // 設定は新しい方を使い、空の項目（名前など）はもう一方でうめる
  function fillSettings(newer, older) {
    const o = Object.assign({}, obj(older), obj(newer));
    for (const k of Object.keys(obj(older))) if ((o[k] === "" || o[k] == null) && obj(older)[k] !== "" && obj(older)[k] != null) o[k] = obj(older)[k];
    return o;
  }
  // local = この端末、cloud = クラウド。どちらも state の形
  function mergeStates(local, cloud) {
    const L = obj(local), C = obj(cloud);
    if (!Object.keys(C).length) return JSON.parse(JSON.stringify(L));
    if (!Object.keys(L).length || isBlank(L)) {
      // まっさらな端末でも、この端末でした同意（版つき）と年れいの確認は引きつぐ
      const o = JSON.parse(JSON.stringify(C)), lc = obj(L.consent), cc = obj(C.consent);
      if (lc.t && !(cc.v === lc.v && num(cc.t))) o.consent = Object.assign({}, lc);
      const lo = obj(L.ob); if (lo.pre && !obj(o.ob).done) o.ob = Object.assign({}, obj(o.ob), { pre: lo.pre, u13: lo.u13, pc: lo.pc });
      return o;
    }
    const newer = num(C.updatedAt) > num(L.updatedAt) ? C : L;
    const out = Object.assign({}, L, C);
    out.created = Math.min(num(L.created) || Infinity, num(C.created) || Infinity); if (out.created === Infinity) out.created = Date.now();
    out.days = mergeDays(L.days, C.days);
    const daySum = Object.values(out.days).reduce((t, d) => t + num(d.stars), 0);
    out.totalStars = Math.max(num(L.totalStars), num(C.totalStars), daySum);
    // ガチャ：のこり回数は多い方を残す（へらさない）
    const left = Math.max(num(L.pulls) - num(L.pullsUsed), num(C.pulls) - num(C.pullsUsed), 0);
    out.pullsUsed = max(L.pullsUsed, C.pullsUsed);
    out.pulls = Math.max(num(L.pulls), num(C.pulls), out.pullsUsed + left);
    out.progress = mergeProgress(L.progress, C.progress);
    out.chars = mergeChars(L.chars, C.chars);
    out.games = mergeGames(L.games, C.games);
    out.bossWins = Object.assign({}, obj(C.bossWins), obj(L.bossWins));
    out.boxCleared = max(L.boxCleared, C.boxCleared);
    out.bestCombo = max(L.bestCombo, C.bestCombo);
    // まちがえた問題ボックス：両方を合わせ、どちらかでクリアした（印のある）問題はのぞく
    out.boxGone = {};
    for (const src of [obj(L.boxGone), obj(C.boxGone)]) for (const k of Object.keys(src)) out.boxGone[k] = Math.max(num(out.boxGone[k]), num(src[k]));
    out.wrongBox = unionBy(L.wrongBox, C.wrongBox, (x) => x && x.k, 150).filter((x) => !(x && out.boxGone[x.k] && num(out.boxGone[x.k]) >= num(x.t)));
    out.reports = unionBy(L.reports, C.reports, (x) => x && x.t + "|" + x.q, 200);
    out.gachaLog = unionBy(L.gachaLog, C.gachaLog, (x) => JSON.stringify(x), 300);
    out.settings = fillSettings(newer.settings, (newer === L ? C : L).settings);
    out.look = Object.assign({}, obj(newer === L ? C : L).look, obj(newer.look));
    out.partner = out.chars[newer.partner] ? newer.partner : out.chars[L.partner] ? L.partner : Object.keys(out.chars)[0];
    out.last = newer.last || L.last || C.last || null;
    out.use = mergeUse(L.use, C.use);
    out.gk = mergeGK(L.gk, C.gk, newer === C);
    out.tests = mergeTests(L.tests, C.tests);
    out.colorTests = mergeColorTests(L.colorTests, C.colorTests);
    out.colorCoin = Object.assign({}, obj(L.colorCoin), obj(C.colorCoin));
    out.kjBest = mergeKjBest(L.kjBest, C.kjBest);
    out.kjTerm = mergeKjTerm(L.kjTerm, C.kjTerm);
    out.kjCoin = Object.assign({}, obj(L.kjCoin), obj(C.kjCoin));
    out.kjWrong = unionBy(L.kjWrong, C.kjWrong, (x) => x && (x.g + "|" + x.k + "|" + x.kind), 150);
    out.lastActive = max(L.lastActive, C.lastActive);
    out.grow = mergeGrow(L.grow, C.grow);
    if (L.consent || C.consent) { const a = obj(L.consent), b = obj(C.consent); out.consent = Object.assign({}, String(a.v || "") > String(b.v || "") || (a.v === b.v && num(a.t) >= num(b.t)) ? a : b); }
    if (L.ob || C.ob) out.ob = obj(newer.ob).done ? newer.ob : (obj(L.ob).done ? L.ob : C.ob);
    if (L.gradeAt || C.gradeAt) out.gradeAt = max(L.gradeAt, C.gradeAt);
    if (L.gradeUp || C.gradeUp) out.gradeUp = String(L.gradeUp || "") >= String(C.gradeUp || "") ? L.gradeUp : C.gradeUp;
    if (L.acct || C.acct) out.acct = obj(newer.acct).uid ? newer.acct : L.acct || C.acct;
    out.updatedAt = Math.max(num(L.updatedAt), num(C.updatedAt));
    return out;
  }
  // クラウドに置く大きさを1ドキュメントの上限（1MiB）より十分小さくする（UTF-8 のバイト数で 70万まで）
  function slimForCloud(st, limit) {
    const s = JSON.parse(JSON.stringify(obj(st)));
    limit = limit || 700000;
    const bytes = (t) => (typeof TextEncoder !== "undefined" ? new TextEncoder().encode(t).length : unescape(encodeURIComponent(t)).length);
    let json = JSON.stringify(s);
    while (bytes(json) > limit && arr(s.wrongBox).length) { s.wrongBox.splice(0, Math.max(1, Math.ceil(s.wrongBox.length / 5))); json = JSON.stringify(s); }
    while (bytes(json) > limit && arr(s.gachaLog).length) { s.gachaLog.splice(0, Math.max(1, Math.ceil(s.gachaLog.length / 4))); json = JSON.stringify(s); }
    return json;
  }
  const api = { mergeStates, slimForCloud, isBlank, mergeUse, mergeGK, mergeGrow };
  root.HMMerge = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
