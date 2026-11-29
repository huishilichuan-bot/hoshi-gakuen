/* ほしの学園 — v1.14.0：クライミング（3D）。壁のホールドを選んで手をのばし、スタミナをやりくりして頂上へ。オリジナル。
   ←→↑↓：手をのばす向き（その向きのホールドへ）／ひと息（長押し）：スタミナ回復／ジャンプ：遠くのホールドへとびつく */
(function () {
  "use strict";
  const HM3D = window.HM3D, GFG = window.GFGames;
  if (!HM3D || !GFG || !GFG.openClimb) return;
  const K = HM3D.k, { G, lam, box, cyl, sph, athlete, noiseTex, textTex, inst, bakeTree } = K;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const CFG = {
    easy: { goal: 18, cpuSec: 50, crumble: 0.06 },
    normal: { goal: 22, cpuSec: 32, crumble: 0.14 },
    hard: { goal: 26, cpuSec: 24, crumble: 0.2 },
    ultra: { goal: 30, cpuSec: 17, crumble: 0.28 }
  };
  const START_Y = 2.3, SPAN = 1.4, REACH = 1.9, LIMIT = 150;
  const partnerColor = (T, def) => { try { const pid = window.HM_APP && HM_APP.state && HM_APP.state().partner; const ch = pid && ((window.HMGK && HMGK.CHARS && HMGK.CHARS.find((c) => c.id === pid)) || (window.GCArt && GCArt.charById && GCArt.charById(pid))); if (ch && ch.color) return new T.Color(ch.color).getHex(); } catch (e) {} return def; };

  const def = {
    id: "climb", e: "🧗", n: "クライミング", c: "#6d8f5a", genre: "sports", title: "クライミング",
    d: "3Dの岩壁をのぼる！矢印でのばす手の向きを決めて、ホールドをつかんで登ろう。うでのスタミナが減ったら「ひと息」。遠くのホールドへは「ジャンプ」。CPUより先にてっぺんのベルを鳴らそう。",
    help: "矢印：手をのばす向き（その向きのホールドへ）<br>ひと息（長押し）：うでのスタミナを回復（青いホールドだと早い）<br>ジャンプ：遠くのホールドへとびつく<br>茶色いホールドはくずれるよ。足場があると楽に登れる！",
    arrows: "cross", buttons: [{ k: "a", label: "ひと息", cls: "go big" }, { k: "b", label: "ジャンプ", cls: "drift" }],
    sky: 0x8ec9ff, fogCol: 0xbfe0ff, fogNear: 40, fogFar: 120, far: 200, fov: 50, hemiI: 1.0, sunI: 0.85,
    setup(ctx) {
      const { T, scene, camera, inp, S, FX } = ctx;
      const C = CFG[ctx.diff] || CFG.normal, GOAL = C.goal;
      const adv = (window.GF && GF.advantage && GF.advantage()) || {};
      const head = adv.climbSec || 0;
      const me = partnerColor(T, 0xe03131);
      const R = Math.random;
      // ---- まわりの景色 ----
      const flat = (w, d, mat, x, y, z) => { const m = new T.Mesh(G(T, "fl" + w + "_" + d, () => new T.PlaneGeometry(w, d)), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); return m; };
      flat(160, 160, lam(T, 0x58a55c), 0, 0, 40);
      flat(8, 6, lam(T, 0x3b82c4), 0.3, 0.02, 3.6); // マット
      box(T, scene, 7, 0.3, 5, 0x1c7ed6, 0.3, 0.15, 3.3);
      // ---- 岩の壁 ----
      const rockT = noiseTex(T, "#c2b09a", ["#b6a48f", "#cdbca7", "#a99781", "#d6c6b2"], 4); rockT.repeat.set(5, (GOAL + 6) / 3);
      const wall = new T.Mesh(new T.BoxGeometry(11, GOAL + 6, 1), new T.MeshLambertMaterial({ map: rockT })); wall.position.set(0.3, (GOAL + 6) / 2, -0.5); scene.add(wall);
      const seams = []; for (let y = 2.4; y < GOAL + 5; y += 2.4) seams.push({ x: 0.3, y, z: 0.01 });
      inst(T, scene, new T.BoxGeometry(11, 0.035, 0.02), lam(T, 0x6e5f50), seams);
      const vs = []; for (let i = -2; i <= 2; i++) for (let y = 1.2; y < GOAL + 5; y += 2.4) vs.push({ x: 0.3 + i * 2.2, y: y + 1.2, z: 0.01 });
      inst(T, scene, new T.BoxGeometry(0.035, 2.4, 0.02), lam(T, 0x6e5f50), vs);
      for (let m = 5; m < GOAL; m += 5) { const tg = new T.Mesh(new T.PlaneGeometry(0.8, 0.4), new T.MeshBasicMaterial({ map: textTex(T, m + "m", { w: 128, h: 64, bg: "#0b7285", fg: "#ffffff", fs: 44 }) })); tg.position.set(-1.55, m, 0.015); scene.add(tg); }
      // 左右のふち（岩）
      box(T, scene, 0.5, GOAL + 6, 1.4, 0x7d6d5c, -5.4, (GOAL + 6) / 2, -0.3); box(T, scene, 0.5, GOAL + 6, 1.4, 0x7d6d5c, 6, (GOAL + 6) / 2, -0.3);
      // ---- ホールド ----
      const PAL = [0xff6b6b, 0xffa94d, 0xffd43b, 0x69db7c, 0x4dabf7, 0xcc5de8, 0xff8787];
      const gJug = G(T, "cj", () => new T.SphereGeometry(0.2, 9, 7)), gRest = G(T, "cr", () => new T.SphereGeometry(0.3, 10, 8));
      const gCrimp = G(T, "cc", () => new T.BoxGeometry(0.36, 0.07, 0.1)), gCrum = G(T, "cx", () => new T.DodecahedronGeometry(0.2));
      const gShadow = G(T, "csh", () => new T.CircleGeometry(0.28, 14)), mShadow = new T.MeshBasicMaterial({ color: 0x3b2a1a, transparent: true, opacity: 0.2, depthWrite: false });
      const holds = [];
      function addHold(x, y, type) {
        const g = new T.Group(); g.position.set(x, y, 0); scene.add(g);
        let mesh;
        if (type === "rest") { mesh = new T.Mesh(gRest, lam(T, 0x1c7ed6)); mesh.scale.set(1.3, 0.85, 0.7); mesh.position.z = 0.12; }
        else if (type === "crimp") { mesh = new T.Mesh(gCrimp, lam(T, 0xf1f3f5)); mesh.position.z = 0.06; }
        else if (type === "crumble") { mesh = new T.Mesh(gCrum, lam(T, 0x8d6e4c)); mesh.scale.set(1.1, 0.8, 0.7); mesh.position.z = 0.1; mesh.rotation.set(R(), R(), R()); }
        else if (type === "goal") { mesh = new T.Mesh(gRest, lam(T, 0xffd43b)); mesh.scale.set(1.5, 0.9, 0.8); mesh.position.z = 0.14; }
        else { mesh = new T.Mesh(gJug, lam(T, PAL[Math.floor(R() * PAL.length)])); mesh.scale.set(1.1 + R() * 0.25, 0.75, 0.62); mesh.position.z = 0.1; mesh.rotation.z = (R() - 0.5) * 0.8; }
        g.add(mesh);
        const sh = new T.Mesh(gShadow, mShadow); sh.position.set(0.06, -0.1, 0.012); sh.scale.set(1.3, 0.8, 1); g.add(sh);
        const h = { x, y, type, g, mesh, ct: 0, broken: false, vy: 0 };
        holds.push(h); return h;
      }
      let y = 0.75, row = 0; const X0 = -1.2, X1 = 0.9;
      while (y < GOAL - 0.9) {
        const n = 3 + (R() < 0.5 ? 1 : 0); const rest = row % 6 === 5;
        for (let i = 0; i < n; i++) {
          const x = X0 + (X1 - X0) * ((i + 0.5) / n) + (R() - 0.5) * 0.3, yy = y + (R() - 0.5) * 0.18, r = R();
          let type = "jug";
          if (y > 3.2 && r < C.crumble && i !== 1) type = "crumble"; else if (y > 1.4 && r < C.crumble + 0.2) type = "crimp";
          addHold(x, yy, type);
        }
        if (rest) addHold(-0.15 + (R() - 0.5) * 0.4, y + 0.38, "rest");
        y += 0.8 + R() * 0.2; row++;
      }
      addHold(-0.5, GOAL - 0.8, "jug"); addHold(0.35, GOAL - 0.8, "jug");
      const goalH = addHold(-0.1, GOAL, "goal");
      // ゴール：ベルとはた
      cyl(T, scene, 0.03, 0.03, 1.2, 6, 0x495057, -0.1, GOAL + 0.95, -0.05);
      const bell = new T.Group(); bell.position.set(-0.1, GOAL + 1.1, 0.2); scene.add(bell);
      const bb = new T.Mesh(G(T, "cbell", () => new T.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)), lam(T, 0xffd43b)); bb.rotation.x = Math.PI; bell.add(bb);
      sph(T, bell, 0.06, 0xf08c00, 0, -0.25, 0);
      const flag = new T.Mesh(new T.PlaneGeometry(2.6, 0.7), new T.MeshBasicMaterial({ map: textTex(T, "🏁 GOAL", { w: 512, h: 140, bg: "#e03131", fg: "#ffffff", fs: 70 }) })); flag.position.set(-0.1, GOAL + 2.9, 0.1); scene.add(flag);
      // ライバルの道（ようすを見せるだけ）
      const dec = []; for (let yy = 0.9; yy < GOAL; yy += 0.75) dec.push({ x: 1.85 + (Math.sin(yy * 3.1) * 0.28), y: yy, z: 0.09 });
      inst(T, scene, new T.SphereGeometry(0.14, 7, 5), lam(T, 0x748ffc), dec.map((o) => Object.assign({ sx: 1.2, sy: 0.7, sz: 0.6 }, o)));
      // ---- クライマー ----
      const mkClimber = (shirt, band) => { const a = athlete(T, scene, { shirt, pants: 0x212529, band, sock: 0xffffff, shoe: 0xf1f3f5, noBake: true }); bakeTree(T, a.g); a.g.rotation.y = Math.PI; return a; };
      const A = mkClimber(me, 0xffffff), B = mkClimber(0x1c7ed6, 0xffd43b);
      const ZC = 0.42;
      const vA = new T.Vector3(), vB = new T.Vector3(), qq = new T.Quaternion(), DOWN = new T.Vector3(0, -1, 0);
      function aim(sh, from, to, a, b) {
        vA.copy(to).sub(from); const dist = vA.length() || 0.001; vA.multiplyScalar(1 / dist);
        vB.set(-vA.x, vA.y, -vA.z); qq.setFromUnitVectors(DOWN, vB); sh.quaternion.copy(qq);
        const len = a + b; let bend = 0, sc = 1;
        if (dist < len * 0.985) { const c = (a * a + b * b - dist * dist) / (2 * a * b); bend = Math.PI - Math.acos(clamp(c, -1, 1)); } else sc = Math.min(1.5, dist / len);
        sh.scale.y = sc; return bend;
      }
      // 手
      const mkHand = (side) => ({ side, h: null, pos: new T.Vector3(0, START_Y, 0.16), from: new T.Vector3(), to: null, u: -1 });
      const HL = mkHand("l"), HR = mkHand("r"); // l = 画面の左（armR）, r = 画面の右（armL）
      const armOf = (A_, hd) => (hd.side === "l" ? A_.armR : A_.armL);
      const st = { phase: "ready", sta: 1, sx: 0, sy: 1.6, vx: 0, vy: 0, falls: 0, t: 0, rest: 0, lastMove: 0, repeat: 0, fall: null, dyno: null, cpu: START_Y, cpuT: 0, msg: "", msgT: 0, moves: 0, foot: false, rests: 0 };
      const setGrip = (hd, hold) => { hd.h = hold; hd.u = -1; hd.pos.set(hold.x + (hd.side === "l" ? -0.05 : 0.05), hold.y + 0.02, 0.16); if (hold.type === "crumble") hold.ct = Math.max(hold.ct, 0.001); };
      // はじめ：スタート高さに近い2つ
      { const cand = holds.filter((h) => h.type !== "crumble" && Math.abs(h.y - START_Y) < 0.7).sort((a, b) => a.x - b.x); const a = cand[0], b = cand.find((h) => h !== a && Math.abs(h.x - a.x) > 0.35) || cand[1]; setGrip(HL, a.x <= b.x ? a : b); setGrip(HR, a.x <= b.x ? b : a); }
      st.sx = (HL.pos.x + HR.pos.x) / 2; st.sy = (HL.pos.y + HR.pos.y) / 2 - 0.5;
      // 手をのばす先のよこく：おして出るリング
      const ring = new T.Mesh(G(T, "cring", () => new T.RingGeometry(0.3, 0.38, 24)), new T.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.0, depthTest: false })); ring.renderOrder = 5; scene.add(ring);
      const rope = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), new T.LineBasicMaterial({ color: 0xffe066 })); scene.add(rope);
      // ---- 手の選びかた・ホールドの選びかた ----
      const otherOf = (hd) => (hd === HL ? HR : HL);
      function pickHand(dir) {
        if (!HL.h && HL.u < 0 && (HR.h || HR.u >= 0)) return HL;
        if (!HR.h && HR.u < 0 && (HL.h || HL.u >= 0)) return HR;
        if (HL.u >= 0 || HR.u >= 0) return null;
        const sl = HL.pos.x * dir.x + HL.pos.y * dir.y, sr = HR.pos.x * dir.x + HR.pos.y * dir.y;
        if (Math.abs(sl - sr) < 0.05) return st.lastMove === 1 ? HL : HR;
        return sl < sr ? HL : HR;
      }
      function pickTarget(hd, dir) {
        const o = otherOf(hd); let best = null, bs = -9;
        const op = o.h ? o.pos : (o.u >= 0 && o.to ? o.to : new T.Vector3(st.sx, st.sy + 0.5, 0));
        for (const h of holds) {
          if (h.broken || h === hd.h || h === o.h) continue;
          const vx = h.x - hd.pos.x, vy = h.y - hd.pos.y, d = Math.hypot(vx, vy);
          if (d < 0.3 || d > REACH) continue;
          const span = Math.hypot(h.x - op.x, h.y - op.y); if (span > SPAN || Math.abs(h.y - op.y) > 1.15) continue;
          const dt = (vx * dir.x + vy * dir.y) / d; if (dt < 0.5) continue;
          const sc = dt * 2 - d * 0.5 - Math.abs(span - 1.0) * 0.12;
          if (sc > bs) { bs = sc; best = h; }
        }
        return best;
      }
      function startReach(hd, hold) { hd.from.copy(hd.pos); hd.to = hold; hd.u = 0; if (hd.h && hd.h.type === "crumble") hd.h.ct = 0; hd.h = null; st.lastMove = hd === HL ? 1 : 2; FX.SFX.whoosh && FX.SFX.whoosh(); }
      function startDyno(dir) {
        const mx = (HL.pos.x + HR.pos.x) / 2, my = (HL.pos.y + HR.pos.y) / 2; let best = null, bs = -9;
        for (const h of holds) {
          if (h.broken || h.type === "crumble") continue;
          const vx = h.x - mx, vy = h.y - my, d = Math.hypot(vx, vy); if (d < 1.55 || d > 3.2) continue;
          const dt = (vx * dir.x + vy * dir.y) / d; if (dt < 0.6) continue;
          const sc = dt * 2 + d * 0.4 + (h.type === "rest" ? 0.4 : 0); if (sc > bs) { bs = sc; best = h; }
        }
        if (!best) return false;
        st.dyno = { to: best, u: 0, dur: 0.5, fx: st.sx, fy: st.sy, tx: best.x, ty: best.y - 0.5 };
        [HL, HR].forEach((hd) => { hd.from.copy(hd.pos); if (hd.h && hd.h.type === "crumble") hd.h.ct = 0; hd.h = null; hd.u = -1; });
        st.sta = Math.max(0, st.sta - 0.14); st.phase = "dyno"; FX.SFX.boost && FX.SFX.boost(); ctx.shake.add(0.12); return true;
      }
      function sayMsg(t, sec) { st.msg = t; st.msgT = sec || 1.6; }
      function grabHold(hd, hold) {
        hd.u = -1; hd.to = null; setGrip(hd, hold); S.pop && S.pop();
        ctx.fx3.burst(new T.Vector3(hold.x, hold.y, 0.3), [0xffffff, 0xffe066], 4, 1.2, 0.3);
        if (hold === goalH) { win(); }
      }
      function win() { if (st.phase === "end") return; st.phase = "end"; FX.SFX.star && FX.SFX.star(); ctx.big("ゴール！", 1.6, "#ffe066"); ctx.fx3.burst(new T.Vector3(-0.1, GOAL + 1.1, 0.5), [0xffd43b, 0xffffff, 0xff6b6b], 30, 3, 0.9); ctx.end({ win: true, title: "登りきった！", text: st.t.toFixed(1) + "秒でゴール！", metric: { v: Math.round(st.t * 10) / 10, unit: "秒", lower: true, winOnly: true }, delay: 1500 }); }
      function lose(text) { if (st.phase === "end") return; st.phase = "end"; ctx.end({ win: false, title: "CPUの勝ち…", text, delay: 900 }); }
      function startFall(why) {
        if (st.phase === "fall") return;
        [HL, HR].forEach((hd) => { if (hd.h && hd.h.type === "crumble") hd.h.ct = 0; hd.h = null; hd.u = -1; });
        st.phase = "fall"; st.falls++; st.fall = { u: 0, fy: st.sy, ty: Math.max(START_Y - 0.7, st.sy - 2.4) };
        FX.SFX.crash && FX.SFX.crash(); ctx.shake.add(0.3); ctx.big(why || "ロープでキャッチ！", 1.3, "#ffd8a8");
      }
      function regrab() {
        const cx = st.sx, cy = st.sy + 0.5; const c = holds.filter((h) => !h.broken && h.type !== "crumble" && Math.abs(h.y - cy) < 0.9).sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
        const a = c[0], b = c.find((h) => h !== a && Math.abs(h.x - a.x) > 0.3 && Math.hypot(h.x - a.x, h.y - a.y) < SPAN) || c[1] || a;
        setGrip(HL, a.x <= b.x ? a : b); setGrip(HR, a.x <= b.x ? b : a); st.sta = Math.max(st.sta, 0.55); st.phase = "play";
      }
      // ---- 毎フレーム ----
      const dirV = { x: 0, y: 0 }, pend = { x: 0, y: 0 };
      const cpuSpd = (GOAL - START_Y) / C.cpuSec;
      let ringT = 0, chalkT = 0;
      function footTargets() {
        const hx = st.sx, hy = st.sy - 0.56; const out = [null, null];
        const cand = holds.filter((h) => !h.broken && h.type !== "crumble" && h.y < hy - 0.35 && h.y > hy - 1.15 && Math.abs(h.x - hx) < 0.75);
        [-1, 1].forEach((s, i) => { let b = null, bd = 9; cand.forEach((h) => { if (out[1 - i] === h) return; const d = Math.abs(h.x - (hx + s * 0.2)) + Math.abs(h.y - (hy - 0.75)) * 0.5; if (d < bd) { bd = d; b = h; } }); out[i] = b; });
        return out;
      }
      function pose(t, dt) {
        const hipY = st.sy - 0.56, zc = st.dyno ? ZC + 0.12 : ZC;
        A.g.position.set(st.sx, hipY - 0.92, zc); A.g.rotation.y = Math.PI + Math.sin(t * 1.3) * 0.03;
        A.torso.rotation.x = 0.08;
        const shY = st.sy;
        [HL, HR].forEach((hd) => {
          const sh = armOf(A, hd); const sxw = st.sx + (hd.side === "l" ? -0.24 : 0.24);
          const to = new T.Vector3(hd.pos.x, hd.pos.y, hd.pos.z), from = new T.Vector3(sxw, shY, zc - 0.05);
          const bend = aim(sh, from, to, 0.28, 0.33); sh.userData.el.rotation.x = bend * 0.9;
        });
        // あし
        const ft = footTargets(); st.foot = !!(ft[0] || ft[1]);
        [[A.legR, -1, ft[0]], [A.legL, 1, ft[1]]].forEach(([leg, s, h], i) => {
          const from = new T.Vector3(st.sx + s * 0.1, hipY - 0.04, zc - 0.02);
          if (h && !st.dyno && st.phase !== "fall") { const to = new T.Vector3(h.x, h.y + 0.1, 0.2); const bend = aim(leg, from, to, 0.42, 0.42); leg.userData.knee.rotation.x = bend; leg.scale.y = 1; }
          else { leg.scale.y = 1; leg.quaternion.setFromEuler(new T.Euler(0.1 + Math.sin(t * 2 + i * 2) * 0.08, 0, -s * 0.1)); leg.userData.knee.rotation.x = 0.5 + Math.sin(t * 2.4 + i) * 0.12; }
        });
      }
      function poseCpu(t) {
        const cy = st.cpu, hip = cy - 0.5 - 0.56 - 0.0; B.g.position.set(1.85, hip - 0.92 + 0.5, ZC); B.g.rotation.y = Math.PI;
        const ph = t * 3 * (cpuSpd / 0.55 + 0.4);
        [B.armR, B.armL].forEach((sh, i) => { const up = (Math.sin(ph + i * Math.PI) + 1) / 2; const from = new T.Vector3(1.85 + (i ? 0.24 : -0.24), cy - 0.0, ZC - 0.05); const to = new T.Vector3(1.85 + (i ? 0.2 : -0.2), cy + 0.35 + up * 0.5, 0.16); const bend = aim(sh, from, to, 0.28, 0.33); sh.userData.el.rotation.x = bend * 0.9; });
        [B.legR, B.legL].forEach((leg, i) => { const lift = (Math.sin(ph + i * Math.PI + 1.4) + 1) / 2; const from = new T.Vector3(1.85 + (i ? 0.1 : -0.1), cy - 0.0 - 0.6, ZC - 0.02); const to = new T.Vector3(1.85 + (i ? 0.12 : -0.12), cy - 0.0 - 1.1 + lift * 0.25, 0.2); const bend = aim(leg, from, to, 0.42, 0.42); leg.userData.knee.rotation.x = bend; });
      }
      const camT = new T.Vector3(); let camX = 0.15, camY = 3;
      camera.position.set(camX, camY + 0.6, 8.2); camT.set(camX, camY + 0.2, 0); camera.lookAt(camT);
      ctx.say("矢印でホールドをえらんで登ろう！", 2.4);
      pose(0, 0);
      return {
        dbg: () => ({ phase: st.phase, sta: st.sta, alt: Math.max(HL.pos.y, HR.pos.y), goal: GOAL, l: !!HL.h, r: !!HR.h, lh: HL.h && HL.h.type, rh: HR.h && HR.h.type, cpu: st.cpu, falls: st.falls, moves: st.moves, foot: st.foot, t: st.t, nHolds: holds.length, rests: st.rests, sx: st.sx, sy: st.sy }),
        warp(yy) { const c = holds.filter((h) => h.type !== "crumble" && Math.abs(h.y - yy) < 0.7).sort((a, b) => a.x - b.x); const a = c[0], b = c[c.length - 1]; setGrip(HL, a); setGrip(HR, b === a ? c[1] || a : b); st.sx = (HL.pos.x + HR.pos.x) / 2; st.sy = (HL.pos.y + HR.pos.y) / 2 - 0.5; st.phase = "play"; },
        holds,
        set(o) { if ("sta" in o) st.sta = o.sta; if ("cpu" in o) st.cpu = o.cpu; },
        grab(h, side) { setGrip(side === "r" ? HR : HL, h); },
        step(dt, t) {
          if (st.phase === "ready" && ctx.st.go) st.phase = "play";
          if (st.phase === "play" || st.phase === "dyno" || st.phase === "fall") st.t = ctx.st.go ? st.t + dt : st.t;
          if (st.msgT > 0) st.msgT -= dt;
          // 入力
          let ix = inp.x(), iy = inp.y();
          pend.x = 0; pend.y = 0; ["left", "right", "up", "down"].forEach((k) => { if (inp.hit(k)) { pend.x += k === "right" ? 1 : k === "left" ? -1 : 0; pend.y += k === "up" ? 1 : k === "down" ? -1 : 0; } });
          const has = ix || iy, edge = pend.x || pend.y;
          const dx = has ? ix : pend.x, dy = has ? iy : pend.y, dl = Math.hypot(dx, dy) || 1; dirV.x = dx / dl; dirV.y = dy / dl;
          const aDown = inp.held.a, bHit = inp.hit("b");
          if (st.phase === "play") {
            // CPU はスタートがおくれる
            // 手の動き
            const reaching = HL.u >= 0 || HR.u >= 0;
            st.repeat -= dt;
            const useDir = (dirV.x || dirV.y) ? dirV : { x: 0, y: 1 };
            if (bHit && !reaching && st.sta > 0.1 && HL.h && HR.h) { startDyno(useDir); }
            else if ((edge || (has && st.repeat <= 0)) && st.sta > 0 && !reaching) {
              const hd = pickHand(dirV);
              if (hd) { const tg = pickTarget(hd, dirV); if (tg) { startReach(hd, tg); st.repeat = 0.24; st.moves++; const crim = tg.type === "crimp" ? 1.7 : 1; st.sta = Math.max(0, st.sta - 0.045 * crim * (st.foot ? 0.65 : 1)); } else if (edge) st.repeat = 0; }
            }
            // 手の進み
            [HL, HR].forEach((hd) => {
              if (hd.u >= 0 && hd.to) { hd.u += dt / 0.2; const u = Math.min(1, hd.u), e = u * u * (3 - 2 * u); hd.pos.set(lerp(hd.from.x, hd.to.x + (hd.side === "l" ? -0.05 : 0.05), e), lerp(hd.from.y, hd.to.y + 0.02, e), 0.16 + Math.sin(u * Math.PI) * 0.3); if (u >= 1) grabHold(hd, hd.to); }
              else if (!hd.h) { hd.pos.y -= dt * 0.9; } // ぶら下がり
            });
            // つかんでいるホールド：くずれる／スタミナ
            let grips = 0, crim = 0, restH = false;
            [HL, HR].forEach((hd) => {
              const h = hd.h; if (!h) return; grips++;
              if (h.type === "crimp") crim++; if (h.type === "rest") restH = true;
              if (h.type === "crumble") {
                h.ct += dt;
                if (h.ct > 0.7) { h.g.position.x = h.x + Math.sin(t * 60) * 0.015; }
                if (h.ct > 1.3) { h.broken = true; h.vy = 0; hd.h = null; FX.SFX.crash && FX.SFX.crash(); ctx.fx3.burst(new T.Vector3(h.x, h.y, 0.3), [0x8d6e4c, 0xb7a48f], 12, 2.2, 0.6); sayMsg("ホールドがくずれた！", 1.4); }
              }
            });
            const resting = aDown && grips === 2 && !reaching && !edge;
            if (resting) {
              st.sta = Math.min(1, st.sta + (restH ? 0.4 : 0.15) * dt); chalkT -= dt;
              if (chalkT <= 0) { chalkT = 0.45; ctx.fx3.burst(new T.Vector3(st.sx, st.sy + 0.7, 0.9), [0xffffff, 0xf1f3f5], 5, 0.8, 0.5); if (S.ui) S.ui(); }
              if (st.rest === 0) st.rests++; st.rest = 1;
            } else {
              st.rest = 0;
              const drain = (0.04 + crim * 0.02) * (st.foot ? 0.55 : 1) * (grips === 1 ? 2 : 1);
              if (grips > 0) st.sta = Math.max(0, st.sta - drain * dt);
            }
            if (grips === 0 && !reaching) { st.noGrip = (st.noGrip || 0) + dt; if (st.noGrip > 0.55) { st.noGrip = 0; startFall("ロープでキャッチ！"); } } else st.noGrip = 0;
            if (st.sta <= 0 && grips > 0 && !reaching) startFall("うでがつかれた！ロープでキャッチ");
            if (st.sta < 0.25 && st.msgT <= 0 && grips > 0) sayMsg("うでがつかれてきた…「ひと息」！", 0.4);
            // CPU
            if (st.t >= head) { const wob = 0.85 + 0.3 * Math.abs(Math.sin(st.t * 1.3)); st.cpu = Math.min(GOAL, st.cpu + cpuSpd * wob * dt); if (st.cpu >= GOAL) lose("CPUが先にゴール（あなた " + Math.max(HL.pos.y, HR.pos.y).toFixed(1) + "m）"); }
            if (st.t >= LIMIT && st.phase === "play") lose("時間切れ");
          } else if (st.phase === "dyno") {
            const d = st.dyno; d.u += dt / d.dur; const u = Math.min(1, d.u), e = u * u * (3 - 2 * u);
            st.sx = lerp(d.fx, d.tx, e); st.sy = lerp(d.fy, d.ty, e) + Math.sin(u * Math.PI) * 0.45;
            [HL, HR].forEach((hd) => { hd.pos.set(lerp(hd.from.x, d.to.x + (hd.side === "l" ? -0.1 : 0.1), e), lerp(hd.from.y, d.to.y + 0.02, Math.min(1, e * 1.15)), 0.16 + Math.sin(u * Math.PI) * 0.35); });
            if (u >= 1) {
              st.phase = "play"; st.dyno = null;
              const a = d.to; const c = holds.filter((h) => !h.broken && h.type !== "crumble" && h !== a && Math.hypot(h.x - a.x, h.y - a.y) < 1.2 && Math.abs(h.x - a.x) > 0.2).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y));
              const b = c[0] || a; const lh = a.x <= b.x ? a : b, rh = a.x <= b.x ? b : a;
              setGrip(HL, lh); setGrip(HR, rh); S.pop && S.pop(); ctx.shake.add(0.15); ctx.fx3.burst(new T.Vector3(a.x, a.y, 0.3), [0xffffff, 0xffe066], 8, 1.8, 0.4);
              if (a === goalH || b === goalH) win();
            }
          } else if (st.phase === "fall") {
            const f = st.fall; f.u += dt / 1.0; const u = Math.min(1, f.u), e = 1 - (1 - u) * (1 - u);
            st.sy = lerp(f.fy, f.ty, e); [HL, HR].forEach((hd) => { hd.pos.y = lerp(hd.pos.y, st.sy + 0.5, 0.15); });
            if (u >= 1) regrab();
            if (st.t >= head) { const wob = 0.85 + 0.3 * Math.abs(Math.sin(st.t * 1.3)); st.cpu = Math.min(GOAL, st.cpu + cpuSpd * wob * dt); }
          }
          // 体の位置（手の位置から）
          if (st.phase === "play") {
            const tx = (HL.pos.x + HR.pos.x) / 2, ty = lerp((HL.pos.y + HR.pos.y) / 2, Math.max(HL.pos.y, HR.pos.y), 0.5) - 0.48 - (st.rest ? 0.04 : 0);
            st.sx = lerp(st.sx, tx, Math.min(1, dt * 10)); st.sy = lerp(st.sy, ty, Math.min(1, dt * 10));
          }
          // くずれたホールドは落ちる
          holds.forEach((h) => { if (h.broken && h.g.visible) { h.vy -= 18 * dt; h.g.position.y += h.vy * dt; h.g.position.z += dt * 1.2; h.g.rotation.z += dt * 4; if (h.g.position.y < -1) h.g.visible = false; } });
          // ポーズ・カメラ
          pose(t, dt); poseCpu(t);
          const rp = [A.g.position.x, A.g.position.y + 1.0, A.g.position.z]; rope.geometry.setFromPoints([new T.Vector3(st.sx + 0.0, st.sy - 0.4, ZC), new T.Vector3(st.sx + 0.3, 0.3, 2.6)]);
          camX = lerp(camX, 0.15 + (st.sx + 0.15) * 0.3, Math.min(1, dt * 4)); camY = lerp(camY, st.sy + 0.6, Math.min(1, dt * 4.5));
          camera.position.set(camX, camY + 0.5, 8.0); camT.set(camX, camY + 0.3, 0); camera.lookAt(camT);
          // リング：のばす先
          const dd = (dirV.x || dirV.y) ? dirV : { x: 0, y: 1 };
          let tg = null; if (st.phase === "play" && !(HL.u >= 0 || HR.u >= 0)) { const hd = pickHand(dd); tg = hd ? pickTarget(hd, dd) : null; }
          ringT += dt; ring.visible = !!tg;
          if (tg) { ring.position.set(tg.x, tg.y, 0.42); ring.scale.setScalar(1 + Math.sin(ringT * 8) * 0.07); ring.material.opacity = (dirV.x || dirV.y) ? 0.95 : 0.4; }
          const alt = Math.max(HL.pos.y, HR.pos.y, 0);
          const shaky = st.sta < 0.25 && st.phase === "play";
          ctx.hud({ big: "高さ " + alt.toFixed(1) + "m", sub: "ゴール " + GOAL + "m ・ " + Math.max(0, LIMIT - st.t).toFixed(0) + "秒", sub2: st.msgT > 0 ? st.msg : (st.phase === "ready" ? "" : (st.foot ? "💪 うでスタミナ（足場あり：らくに登れる）" : "💪 うでスタミナ")), right: "🤖 あいて <b>" + (st.t < head ? "あと" + Math.ceil(head - st.t) + "秒で出発" : st.cpu.toFixed(1) + "m") + "</b>", gauge: st.sta });
          const ba = ctx.body.querySelector('[data-hold="a"]'); if (ba) ba.style.boxShadow = shaky ? "0 0 0 4px #ffe066, 0 0 18px #ffe066" : "";
        }
      };
    }
  };
  const prevOpen = GFG.openClimb;
  GFG.openClimb = function (diff) {
    if (GFG.stop) GFG.stop();
    return HM3D.start(def, diff || "normal", prevOpen);
  };
  window.HM3DClimb = { def, CFG };
})();
