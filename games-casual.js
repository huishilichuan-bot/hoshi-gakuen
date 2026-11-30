/* ほしの学園 — v1.16.6〜 かんたん・ハマる系ミニゲーム（すべてオリジナル実装・オリジナルの名前と絵） */
(() => {
  "use strict";
  const H = window.HMGames; if (!H) return;
  const DIFFS = ["easy", "normal", "hard", "ultra"];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rf = (a, b) => a + Math.random() * (b - a);
  const SFX = () => (window.HMFx && window.HMFx.SFX) || {};
  const sfx = (k, ...a) => { try { const f = SFX()[k]; if (f) f(...a); } catch (e) {} };
  const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
  const lvKey = (id, diff) => "hm-casual-lv:" + id + ":" + diff;
  const getLv = (id, diff) => { try { return Math.max(1, +localStorage.getItem(lvKey(id, diff)) || 1); } catch (e) { return 1; } };
  const setLv = (id, diff, v) => { try { localStorage.setItem(lvKey(id, diff), String(v)); } catch (e) {} };
  const bestKey = (id) => "hm-casual-best:" + id;
  const getBest = (id) => { try { return +localStorage.getItem(bestKey(id)) || 0; } catch (e) { return 0; } };
  const setBest = (id, v) => { if (v > getBest(id)) { try { localStorage.setItem(bestKey(id), String(v)); } catch (e) {} return true; } return false; };
  const add = (meta, fn) => H.add(Object.assign({ fresh: true }, meta), fn);
  // 共通：キャンバスとパーティクル・ういて消える文字
  function stage(g, hRatio) {
    const W = g.size(), Hh = Math.round(clamp(Math.min(window.innerHeight - 230, W * (hRatio || 1.5)), 380, 640));
    const cv = g.$("canvas"); const c = H.setupCanvas(cv, W, Hh); cv.style.background = "#eef6ff";
    const parts = [], texts = []; let shake = 0;
    const S = {
      W, H: Hh, cv, c, parts, texts,
      burst(x, y, cols, n, sp, life) { for (let i = 0; i < n; i++) { const a = rf(0, Math.PI * 2), v = rf(0.3, 1) * (sp || 160); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: life || 0.6, t: 0, col: cols[i % cols.length], r: rf(2, 4.5) }); } },
      pop(x, y, text, col, size) { texts.push({ x, y, text, col: col || "#1b1d3a", size: size || 22, t: 0 }); },
      shake(v) { shake = Math.max(shake, v); },
      pre(dt) { shake = Math.max(0, shake - dt * 30); c.save(); if (shake > 0) c.translate(rf(-shake, shake), rf(-shake, shake)); },
      post(dt) {
        for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.life) { parts.splice(i, 1); continue; } c.globalAlpha = 1 - p.t / p.life; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
        c.globalAlpha = 1;
        for (let i = texts.length - 1; i >= 0; i--) { const t = texts[i]; t.t += dt; if (t.t > 0.9) { texts.splice(i, 1); continue; } c.globalAlpha = 1 - t.t / 0.9; c.font = "900 " + t.size + "px system-ui, sans-serif"; c.textAlign = "center"; c.lineWidth = 4; c.strokeStyle = "#fff"; c.strokeText(t.text, t.x, t.y - t.t * 50); c.fillStyle = t.col; c.fillText(t.text, t.x, t.y - t.t * 50); }
        c.globalAlpha = 1; c.restore();
      }
    };
    return S;
  }
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };

  // =====================================================================
  // 1) ぐんだんラン：ゲートで人数をふやして、てきの軍団と城をたおす
  // =====================================================================
  const CR = {
    speed: [150, 170, 190, 210], rows0: 6, rowsMax: 11, gap: 250, start: 5,
    need: [0.5, 0.62, 0.74, 0.86], // ゴールの強さ＝いちばん良い道の何割か
    clashStep: 0.035, maxDots: 140, steer: 900
  };
  function crowdOps(lv, d, row) {
    const big = row > 2;
    const good = [["+", 5 + (row % 3) * 5], ["+", 10 + lv], ["×", 2], ["+", 15], ["×", big ? 3 : 2]];
    const bad = [["−", 5 + lv], ["÷", 2], ["−", 10], ["+", 2], ["×", 1]];
    const a = good[(row * 7 + lv) % good.length], b = Math.random() < 0.25 + d * 0.1 ? bad[(row * 3 + lv) % bad.length] : good[(row * 5 + lv + 2) % good.length];
    return Math.random() < 0.5 ? [a, b] : [b, a];
  }
  const apply = (n, op) => Math.max(0, Math.floor(op[0] === "+" ? n + op[1] : op[0] === "−" ? n - op[1] : op[0] === "×" ? n * op[1] : n / op[1]));
  add({ id: "crowdrun", e: "🏃", n: "ぐんだんラン", c: "#f76707", genre: "action", d: "指で左右に動かして、+や×のゲートを通って仲間をふやそう。さいごに敵の軍団とお城に体当たり！ 人数が多いほど勝てる。レベルが上がるほど長いコースに。" }, (diff) => {
    const g = H.shell("crowdrun", diff, "ぐんだんラン", '<div class="hg-status" id="cr-st"></div><canvas></canvas>');
    const d = g.d, lv = getLv("crowdrun", diff), S = stage(g, 1.6), { W, c } = S, Hh = S.H;
    const rows = Math.min(CR.rowsMax, CR.rows0 + Math.floor((lv - 1) / 2)), speed = CR.speed[d];
    const gates = []; for (let i = 0; i < rows; i++) gates.push({ y: (i + 1) * CR.gap, ops: crowdOps(lv, d, i), hit: -1 });
    let best = CR.start; gates.forEach((r) => { best = Math.max(apply(best, r.ops[0]), apply(best, r.ops[1])); });
    const goalPow = Math.max(8, Math.round(best * CR.need[d])), enemy = Math.round(goalPow * 0.6), tower = goalPow - enemy;
    const endY = (rows + 1) * CR.gap + 120;
    let n = CR.start, cam = 0, px = W / 2, tx = W / 2, phase = "run", en = enemy, tw = tower, clashT = 0, endT = 0, shown = n, bump = 0;
    const st = (t) => { g.$("#cr-st").innerHTML = t; };
    st("レベル " + lv + "　👥 " + n + "　🏆 ベスト " + getBest("crowdrun"));
    const toX = (e) => { const r = S.cv.getBoundingClientRect(); return clamp((e.clientX - r.left) * (W / r.width), 24, W - 24); };
    g.on(S.cv, "pointerdown", (e) => { tx = toX(e); }); g.on(S.cv, "pointermove", (e) => { if (e.buttons || e.pointerType === "touch") tx = toX(e); });
    const keys = {}; g.on(window, "keydown", (e) => { keys[e.key] = 1; }); g.on(window, "keyup", (e) => { keys[e.key] = 0; });
    const PY = Hh - 110; // 画面の中での自分の位置
    const sy = (wy) => PY - (wy - cam);
    function dots(cx, cy, k, col, sp) { const m = Math.min(CR.maxDots, k); for (let i = 0; i < m; i++) { const a = i * 2.39996, r = Math.sqrt(i) * sp; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.6 + Math.sin(endT * 14 + i) * 1.2; c.fillStyle = col; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.arc(x - 1.5, y - 1.8, 1.8, 0, 7); c.fill(); } }
    function badge(x, y, text, col) { c.font = "900 18px system-ui, sans-serif"; const w = c.measureText(text).width + 18; rr(c, x - w / 2, y - 14, w, 26, 13); c.fillStyle = col; c.fill(); c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText(text, x, y + 5); }
    function finish(win) {
      phase = "done";
      if (win) { setLv("crowdrun", diff, lv + 1); const nb = setBest("crowdrun", n); sfx("finish"); S.burst(W / 2, sy(endY) + 10, ["#ffd43b", "#ff922b", "#51cf66", "#4dabf7"], 40, 260, 1);
        g.later(() => g.finish(true, false, "お城をたおした！", "のこった仲間 " + n + "人" + (nb ? "（ベスト更新！）" : "") + "。つぎはレベル " + (lv + 1) + "。", { v: n, unit: "人" }), 900); }
      else { sfx("crash"); g.later(() => g.finish(false, false, "負けちゃった…", "人数が足りなかった。+や×のゲートをえらぼう。", { v: 0, unit: "人" }), 700); }
    }
    g.loop((dt) => {
      endT += dt;
      if (keys.ArrowLeft || keys.a) tx = clamp(tx - 320 * dt, 24, W - 24); if (keys.ArrowRight || keys.d) tx = clamp(tx + 320 * dt, 24, W - 24);
      px += clamp(tx - px, -CR.steer * dt, CR.steer * dt);
      if (phase === "run") {
        const prev = cam; cam += speed * dt;
        for (const r of gates) if (r.hit < 0 && prev < r.y && cam >= r.y) {
          const side = px < W / 2 ? 0 : 1, op = r.ops[side], before = n; n = apply(n, op); r.hit = side; bump = 0.25;
          const up = n >= before; S.pop(px, PY - 40, op[0] + op[1], up ? "#2b8a3e" : "#c92a2a", 28); S.burst(px, PY - 10, up ? ["#51cf66", "#ffd43b"] : ["#ff6b6b", "#adb5bd"], 14, 180); sfx(up ? "itemGet" : "hit"); if (!up) { S.shake(6); buzz(25); }
          if (n <= 0) { finish(false); }
        }
        if (cam >= endY - 140 && phase === "run") { phase = "clash"; sfx("whoosh"); }
      } else if (phase === "clash") {
        clashT += dt; while (clashT >= CR.clashStep && phase === "clash") { clashT -= CR.clashStep;
          if (en > 0 && n > 0) { en--; n--; S.burst(W / 2 + rf(-30, 30), sy(endY - 70), ["#4dabf7", "#ff922b"], 3, 120, 0.4); if (Math.random() < 0.3) sfx("hit"); }
          else if (en <= 0 && tw > 0 && n > 0) { tw--; n--; S.shake(3); S.burst(W / 2 + rf(-40, 40), sy(endY) - 20, ["#868e96", "#ffd43b"], 3, 150, 0.5); }
          if (n <= 0 && (en > 0 || tw > 0)) finish(false);
          else if (en <= 0 && tw <= 0) finish(true);
        }
      }
      shown += (n - shown) * Math.min(1, dt * 10); bump = Math.max(0, bump - dt);
      st("レベル " + lv + "　👥 <b>" + n + "</b>　🏆 ベスト " + getBest("crowdrun"));
      // ---- 描画（白い空・道） ----
      S.pre(dt);
      c.fillStyle = "#d3f9d8"; c.fillRect(0, 0, W, Hh);
      c.fillStyle = "#f8f9fa"; c.fillRect(W * 0.08, 0, W * 0.84, Hh);
      c.strokeStyle = "#dee2e6"; c.lineWidth = 3; c.setLineDash([18, 18]); c.lineDashOffset = -cam % 36; c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, Hh); c.stroke(); c.setLineDash([]);
      for (const r of gates) { const y = sy(r.y); if (y < -60 || y > Hh + 40) continue;
        r.ops.forEach((op, i) => { const x0 = i ? W / 2 + 4 : W * 0.08 + 4, w = W * 0.42 - 8, good = op[0] === "+" || (op[0] === "×" && op[1] > 1);
          c.globalAlpha = r.hit === i ? 0.35 : 0.85; rr(c, x0, y - 26, w, 44, 10); c.fillStyle = good ? "#1c7ed6" : "#e03131"; c.fill(); c.globalAlpha = 1;
          c.fillStyle = "#fff"; c.font = "900 26px system-ui, sans-serif"; c.textAlign = "center"; c.fillText(op[0] + op[1], x0 + w / 2, y + 6); });
      }
      const ey = sy(endY);
      if (ey > -120) {
        // お城
        c.fillStyle = "#adb5bd"; rr(c, W / 2 - 60, ey - 70, 120, 80, 8); c.fill(); c.fillStyle = "#868e96"; for (let i = 0; i < 4; i++) c.fillRect(W / 2 - 60 + i * 34, ey - 86, 22, 18);
        c.fillStyle = "#495057"; rr(c, W / 2 - 16, ey - 30, 32, 40, 14); c.fill(); badge(W / 2, ey - 100, "🏰 " + tw, "#495057");
        if (en > 0) { dots(W / 2, ey - 140, en, "#1c7ed6", 4.6); badge(W / 2, ey - 190, "てき " + en, "#1c7ed6"); }
      }
      const sc = 1 + bump * 0.6; c.save(); c.translate(px, PY); c.scale(sc, sc); dots(0, 0, n, "#f76707", 4.6); c.restore();
      badge(px, PY + 36, "👥 " + Math.round(shown), "#e8590c");
      S.post(dt);
    });
    g.dbg = () => ({ phase, n, en, tw, lv, rows, best, goalPow, cam, endY, px, W, next: (gates.find((r) => r.hit < 0) || {}).ops || null, over: g.over });
    window.__CR = g;
  });
  // =====================================================================
  // 2) くだものドロップ：同じくだもの同士がくっつくと大きくなる
  // =====================================================================
  const FD = {
    names: ["さくらんぼ", "いちご", "ぶどう", "みかん", "かき", "りんご", "なし", "もも", "パイン", "メロン", "すいか"],
    cols: ["#e03131", "#f03e3e", "#7048e8", "#fd7e14", "#f76707", "#c92a2a", "#c0eb75", "#ffa8a8", "#fcc419", "#69db7c", "#2f9e44"],
    r0: 0.038, rStep: 0.017, grav: 980, sub: 4, iters: 3, damp: 0.995, drop: [0, 1, 2, 3, 4], cool: 0.45, overT: 2.2,
    goal: [6, 7, 8, 9], pts: [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66]
  };
  add({ id: "fruitdrop", e: "🍉", n: "くだものドロップ", c: "#2f9e44", genre: "puzzle", d: "指でねらって、はなすとくだものが落ちる。同じくだもの同士がぶつかると合体して大きくなる！ 目標のくだものを作ったら勝ち。上の線からあふれたら負け。" }, (diff) => {
    const g = H.shell("fruitdrop", diff, "くだものドロップ", '<div class="hg-status" id="fd-st"></div><canvas></canvas>');
    const d = g.d, S = stage(g, 1.35), { W, c } = S, Hh = S.H, goal = FD.goal[d];
    const R = (k) => W * (FD.r0 + k * FD.rStep), TOP = 92;
    const fr = []; let aimX = W / 2, next = 0, after = 0, cool = 0, score = 0, maxK = 0, overT = 0, done = false, t = 0;
    const pick = () => FD.drop[Math.floor(Math.random() * (d >= 2 ? 5 : 4))];
    next = pick(); after = pick();
    const st = () => { g.$("#fd-st").innerHTML = "⭐ " + score + "　目標 " + FD.names[goal] + "　🏆 ベスト " + getBest("fruitdrop"); };
    st();
    function drawFruit(x, y, k, a, sc) {
      const r = R(k) * (sc || 1); c.save(); c.translate(x, y); c.rotate(a || 0);
      const gr = c.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r); gr.addColorStop(0, "#fff"); gr.addColorStop(0.18, FD.cols[k]); gr.addColorStop(1, FD.cols[k]);
      c.fillStyle = gr; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = "rgba(0,0,0,.15)"; c.stroke();
      c.fillStyle = "#2b8a3e"; c.beginPath(); c.ellipse(r * 0.15, -r * 0.95, r * 0.28, r * 0.12, -0.5, 0, 7); c.fill();
      c.fillStyle = "#1b1d3a"; c.beginPath(); c.arc(-r * 0.28, -r * 0.05, Math.max(1.6, r * 0.08), 0, 7); c.arc(r * 0.28, -r * 0.05, Math.max(1.6, r * 0.08), 0, 7); c.fill();
      c.strokeStyle = "#1b1d3a"; c.lineWidth = Math.max(1.4, r * 0.06); c.beginPath(); c.arc(0, r * 0.12, r * 0.18, 0.2, Math.PI - 0.2); c.stroke();
      c.restore();
    }
    const toX = (e) => { const r = S.cv.getBoundingClientRect(); return clamp((e.clientX - r.left) * (W / r.width), R(next) + 2, W - R(next) - 2); };
    let holding = false;
    g.on(S.cv, "pointerdown", (e) => { holding = true; aimX = toX(e); }); g.on(S.cv, "pointermove", (e) => { if (holding || e.pointerType === "mouse") aimX = toX(e); });
    g.on(window, "pointerup", () => { if (holding) { holding = false; drop(); } });
    g.on(window, "keydown", (e) => { if (e.key === "ArrowLeft") aimX = clamp(aimX - 18, R(next), W - R(next)); if (e.key === "ArrowRight") aimX = clamp(aimX + 18, R(next), W - R(next)); if (e.key === " " || e.key === "z" || e.key === "Enter") drop(); });
    function drop() { if (cool > 0 || done) return; fr.push({ x: aimX, y: TOP - 30, vx: 0, vy: 0, k: next, a: 0, va: 0, born: t, sc: 1 }); next = after; after = pick(); cool = FD.cool; sfx("whoosh"); }
    function merge(a, b) {
      const k = a.k + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; a.dead = b.dead = true;
      score += FD.pts[Math.min(k, 10)]; S.burst(x, y, [FD.cols[Math.min(k, 10)], "#fff", "#ffd43b"], 12 + k * 2, 140 + k * 20); S.pop(x, y - 10, "+" + FD.pts[Math.min(k, 10)], "#2b8a3e", 20 + k);
      sfx(k >= 6 ? "star" : "itemGet"); if (k >= 6) { S.shake(4); buzz(20); }
      if (k > 10) return; fr.push({ x, y, vx: (a.vx + b.vx) / 2, vy: -60, k, a: 0, va: 0, born: t - 1, sc: 0.6 });
      if (k > maxK) { maxK = k; if (k >= goal && !done) { done = true; const nb = setBest("fruitdrop", score); sfx("finish"); S.pop(W / 2, Hh / 2, FD.names[k] + "できた！", "#e8590c", 34); g.later(() => g.finish(true, false, FD.names[k] + "を作った！", "スコア " + score + (nb ? "（ベスト更新！）" : ""), { v: score, unit: "点" }), 1200); } }
    }
    g.loop((dt) => {
      t += dt; cool = Math.max(0, cool - dt);
      const h = dt / FD.sub;
      for (let s = 0; s < FD.sub; s++) {
        for (const f of fr) { f.vy += FD.grav * h; f.vx *= FD.damp; f.x += f.vx * h; f.y += f.vy * h; f.a += f.va * h; f.va *= 0.98; f.sc = Math.min(1, f.sc + h * 4); }
        for (let it = 0; it < FD.iters; it++) {
          for (let i = 0; i < fr.length; i++) { const a = fr[i]; if (a.dead) continue; const ra = R(a.k);
            if (a.x < ra) { a.x = ra; a.vx = Math.abs(a.vx) * 0.3; } if (a.x > W - ra) { a.x = W - ra; a.vx = -Math.abs(a.vx) * 0.3; }
            if (a.y > Hh - ra) { a.y = Hh - ra; if (a.vy > 0) a.vy = -a.vy * 0.15; a.va += a.vx * 0.002; }
            for (let j = i + 1; j < fr.length; j++) { const b = fr[j]; if (b.dead) continue; const rb = R(b.k), dx = b.x - a.x, dy = b.y - a.y, dd = Math.hypot(dx, dy) || 0.01, ov = ra + rb - dd;
              if (ov > 0) {
                if (a.k === b.k && a.k < 11) { merge(a, b); break; }
                const nx = dx / dd, ny = dy / dd, ma = ra * ra, mb = rb * rb, tot = ma + mb;
                a.x -= nx * ov * mb / tot; a.y -= ny * ov * mb / tot; b.x += nx * ov * ma / tot; b.y += ny * ov * ma / tot;
                const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { const imp = -rv * 0.6; a.vx -= nx * imp * mb / tot; a.vy -= ny * imp * mb / tot; b.vx += nx * imp * ma / tot; b.vy += ny * imp * ma / tot; a.va -= (b.vx - a.vx) * 0.002; }
              } }
          }
          for (let i = fr.length - 1; i >= 0; i--) if (fr[i].dead) fr.splice(i, 1);
        }
      }
      // あふれ判定
      const high = fr.some((f) => t - f.born > 1.2 && f.y - R(f.k) < TOP && Math.abs(f.vy) < 60);
      overT = high ? overT + dt : Math.max(0, overT - dt * 2);
      if (overT > FD.overT && !done) { done = true; sfx("crash"); S.shake(8); g.later(() => g.finish(false, false, "あふれちゃった…", "スコア " + score + "。大きいくだものをはしに寄せるとよいよ。", { v: score, unit: "点" }), 600); }
      st();
      // 描画
      S.pre(dt);
      const bg = c.createLinearGradient(0, 0, 0, Hh); bg.addColorStop(0, "#fff9db"); bg.addColorStop(1, "#ffe8cc"); c.fillStyle = bg; c.fillRect(0, 0, W, Hh);
      c.strokeStyle = overT > 0 ? "rgba(224,49,49," + (0.4 + Math.sin(t * 16) * 0.3) + ")" : "rgba(224,49,49,.35)"; c.lineWidth = 3; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(0, TOP); c.lineTo(W, TOP); c.stroke(); c.setLineDash([]);
      if (!done) { c.strokeStyle = "rgba(27,29,58,.18)"; c.lineWidth = 2; c.beginPath(); c.moveTo(aimX, TOP - 30); c.lineTo(aimX, Hh); c.stroke(); drawFruit(aimX, TOP - 30, next, 0, cool > 0 ? 0.6 : 1); }
      c.fillStyle = "#1b1d3a"; c.font = "800 13px system-ui, sans-serif"; c.textAlign = "right"; c.fillText("つぎ", W - 44, 22); drawFruit(W - 22, 20, after, 0, 12 / R(after));
      c.textAlign = "left"; c.fillText("目標：" + FD.names[goal], 10, 22); drawFruit(10 + 104, 18, goal, 0, 12 / R(goal));
      for (const f of fr) drawFruit(f.x, f.y, Math.min(f.k, 10), f.a, f.sc);
      S.post(dt);
    });
    g.dbg = () => ({ n: fr.length, score, maxK, goal, overT, done, over: g.over, ks: fr.map((f) => f.k) });
    g.dropAt = (x) => { aimX = clamp(x, R(next), W - R(next)); cool = 0; drop(); };
    window.__FD = g;
  });
})();
