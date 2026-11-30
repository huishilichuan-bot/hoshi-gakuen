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
  // =====================================================================
  // 3) いろみずパズル：同じ色の水を1本のびんにそろえる
  // =====================================================================
  const CS = {
    cap: 4, colors0: [3, 4, 5, 6], colorsMax: 9, lvStep: 2, empty: 2, undo: 5, nodeMax: 60000,
    cols: ["#e03131", "#1971c2", "#f59f00", "#2f9e44", "#9c36b5", "#f76707", "#0c8599", "#d6336c", "#5c940d"],
    marks: ["●", "▲", "■", "★", "◆", "♥", "♣", "✚", "◎"]
  };
  const csDone = (tb) => tb.every((t) => t.length === 0 || (t.length === CS.cap && t.every((v) => v === t[0])));
  const csRun = (t) => { let k = 1; while (k < t.length && t[t.length - 1 - k] === t[t.length - 1]) k++; return k; };
  const csCan = (tb, a, b) => a !== b && tb[a].length > 0 && tb[b].length < CS.cap && (tb[b].length === 0 || tb[b][tb[b].length - 1] === tb[a][tb[a].length - 1]);
  const csPour = (tb, a, b) => { const k = Math.min(csRun(tb[a]), CS.cap - tb[b].length); for (let i = 0; i < k; i++) tb[b].push(tb[a].pop()); return k; };
  function csSolve(start) {
    const seen = new Set(), key = (tb) => tb.map((t) => t.join(",")).sort().join("|"), path = [];
    let nodes = 0;
    const dfs = (tb) => {
      if (csDone(tb)) return true; if (++nodes > CS.nodeMax) return false;
      const k = key(tb); if (seen.has(k)) return false; seen.add(k);
      for (let a = 0; a < tb.length; a++) for (let b = 0; b < tb.length; b++) {
        if (!csCan(tb, a, b)) continue;
        if (tb[b].length === 0 && tb[a].every((v) => v === tb[a][0])) continue; // 1色だけのびんを空びんへ移すのはむだ
        const nt = tb.map((t) => t.slice()); csPour(nt, a, b); path.push([a, b]);
        if (dfs(nt)) return true; path.pop();
      }
      return false;
    };
    return dfs(start.map((t) => t.slice())) ? path : null;
  }
  function csMake(n) {
    for (let tries = 0; tries < 40; tries++) {
      const all = []; for (let i = 0; i < n; i++) for (let j = 0; j < CS.cap; j++) all.push(i);
      for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
      const tb = []; for (let i = 0; i < n; i++) tb.push(all.slice(i * CS.cap, i * CS.cap + CS.cap)); for (let i = 0; i < CS.empty; i++) tb.push([]);
      if (tb.some((t) => t.length && t.every((v) => v === t[0]))) continue;
      const sol = csSolve(tb); if (sol) return { tb, sol };
    }
    return null;
  }
  add({ id: "colorsort", e: "🧪", n: "いろみずパズル", c: "#1971c2", genre: "puzzle", d: "びんをタップして、別のびんをタップすると水がうつる。上の色が同じか、空のびんにだけ入れられる。ぜんぶのびんを1色ずつにそろえたらクリア！ レベルが上がると色がふえる。" }, (diff) => {
    const g = H.shell("colorsort", diff, "いろみずパズル", '<div class="hg-status" id="cs-st"></div><canvas></canvas><div class="hg-btns"><button type="button" class="btn" id="cs-undo">↶ もどす</button><button type="button" class="btn" id="cs-hint">💡 ヒント</button><button type="button" class="btn" id="cs-reset">↺ 最初から</button></div>');
    const d = g.d, lv = getLv("colorsort", diff), nCol = Math.min(CS.colorsMax, CS.colors0[d] + Math.floor((lv - 1) / CS.lvStep));
    const made = csMake(nCol) || csMake(Math.max(3, nCol - 1));
    const start = made.tb.map((t) => t.slice()); let tb = start.map((t) => t.slice());
    const nT = tb.length, perRow = nT <= 6 ? nT : Math.ceil(nT / 2), rowsN = Math.ceil(nT / perRow);
    const S = stage(g, rowsN > 1 ? 1.25 : 0.95), { W, c } = S, Hh = S.H;
    const tw = Math.min(54, (W - 20) / perRow * 0.62), seg = Math.min(46, ((Hh - 40) / rowsN - 60) / CS.cap), th = seg * CS.cap + 18;
    const rects = []; for (let i = 0; i < nT; i++) { const r = Math.floor(i / perRow), inRow = Math.min(perRow, nT - r * perRow), col = i - r * perRow, gapX = W / inRow; rects.push({ x: gapX * (col + 0.5) - tw / 2, y: (Hh / rowsN) * r + (Hh / rowsN - th) / 2 + 14, w: tw, h: th }); }
    let sel = -1, moves = 0, undos = CS.undo, hist = [], done = false, t = 0, hintT = 0, hint = null;
    const lift = new Array(nT).fill(0), wob = new Array(nT).fill(0), streams = [];
    const st = () => { g.$("#cs-st").innerHTML = "レベル " + lv + "　🎨 " + nCol + "色　👆 " + moves + "手　🏆 ベスト Lv" + getBest("colorsort"); g.$("#cs-undo").textContent = "↶ もどす（" + undos + "）"; };
    st();
    const fullTubes = () => tb.filter((x) => x.length === CS.cap && x.every((v) => v === x[0])).length;
    function tap(i) {
      if (done || i < 0) return;
      if (sel < 0) { if (tb[i].length) { sel = i; sfx("whoosh"); } else { wob[i] = 0.3; } return; }
      if (sel === i) { sel = -1; return; }
      if (!csCan(tb, sel, i)) { wob[i] = 0.35; sfx("hit"); buzz(20); if (tb[i].length) { sel = -1; } return; }
      const before = fullTubes(); hist.push(tb.map((x) => x.slice()));
      const col = tb[sel][tb[sel].length - 1], k = csPour(tb, sel, i); moves++; hint = null;
      const a = rects[sel], b = rects[i]; streams.push({ x0: a.x + a.w / 2, y0: a.y - 18, x1: b.x + b.w / 2, y1: b.y + 6, col: CS.cols[col], t: 0 });
      S.burst(b.x + b.w / 2, b.y + 8, [CS.cols[col], "#fff"], 6 + k * 3, 110, 0.5); sfx("itemGet"); sel = -1;
      if (fullTubes() > before) { const r = rects[i]; S.burst(r.x + r.w / 2, r.y + r.h / 2, [CS.cols[col], "#ffd43b", "#fff"], 26, 220, 0.8); S.pop(r.x + r.w / 2, r.y - 10, "そろった！", "#2b8a3e", 20); sfx("star"); buzz(15); }
      if (csDone(tb)) { done = true; setLv("colorsort", diff, lv + 1); const nb = setBest("colorsort", lv); sfx("finish"); S.shake(4);
        for (const r of rects) S.burst(r.x + r.w / 2, r.y + r.h / 2, ["#ffd43b", "#51cf66", "#4dabf7", "#ff6b6b"], 12, 240, 1);
        g.later(() => g.finish(true, false, "ぜんぶそろった！", moves + "手でクリア" + (nb ? "（ベスト更新！）" : "") + "。つぎはレベル " + (lv + 1) + "・" + Math.min(CS.colorsMax, CS.colors0[d] + Math.floor(lv / CS.lvStep)) + "色。", { v: moves, unit: "手" }), 1100); }
      st();
    }
    const hitTube = (x, y) => rects.findIndex((r) => x > r.x - 10 && x < r.x + r.w + 10 && y > r.y - 30 && y < r.y + r.h + 14);
    g.on(S.cv, "pointerdown", (e) => { const r = S.cv.getBoundingClientRect(); tap(hitTube((e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (Hh / r.height))); });
    g.on(window, "keydown", (e) => { const k = "1234567890qw".indexOf(e.key); if (k >= 0 && k < nT) tap(k); });
    g.on(g.$("#cs-undo"), "click", () => { if (done || !hist.length || undos <= 0) { sfx("hit"); return; } tb = hist.pop(); undos--; moves = Math.max(0, moves - 1); sel = -1; sfx("whoosh"); st(); });
    g.on(g.$("#cs-reset"), "click", () => { if (done) return; tb = start.map((x) => x.slice()); hist = []; moves = 0; undos = CS.undo; sel = -1; hint = null; sfx("whoosh"); st(); });
    g.on(g.$("#cs-hint"), "click", () => { if (done) return; const p = csSolve(tb); if (p && p.length) { hint = p[0]; hintT = 2.5; sfx("star"); } else { S.pop(W / 2, Hh / 2, "もどすか、最初からやってみよう", "#c92a2a", 18); sfx("hit"); } });
    g.loop((dt) => {
      t += dt; hintT = Math.max(0, hintT - dt); if (!hintT) hint = null;
      S.pre(dt); c.fillStyle = "#f1f7ff"; c.fillRect(0, 0, W, Hh);
      for (let i = 0; i < nT; i++) {
        lift[i] += ((sel === i ? 1 : 0) - lift[i]) * Math.min(1, dt * 14); wob[i] = Math.max(0, wob[i] - dt);
        const r = rects[i], ox = Math.sin(wob[i] * 40) * wob[i] * 14, y = r.y - lift[i] * 22, x = r.x + ox;
        const glow = hint && (hint[0] === i || hint[1] === i) && Math.sin(t * 10) > -0.3;
        if (glow) { rr(c, x - 6, y - 6, r.w + 12, r.h + 12, r.w / 2 + 6); c.fillStyle = hint[0] === i ? "rgba(250,176,5,.45)" : "rgba(64,192,87,.45)"; c.fill(); }
        // びん（中身→ガラス）
        c.save(); rr(c, x, y, r.w, r.h, r.w / 2); c.clip();
        const tube = tb[i];
        for (let j = 0; j < tube.length; j++) { const sy = y + r.h - 8 - (j + 1) * seg; c.fillStyle = CS.cols[tube[j]]; c.fillRect(x, sy, r.w, seg + 1);
          c.fillStyle = "rgba(255,255,255,.85)"; c.font = "900 " + Math.round(seg * 0.42) + "px system-ui, sans-serif"; c.textAlign = "center"; c.fillText(CS.marks[tube[j]], x + r.w / 2, sy + seg * 0.64); }
        if (tube.length) { const topY = y + r.h - 8 - tube.length * seg; c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(x, topY, r.w, 3 + Math.sin(t * 4 + i) * 1.2); }
        c.fillStyle = "rgba(255,255,255,.28)"; c.fillRect(x + r.w * 0.16, y + 10, r.w * 0.14, r.h - 30);
        c.restore();
        rr(c, x, y, r.w, r.h, r.w / 2); c.lineWidth = 3; c.strokeStyle = sel === i ? "#f59f00" : "#495057"; c.stroke();
        c.fillStyle = "#495057"; rr(c, x - 4, y - 4, r.w + 8, 8, 4); c.fill();
        if (tube.length === CS.cap && tube.every((v) => v === tube[0])) { c.font = "900 18px system-ui, sans-serif"; c.textAlign = "center"; c.fillStyle = "#2b8a3e"; c.fillText("✓", x + r.w / 2, y + r.h + 20); }
      }
      for (let i = streams.length - 1; i >= 0; i--) { const s = streams[i]; s.t += dt; if (s.t > 0.35) { streams.splice(i, 1); continue; } const k = s.t / 0.35;
        c.strokeStyle = s.col; c.lineWidth = 7 * (1 - k) + 2; c.lineCap = "round"; c.beginPath(); c.moveTo(s.x0, s.y0); c.quadraticCurveTo((s.x0 + s.x1) / 2, Math.min(s.y0, s.y1) - 50, s.x1, s.y1); c.stroke(); }
      S.post(dt);
    });
    g.dbg = () => ({ tb: tb.map((x) => x.slice()), sel, moves, done, lv, nCol, nT, undos, rects, W, H: Hh, over: g.over });
    g.solve = () => csSolve(tb);
    window.__CS = g;
  });
  // =====================================================================
  // 4) やじるしぬけ：矢印をタップして、ぶつからない順に外へ出す
  // =====================================================================
  const AR = { n0: [5, 6, 7, 8], nMax: 9, lvStep: 3, hearts: [5, 3, 2, 2], hints: [3, 2, 1, 1], slide: 900, fill: [0.7, 0.8, 0.9, 0.95] };
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 上・右・下・左
  function arMake(n, fill) {
    const grid = Array.from({ length: n }, () => new Array(n).fill(-1)), cells = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) cells.push([x, y]);
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    const ray = (x, y, dd) => { let cx = x + DIRS[dd][0], cy = y + DIRS[dd][1]; while (cx >= 0 && cy >= 0 && cx < n && cy < n) { if (grid[cy][cx] >= 0) return false; cx += DIRS[dd][0]; cy += DIRS[dd][1]; } return true; };
    // 後から置いた矢印から順に外へ出せる＝必ず解ける
    for (const [x, y] of cells) { if (Math.random() > fill) continue; const ok = [0, 1, 2, 3].filter((dd) => ray(x, y, dd)); if (ok.length) grid[y][x] = ok[Math.floor(Math.random() * ok.length)]; }
    return grid;
  }
  add({ id: "arrowout", e: "➡️", n: "やじるしぬけ", c: "#6741d9", genre: "puzzle", d: "矢印をタップすると、その向きにすべって外へ出ていく。前に別の矢印があるとぶつかってハートがへる！ 出せる順番を見ぬいて、ぜんぶ外に出したらクリア。" }, (diff) => {
    const g = H.shell("arrowout", diff, "やじるしぬけ", '<div class="hg-status" id="ar-st"></div><canvas></canvas><div class="hg-btns"><button type="button" class="btn" id="ar-hint">💡 ヒント</button></div>');
    const d = g.d, lv = getLv("arrowout", diff), N = Math.min(AR.nMax, AR.n0[d] + Math.floor((lv - 1) / AR.lvStep));
    const grid = arMake(N, AR.fill[d]); let left = 0; grid.forEach((r) => r.forEach((v) => { if (v >= 0) left++; }));
    const total = left, S = stage(g, 1.05), { W, c } = S, Hh = S.H, cs = Math.floor(Math.min(W - 24, Hh - 24) / N), ox = (W - cs * N) / 2, oy = (Hh - cs * N) / 2;
    let hearts = AR.hearts[d], hints = AR.hints[d], done = false, t = 0, hintCell = null, hintT = 0, combo = 0, lastT = -9;
    const flying = [], bumps = [];
    const st = () => { g.$("#ar-st").innerHTML = "レベル " + lv + "　" + "❤️".repeat(hearts) + "🤍".repeat(Math.max(0, AR.hearts[d] - hearts)) + "　のこり " + left + "　🏆 Lv" + getBest("arrowout"); g.$("#ar-hint").textContent = "💡 ヒント（" + hints + "）"; };
    st();
    const blocker = (x, y, dd) => { let cx = x + DIRS[dd][0], cy = y + DIRS[dd][1]; while (cx >= 0 && cy >= 0 && cx < N && cy < N) { if (grid[cy][cx] >= 0) return [cx, cy]; cx += DIRS[dd][0]; cy += DIRS[dd][1]; } return null; };
    const free = () => { const out = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (grid[y][x] >= 0 && !blocker(x, y, grid[y][x])) out.push([x, y]); return out; };
    function tap(x, y) {
      if (done || x < 0 || y < 0 || x >= N || y >= N || grid[y][x] < 0) return;
      const dd = grid[y][x], b = blocker(x, y, dd);
      if (b) { hearts--; combo = 0; bumps.push({ x, y, dd, dist: (Math.abs(b[0] - x) + Math.abs(b[1] - y) - 1), t: 0 }); S.shake(7); buzz(40); sfx("crash");
        S.pop(ox + (b[0] + 0.5) * cs, oy + (b[1] + 0.5) * cs, "ゴツン！", "#c92a2a", 22);
        if (hearts <= 0) { done = true; g.later(() => g.finish(false, false, "ハートがなくなった…", "のこり " + left + "本。前に矢印がないものから出そう。", { v: total - left, unit: "本" }), 800); }
        st(); return; }
      grid[y][x] = -1; left--; combo = t - lastT < 1.2 ? combo + 1 : 1; lastT = t; hintCell = null;
      flying.push({ x: ox + (x + 0.5) * cs, y: oy + (y + 0.5) * cs, dd, v: AR.slide * 0.4 });
      S.burst(ox + (x + 0.5) * cs, oy + (y + 0.5) * cs, ["#9775fa", "#ffd43b", "#fff"], 8, 120, 0.45); sfx(combo >= 3 ? "star" : "whoosh");
      if (combo >= 3) S.pop(ox + (x + 0.5) * cs, oy + (y + 0.2) * cs, combo + "れんぞく！", "#e8590c", 18);
      if (left === 0) { done = true; setLv("arrowout", diff, lv + 1); const nb = setBest("arrowout", lv); sfx("finish"); S.burst(W / 2, Hh / 2, ["#ffd43b", "#51cf66", "#4dabf7", "#ff6b6b", "#9775fa"], 60, 300, 1.1);
        g.later(() => g.finish(true, false, "ぜんぶぬけた！", total + "本クリア・のこりハート " + hearts + (nb ? "（ベスト更新！）" : "") + "。つぎはレベル " + (lv + 1) + "。", { v: total, unit: "本" }), 1000); }
      st();
    }
    g.on(S.cv, "pointerdown", (e) => { const r = S.cv.getBoundingClientRect(), px = (e.clientX - r.left) * (W / r.width), py = (e.clientY - r.top) * (Hh / r.height); tap(Math.floor((px - ox) / cs), Math.floor((py - oy) / cs)); });
    g.on(g.$("#ar-hint"), "click", () => { if (done || hints <= 0) { sfx("hit"); return; } const f = free(); if (!f.length) return; hintCell = f[Math.floor(Math.random() * f.length)]; hintT = 3; hints--; sfx("star"); st(); });
    function arrow(cx, cy, dd, s, col) {
      c.save(); c.translate(cx, cy); c.rotate(dd * Math.PI / 2); c.fillStyle = col; c.beginPath();
      c.moveTo(0, -s * 0.36); c.lineTo(s * 0.3, -s * 0.02); c.lineTo(s * 0.11, -s * 0.02); c.lineTo(s * 0.11, s * 0.34); c.lineTo(-s * 0.11, s * 0.34); c.lineTo(-s * 0.11, -s * 0.02); c.lineTo(-s * 0.3, -s * 0.02); c.closePath(); c.fill(); c.restore();
    }
    const TILE = ["#e5dbff", "#d0ebff", "#d3f9d8", "#fff3bf"], INK = ["#5f3dc4", "#1864ab", "#2b8a3e", "#e67700"];
    g.loop((dt) => {
      t += dt; hintT = Math.max(0, hintT - dt); if (!hintT) hintCell = null;
      S.pre(dt); c.fillStyle = "#f8f9ff"; c.fillRect(0, 0, W, Hh);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { c.fillStyle = "#edf0f7"; rr(c, ox + x * cs + 2, oy + y * cs + 2, cs - 4, cs - 4, cs * 0.18); c.fill(); }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dd = grid[y][x]; if (dd < 0) continue;
        let bx = ox + x * cs, by = oy + y * cs; const bm = bumps.find((b) => b.x === x && b.y === y);
        if (bm) { const k = Math.sin(Math.min(1, bm.t / 0.3) * Math.PI) * (bm.dist + 0.35) * cs; bx += DIRS[dd][0] * k; by += DIRS[dd][1] * k; }
        const hl = hintCell && hintCell[0] === x && hintCell[1] === y, pulse = hl ? 1 + Math.sin(t * 12) * 0.06 : 1;
        c.save(); c.translate(bx + cs / 2, by + cs / 2); c.scale(pulse, pulse);
        c.fillStyle = bm ? "#ffe3e3" : hl ? "#fff3bf" : TILE[dd]; rr(c, -cs / 2 + 3, -cs / 2 + 3, cs - 6, cs - 6, cs * 0.2); c.fill();
        if (hl) { c.lineWidth = 3; c.strokeStyle = "#f59f00"; c.stroke(); }
        c.restore(); arrow(bx + cs / 2, by + cs / 2, dd, cs * pulse, bm ? "#c92a2a" : INK[dd]); }
      for (let i = bumps.length - 1; i >= 0; i--) { bumps[i].t += dt; if (bumps[i].t > 0.3) bumps.splice(i, 1); }
      for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; f.v += AR.slide * 3 * dt; f.x += DIRS[f.dd][0] * f.v * dt; f.y += DIRS[f.dd][1] * f.v * dt;
        if (f.x < -cs || f.y < -cs || f.x > W + cs || f.y > Hh + cs) { flying.splice(i, 1); continue; }
        c.globalAlpha = 0.9; c.fillStyle = TILE[f.dd]; rr(c, f.x - cs / 2 + 3, f.y - cs / 2 + 3, cs - 6, cs - 6, cs * 0.2); c.fill(); arrow(f.x, f.y, f.dd, cs, INK[f.dd]); c.globalAlpha = 1; }
      S.post(dt);
    });
    g.dbg = () => ({ grid: grid.map((r) => r.slice()), N, left, total, hearts, done, lv, free: free(), ox, oy, cs, W, over: g.over });
    window.__AR = g;
  });
  // =====================================================================
  // 5) とりでガード：道のそばにタワーを建てて、敵をお城まで通さない
  // =====================================================================
  const TD = {
    gold0: [170, 140, 125, 120], lives: [15, 10, 8, 6], waves0: 5, wavesMax: 10, hpMul: [0.6, 0.8, 0.95, 1.1], hpWave: 0.24, hpLv: 0.06,
    gap: 7, firstGap: 12, early: 2, sell: 0.6, pads: 9, padR: 0.055, path: 0.075,
    T: {
      arrow: { e: "🏹", n: "や", cost: 50, up: [45, 80], range: 0.27, rate: 0.55, dmg: 9, col: "#2f9e44" },
      cannon: { e: "💣", n: "たいほう", cost: 80, up: [70, 110], range: 0.23, rate: 1.3, dmg: 20, splash: 0.09, col: "#e8590c" },
      ice: { e: "❄️", n: "こおり", cost: 60, up: [50, 80], range: 0.23, rate: 0.9, dmg: 3, slow: 0.5, slowT: 1.6, col: "#1c7ed6" }
    },
    E: {
      slime: { hp: 30, spd: 0.11, gold: 5, col: "#40c057", r: 0.032 },
      bug: { hp: 18, spd: 0.2, gold: 5, col: "#9c36b5", r: 0.026 },
      armor: { hp: 95, spd: 0.075, gold: 11, col: "#868e96", r: 0.038 },
      boss: { hp: 360, spd: 0.065, gold: 60, col: "#c92a2a", r: 0.055 }
    }
  };
  const TD_PATHS = [
    [[-0.08, 0.12], [0.78, 0.12], [0.78, 0.42], [0.22, 0.42], [0.22, 0.72], [0.8, 0.72], [0.8, 1.08]],
    [[0.18, -0.08], [0.18, 0.34], [0.66, 0.34], [0.66, 0.12], [0.88, 0.12], [0.88, 0.62], [0.12, 0.62], [0.12, 0.88], [1.08, 0.88]],
    [[-0.08, 0.1], [0.84, 0.1], [0.84, 0.32], [0.16, 0.32], [0.16, 0.55], [0.84, 0.55], [0.84, 0.78], [0.16, 0.78], [0.16, 1.08]]
  ];
  function tdWave(w, last) {
    const list = [], n = 6 + w * 2;
    for (let i = 0; i < n; i++) list.push(w >= 3 && i % 4 === 3 ? "armor" : w >= 2 && i % 3 === 1 ? "bug" : "slime");
    if (last) list.push("boss");
    return list;
  }
  add({ id: "towerguard", e: "🏰", n: "とりでガード", c: "#2b8a3e", genre: "action", d: "道のそばの「＋」をタップしてタワーを建てよう。🏹は速い、💣はまとめてドカン、❄️は敵をおそくする。タワーをタップでパワーアップ！ ぜんぶのウェーブをお城まで通さなければ勝ち。" }, (diff) => {
    const g = H.shell("towerguard", diff, "とりでガード", '<div class="hg-status" id="td-st"></div><canvas></canvas><div class="hg-btns"><button type="button" class="btn" id="td-go">▶ スタート</button><button type="button" class="btn" id="td-sp">⏩ ×1</button></div>');
    const d = g.d, lv = getLv("towerguard", diff), waves = Math.min(TD.wavesMax, TD.waves0 + Math.floor((lv - 1) / 2));
    const S = stage(g, 1.3), { W, c } = S, Hh = S.H;
    const P = TD_PATHS[(lv - 1) % TD_PATHS.length].map(([x, y]) => [x * W, y * Hh]);
    const segL = []; let totL = 0; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); segL.push(l); totL += l; }
    const at = (s) => { for (let i = 0; i < segL.length; i++) { if (s <= segL[i]) { const k = s / segL[i]; return [P[i][0] + (P[i + 1][0] - P[i][0]) * k, P[i][1] + (P[i + 1][1] - P[i][1]) * k]; } s -= segL[i]; } return P[P.length - 1]; };
    const distPath = (x, y) => { let m = 1e9; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], dx = bx - ax, dy = by - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); m = Math.min(m, Math.hypot(ax + dx * k - x, ay + dy * k - y)); } return m; };
    const pw = TD.path * W, padR = TD.padR * W, pads = [];
    { const cand = []; for (let y = 0.08; y < 0.97; y += 0.055) for (let x = 0.08; x < 0.95; x += 0.07) { const px = x * W, py = y * Hh, dd = distPath(px, py); if (dd > pw / 2 + padR + 3 && dd < W * 0.15) { let cov = 0; for (let s = 0; s < totL; s += 8) { const q = at(s); if (Math.hypot(q[0] - px, q[1] - py) < W * 0.25) cov++; } cand.push([px, py, -cov - rf(0, 3)]); } }
      for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
      cand.sort((a, b) => a[2] - b[2]);
      for (const p of cand) { if (pads.length >= TD.pads) break; if (pads.every((q) => Math.hypot(q.x - p[0], q.y - p[1]) > padR * 2.6)) pads.push({ x: p[0], y: p[1], tw: null }); } }
    let gold = TD.gold0[d], lives = TD.lives[d], wave = 0, phase = "build", timer = TD.firstGap, queue = [], spawnT = 0, speed = 1, menu = null, done = false, t = 0, kills = 0;
    const foes = [], shots = [];
    const st = () => { g.$("#td-st").innerHTML = "Lv" + lv + "　🌊 " + wave + "/" + waves + "　❤️ " + lives + "　🪙 <b>" + gold + "</b>"; g.$("#td-go").textContent = phase === "fight" ? "⚔️ たたかい中" : wave === 0 ? "▶ スタート" : "▶ つぎのウェーブ（" + Math.ceil(timer) + "）"; g.$("#td-sp").textContent = "⏩ ×" + speed; };
    function startWave() { if (phase !== "build" || done) return; if (wave > 0 && timer > 0) { const b = Math.ceil(timer * TD.early); gold += b; S.pop(W / 2, Hh * 0.5, "はやめボーナス +" + b, "#e67700", 20); }
      wave++; queue = tdWave(wave, wave === waves); spawnT = 0; phase = "fight"; sfx("countdown"); S.pop(W / 2, Hh * 0.45, "ウェーブ " + wave + (wave === waves ? "（ボス！）" : ""), "#1b1d3a", 28); st(); }
    function hpOf(k) { return Math.round(TD.E[k].hp * TD.hpMul[d] * (1 + TD.hpWave * (wave - 1)) * (1 + TD.hpLv * (lv - 1))); }
    function build(pad, k) { const T = TD.T[k]; if (gold < T.cost) { sfx("hit"); S.pop(pad.x, pad.y - 20, "コインが足りない", "#c92a2a", 16); return; } gold -= T.cost; pad.tw = { k, lvl: 1, cd: 0, spent: T.cost, ang: 0 }; sfx("itemUse"); S.burst(pad.x, pad.y, [T.col, "#ffd43b", "#fff"], 18, 160, 0.6); menu = null; st(); }
    function upgrade(pad) { const tw = pad.tw, T = TD.T[tw.k]; if (tw.lvl >= 3) return; const cost = T.up[tw.lvl - 1]; if (gold < cost) { sfx("hit"); S.pop(pad.x, pad.y - 20, "コインが足りない", "#c92a2a", 16); return; } gold -= cost; tw.spent += cost; tw.lvl++; sfx("star"); S.burst(pad.x, pad.y, ["#ffd43b", T.col, "#fff"], 24, 200, 0.7); S.pop(pad.x, pad.y - 26, "パワーアップ！", "#e67700", 18); menu = null; st(); }
    function sell(pad) { const v = Math.round(pad.tw.spent * TD.sell); gold += v; S.pop(pad.x, pad.y - 20, "+" + v, "#e67700", 18); pad.tw = null; sfx("whoosh"); menu = null; st(); }
    const stat = (tw) => { const T = TD.T[tw.k], m = tw.lvl - 1; return { range: (T.range + m * 0.025) * W, rate: T.rate * Math.pow(0.85, m), dmg: T.dmg * Math.pow(1.65, m) }; };
    const menuBtns = () => { if (!menu) return []; const p = menu.pad, up = p.y > Hh * 0.25 ? -1 : 1, by = p.y + up * padR * 2.3, R = padR * 0.95;
      if (!p.tw) return ["arrow", "cannon", "ice"].map((k, i) => ({ x: clamp(p.x + (i - 1) * R * 2.3, R + 4, W - R - 4), y: by, r: R, k, act: () => build(p, k), label: TD.T[k].e, cost: TD.T[k].cost }));
      const out = []; if (p.tw.lvl < 3) out.push({ x: clamp(p.x - R * 1.2, R + 4, W - R - 4), y: by, r: R, act: () => upgrade(p), label: "⬆️", cost: TD.T[p.tw.k].up[p.tw.lvl - 1] });
      out.push({ x: clamp(p.x + R * 1.2, R + 4, W - R - 4), y: by, r: R, act: () => sell(p), label: "💰", cost: -Math.round(p.tw.spent * TD.sell) }); return out; };
    function tapAt(x, y) {
      if (done) return;
      for (const b of menuBtns()) if (Math.hypot(b.x - x, b.y - y) < b.r + 6) { b.act(); return; }
      const p = pads.find((q) => Math.hypot(q.x - x, q.y - y) < padR + 8);
      menu = p && (!menu || menu.pad !== p) ? { pad: p } : null; if (p) sfx("whoosh");
    }
    g.on(S.cv, "pointerdown", (e) => { const r = S.cv.getBoundingClientRect(); tapAt((e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (Hh / r.height)); });
    g.on(g.$("#td-go"), "click", startWave);
    g.on(g.$("#td-sp"), "click", () => { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; st(); });
    function hurt(f, dmg) { f.hp -= dmg; f.flash = 0.12; if (f.hp <= 0 && !f.dead) { f.dead = true; kills++; gold += TD.E[f.k].gold; const [x, y] = at(f.s); S.burst(x, y, [TD.E[f.k].col, "#ffd43b"], f.k === "boss" ? 40 : 10, f.k === "boss" ? 260 : 140, 0.5); S.pop(x, y - 10, "+" + TD.E[f.k].gold, "#e67700", 16); if (Math.random() < 0.4 || f.k === "boss") sfx("itemGet"); if (f.k === "boss") S.shake(8); } }
    function step(dt) {
      if (phase === "build" && wave > 0) { timer -= dt; if (timer <= 0) { timer = 0; startWave(); } }
      if (phase === "build" && wave === 0) { timer -= dt; if (timer <= 0) { timer = 0; startWave(); } }
      if (phase === "fight") {
        spawnT -= dt; if (queue.length && spawnT <= 0) { const k = queue.shift(); const hp = hpOf(k); foes.push({ k, s: 0, hp, max: hp, slowT: 0, flash: 0, dead: false, wob: rf(0, 6) }); spawnT = k === "bug" ? 0.45 : k === "boss" ? 1.5 : 0.8; }
        if (!queue.length && !foes.length) { if (wave >= waves) { win(); return; } phase = "build"; timer = TD.gap; sfx("boost"); st(); }
      }
      for (const f of foes) { const E = TD.E[f.k]; f.slowT = Math.max(0, f.slowT - dt); f.flash = Math.max(0, f.flash - dt); f.s += E.spd * W * (f.slowT > 0 ? f.slowMul : 1) * dt;
        if (f.s >= totL && !f.dead) { f.dead = true; f.leak = true; lives = Math.max(0, lives - (f.k === "boss" ? 5 : 1)); S.shake(6); buzz(40); sfx("crash"); S.pop(P[P.length - 1][0], Math.min(Hh - 30, P[P.length - 1][1]) - 20, "−" + (f.k === "boss" ? 5 : 1) + "❤️", "#c92a2a", 20); if (lives <= 0) { lose(); return; } } }
      for (let i = foes.length - 1; i >= 0; i--) if (foes[i].dead) foes.splice(i, 1);
      for (const p of pads) { const tw = p.tw; if (!tw) continue; tw.cd -= dt; const s = stat(tw); if (tw.cd > 0) continue;
        let best = null; for (const f of foes) { const [x, y] = at(f.s); if (Math.hypot(x - p.x, y - p.y) <= s.range && (!best || f.s > best.s)) best = f; }
        if (best) { tw.cd = s.rate; const [x, y] = at(best.s); tw.ang = Math.atan2(y - p.y, x - p.x); shots.push({ x: p.x, y: p.y, f: best, k: tw.k, dmg: s.dmg, lvl: tw.lvl }); if (Math.random() < 0.25) sfx("hit"); } }
      for (let i = shots.length - 1; i >= 0; i--) { const sh = shots[i], [tx, ty] = at(sh.f.s), dx = tx - sh.x, dy = ty - sh.y, dist = Math.hypot(dx, dy), v = (sh.k === "cannon" ? 380 : 620) * dt;
        if (dist <= v || sh.f.dead) { shots.splice(i, 1); if (sh.f.dead && sh.k !== "cannon") continue; const T = TD.T[sh.k];
          if (sh.k === "cannon") { const R = T.splash * W * (1 + (sh.lvl - 1) * 0.15); S.burst(tx, ty, ["#ff922b", "#495057", "#ffd43b"], 12, 160, 0.45); for (const f of foes) { const [fx, fy] = at(f.s); if (Math.hypot(fx - tx, fy - ty) <= R) hurt(f, sh.dmg); } }
          else { hurt(sh.f, sh.dmg); if (sh.k === "ice") { sh.f.slowT = T.slowT; sh.f.slowMul = T.slow * Math.pow(0.85, sh.lvl - 1); S.burst(tx, ty, ["#a5d8ff", "#fff"], 5, 80, 0.35); } }
          continue; }
        sh.x += dx / dist * v; sh.y += dy / dist * v; }
    }
    function win() { done = true; phase = "done"; setLv("towerguard", diff, lv + 1); const nb = setBest("towerguard", lv); sfx("finish"); S.burst(W / 2, Hh / 2, ["#ffd43b", "#51cf66", "#4dabf7", "#ff6b6b"], 60, 300, 1.1);
      g.later(() => g.finish(true, false, "お城をまもった！", "のこりハート " + lives + "・たおした敵 " + kills + (nb ? "（ベスト更新！）" : "") + "。つぎはレベル " + (lv + 1) + "。", { v: lives, unit: "❤️" }), 1000); }
    function lose() { done = true; phase = "done"; g.later(() => g.finish(false, false, "お城がやられた…", "ウェーブ " + wave + "/" + waves + "。❄️でおそくして、🏹を曲がり角に置くと強いよ。", { v: wave, unit: "ウェーブ" }), 800); }
    let stT = 0;
    g.loop((dt) => {
      t += dt; if (!done) { const n = speed * 2; for (let i = 0; i < n && !done; i++) step(dt / 2); }
      stT -= dt; if (stT <= 0) { stT = 0.25; st(); }
      S.pre(dt);
      c.fillStyle = "#d8f5a2"; c.fillRect(0, 0, W, Hh);
      c.lineJoin = "round"; c.lineCap = "round";
      c.strokeStyle = "#e0c387"; c.lineWidth = pw + 6; c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
      c.strokeStyle = "#f6e3b4"; c.lineWidth = pw; c.stroke();
      const [ex, ey] = P[P.length - 1]; c.font = Math.round(W * 0.1) + "px system-ui, sans-serif"; c.textAlign = "center"; c.fillText("🏰", clamp(ex, 30, W - 30), clamp(ey, 40, Hh - 8));
      for (const p of pads) { const tw = p.tw, sel = menu && menu.pad === p;
        if (sel && tw) { c.fillStyle = "rgba(28,126,214,.12)"; c.beginPath(); c.arc(p.x, p.y, stat(tw).range, 0, 7); c.fill(); c.strokeStyle = "rgba(28,126,214,.5)"; c.lineWidth = 2; c.stroke(); }
        if (!tw) { c.fillStyle = sel ? "#fff3bf" : "rgba(255,255,255,.75)"; c.beginPath(); c.arc(p.x, p.y, padR, 0, 7); c.fill(); c.strokeStyle = sel ? "#f59f00" : "#94d82d"; c.lineWidth = 3; c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]); c.fillStyle = "#5c940d"; c.font = "900 " + Math.round(padR) + "px system-ui, sans-serif"; c.fillText("＋", p.x, p.y + padR * 0.36); continue; }
        const T = TD.T[tw.k]; c.fillStyle = "#495057"; c.beginPath(); c.arc(p.x, p.y + 3, padR, 0, 7); c.fill(); c.fillStyle = T.col; c.beginPath(); c.arc(p.x, p.y, padR, 0, 7); c.fill();
        c.strokeStyle = sel ? "#f59f00" : "#fff"; c.lineWidth = 3; c.stroke();
        c.font = Math.round(padR * 1.05) + "px system-ui, sans-serif"; c.fillText(T.e, p.x, p.y + padR * 0.38);
        for (let i = 0; i < tw.lvl; i++) { c.fillStyle = "#ffd43b"; c.beginPath(); c.arc(p.x - (tw.lvl - 1) * 5 + i * 10, p.y + padR + 6, 4, 0, 7); c.fill(); c.strokeStyle = "#e67700"; c.lineWidth = 1.5; c.stroke(); } }
      for (const f of foes) { const E = TD.E[f.k], [x, y] = at(f.s), r = E.r * W, bob = Math.sin(t * 9 + f.wob) * 2;
        c.fillStyle = "rgba(0,0,0,.12)"; c.beginPath(); c.ellipse(x, y + r * 0.8, r, r * 0.35, 0, 0, 7); c.fill();
        c.fillStyle = f.flash > 0 ? "#fff" : f.slowT > 0 ? "#74c0fc" : E.col; c.beginPath(); c.arc(x, y + bob, r, 0, 7); c.fill();
        c.fillStyle = "#fff"; c.beginPath(); c.arc(x - r * 0.35, y + bob - r * 0.15, r * 0.28, 0, 7); c.arc(x + r * 0.35, y + bob - r * 0.15, r * 0.28, 0, 7); c.fill();
        c.fillStyle = "#212529"; c.beginPath(); c.arc(x - r * 0.3, y + bob - r * 0.12, r * 0.13, 0, 7); c.arc(x + r * 0.4, y + bob - r * 0.12, r * 0.13, 0, 7); c.fill();
        if (f.k === "armor") { c.fillStyle = "#495057"; c.fillRect(x - r, y + bob - r * 0.95, r * 2, r * 0.4); }
        if (f.k === "boss") { c.font = Math.round(r) + "px system-ui"; c.fillText("👑", x, y + bob - r * 0.9); }
        if (f.hp < f.max) { c.fillStyle = "#fff"; c.fillRect(x - r, y - r - 9, r * 2, 5); c.fillStyle = f.hp / f.max > 0.4 ? "#2f9e44" : "#e03131"; c.fillRect(x - r, y - r - 9, r * 2 * Math.max(0, f.hp / f.max), 5); } }
      for (const sh of shots) { c.fillStyle = sh.k === "cannon" ? "#343a40" : sh.k === "ice" ? "#4dabf7" : "#2b8a3e"; c.beginPath(); c.arc(sh.x, sh.y, sh.k === "cannon" ? 6 : 4, 0, 7); c.fill(); }
      for (const b of menuBtns()) { const can = b.cost <= gold; c.fillStyle = "rgba(0,0,0,.15)"; c.beginPath(); c.arc(b.x, b.y + 3, b.r, 0, 7); c.fill(); c.fillStyle = can ? "#fff" : "#e9ecef"; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); c.strokeStyle = can ? "#f59f00" : "#adb5bd"; c.lineWidth = 3; c.stroke();
        c.globalAlpha = can ? 1 : 0.45; c.font = Math.round(b.r * 0.85) + "px system-ui"; c.fillText(b.label, b.x, b.y + b.r * 0.12); c.globalAlpha = 1;
        c.font = "900 " + Math.round(b.r * 0.5) + "px system-ui"; c.fillStyle = b.cost < 0 ? "#2b8a3e" : can ? "#a35200" : "#868e96"; c.fillText(b.cost < 0 ? "+" + -b.cost : "🪙" + b.cost, b.x, b.y + b.r * 0.78); }
      S.post(dt);
    });
    g.dbg = () => ({ phase, wave, waves, lives, gold, done, lv, kills, foes: foes.length, pads: pads.map((p) => ({ x: p.x, y: p.y, tw: p.tw && p.tw.k, lvl: p.tw && p.tw.lvl, dp: distPath(p.x, p.y), cov: 0 })), menu: menuBtns().map((b) => ({ x: b.x, y: b.y, label: b.label, cost: b.cost })), W, H: Hh, over: g.over });
    g.fast = (k) => { speed = k; };
    window.__TD = g;
  });
  // =====================================================================
  // 6) ひとふでがき：線を1回ずつ、指をはなさずに全部なぞる
  // =====================================================================
  const OS = { grid: [[3, 4], [4, 4], [4, 5], [5, 5]], edges0: [6, 9, 12, 15], edgesMax: 24, lvStep: 1, snap: 0.42, hints: [3, 2, 2, 1] };
  function osMake(cols, rows, want) {
    for (let tries = 0; tries < 200; tries++) {
      const key = (a, b) => a < b ? a + "-" + b : b + "-" + a, used = new Set(), path = [];
      let cur = Math.floor(Math.random() * cols * rows); path.push(cur);
      const diagUsed = new Set();
      for (let s = 0; s < want; s++) {
        const cx = cur % cols, cy = Math.floor(cur / cols), opts = [];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          const nb = ny * cols + nx; if (used.has(key(cur, nb))) continue;
          if (dx && dy) { const cell = Math.min(cx, nx) + "," + Math.min(cy, ny); if (diagUsed.has(cell)) continue; }
          opts.push([nb, dx && dy ? Math.min(cx, nx) + "," + Math.min(cy, ny) : null]);
        }
        if (!opts.length) break;
        const [nb, cell] = opts[Math.floor(Math.random() * opts.length)]; used.add(key(cur, nb)); if (cell) diagUsed.add(cell); cur = nb; path.push(cur);
      }
      if (path.length - 1 < want) continue;
      const deg = {}; for (const k of used) for (const v of k.split("-")) deg[v] = (deg[v] || 0) + 1;
      if (Object.values(deg).filter((v) => v % 2).length !== 2 && want > 6 && tries < 150) continue; // 始点がわかりにくい形を多めに
      return { edges: [...used].map((k) => k.split("-").map(Number)), path };
    }
    return null;
  }
  add({ id: "onestroke", e: "✏️", n: "ひとふでがき", c: "#d6336c", genre: "puzzle", d: "点から指をはなさずに線をなぞろう。同じ線は1回しか通れない。ぜんぶの線をなぞったらクリア！ 1つ前の点にもどると消せる。線が奇数本の点からスタートするのがコツ。" }, (diff) => {
    const g = H.shell("onestroke", diff, "ひとふでがき", '<div class="hg-status" id="os-st"></div><canvas></canvas><div class="hg-btns"><button type="button" class="btn" id="os-hint">💡 スタート地点</button><button type="button" class="btn" id="os-reset">↺ やりなおし</button></div>');
    const d = g.d, lv = getLv("onestroke", diff), [cols, rows] = OS.grid[d], want = Math.min(OS.edgesMax, OS.edges0[d] + Math.floor((lv - 1) / OS.lvStep));
    const mk = osMake(cols, rows, want) || osMake(cols, rows, OS.edges0[d]);
    const S = stage(g, rows / cols * 1.05 + 0.1), { W, c } = S, Hh = S.H, gap = Math.min((W - 60) / (cols - 1), (Hh - 60) / (rows - 1)), ox = (W - gap * (cols - 1)) / 2, oy = (Hh - gap * (rows - 1)) / 2;
    const nodes = []; for (let i = 0; i < cols * rows; i++) nodes.push({ x: ox + (i % cols) * gap, y: oy + Math.floor(i / cols) * gap });
    const edges = mk.edges.map(([a, b]) => ({ a, b, on: false, t: 0 })), inGraph = new Set(); edges.forEach((e) => { inGraph.add(e.a); inGraph.add(e.b); });
    const deg = (n) => edges.filter((e) => e.a === n || e.b === n).length;
    let trail = [], drawing = false, tries = 0, hints = OS.hints[d], hintT = 0, done = false, t = 0, finger = null, fail = 0;
    const st = () => { g.$("#os-st").innerHTML = "レベル " + lv + "　✏️ " + edges.filter((e) => e.on).length + "/" + edges.length + "本　🔁 " + (tries + 1) + "回目　🏆 Lv" + getBest("onestroke"); g.$("#os-hint").textContent = "💡 スタート地点（" + hints + "）"; };
    st();
    const findE = (a, b) => edges.find((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a));
    const nodeAt = (x, y) => { let best = -1, bd = gap * OS.snap; nodes.forEach((n, i) => { if (!inGraph.has(i)) return; const dd = Math.hypot(n.x - x, n.y - y); if (dd < bd) { bd = dd; best = i; } }); return best; };
    const tone = (k) => { try { const F = window.HMFx; if (F && F.tone) { F.tone(523 * Math.pow(2, (k % 13) / 12), 0.09, "triangle", 0.08); return; } } catch (e) {} sfx("itemGet"); };
    function reset(count) { edges.forEach((e) => { e.on = false; }); trail = []; drawing = false; if (count) tries++; st(); }
    function pos(e) { const r = S.cv.getBoundingClientRect(); return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (Hh / r.height)]; }
    function move(x, y) {
      finger = [x, y]; if (!drawing || done) return;
      const n = nodeAt(x, y), cur = trail[trail.length - 1]; if (n < 0 || n === cur) return;
      if (trail.length >= 2 && n === trail[trail.length - 2]) { const e = findE(cur, n); if (e && e.on) { e.on = false; trail.pop(); sfx("whoosh"); st(); return; } }
      const e = findE(cur, n); if (!e || e.on) return;
      e.on = true; e.t = 0; trail.push(n); const k = trail.length - 1; tone(Math.min(24, k)); S.burst(nodes[n].x, nodes[n].y, ["#f06595", "#ffd43b", "#fff"], 8, 110, 0.45); buzz(8); st();
      if (edges.every((q) => q.on)) { done = true; drawing = false; setLv("onestroke", diff, lv + 1); const nb = setBest("onestroke", lv); sfx("finish"); S.shake(4);
        for (const q of edges) S.burst((nodes[q.a].x + nodes[q.b].x) / 2, (nodes[q.a].y + nodes[q.b].y) / 2, ["#ffd43b", "#f06595", "#4dabf7", "#51cf66"], 6, 200, 0.9);
        g.later(() => g.finish(true, false, "ひとふでで書けた！", (tries + 1) + "回目でクリア" + (nb ? "（ベスト更新！）" : "") + "。つぎはレベル " + (lv + 1) + "・" + Math.min(OS.edgesMax, OS.edges0[d] + Math.floor(lv / OS.lvStep)) + "本。", { v: edges.length, unit: "本" }), 1100); }
    }
    g.on(S.cv, "pointerdown", (e) => { if (done) return; try { S.cv.setPointerCapture(e.pointerId); } catch (x) {} const [x, y] = pos(e), n = nodeAt(x, y); if (n < 0) return; reset(false); trail = [n]; drawing = true; sfx("whoosh"); finger = [x, y]; });
    g.on(S.cv, "pointermove", (e) => { const [x, y] = pos(e); move(x, y); });
    g.on(S.cv, "pointerup", () => { if (!drawing || done) return; drawing = false; finger = null;
      if (trail.length > 1) { tries++; fail = 0.6; sfx("hit"); S.pop(W / 2, Hh / 2, "おしい！もう一回", "#c92a2a", 22); S.shake(4); g.later(() => { if (!done && !drawing) reset(false); }, 450); } else reset(false); st(); });
    g.on(S.cv, "pointercancel", () => { drawing = false; });
    g.on(g.$("#os-reset"), "click", () => { if (!done) { reset(false); sfx("whoosh"); } });
    g.on(g.$("#os-hint"), "click", () => { if (done || hints <= 0) { sfx("hit"); return; } hints--; hintT = 3.5; sfx("star"); st(); });
    g.loop((dt) => {
      t += dt; hintT = Math.max(0, hintT - dt); fail = Math.max(0, fail - dt);
      S.pre(dt); c.fillStyle = "#fff9fb"; c.fillRect(0, 0, W, Hh);
      c.lineCap = "round";
      for (const e of edges) { const A = nodes[e.a], B = nodes[e.b]; c.strokeStyle = fail > 0 && !e.on ? "#ffc9c9" : "#dee2e6"; c.lineWidth = 12; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke(); }
      for (const e of edges) { if (!e.on) continue; e.t = Math.min(1, e.t + dt * 8); const a = trail.indexOf(e.a) < trail.indexOf(e.b) ? nodes[e.a] : nodes[e.b], b = a === nodes[e.a] ? nodes[e.b] : nodes[e.a];
        c.strokeStyle = "#e64980"; c.lineWidth = 10; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x + (b.x - a.x) * e.t, a.y + (b.y - a.y) * e.t); c.stroke(); }
      if (drawing && finger && trail.length) { const n = nodes[trail[trail.length - 1]]; c.strokeStyle = "rgba(230,73,128,.35)"; c.lineWidth = 6; c.setLineDash([8, 8]); c.beginPath(); c.moveTo(n.x, n.y); c.lineTo(finger[0], finger[1]); c.stroke(); c.setLineDash([]); }
      nodes.forEach((n, i) => { if (!inGraph.has(i)) { c.fillStyle = "#f1f3f5"; c.beginPath(); c.arc(n.x, n.y, 4, 0, 7); c.fill(); return; }
        const head = trail[trail.length - 1] === i && trail.length, hint = hintT > 0 && i === mk.path[0], r = head ? 15 + Math.sin(t * 10) * 2 : 12;
        if (hint) { c.fillStyle = "rgba(250,176,5," + (0.35 + Math.sin(t * 8) * 0.2) + ")"; c.beginPath(); c.arc(n.x, n.y, 26, 0, 7); c.fill(); }
        c.fillStyle = head ? "#e64980" : trail.includes(i) ? "#f783ac" : "#fff"; c.beginPath(); c.arc(n.x, n.y, r, 0, 7); c.fill();
        c.lineWidth = 3; c.strokeStyle = hint ? "#f59f00" : "#c2255c"; c.stroke(); });
      S.post(dt);
    });
    g.dbg = () => ({ nodes, edges: edges.map((e) => [e.a, e.b, e.on]), sol: mk.path, trail: trail.slice(), done, tries, lv, W, H: Hh, deg: nodes.map((n, i) => deg(i)), over: g.over });
    window.__OS = g;
  });
})();
