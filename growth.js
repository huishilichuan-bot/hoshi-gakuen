/* ほしの学園 — 学年ルール・プレイヤーレベル（XP）・連続記録・今日の目標・週のグラフ・はじめての設定・キャラ表示のオン/オフ
   決まった数（変えるときはここだけ）：
   - XP：正解1問 +10（1学年下は +5、2学年以上下の復習モードは 0）／今日の目標達成 +50（1日1回）
   - レベル：Lv n → n+1 に必要な XP = 100 + 50×(n−1)（Lv1→2 は100、Lv2→3 は150 …）。最高 Lv100
   - 今日の目標：正解 10 問。連続記録：正解が1問以上ある日（シカゴの日付）が続いた日数
   - 学年ルール：自分の学年と上の学年＝ごほうび全部／1学年下＝コイン半分・すがたLvに入らない／2学年以上下＝復習モード（コイン・仲良し度・すがたLv・XP・⭐なし）
   - 学年の変更は30日に1回。4月は年に1回「学年が上がった？」で +1 できる（30日の制限なし） */
(() => {
  "use strict";
  const XP = { correct: 10, half: 5, goal: 50, base: 100, step: 50, maxLv: 100 };
  const GOAL = 10, LOCK_DAYS = 30, KEEP_DAYS = 70;
  const A = () => window.HM_APP;
  const S = () => A().state();
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const gradeName = (g) => (g <= 6 ? "小" + g : "中" + (g - 6));
  const today = () => A().today();
  const addDays = (k, n) => { const [y, m, d] = k.split("-").map(Number); const t = new Date(y, m - 1, d + n, 12); return A().dkey(t.getTime()); };
  const nowT = () => Date.now();

  // ---------- 保存（state.grow） ----------
  function W() {
    const st = S();
    let w = st.grow;
    if (!w || typeof w !== "object" || Array.isArray(w)) w = st.grow = {};
    w.xp = +w.xp || 0; w.best = +w.best || 0;
    if (!w.d || typeof w.d !== "object" || Array.isArray(w.d)) w.d = {};
    return w;
  }
  const dayOf = (k) => { const w = W(); return (w.d[k] = w.d[k] || { ok: 0, xp: 0 }); };

  // ---------- 学年ルール ----------
  function myGrade() { return +(S().settings.grade || 0); }
  function tier(qg) {
    const my = myGrade(); let g = qg === "M" ? 7 : +qg;
    if (!my || !g) return "full";
    if (g >= my) return "full";
    return my - g === 1 ? "half" : "review";
  }
  const coinMul = (t) => (t === "full" ? 1 : t === "half" ? 0.5 : 0);
  const xpOf = (t) => (t === "full" ? XP.correct : t === "half" ? XP.half : 0);
  function lockedUntil() {
    const st = S(), at = +st.gradeAt || 0;
    if (!at || !myGrade()) return 0;
    const until = at + LOCK_DAYS * 864e5;
    return until > nowT() ? until : 0;
  }
  const fmtDate = (t) => { const d = new Date(t); return (d.getMonth() + 1) + "月" + d.getDate() + "日"; };
  // 学年を変える（30日に1回。はじめての設定と4月の進級は force）
  function setGrade(n, force) {
    const st = S(); n = +n || 0;
    if (!n || n < 1 || n > 9) return false;
    if (n === myGrade()) return true;
    const lu = lockedUntil();
    if (lu && !force) { A().toast("🎒 学年は " + fmtDate(lu) + " から変えられるよ"); return false; }
    st.settings.grade = n; st.gradeAt = nowT(); A().save();
    A().toast("🎒 " + gradeName(n) + "にしました");
    return true;
  }
  function gradeInfoHtml() {
    const lu = lockedUntil();
    return '<p class="gr-lock">' + (lu ? "🗓 次に学年を変えられる日：<b>" + fmtDate(lu) + "</b>" : "学年は30日に1回変えられます") + "</p>" +
      '<div class="gr-rule"><div><b>自分の学年・上の学年</b><span>ごほうび全部</span></div><div><b>1学年下</b><span>コイン半分</span></div><div><b>2学年以上下</b><span>復習モード</span></div></div>';
  }

  // ---------- 正解のとき（app.js から） ----------
  // 返り値：その問題のごほうびの段階
  function onAnswer(ok, qg) {
    const t = tier(qg);
    if (!ok) return t;
    const k = today(), d = dayOf(k), w = W();
    const lv0 = level().lv;
    d.ok++;
    const gx = xpOf(t); let add = gx;
    if (d.ok === GOAL && !d.goal) { d.goal = 1; add += XP.goal; goalFx(); }
    w.xp += add; d.xp += add;
    w.best = Math.max(w.best, streak().cur);
    prune();
    if (add) xpPop(gx, d.goal === 1 && d.ok === GOAL ? XP.goal : 0);
    const lv1 = level().lv;
    if (lv1 > lv0) setTimeout(() => levelUpFx(lv1), 500);
    return t;
  }
  // テスト（カラーテスト・定期テスト・漢字）でまとめて正解したとき
  function onBatch(okN, qg) {
    const t = tier(qg); if (!okN) return t;
    const k = today(), d = dayOf(k), w = W(), lv0 = level().lv;
    d.ok += okN; let add = okN * xpOf(t);
    if (d.ok >= GOAL && !d.goal) { d.goal = 1; add += XP.goal; }
    w.xp += add; d.xp += add; w.best = Math.max(w.best, streak().cur); prune();
    if (level().lv > lv0) setTimeout(() => levelUpFx(level().lv), 600);
    return t;
  }
  function prune() { const w = W(), ks = Object.keys(w.d).sort(); if (ks.length > KEEP_DAYS) ks.slice(0, ks.length - KEEP_DAYS).forEach((x) => delete w.d[x]); }

  // ---------- レベル ----------
  const need = (lv) => XP.base + XP.step * (lv - 1);
  function level(xp) {
    let x = xp == null ? W().xp : xp, lv = 1;
    while (lv < XP.maxLv && x >= need(lv)) { x -= need(lv); lv++; }
    return { lv, cur: x, need: lv >= XP.maxLv ? 0 : need(lv), max: lv >= XP.maxLv };
  }
  // ---------- 連続記録 ----------
  function streak() {
    const w = W(), t = today();
    let k = (w.d[t] && w.d[t].ok > 0) ? t : addDays(t, -1), n = 0;
    while (w.d[k] && w.d[k].ok > 0) { n++; k = addDays(k, -1); }
    return { cur: n, done: !!(w.d[t] && w.d[t].ok > 0), best: Math.max(+w.best || 0, n) };
  }
  function week() {
    const t = today(), out = [];
    for (let i = 6; i >= 0; i--) { const k = addDays(t, -i), d = W().d[k] || { ok: 0 }; const dt = new Date(k + "T12:00:00"); out.push({ k, ok: d.ok || 0, wd: "日月火水木金土"[dt.getDay()], today: i === 0 }); }
    return out;
  }

  // ---------- 画面 ----------
  function ring(n, max) {
    const k = Math.min(1, n / max), C = 2 * Math.PI * 42;
    return '<svg class="dg-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" class="dg-bg"/><circle cx="50" cy="50" r="42" class="dg-fg' + (k >= 1 ? " done" : "") + '" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - k)).toFixed(1) + '" transform="rotate(-90 50 50)"/></svg>';
  }
  function dashHtml() {
    const L = level(), s = streak(), d = W().d[today()] || { ok: 0 }, wk = week(), mx = Math.max(GOAL, ...wk.map((x) => x.ok));
    const pct = L.max ? 100 : Math.round((L.cur / L.need) * 100);
    const tot = wk.reduce((a, x) => a + x.ok, 0);
    let h = '<section class="dash" id="dash">';
    h += '<div class="dash-top"><div class="dash-lv"><span class="lv-badge"><small>Lv</small><b class="num" id="dash-lv">' + L.lv + "</b></span>" +
      '<div class="lv-r"><div class="lv-k">プレイヤーレベル</div><div class="xp-bar"><i style="width:' + pct + '%"></i></div><div class="xp-t num">' + (L.max ? "MAX" : L.cur + " / " + L.need + " XP") + "</div></div></div>" + (!charOn() && window.HMGK ? '<span class="dash-coin" id="dash-coin">🪙 <b class="num">' + HMGK.bal().toLocaleString("ja-JP") + "</b></span>" : "") + "</div>";
    h += '<div class="dash-row">' +
      '<div class="dash-tile st' + (s.done ? " on" : "") + '" data-g="streak"><span class="flame" aria-hidden="true">' + flameSvg(s.done) + '</span><b class="num">' + s.cur + '</b><small>日連続</small></div>' +
      '<div class="dash-tile gl"><div class="dg">' + ring(d.ok, GOAL) + '<b class="num">' + Math.min(d.ok, 999) + '</b></div><small>今日の目標 ' + GOAL + "問</small></div>" +
      '<div class="dash-tile bs"><span class="tr-ic" aria-hidden="true">🏆</span><b class="num">' + s.best + '</b><small>最高連続</small></div></div>';
    h += '<div class="wk"><div class="wk-h"><span>この7日間の正解</span><b class="num">' + tot + " 問</b></div><div class=\"wk-bars\">" +
      wk.map((x, i) => '<div class="wk-c' + (x.today ? " today" : "") + (x.ok >= GOAL ? " full" : "") + '"><span class="wk-n num">' + (x.ok || "") + '</span><i style="--h:' + Math.round((x.ok / mx) * 100) + "%;--i:" + i + '"></i><small>' + x.wd + "</small></div>").join("") +
      '<span class="wk-goal" style="bottom:calc(18px + ' + Math.round((GOAL / mx) * 100) + '% * .78)"></span></div></div>';
    h += "</section>";
    return h;
  }
  function flameSvg(on) {
    return '<svg viewBox="0 0 24 24" width="30" height="30"><defs><linearGradient id="flg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="' + (on ? "#ff6b1a" : "#5b6478") + '"/><stop offset="1" stop-color="' + (on ? "#ffd43b" : "#8d96aa") + '"/></linearGradient></defs><path d="M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2.6 1.3-4 2.5-5 .2 2 1 3 2 3 0-3-1-6 .5-9z" fill="url(#flg)"/></svg>';
  }
  function badgeHtml(t) {
    if (t === "review") return '<span class="tier-badge review">🔁 復習モード</span>';
    if (t === "half") return '<span class="tier-badge half">📘 1学年下 ・ コイン半分</span>';
    return "";
  }
  function xpPop(n, bonus) {
    if (!n && !bonus) return;
    const fx = document.getElementById("fx-root"); if (!fx) return;
    const d = document.createElement("div"); d.className = "xp-pop"; d.innerHTML = "+" + n + " XP" + (bonus ? "<small>🎯 今日の目標クリア +" + bonus + "</small>" : "");
    fx.appendChild(d); setTimeout(() => d.remove(), 1300);
  }
  function goalFx() { try { A().sound("star"); } catch (e) {} }
  function levelUpFx(lv) {
    const fx = document.getElementById("fx-root"); if (!fx) return;
    const d = document.createElement("div"); d.className = "lvup-pop"; d.innerHTML = '<div class="lvu-ring"></div><small>LEVEL UP</small><b>Lv ' + lv + "</b>";
    fx.appendChild(d); setTimeout(() => d.remove(), 2400);
    try { A().sound("r5"); A().haptic([20, 30, 60]); } catch (e) {}
  }

  // ---------- キャラ表示（オン/オフ） ----------
  // 未設定（今までの人）はオン。はじめての人ははじめての設定でえらぶ（最初はオフ）
  function charOn() { const v = S().settings.charOn; return v == null ? true : !!v; }
  function applyChar() { document.documentElement.classList.toggle("char-off", !charOn()); }
  function setChar(on) { S().settings.charOn = !!on; A().save(); applyChar(); }

  // ---------- はじめての設定 ----------
  // 順番：①ようこそ → ②年れい（13さい未満は保護者の同意）→ ③プライバシーポリシー・利用規約の同意 → ④アカウント（auth.js）→ ⑤学年 → ⑥画面のスタイル → ホーム
  // ①〜③＝ログインの前（pre）、⑤⑥＝ログインの後（post）。キャラクターの絵はどの画面にも出さない
  // 同意は版つきで state.consent と端末（localStorage）に記録。版が変わると、もう一度出る
  function hasData(st) {
    const o = (x) => (x && typeof x === "object" ? x : {});
    return !!(Object.keys(o(st.progress)).length || +st.totalStars || o(st.gk).partner || +o(o(st.gk).coins).e || Object.keys(o(st.colorTests)).length || (Array.isArray(st.tests) && st.tests.length));
  }
  const POLICY_V = () => (window.HM_CONSENT && HM_CONSENT.version) || "2026-11-21";
  function consentNeeded() { const c = S().consent; return !(c && c.v === POLICY_V() && c.t); }
  function ageNeeded() { const st = S(), ob = st.ob || {}; return !ob.done && !ob.pre && !hasData(st); }
  function preNeeded() { if (window.__HM_NO_GK && !window.__HM_OB_FORCE) return false; try { return consentNeeded() || ageNeeded(); } catch (e) { return false; } }
  let OB = null;
  function obNeeded() { const st = S(); return !(st.ob && st.ob.done); }
  function busyOther() {
    if (document.getElementById("consent") || document.getElementById("splash")) return true;
    const L = document.getElementById("auth-layer"); if (L && !L.hidden && L.innerHTML.trim()) return true;
    if (document.querySelector("#quiz:not([hidden])") || document.querySelector(".game-layer:not([hidden])")) return true;
    const U = window.HMAuthUI; if (U && U.enabled) { let seen = ""; try { seen = localStorage.getItem("hoshigakuen-auth-seen"); } catch (e) {} let user = null; try { user = U.state().user; } catch (e) {} if (!seen && !user) return true; }
    return false;
  }
  function maybeStart() {
    if (window.__HM_NO_GK && !window.__HM_OB_FORCE) return;
    if (document.getElementById("ob")) return;
    if (preNeeded()) {
      if (document.getElementById("splash")) return setTimeout(maybeStart, 300);
      return startOb("pre");
    }
    if (obNeeded()) {
      if (busyOther()) return setTimeout(maybeStart, 700);
      return startOb("post");
    }
    maybeApril();
  }
  // phase：pre（ようこそ・年れい・同意）／post（学年・スタイル）。forceNew はテスト用（新しい人としてあつかう）
  function startOb(phase, forceNew) {
    const st = S();
    phase = phase || (preNeeded() ? "pre" : "post");
    const ob = st.ob || {};
    const newbie = forceNew || !!ob.pre || (!ob.done && !hasData(st));
    let ss;
    if (phase === "pre") ss = ((forceNew || ageNeeded()) ? ["welcome", "age"] : []).concat(forceNew || consentNeeded() ? ["policy"] : []);
    else ss = ["grade", "char"];
    if (!ss.length) return;
    OB = { phase, base: ss, newbie, step: ss[0], g: myGrade() || 0, u13: null, pc: false, agree: false, ch: !newbie };
    if (window.HM_CONSENT && phase === "pre") HM_CONSENT.ok = false;
    let el = document.getElementById("ob");
    if (!el) { el = document.createElement("div"); el.id = "ob"; el.className = "ob"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); document.body.appendChild(el); el.addEventListener("click", onObClick); }
    document.documentElement.classList.add("ob-open");
    drawOb();
  }
  function steps() {
    const b = OB.base, out = [];
    for (const s of b) { out.push(s); if (s === "age" && OB.u13) out.push("parent"); }
    return out;
  }
  const LOGO = '<svg viewBox="0 0 64 64" width="76" height="76" aria-hidden="true"><defs><linearGradient id="ob-lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#ff922b"/></linearGradient></defs><path d="M32 4l8.2 17.6 19.3 2.3-14.2 13.2 3.8 19.1L32 46.6 14.9 56.2l3.8-19.1L4.5 23.9l19.3-2.3z" fill="url(#ob-lg)" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>';
  function drawOb() {
    const el = document.getElementById("ob"); if (!el) return;
    const ss = steps(), i = ss.indexOf(OB.step);
    let h = '<div class="ob-card" data-step="' + OB.step + '">' + (ss.length > 1 ? '<div class="ob-dots">' + ss.map((_, j) => '<i class="' + (j <= i ? "on" : "") + '"></i>').join("") + "</div>" : "");
    if (OB.step === "welcome") {
      h += '<div class="ob-logo">' + LOGO + '</div><h2>ほしの学園へようこそ</h2><p class="ob-lead">小1〜中3の5教科を、1ステップ約7分で。</p>' +
        '<ul class="ob-feats"><li><span>📈</span><div><b>レベルと連続記録</b><small>正解するたびに XP がたまる</small></div></li><li><span>🎯</span><div><b>毎日の目標 ' + GOAL + '問</b><small>グラフで毎日の成長が見える</small></div></li><li><span>🔒</span><div><b>広告・課金なし</b><small>安心して使える無料の学習アプリ</small></div></li></ul>' +
        '<button type="button" class="ob-btn" data-ob="next">はじめる</button>';
    } else if (OB.step === "age") {
      h += '<div class="ob-ic">🎂</div><h2>年れいを教えてね</h2><p class="ob-lead">13さい未満の人は、おうちの人の同意が必要です。</p><div class="ob-age">' +
        [6, 7, 8, 9, 10, 11, 12].map((a) => '<button type="button" data-ob="age" data-a="' + a + '" class="' + (OB.age === a ? "on" : "") + '">' + a + "さい</button>").join("") +
        '<button type="button" data-ob="age" data-a="13" class="wide' + (OB.age === 13 ? " on" : "") + '">13さい以上</button></div>' +
        '<button type="button" class="ob-btn" data-ob="next"' + (OB.age ? "" : " disabled") + ">つぎへ</button>";
    } else if (OB.step === "parent") {
      h += '<div class="ob-ic">👪</div><h2>保護者の方へ</h2><p class="ob-lead">お子さまが「ほしの学園」を使うことに同意してください。</p>' +
        '<ul class="ob-list"><li>勉強の記録は端末に保存し、ログインしたときだけクラウド（Firebase）に保存します</li><li>広告・課金・アクセス解析はありません</li><li>記録とアカウントは、マイページからいつでも消せます</li></ul>' +
        '<label class="ob-check"><input type="checkbox" id="ob-pc"' + (OB.pc ? " checked" : "") + '><span>私は保護者で、内容を確認し、子どもの利用に同意します</span></label>' +
        '<button type="button" class="ob-btn" data-ob="next"' + (OB.pc ? "" : " disabled") + ">同意してつぎへ</button>";
    } else if (OB.step === "policy") {
      h += '<div class="ob-ic">🔒</div><h2>' + (OB.base.length === 1 ? "プライバシーポリシーを確認してね" : "プライバシーポリシーと利用規約") + '</h2><p class="ob-lead">' + (OB.u13 ? "おうちの人といっしょに読んでね。" : "データのあつかいを読んでから進んでね。") + "</p>" +
        '<div class="ob-policy" tabindex="0"><ul>' +
        "<li><b>ログインしないとき</b>：勉強の記録は、この端末の中（ブラウザ）だけに保存します。外には送りません。</li>" +
        "<li><b>ログインしたとき</b>：メールアドレスと勉強の記録（勉強した時間や正解の数など）を Google の Firebase（主にアメリカのサーバー）に保存し、ほかの端末と同期します。アプリを良くするために、運営者も記録を見ることができます。</li>" +
        "<li><b>声に出して言う問題</b>：🎤ボタンをタップしたときだけ、ブラウザの音声認識でマイクを使います。声は録音も保存もしません。</li>" +
        "<li><b>漢字の手書き</b>：書いた線はこの端末の中で判定するだけで、保存も送信もしません。</li>" +
        "<li><b>広告・課金・アクセス解析はありません。</b>情報を売ったり、ほかの会社にわたしたりしません。</li>" +
        "<li>記録やアカウントは、マイページからいつでも消せます。</li></ul></div>" +
        '<p class="ob-links"><a href="./privacy.html" target="_blank" rel="noopener">プライバシーポリシー（全文）</a> ・ <a href="./terms.html" target="_blank" rel="noopener">利用規約（全文）</a></p>' +
        '<label class="ob-check"><input type="checkbox" id="ob-agree"' + (OB.agree ? " checked" : "") + '><span>プライバシーポリシーと利用規約を読んで、同意します</span></label>' +
        '<button type="button" class="ob-btn" data-ob="agree"' + (OB.agree ? "" : " disabled") + ">同意して" + (OB.base.length === 1 && !obNeeded() ? "続ける" : "つぎへ") + "</button>";
    } else if (OB.step === "grade") {
      h += '<div class="ob-ic">🎒</div><h2>' + (OB.newbie ? "何年生？" : "学年を教えてね") + '</h2><p class="ob-lead">学年に合わせて、ごほうびと「次の単元」が決まるよ。</p>' +
        '<div class="ob-grades"><div class="ob-gh">小学校</div>' + [1, 2, 3, 4, 5, 6].map(gb).join("") + '<div class="ob-gh">中学校</div>' + [7, 8, 9].map(gb).join("") + "</div>" +
        '<button type="button" class="ob-btn" data-ob="next"' + (OB.g ? "" : " disabled") + ">つぎへ</button>";
    } else {
      h += '<div class="ob-ic">✨</div><h2>画面のスタイル</h2><p class="ob-lead">あとからマイページでいつでも変えられるよ。</p><div class="ob-styles">' +
        '<button type="button" data-ob="ch" data-v="0" class="ob-st' + (!OB.ch ? " on" : "") + '"><span class="ob-prev simple"><i class="p1"></i><i class="p2"></i><i class="p3"></i></span><b>シンプル</b><small>レベル・連続記録・グラフで進める</small></button>' +
        '<button type="button" data-ob="ch" data-v="1" class="ob-st' + (OB.ch ? " on" : "") + '"><span class="ob-prev chara"><i class="p1"></i><i class="p2"></i><i class="p3"></i></span><b>キャラクターあり</b><small>相棒といっしょに学ぶ</small></button></div>' +
        '<button type="button" class="ob-btn" data-ob="done">はじめる</button>';
    }
    if (i > 0) h += '<button type="button" class="ob-back" data-ob="back">‹ もどる</button>';
    h += "</div>";
    el.innerHTML = h; el.scrollTop = 0;
    const pc = el.querySelector("#ob-pc"); if (pc) pc.addEventListener("change", () => { OB.pc = pc.checked; el.querySelector('[data-ob="next"]').disabled = !pc.checked; });
    const ag = el.querySelector("#ob-agree"); if (ag) ag.addEventListener("change", () => { OB.agree = ag.checked; el.querySelector('[data-ob="agree"]').disabled = !ag.checked; });
  }
  const gb = (g) => '<button type="button" data-ob="g" data-g="' + g + '" class="' + (OB.g === g ? "on" : "") + '">' + gradeName(g) + "</button>";
  function onObClick(e) {
    const b = e.target.closest("[data-ob]"); if (!b || b.disabled || !OB) return;
    const a = b.dataset.ob, ss = steps(), i = ss.indexOf(OB.step);
    try { A().sound("soft"); } catch (er) {}
    if (a === "g") { OB.g = +b.dataset.g; drawOb(); return; }
    if (a === "age") { OB.age = +b.dataset.a; OB.u13 = OB.age < 13; if (!OB.u13) OB.pc = false; drawOb(); return; }
    if (a === "ch") { OB.ch = b.dataset.v === "1"; drawOb(); return; }
    if (a === "back") { OB.step = ss[Math.max(0, i - 1)]; drawOb(); return; }
    if (a === "next") { const n = steps(); const j = n.indexOf(OB.step); if (j >= n.length - 1) return finishPhase(); OB.step = n[j + 1]; drawOb(); return; }
    if (a === "agree") { if (!OB.agree) return; recordConsent(); const n = steps(); const j = n.indexOf(OB.step); if (j >= n.length - 1) return finishPhase(); OB.step = n[j + 1]; drawOb(); return; }
    if (a === "done") finishPhase();
  }
  function recordConsent() {
    const st = S(), t = nowT();
    st.consent = { v: POLICY_V(), t };
    if (OB && OB.u13) st.consent.parent = 1;
    try { if (window.HM_CONSENT && HM_CONSENT.record) HM_CONSENT.record(t); } catch (e) {}
    A().save();
  }
  function closeOb() {
    const el = document.getElementById("ob"); if (el) { el.id = "ob-out"; el.classList.add("out"); setTimeout(() => el.remove(), 320); }
    document.documentElement.classList.remove("ob-open");
  }
  function finishPhase() {
    const st = S(), ph = OB.phase;
    if (ph === "pre") {
      if (OB.base.includes("age")) { st.ob = Object.assign({}, st.ob || {}, { pre: nowT(), u13: OB.u13 ? 1 : 0 }); if (OB.u13) st.ob.pc = nowT(); }
      A().save(); OB = null; closeOb();
      // つぎは④アカウント（auth.js が出す）→ ⑤⑥はそのあと
      setTimeout(maybeStart, 400);
      return;
    }
    if (OB.g && OB.g !== myGrade()) { st.settings.grade = OB.g; st.gradeAt = nowT(); }
    st.settings.charOn = !!OB.ch;
    st.ob = Object.assign({}, st.ob || {}, { v: 2, done: nowT(), ex: OB.newbie ? 0 : 1 });
    // 4月にはじめた人には、その年の「学年が上がった？」は出さない
    if (today().slice(5, 7) === "04") st.gradeUp = today().slice(0, 4);
    A().save(); applyChar();
    OB = null; closeOb(); A().render();
  }

  // ---------- 4月の「学年が上がった？」 ----------
  function aprilDue() {
    const st = S(), t = today(), g = myGrade();
    return t.slice(5, 7) === "04" && g >= 1 && g <= 8 && String(st.gradeUp || "") !== t.slice(0, 4);
  }
  function maybeApril() {
    if (!aprilDue() || document.getElementById("ob") || document.querySelector(".sheet")) return;
    if (busyOther()) return setTimeout(maybeApril, 900);
    const g = myGrade();
    A().openSheet('<div class="apr"><div class="apr-ic">🌸</div><h2>学年が上がった？</h2><p class="small muted">4月になったね。新しい学年にすると、その学年の単元がすぐ開くよ。</p>' +
      '<div class="apr-g"><span>' + gradeName(g) + '</span><b>›</b><span class="to">' + gradeName(g + 1) + "</span></div>" +
      '<div class="actions"><button type="button" class="btn primary block" data-grow="up">' + gradeName(g + 1) + "になった！</button><button type=\"button\" class=\"btn ghost block\" data-grow=\"stay\">まだ" + gradeName(g) + "のまま</button></div></div>", { label: "学年が上がった？" });
  }
  function aprilAnswer(up) {
    const st = S(); st.gradeUp = today().slice(0, 4);
    if (up) setGrade(myGrade() + 1, true); else A().save();
    A().closeSheet(); A().render();
  }
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-grow]"); if (!b) return; aprilAnswer(b.dataset.grow === "up"); });

  function init() { try { applyChar(); setTimeout(maybeStart, 600); } catch (e) {} }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else setTimeout(init, 0);

  window.HMGrow = { XP, GOAL, LOCK_DAYS, tier, coinMul, xpOf, onAnswer, onBatch, level, need, streak, week, dashHtml, badgeHtml, charOn, setChar, applyChar, setGrade, lockedUntil, gradeInfoHtml, myGrade,
    startOb, maybeStart, obNeeded, preNeeded, consentNeeded, aprilDue, maybeApril, W };
})();
