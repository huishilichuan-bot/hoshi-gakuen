/* ほしの学園 — v1.14.0：アリーナバトル／ゾンビサバイバル（3D）。ルールはそのまま、見た目を3Dに。かげ・ライト・3Dのキャラ・斜めうしろのカメラ。オリジナル。 */
(function () {
  "use strict";
  const HM3D = window.HM3D, GFG = window.GFGames;
  if (!HM3D) return;
  const K = HM3D.k, { G, KIT, lam, box, cyl, sph, athlete, runPose, bakeTree, textTex, noiseTex } = K;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const SC = 1 / 30; // 2D の1pxが 3D の何mか
  const partnerColor = (T, def) => { try { const pid = window.HM_APP && HM_APP.state && HM_APP.state().partner; const ch = pid && ((window.HMGK && HMGK.CHARS && HMGK.CHARS.find((c) => c.id === pid)) || (window.GCArt && GCArt.charById && GCArt.charById(pid))); if (ch && ch.color) return new T.Color(ch.color).getHex(); } catch (e) {} return def; };
  const shadowOn = (T, o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; } }); return o; };

  // ---- 共通：かげのある太陽、HPバー、ダメージの数字、弾 ----
  function sunShadow(ctx, cx, cz, ext) {
    const { T, scene, renderer } = ctx;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    const l = new T.DirectionalLight(0xfff1d6, 0.75); l.position.set(cx - 7, 15, cz + 8); l.target.position.set(cx, 0, cz); l.castShadow = true;
    l.shadow.mapSize.set(1024, 1024); const c = l.shadow.camera; c.left = -ext; c.right = ext; c.top = ext * 1.3; c.bottom = -ext * 1.3; c.near = 1; c.far = 45; l.shadow.bias = -0.0008;
    scene.add(l); scene.add(l.target); return l;
  }
  function hpBar(T, parent, y, w, col) {
    const g = new T.Group(); g.position.y = y; parent.add(g);
    const bg = new T.Mesh(G(T, "bgbar", () => new T.PlaneGeometry(1, 0.13)), new T.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.6, depthTest: false })); bg.scale.x = w; bg.renderOrder = 7; g.add(bg);
    const gm = G(T, "fgbar", () => { const q = new T.PlaneGeometry(1, 0.09); q.translate(0.5, 0, 0); return q; });
    const fg = new T.Mesh(gm, new T.MeshBasicMaterial({ color: col, depthTest: false })); fg.position.set(-w / 2, 0, 0.001); fg.scale.x = w; fg.renderOrder = 8; g.add(fg);
    return { g, set(f) { fg.scale.x = Math.max(0.001, w * clamp(f, 0, 1)); } };
  }
  const floaterTex = {};
  function floater(ctx, list, x, y, z, text, col) {
    const { T, scene } = ctx; const k = text + col;
    if (!floaterTex[k]) { const cv = document.createElement("canvas"); cv.width = 128; cv.height = 56; const c = cv.getContext("2d"); c.font = "900 40px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 7; c.strokeStyle = "rgba(0,0,0,.75)"; c.strokeText(text, 64, 30); c.fillStyle = col; c.fillText(text, 64, 30); floaterTex[k] = new T.CanvasTexture(cv); }
    const sp = new T.Sprite(new T.SpriteMaterial({ map: floaterTex[k], transparent: true, depthTest: false })); sp.scale.set(1.3, 0.57, 1); sp.position.set(x, y, z); sp.renderOrder = 9; scene.add(sp); list.push({ sp, t: 0.8 });
  }
  function stepFloaters(ctx, list, dt) { for (let i = list.length - 1; i >= 0; i--) { const f = list[i]; f.t -= dt; f.sp.position.y += dt * 1.2; f.sp.material.opacity = clamp(f.t / 0.4, 0, 1); if (f.t <= 0) { ctx.scene.remove(f.sp); list.splice(i, 1); } } }
  function blaster(T, hand, col) { const g = new T.Group(); box(T, g, 0.08, 0.1, 0.38, 0x343a40, 0, -0.02, 0.18); cyl(T, g, 0.03, 0.03, 0.16, 6, col || 0xffd43b, 0, 0, 0.42).rotation.x = Math.PI / 2; hand.add(g); }

  const BASE = {
    sky: 0x9fd4ff, fogCol: 0xc9e7ff, fogNear: 30, fogFar: 80, far: 160, fov: 52, hemiI: 1.0, sunI: 0.5, countdown: true,
    arrows: "cross"
  };

  // =====================================================================
  // アリーナバトル
  // =====================================================================
  const AW = 360, AHt = 540;
  const WALLS = [{ x: 50, y: 150, w: 90, h: 22 }, { x: 220, y: 150, w: 90, h: 22 }, { x: 150, y: 256, w: 60, h: 28 }, { x: 50, y: 368, w: 90, h: 22 }, { x: 220, y: 368, w: 90, h: 22 }];
  const BUSHES = [{ x: 20, y: 236, w: 70, h: 68 }, { x: 270, y: 236, w: 70, h: 68 }];
  const ACFG = (GFG && GFG.ARENA_CFG) || { normal: { hp: 110, dmg: 14, fire: 1.1, err: 0.2, speed: 105, dodge: 0.15, lead: 0.3, shots: 1 } };
  const ATIME = 90;
  const rectHit = (x, y, r, rc) => { const cx = Math.max(rc.x, Math.min(x, rc.x + rc.w)), cy = Math.max(rc.y, Math.min(y, rc.y + rc.h)); return (x - cx) ** 2 + (y - cy) ** 2 < r * r; };
  const inBush = (x, y) => BUSHES.some((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h);
  const segBlocked = (x1, y1, x2, y2) => { const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8); for (let i = 1; i < n; i++) { const x = x1 + ((x2 - x1) * i) / n, y = y1 + ((y2 - y1) * i) / n; if (WALLS.some((w) => x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h)) return true; } return false; };
  const moveEntity = (e, dx, dy) => { const nx = Math.max(e.r, Math.min(AW - e.r, e.x + dx)); if (!WALLS.some((w) => rectHit(nx, e.y, e.r, w))) e.x = nx; const ny = Math.max(e.r, Math.min(AHt - e.r, e.y + dy)); if (!WALLS.some((w) => rectHit(e.x, ny, e.r, w))) e.y = ny; };
  const X3 = (x) => (x - AW / 2) * SC, Z3 = (y) => (y - AHt / 2) * SC;

  const arenaDef = Object.assign({}, BASE, {
    id: "arena", e: "⚔️", n: "アリーナバトル", c: "#b4664b", genre: "battle", title: "アリーナバトル",
    d: "3Dのアリーナで1対1。矢印で動いて、こうげきで自動ねらいの弾をうとう。草むらにかくれると見つかりにくい！必殺ゲージがたまったら「ひっさつ」。",
    help: "矢印：動く（斜めうしろから見たカメラ）<br>こうげき：いちばん近い敵をねらって弾をうつ（3発→少しでリロード）<br>ひっさつ：ゲージがたまったら5連弾 ／ オート：自動でうつ<br>草むらに入ると見つかりにくいよ",
    buttons: [{ k: "a", label: "こうげき", cls: "go big" }, { k: "c", label: "ひっさつ", cls: "item" }, { k: "b", label: "オート：OFF", cls: "drift" }],
    setup(ctx) {
      const { T, scene, camera, inp, S, FX } = ctx; const diff = ctx.diff, cfg = ACFG[diff] || ACFG.normal, GFc = window.GF;
      const adv = (GFc && GFc.advantage && GFc.advantage()) || { ratio: 0 };
      const pMax = Math.round(100 * (1 + 0.5 * (adv.ratio || 0))), pDmg = Math.round(20 * (1 + 0.3 * (adv.ratio || 0)));
      const g = { t: 0, auto: false, bullets: [], p: { x: 180, y: 480, r: 15, hp: pMax, max: pMax, ammo: 3, reload: 0, superC: 0, lastHurt: -9, lastShot: -9, dir: { x: 0, y: -1 } }, e: { x: 180, y: 64, r: 15, hp: cfg.hp, max: cfg.hp, cd: 1.2, lastHurt: -9, lastShot: -9, strafe: 1, strafeT: 1, dodgeT: 0, dodgeDir: { x: 0, y: 0 }, wander: { x: 180, y: 120 } }, done: false };
      // ---- 景色 ----
      const grass = KIT.canvasTex(T, 128, 128, (c, w, h) => { c.fillStyle = "#8fcf74"; c.fillRect(0, 0, w, h); c.fillStyle = "#83c569"; c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2); }); grass.repeat.set(AW * SC / 2, AHt * SC / 2);
      const floor = new T.Mesh(new T.PlaneGeometry(AW * SC, AHt * SC), new T.MeshLambertMaterial({ map: grass })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
      const out = new T.Mesh(new T.PlaneGeometry(200, 200), lam(T, 0x5fa05a)); out.rotation.x = -Math.PI / 2; out.position.y = -0.03; scene.add(out);
      const mid = new T.Mesh(new T.CircleGeometry(1.7, 28), lam(T, 0xb9d99a)); mid.rotation.x = -Math.PI / 2; mid.position.set(0, 0.012, 0); mid.receiveShadow = true; scene.add(mid);
      // かこいの石がき・かがり火
      const stone = lam(T, 0xb8aea0), HW = AW * SC / 2 + 0.3, HD = AHt * SC / 2 + 0.3;
      [[0, -HD, AW * SC + 0.8, 0.5], [0, HD, AW * SC + 0.8, 0.5], [-HW, 0, 0.5, AHt * SC + 0.8], [HW, 0, 0.5, AHt * SC + 0.8]].forEach(([x, z, w, d]) => { const m = new T.Mesh(G(T, "ast" + w + d, () => new T.BoxGeometry(w, 0.9, d)), stone); m.position.set(x, 0.45, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); });
      [[-HW, -HD], [HW, -HD], [-HW, HD], [HW, HD], [-HW, 0], [HW, 0]].forEach(([x, z]) => { cyl(T, scene, 0.12, 0.16, 1.9, 6, 0x6c5a47, x, 0.95, z).castShadow = true; const fl = new T.Mesh(G(T, "afl", () => new T.ConeGeometry(0.22, 0.55, 7)), new T.MeshBasicMaterial({ color: 0xff922b })); fl.position.set(x, 2.15, z); scene.add(fl); });
      // 木・山
      const tr = []; for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, rx = 19 + (i % 3) * 2.2, rz = 24 + (i % 4) * 1.6; tr.push({ x: Math.cos(a) * rx, y: 2.2, z: Math.sin(a) * rz, s: 0.9 + (i % 5) * 0.18 }); }
      K.inst(T, scene, new T.ConeGeometry(1.5, 4.4, 7), lam(T, 0x2f7a43), tr); K.inst(T, scene, new T.CylinderGeometry(0.2, 0.28, 1.2, 5), lam(T, 0x6b4a2b), tr.map((o) => Object.assign({}, o, { y: 0.6 })));
      for (let i = 0; i < 7; i++) { const m = new T.Mesh(new T.ConeGeometry(14 + i * 2, 22 + (i % 3) * 8, 6), lam(T, 0x7fa592)); m.position.set(-60 + i * 22, 8, -70 - (i % 2) * 8); scene.add(m); }
      // かべ（木のバリケード）と草むら
      const wood = new T.MeshLambertMaterial({ map: (() => { const t = KIT.canvasTex(T, 64, 64, (c, w, h) => { c.fillStyle = "#a9733f"; c.fillRect(0, 0, w, h); c.fillStyle = "#8d5b2f"; for (let y = 0; y < h; y += 16) c.fillRect(0, y + 14, w, 2); c.fillStyle = "#b9834f"; for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 3); }); return t; })() });
      WALLS.forEach((w) => { const bw = w.w * SC, bd = w.h * SC, cx = X3(w.x + w.w / 2), cz = Z3(w.y + w.h / 2); const m = new T.Mesh(new T.BoxGeometry(bw, 1.3, bd), wood); m.position.set(cx, 0.65, cz); m.castShadow = true; m.receiveShadow = true; scene.add(m); box(T, scene, bw + 0.12, 0.1, bd + 0.12, 0x6b4a2b, cx, 1.34, cz).castShadow = true; [-1, 1].forEach((s) => box(T, scene, 0.16, 1.45, bd + 0.16, 0x495057, cx + s * (bw / 2), 0.72, cz)); });
      const bushes = BUSHES.map((b) => { const grp = new T.Group(); const cx = X3(b.x + b.w / 2), cz = Z3(b.y + b.h / 2); grp.position.set(cx, 0, cz); scene.add(grp); const n = 9; for (let i = 0; i < n; i++) { const s = sph(T, grp, 0.7 + (i % 3) * 0.12, i % 2 ? 0x3f8f45 : 0x4fa552, (i % 3 - 1) * b.w * SC * 0.32 + (Math.random() - 0.5) * 0.3, 0.7 + (i % 2) * 0.25, (Math.floor(i / 3) - 1) * b.h * SC * 0.34 + (Math.random() - 0.5) * 0.3, null, 9, 7); s.castShadow = true; } return grp; });
      sunShadow(ctx, 0, 0, 9);
      // ---- キャラ ----
      const meCol = partnerColor(T, 0xe03131);
      const pa = athlete(T, scene, { shirt: meCol, pants: 0x212529, band: 0xffffff, sock: 0xffffff, shoe: 0xf8f9fa, noBake: true }); blaster(T, pa.armR.userData.hand, 0xffd43b); bakeTree(T, pa.g);
      // 自分だけうすくできるように、マテリアルをコピー
      const pMats = []; pa.g.traverse((o) => { if (o.isMesh && o.material) { o.material = o.material.clone(); pMats.push(o.material); } }); shadowOn(T, pa.g); pa.shadow.visible = false;
      const ultra = diff === "ultra", eCol = ultra ? 0x7a1fa2 : 0xd0503c, eS = ultra ? 1.25 : 1;
      const robot = new T.Group(); scene.add(robot); const rb = new T.Group(); rb.scale.setScalar(eS); robot.add(rb);
      box(T, rb, 0.9, 0.2, 0.7, 0x343a40, 0, 0.1, 0); box(T, rb, 0.8, 0.7, 0.62, eCol, 0, 0.62, 0); box(T, rb, 0.95, 0.12, 0.7, 0x343a40, 0, 0.98, 0);
      const head = new T.Group(); head.position.y = 1.35; rb.add(head); box(T, head, 0.62, 0.5, 0.5, eCol, 0, 0, 0); [-0.14, 0.14].forEach((x) => { box(T, head, 0.15, 0.15, 0.04, 0xffffff, x, 0.04, 0.26); box(T, head, 0.07, 0.07, 0.05, 0x111111, x, 0.04, 0.28); }); cyl(T, head, 0.02, 0.02, 0.3, 5, 0x868e96, 0, 0.4, 0); sph(T, head, 0.07, 0xffd36b, 0, 0.58, 0);
      const arm = new T.Group(); arm.position.set(0.52, 0.8, 0.1); rb.add(arm); box(T, arm, 0.18, 0.18, 0.8, 0x495057, 0, 0, 0.3); cyl(T, arm, 0.1, 0.1, 0.3, 8, 0xffd36b, 0, 0, 0.75).rotation.x = Math.PI / 2; box(T, rb, 0.18, 0.5, 0.18, 0x495057, -0.52, 0.8, 0);
      shadowOn(T, robot);
      const pBar = hpBar(T, scene, 2.5, 1.1, 0x5fd37a), eBar = hpBar(T, scene, 2.8 * eS, 1.1, 0xff6b5a);
      const ammoDots = []; for (let i = 0; i < 3; i++) { const m = new T.Mesh(G(T, "adot", () => new T.CircleGeometry(0.1, 8)), new T.MeshBasicMaterial({ color: 0xffb02e })); m.rotation.x = -Math.PI / 2; m.position.y = 0.04; scene.add(m); ammoDots.push(m); }
      const bGeo = new T.SphereGeometry(0.17, 8, 6), bMats = { p: new T.MeshBasicMaterial({ color: 0xffb02e }), e: new T.MeshBasicMaterial({ color: 0xff4d6d }) };
      const fl = []; let shotFx = 0;
      function fire(from, tx, ty, dmg, owner, spread) {
        const base = Math.atan2(ty - from.y, tx - from.x), n = spread || 1;
        for (let i = 0; i < n; i++) { const a = base + (n > 1 ? (i - (n - 1) / 2) * 0.16 : 0); const m = new T.Mesh(bGeo, bMats[owner]); m.scale.set(1, 1, 2.2); scene.add(m); g.bullets.push({ x: from.x + Math.cos(a) * 18, y: from.y + Math.sin(a) * 18, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, dmg, owner, life: 260 / 430, warned: false, m }); }
        S.shoot && S.shoot();
        const fp = new T.Vector3(X3(from.x + Math.cos(base) * 20), 1.2, Z3(from.y + Math.sin(base) * 20)); ctx.fx3.burst(fp, owner === "p" ? [0xffd43b, 0xffffff] : [0xff6b6b, 0xffffff], 5, 1.5, 0.25);
      }
      function playerAttack(sup) {
        const p = g.p, e = g.e, dist = Math.hypot(e.x - p.x, e.y - p.y), seen = dist < 300;
        const tx = seen ? e.x : p.x + p.dir.x * 100, ty = seen ? e.y : p.y + p.dir.y * 100;
        if (sup) { if (p.superC < 1) return; p.superC = 0; fire(p, tx, ty, Math.round(pDmg * 0.85), "p", 5); FX.SFX.boost && FX.SFX.boost(); }
        else { if (p.ammo < 1) return; p.ammo -= 1; fire(p, tx, ty, pDmg, "p", 1); }
        p.lastShot = g.t; if (seen) p.dir = { x: (tx - p.x) / (dist || 1), y: (ty - p.y) / (dist || 1) }; shotFx = 0.25;
      }
      function end(win, text) { if (g.done) return; g.done = true; ctx.end({ win, title: win ? "勝利！" : "CPUの勝ち", text, metric: { v: Math.round(g.t * 10) / 10, unit: "秒", lower: true, winOnly: true } }); }
      const btnC = ctx.body.querySelector('[data-hold="c"]'); if (btnC) btnC.disabled = true;
      // ---- カメラ ----
      const camL = new T.Vector3(), camP = new T.Vector3(0, 11, 12); camera.position.copy(camP); camera.lookAt(0, 0, 3);
      let walkT = 0, hurtShake = 0;
      function update(dt) {
        const p = g.p, e = g.e; g.t += dt;
        let mx = inp.x(), my = -inp.y();
        const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
        if (ml > 0.05) p.dir = { x: mx / (ml || 1), y: my / (ml || 1) };
        moveEntity(p, mx * 150 * dt, my * 150 * dt); p.moving = ml > 0.05;
        if (p.ammo < 3) { p.reload += dt; if (p.reload >= 0.8) { p.reload = 0; p.ammo += 1; } }
        const distPE = Math.hypot(e.x - p.x, e.y - p.y);
        if (inp.hit("b")) { g.auto = !g.auto; ctx.label("b", g.auto ? "オート：ON" : "オート：OFF"); }
        if (inp.hit("a")) playerAttack(false); if (inp.hit("c")) playerAttack(true);
        if (g.auto && p.ammo >= 1 && distPE < 260 && !segBlocked(p.x, p.y, e.x, e.y) && g.t - p.lastShot > 0.55) playerAttack(false);
        [p, e].forEach((u) => { if (g.t - u.lastHurt > 3 && g.t - u.lastShot > 3 && u.hp < u.max) u.hp = Math.min(u.max, u.hp + u.max * 0.1 * dt); });
        const visible = !inBush(p.x, p.y) || distPE < 80 || (diff === "ultra" && g.t - p.lastShot < 1.5);
        e.strafeT -= dt; if (e.strafeT <= 0) { e.strafe = Math.random() < 0.5 ? -1 : 1; e.strafeT = 0.8 + Math.random() * 1.2; }
        let ex = 0, ey = 0;
        if (e.dodgeT > 0) { e.dodgeT -= dt; ex = e.dodgeDir.x; ey = e.dodgeDir.y; }
        else if (visible) {
          const ux = (p.x - e.x) / (distPE || 1), uy = (p.y - e.y) / (distPE || 1), lowHp = e.hp / e.max < 0.35 && diff !== "ultra" && diff !== "hard", want = lowHp ? 320 : diff === "easy" ? 150 : 175, radial = distPE > want + 20 ? 1 : distPE < want - 30 ? -1 : 0;
          ex = ux * radial + -uy * e.strafe * (diff === "easy" ? 0.3 : 0.8); ey = uy * radial + ux * e.strafe * (diff === "easy" ? 0.3 : 0.8);
        } else { const wx = e.wander.x - e.x, wy = e.wander.y - e.y, wd = Math.hypot(wx, wy); if (wd < 10) e.wander = { x: 40 + Math.random() * 280, y: 60 + Math.random() * 420 }; ex = wx / (wd || 1); ey = wy / (wd || 1); }
        const el = Math.hypot(ex, ey);
        if (el > 0) { const bx = e.x, by = e.y; moveEntity(e, (ex / el) * cfg.speed * dt, (ey / el) * cfg.speed * dt); if (Math.hypot(e.x - bx, e.y - by) < cfg.speed * dt * 0.2) e.strafe *= -1; e.face = Math.atan2(p.x - e.x, p.y - e.y); }
        g.bullets.forEach((b) => { if (b.owner !== "p" || b.warned) return; if (Math.hypot(b.x - e.x, b.y - e.y) < 140) { b.warned = true; if (Math.random() < cfg.dodge) { const len = Math.hypot(b.vx, b.vy), side = Math.random() < 0.5 ? 1 : -1; e.dodgeDir = { x: (-b.vy / len) * side * 1.6, y: (b.vx / len) * side * 1.6 }; e.dodgeT = 0.3; } } });
        e.cd -= dt;
        if (e.cd <= 0 && visible && distPE < 270 && !segBlocked(e.x, e.y, p.x, p.y)) { const tt = distPE / 430, vx = mx * 150 * cfg.lead, vy = my * 150 * cfg.lead, err = (Math.random() - 0.5) * 2 * cfg.err, ang = Math.atan2(p.y + vy * tt - e.y, p.x + vx * tt - e.x) + err; fire(e, e.x + Math.cos(ang) * 100, e.y + Math.sin(ang) * 100, cfg.dmg, "e", cfg.shots); e.lastShot = g.t; e.cd = cfg.fire * (0.85 + Math.random() * 0.3); e.recoil = 0.25; }
        g.bullets.forEach((b) => {
          b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
          if (WALLS.some((w) => b.x > w.x && b.x < w.x + w.w && b.y > w.y && b.y < w.y + w.h)) { b.life = 0; ctx.fx3.burst(new T.Vector3(X3(b.x), 1, Z3(b.y)), [0xb9834f, 0xffffff], 4, 1.4, 0.3); }
          const target = b.owner === "p" ? e : p;
          if (b.life > 0 && Math.hypot(b.x - target.x, b.y - target.y) < target.r + 4) {
            b.life = 0; target.hp -= b.dmg; target.lastHurt = g.t; floater(ctx, fl, X3(target.x), 2.3, Z3(target.y), "-" + b.dmg, b.owner === "p" ? "#ffe08a" : "#ff8a7a");
            ctx.fx3.burst(new T.Vector3(X3(target.x), 1.1, Z3(target.y)), b.owner === "p" ? [0xff6b5a, 0xffd43b] : [0xff8787, 0xffffff], 10, 2.2, 0.4); FX.SFX.hit && FX.SFX.hit();
            if (b.owner === "p") p.superC = Math.min(1, p.superC + 0.25); else { ctx.shake.add(0.3); hurtShake = 0.25; if (navigator.vibrate) navigator.vibrate(60); }
          }
        });
        g.bullets = g.bullets.filter((b) => { const keep = b.life > 0 && b.x > -20 && b.x < AW + 20 && b.y > -20 && b.y < AHt + 20; if (!keep) scene.remove(b.m); return keep; });
        if (btnC) { const rd = p.superC >= 1; if (btnC.disabled === rd) btnC.disabled = !rd; btnC.classList.toggle("ready", rd); }
        if (e.hp <= 0) end(true, "相手をたおしました！"); else if (p.hp <= 0) end(false, "HPがなくなりました"); else if (g.t >= ATIME) { const win = p.hp / p.max > e.hp / e.max; end(win, win ? "時間切れ・HPが多くて勝ち" : "時間切れ・HPで負け"); }
      }
      return {
        dbg: () => ({ t: g.t, p: g.p, e: g.e, bullets: g.bullets.length, auto: g.auto, done: g.done, hpP: g.p.hp, hpE: g.e.hp }),
        state: g, attack: playerAttack,
        step(dt, t) {
          if (ctx.st.go && !g.done) update(dt);
          const p = g.p, e = g.e; walkT += dt;
          // 自分
          const hid = inBush(p.x, p.y); pMats.forEach((m) => { m.transparent = hid; m.opacity = hid ? 0.5 : 1; });
          pa.g.position.set(X3(p.x), 0, Z3(p.y)); pa.g.rotation.y = Math.atan2(p.dir.x, p.dir.y);
          runPose(pa, walkT * 12, p.moving ? 1 : 0); pa.armR.rotation.set(-1.45, 0, 0.1); pa.armR.userData.el.rotation.x = -0.15; shotFx = Math.max(0, shotFx - dt); if (shotFx > 0) pa.armR.rotation.x -= shotFx * 0.9;
          pBar.g.position.set(X3(p.x), 2.35, Z3(p.y)); pBar.g.quaternion.copy(camera.quaternion); pBar.set(p.hp / p.max);
          ammoDots.forEach((m, i) => { m.position.x = X3(p.x) + (i - 1) * 0.32; m.position.z = Z3(p.y) + 0.75; m.material.color.set(i < p.ammo ? 0xffb02e : 0x555555); });
          // てき
          robot.position.set(X3(e.x), Math.abs(Math.sin(walkT * 8)) * 0.05, Z3(e.y)); robot.rotation.y = lerp(robot.rotation.y, e.face != null ? e.face : 0, Math.min(1, dt * 8)); e.recoil = Math.max(0, (e.recoil || 0) - dt); arm.position.z = 0.1 - e.recoil * 0.5; head.rotation.y = Math.sin(walkT * 1.6) * 0.15;
          eBar.g.position.set(X3(e.x), 2.7 * eS, Z3(e.y)); eBar.g.quaternion.copy(camera.quaternion); eBar.set(e.hp / e.max);
          // 弾
          g.bullets.forEach((b) => { b.m.position.set(X3(b.x), 1.15, Z3(b.y)); b.m.rotation.y = Math.atan2(b.vx, b.vy); });
          stepFloaters(ctx, fl, dt); hurtShake = Math.max(0, hurtShake - dt);
          // カメラ：自分と敵のあいだを、斜めうしろの高い所から
          const tx = lerp(X3(p.x), X3(e.x), 0.3), tz = lerp(Z3(p.y), Z3(e.y), 0.3);
          camL.x = lerp(camL.x, tx, Math.min(1, dt * 4)); camL.z = lerp(camL.z, tz, Math.min(1, dt * 4));
          camera.position.set(camL.x * 0.85, 13.5, camL.z + 12.5); camera.lookAt(camL.x, 0.3, camL.z - 0.8);
          const sec = Math.max(0, ATIME - g.t);
          ctx.hud({ big: "⏱ " + sec.toFixed(0) + "秒", sub: "❤️ あなた " + Math.max(0, Math.ceil(p.hp)) + "/" + p.max, sub2: "🤖 あいて " + Math.max(0, Math.ceil(e.hp)) + "/" + e.max, right: "必殺 <b>" + Math.round(p.superC * 100) + "%</b>", gauge: p.hp / p.max });
        }
      };
    }
  });

  // =====================================================================
  // ゾンビサバイバル
  // =====================================================================
  const ZW = 360, ZH = 500;
  const ZX = (x) => (x - ZW / 2) * SC, ZZ = (y) => (y - ZH / 2) * SC;
  const zombieDef = Object.assign({}, BASE, {
    id: "zombie", e: "🧟", n: "ゾンビサバイバル", c: "#5c940d", genre: "battle", title: "ゾンビサバイバル",
    d: "3Dのまっくらな墓地で、四方からせまるゾンビから60秒生きのびろ！矢印で動いて、「うつ」を押している間はいちばん近いゾンビをねらってうつ。❤️で回復、⚡で連射！ はじめはゆっくり、だんだんふえるよ。",
    help: "矢印：動く（斜めうしろから見たカメラ）<br>うつ（押している間）：近いゾンビへ自動ねらい<br>ゾンビにさわられるとHPが減る（そのあと1秒は無敵）。❤️で回復・⚡で6秒間れんしゃ<br>はじめの15秒はゆっくり。60秒生きのびたら勝ち！ たおした数が記録になるよ",
    buttons: [{ k: "a", label: "うつ", cls: "go big" }], sky: 0x16222c, fogCol: 0x16222c, fogNear: 14, fogFar: 42, hemiI: 0.6, sunI: 0.3,
    setup(ctx) {
      const { T, scene, camera, inp, S, FX } = ctx; const di = { easy: 0, normal: 1, hard: 2, ultra: 3 }[ctx.diff]; const d = di == null ? 1 : di;
      // v1.16.5 バランス（固定の数字）：小1〜中3が楽しく勝てるように。はじめはゆっくり、後半に山場
      const ZB = {
        hp: [200, 150, 120, 100][d], dmg: [8, 10, 12, 14][d], inv: 1.0, push: 40,
        spawn0: 2.5, spawnBase: [2.4, 1.9, 1.5, 1.2][d], spawnSlope: 0.018, spawnMin: [0.9, 0.7, 0.55, 0.45][d], cap: [6, 9, 12, 16][d],
        spd: [30, 42], spdDiff: 6, spdRamp: 0.25, calm: 15, calmMul: 0.85,
        fire: 0.22, rapid: 0.11, rapidT: 6, heal: 30, healEvery: [7, 9, 11, 13][d], healMax: 2, bolt0: 12, boltEvery: 20
      };
      const g = { t: 0, el: 0, kills: 0, spawnT: ZB.spawn0, done: false, over: null, buls: [], zs: [], obs: [], cd: 0, items: [], healT: ZB.healEvery, boltT: ZB.bolt0, rapidT: 0, wave: 1, hits: 0 };
      const me = { x: ZW / 2, y: ZH - 90, hp: ZB.hp, max: ZB.hp, a: -Math.PI / 2, moving: false, hurtT: 0, invT: 0 };
      for (let i = 0; i < 7; i++) g.obs.push({ x: rnd(40, ZW - 40), y: rnd(110, ZH - 150), r: rnd(16, 28) });
      // ---- 墓地 ----
      const dirt = noiseTex(T, "#3f4f33", ["#364529", "#485a3a", "#2f3c25", "#555a3a"], 3); dirt.repeat.set(10, 14);
      const floor = new T.Mesh(new T.PlaneGeometry(ZW * SC, ZH * SC), new T.MeshLambertMaterial({ map: dirt })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
      const out = new T.Mesh(new T.PlaneGeometry(200, 200), lam(T, 0x26331f)); out.rotation.x = -Math.PI / 2; out.position.y = -0.03; scene.add(out);
      const HW = ZW * SC / 2 + 0.3, HD = ZH * SC / 2 + 0.3, ironM = lam(T, 0x2b2f36);
      for (let i = -6; i <= 6; i++) { [[i * 1.0, -HD], [i * 1.0, HD]].forEach(([x, z]) => { box(T, scene, 0.08, 1.4, 0.08, 0x2b2f36, x, 0.7, z).castShadow = true; }); }
      for (let i = -8; i <= 8; i++) { [[-HW, i * 1.0], [HW, i * 1.0]].forEach(([x, z]) => { box(T, scene, 0.08, 1.4, 0.08, 0x2b2f36, x, 0.7, z).castShadow = true; }); }
      box(T, scene, ZW * SC + 0.6, 0.06, 0.06, 0x2b2f36, 0, 1.2, -HD); box(T, scene, ZW * SC + 0.6, 0.06, 0.06, 0x2b2f36, 0, 1.2, HD); box(T, scene, 0.06, 0.06, ZH * SC + 0.6, 0x2b2f36, -HW, 1.2, 0); box(T, scene, 0.06, 0.06, ZH * SC + 0.6, 0x2b2f36, HW, 1.2, 0); void ironM;
      g.obs.forEach((o, i) => { const rr = o.r * SC, x = ZX(o.x), z = ZZ(o.y); if (i % 3 === 0) { const t = cyl(T, scene, 0.12, 0.2, 2.4, 6, 0x4a3b2a, x, 1.2, z); t.castShadow = true; for (let k = 0; k < 3; k++) { const br = box(T, scene, 0.08, 0.9, 0.08, 0x4a3b2a, x + (k - 1) * 0.25, 2.2, z); br.rotation.z = (k - 1) * 0.7; br.castShadow = true; } } else { const w = rr * 1.5, st = new T.Group(); st.position.set(x, 0, z); scene.add(st); st.rotation.y = rnd(-0.3, 0.3); box(T, st, w, 1.0, 0.25, 0x9aa1a8, 0, 0.5, 0).castShadow = true; cyl(T, st, w / 2, w / 2, 0.25, 10, 0x9aa1a8, 0, 1.0, 0).rotation.x = Math.PI / 2; box(T, st, 0.08, 0.5, 0.05, 0x6c757d, 0, 0.72, 0.14); box(T, st, 0.3, 0.08, 0.05, 0x6c757d, 0, 0.84, 0.14); } });
      const gs = []; for (let i = 0; i < 22; i++) gs.push({ x: rnd(-5.5, 5.5), y: 0.2, z: rnd(-7.5, 7.5), s: rnd(0.5, 1.2) }); K.inst(T, scene, new T.BoxGeometry(0.5, 0.4, 0.12), lam(T, 0x6c757d), gs);
      const moon = new T.Mesh(new T.CircleGeometry(6, 24), new T.MeshBasicMaterial({ color: 0xe9ecef, fog: false })); moon.position.set(-24, 36, -70); scene.add(moon);
      for (let i = 0; i < 14; i++) { const t = box(T, scene, 0.3, 4, 0.3, 0x1b1f24, (i - 7) * 4.5, 2, -12.5 - (i % 3)); t.castShadow = false; }
      scene.add(Object.assign(new T.AmbientLight(0x3b4a66, 0.55)));
      const mn = new T.DirectionalLight(0x8fa8d8, 0.55); mn.position.set(-8, 16, 6); mn.target.position.set(0, 0, 0); mn.castShadow = true; mn.shadow.mapSize.set(1024, 1024); const sc = mn.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 45; mn.shadow.bias = -0.0008; scene.add(mn); scene.add(mn.target);
      ctx.renderer.shadowMap.enabled = true; ctx.renderer.shadowMap.type = T.PCFSoftShadowMap;
      const lamp = new T.PointLight(0xffd8a0, 1.4, 11, 1.4); scene.add(lamp);
      const flash = new T.PointLight(0xffe066, 0, 6, 1.6); scene.add(flash);
      // ---- 自分 ----
      const meCol = partnerColor(T, 0x4c6ef5);
      const pa = athlete(T, scene, { shirt: meCol, pants: 0x212529, band: 0xffffff, sock: 0xffffff, shoe: 0xf8f9fa, noBake: true }); blaster(T, pa.armR.userData.hand, 0xffd43b); bakeTree(T, pa.g); shadowOn(T, pa.g); pa.shadow.visible = false;
      const pBar = hpBar(T, scene, 2.4, 1.1, 0x5fd37a);
      // ---- ゾンビのプール ----
      const SHIRTS = [0x5b4a3a, 0x3d4b5c, 0x6b3a3a, 0x4a5a3a, 0x58506b, 0x6d5d3a];
      const pool = []; for (let i = 0; i < 26; i++) { const a = athlete(T, scene, { shirt: SHIRTS[i % SHIRTS.length], pants: 0x2f3436, skin: 0x94d82d, hair: 0x2b3a1a, sock: 0x6c757d, shoe: 0x343a40, noBake: true }); a.armL.userData.el.rotation.x = -0.3; a.armR.userData.el.rotation.x = -0.3; bakeTree(T, a.g); shadowOn(T, a.g); a.shadow.visible = false; const eye = new T.Mesh(G(T, "zeye", () => new T.BoxGeometry(0.2, 0.05, 0.03)), new T.MeshBasicMaterial({ color: 0xff3b3b })); eye.position.set(0, 0.01, 0.135); a.head.add(eye); a.g.visible = false; const bar = hpBar(T, scene, 0, 0.8, 0xff6b5a); bar.g.visible = false; pool.push({ a, bar, used: false }); }
      const bGeo = new T.SphereGeometry(0.14, 8, 6), bMat = new T.MeshBasicMaterial({ color: 0xffe066 });
      const fl = []; let walkT = 0, shakeT = 0, flashT = 0;
      function hurt(dmg) { if (me.invT > 0 || g.over) return; me.invT = ZB.inv; g.hits++;
        for (const z of g.zs) { if (z.dead) continue; const dd = Math.hypot(z.x - me.x, z.y - me.y); if (dd < 60 && dd > 0.1) { z.x += (z.x - me.x) / dd * ZB.push; z.y += (z.y - me.y) / dd * ZB.push; } }
        me.hp -= dmg; me.hurtT = 0.3; ctx.shake.add(0.35); if (navigator.vibrate) navigator.vibrate(30); FX.SFX.hit && FX.SFX.hit(); floater(ctx, fl, ZX(me.x), 2.2, ZZ(me.y), "-" + dmg, "#ff8a7a"); ctx.fx3.burst(new T.Vector3(ZX(me.x), 1.2, ZZ(me.y)), [0xff6b6b, 0x8b0000], 8, 2, 0.4); if (me.hp <= 0 && !g.over) { g.over = { win: false, t: 0 }; ctx.big("やられた…", 1.5, "#ff8787"); } }
      const blocked = (x, y, r) => g.obs.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r);
      const move = (u, dx, dy, r) => { const nx = clamp(u.x + dx, r, ZW - r), ny = clamp(u.y + dy, r, ZH - r); if (!blocked(nx, u.y, r)) u.x = nx; if (!blocked(u.x, ny, r)) u.y = ny; };
      function spawnZ(el) {
        const rig = pool.find((p) => !p.used); if (!rig) return; rig.used = true; rig.a.g.visible = true; rig.a.g.rotation.set(0, 0, 0); rig.a.g.position.y = 0; rig.bar.g.visible = true; rig.gone = false;
        const side = Math.floor(rnd(0, 4)); const x = side < 2 ? rnd(0, ZW) : side === 2 ? -10 : ZW + 10, y = side === 0 ? -10 : side === 1 ? ZH + 10 : rnd(0, ZH);
        const hp = (el < ZB.calm ? 1 : 2 + Math.floor((el - ZB.calm) / 20)) + (d > 1 ? 1 : 0);
        const sp = (rnd(ZB.spd[0], ZB.spd[1]) + d * ZB.spdDiff + el * ZB.spdRamp) * (el < ZB.calm ? ZB.calmMul : 1);
        g.zs.push({ x, y, hp, max: hp, a: 0, sp, rig, hitT: 0, dead: false, dieT: 0, ph: rnd(0, 6) });
      }
      // ---- 拾えるもの（❤️回復・⚡れんしゃ） ----
      const healGeo = new T.BoxGeometry(0.55, 0.55, 0.55), healMat = new T.MeshLambertMaterial({ color: 0xff4d6d, emissive: 0x7a0f22 }), crossMat = new T.MeshBasicMaterial({ color: 0xffffff });
      const boltGeo = new T.OctahedronGeometry(0.36), boltMat = new T.MeshLambertMaterial({ color: 0xffd43b, emissive: 0x8a6d00 });
      function spawnItem(kind) {
        let x = 0, y = 0; for (let k = 0; k < 20; k++) { x = rnd(40, ZW - 40); y = rnd(60, ZH - 60); if (!blocked(x, y, 18) && Math.hypot(x - me.x, y - me.y) > 70) break; }
        const m = new T.Group();
        if (kind === "heal") { m.add(new T.Mesh(healGeo, healMat)); m.add(new T.Mesh(new T.BoxGeometry(0.4, 0.12, 0.57), crossMat), new T.Mesh(new T.BoxGeometry(0.12, 0.4, 0.57), crossMat)); }
        else m.add(new T.Mesh(boltGeo, boltMat));
        const ring = new T.Mesh(new T.RingGeometry(0.42, 0.55, 24), new T.MeshBasicMaterial({ color: kind === "heal" ? 0xff8fa3 : 0xffe066, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.55; m.add(ring);
        scene.add(m); g.items.push({ kind, x, y, m, t: 0 });
      }
      const camL = new T.Vector3(0, 0, 3); camera.position.set(0, 10, 13); camera.lookAt(0, 0.5, 2);
      function update(dt) {
        g.t += dt;
        if (g.over) { g.over.t += dt; if (g.over.t > 1.2 && !g.done) { g.done = true; ctx.end({ win: g.over.win, title: g.over.win ? "ビクトリー！" : "やられた…", text: "生きのこった時間 " + Math.min(60, g.el).toFixed(1) + "秒 ／ たおした数 " + g.kills, metric: { v: g.kills, unit: "体" }, delay: 300 }); } }
        else g.el += dt;
        const alive = !g.over;
        let mx = inp.x(), my = -inp.y(); const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
        me.moving = alive && ml > 0.05; if (alive) move(me, mx * 150 * dt, my * 150 * dt, 13);
        if (me.moving) me.a = Math.atan2(my, mx);
        me.hurtT = Math.max(0, me.hurtT - dt); me.invT = Math.max(0, me.invT - dt); g.rapidT = Math.max(0, g.rapidT - dt); g.cd -= dt;
        let near = null, nd = 1e9; for (const z of g.zs) { if (z.dead) continue; const dd = Math.hypot(z.x - me.x, z.y - me.y); if (dd < nd) { nd = dd; near = z; } }
        if (alive && inp.held.a && g.cd <= 0) {
          const a = near && nd < 320 ? Math.atan2(near.y - me.y, near.x - me.x) : me.a; me.a = a; g.cd = g.rapidT > 0 ? ZB.rapid : ZB.fire;
          const m = new T.Mesh(bGeo, bMat); m.scale.set(1, 1, 2.4); scene.add(m); g.buls.push({ x: me.x + Math.cos(a) * 16, y: me.y + Math.sin(a) * 16, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340, life: 1.2, m });
          S.shoot && S.shoot(); flashT = 0.08; ctx.fx3.burst(new T.Vector3(ZX(me.x + Math.cos(a) * 22), 1.25, ZZ(me.y + Math.sin(a) * 22)), [0xffe066, 0xffffff], 4, 1.4, 0.2);
        }
        // ゾンビ
        if (alive) {
          g.spawnT -= dt; if (g.spawnT <= 0) { g.spawnT = Math.max(ZB.spawnMin, ZB.spawnBase - g.el * ZB.spawnSlope); if (g.zs.filter((z) => !z.dead).length < ZB.cap) spawnZ(g.el); }
          const wv = g.el < 20 ? 1 : g.el < 40 ? 2 : 3; if (wv !== g.wave) { g.wave = wv; ctx.big(wv === 2 ? "ゾンビがふえてきた！" : "さいごの20秒！", 1.4, "#ffd43b"); }
          // 拾えるもの
          g.healT -= dt; if (g.healT <= 0) { g.healT = ZB.healEvery; if (g.items.filter((i) => i.kind === "heal").length < ZB.healMax) spawnItem("heal"); }
          g.boltT -= dt; if (g.boltT <= 0) { g.boltT = ZB.boltEvery; if (!g.items.some((i) => i.kind === "bolt")) spawnItem("bolt"); }
          g.items = g.items.filter((it) => {
            if (Math.hypot(it.x - me.x, it.y - me.y) > 24) return true;
            scene.remove(it.m); FX.SFX.star && FX.SFX.star();
            if (it.kind === "heal") { const before = me.hp; me.hp = Math.min(me.max, me.hp + ZB.heal); floater(ctx, fl, ZX(me.x), 2.4, ZZ(me.y), "+" + Math.round(me.hp - before), "#69db7c"); ctx.fx3.burst(new T.Vector3(ZX(me.x), 1.2, ZZ(me.y)), [0x69db7c, 0xffffff], 10, 1.6, 0.4); }
            else { g.rapidT = ZB.rapidT; ctx.big("⚡ れんしゃ！", 0.9, "#ffe066"); }
            return false;
          });
          for (const z of g.zs) { if (z.dead) continue; const a = Math.atan2(me.y - z.y, me.x - z.x); z.a = a; z.x += Math.cos(a) * z.sp * dt; z.y += Math.sin(a) * z.sp * dt; if (Math.hypot(z.x - me.x, z.y - me.y) < 22) { z.hitT -= dt; if (z.hitT <= 0) { z.hitT = 0.7; hurt(ZB.dmg); } } }
          if (g.el >= 60 && !g.over) { g.over = { win: true, t: 0 }; FX.SFX.cheer && FX.SFX.cheer(); ctx.big("生きのこった！", 1.6, "#ffe066"); }
        }
        // 弾
        g.buls.forEach((b) => { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; if (blocked(b.x, b.y, 2)) b.life = 0; for (const z of g.zs) { if (z.dead || b.life <= 0) continue; if (Math.hypot(b.x - z.x, b.y - z.y) < 15) { b.life = 0; z.hp--; ctx.fx3.burst(new T.Vector3(ZX(z.x), 1.2, ZZ(z.y)), [0x94d82d, 0x5c940d], 6, 1.8, 0.35); if (z.hp <= 0) { z.dead = true; z.dieT = 0; g.kills++; S.pop && S.pop(); floater(ctx, fl, ZX(z.x), 2.2, ZZ(z.y), "+1", "#ffe066"); } } } });
        g.buls = g.buls.filter((b) => { const k = b.life > 0 && b.x > -30 && b.x < ZW + 30 && b.y > -30 && b.y < ZH + 30; if (!k) scene.remove(b.m); return k; });
      }
      return {
        ZB, dbg: () => ({ items: g.items.map((i) => i.kind), rapid: g.rapidT, inv: me.invT, hits: g.hits, wave: g.wave, max: me.max, t: g.t, el: g.el, kills: g.kills, hp: me.hp, zombies: g.zs.filter((z) => !z.dead).length, buls: g.buls.length, over: !!g.over, done: g.done, me }),
        state: g, me,
        step(dt, t) {
          if (ctx.st.go && !g.done) update(dt);
          walkT += dt;
          pa.g.position.set(ZX(me.x), 0, ZZ(me.y)); pa.g.rotation.y = Math.atan2(Math.cos(me.a), Math.sin(me.a)); if (g.over && !g.over.win) { pa.g.rotation.x = lerp(pa.g.rotation.x, -1.45, dt * 5); pa.g.position.y = 0.2; }
          runPose(pa, walkT * 12, me.moving ? 1 : 0); if (!(g.over && !g.over.win)) { pa.armR.rotation.set(-1.45, 0, 0.1); pa.armR.userData.el.rotation.x = -0.15; }
          pBar.g.position.set(ZX(me.x), 2.2, ZZ(me.y)); pBar.g.quaternion.copy(camera.quaternion); pBar.set(me.hp / me.max);
          lamp.position.set(ZX(me.x), 3.2, ZZ(me.y) + 0.5); flashT = Math.max(0, flashT - dt); flash.intensity = flashT > 0 ? 2.2 : 0; flash.position.set(ZX(me.x) + Math.sin(pa.g.rotation.y) * 0.9, 1.3, ZZ(me.y) + Math.cos(pa.g.rotation.y) * 0.9);
          for (const z of g.zs) {
            const a = z.rig.a, x = ZX(z.x), zz = ZZ(z.y); a.g.position.x = x; a.g.position.z = zz;
            if (z.dead) { z.dieT += dt; a.g.rotation.x = lerp(a.g.rotation.x, -Math.PI / 2, Math.min(1, dt * 9)); a.g.position.y = Math.min(0.25, z.dieT * 1.2); z.rig.bar.g.visible = false; if (z.dieT > 0.7) { a.g.visible = false; z.rig.used = false; z.gone = true; } continue; }
            a.g.rotation.y = Math.atan2(Math.cos(z.a), Math.sin(z.a)); a.g.rotation.x = 0.12; runPose(a, walkT * 5 + z.ph, 0.55); a.armL.rotation.set(-1.45 + Math.sin(walkT * 4 + z.ph) * 0.12, 0, -0.08); a.armR.rotation.set(-1.45 - Math.sin(walkT * 4 + z.ph) * 0.12, 0, 0.08); a.torso.rotation.z = Math.sin(walkT * 3 + z.ph) * 0.1;
            z.rig.bar.g.position.set(x, 2.15, zz); z.rig.bar.g.quaternion.copy(camera.quaternion); z.rig.bar.set(z.hp / z.max);
          }
          g.zs = g.zs.filter((z) => !z.gone);
          g.buls.forEach((b) => { b.m.position.set(ZX(b.x), 1.2, ZZ(b.y)); b.m.rotation.y = Math.atan2(b.vx, b.vy); });
          for (const it of g.items) { it.t += dt; it.m.position.set(ZX(it.x), 0.75 + Math.sin(it.t * 3) * 0.12, ZZ(it.y)); it.m.rotation.y = it.t * 1.8; }
          pa.g.visible = !(me.invT > 0 && Math.floor(me.invT * 12) % 2 === 1);
          stepFloaters(ctx, fl, dt);
          const tx = ZX(me.x) * 0.85, tz = ZZ(me.y) - 1.2; camL.x = lerp(camL.x, tx, Math.min(1, dt * 4)); camL.z = lerp(camL.z, tz, Math.min(1, dt * 4));
          camera.position.set(camL.x * 0.9, 12.5, camL.z + 11.5); camera.lookAt(camL.x, 0.4, camL.z - 0.8);
          const left = Math.max(0, 60 - g.el);
          ctx.hud({ big: "⏱ " + left.toFixed(0) + "秒", sub: "❤️ " + Math.max(0, Math.ceil(me.hp)) + "/" + me.max, sub2: "🧟 たおした数 " + g.kills + (g.rapidT > 0 ? "　⚡れんしゃ " + g.rapidT.toFixed(0) + "秒" : ""), gauge: me.hp / me.max });
        }
      };
    }
  });

  // ---- 登録 ----
  if (GFG && GFG.openArena) { const prev = GFG.openArena; GFG.openArena = function (diff) { if (GFG.stop) GFG.stop(); return HM3D.start(arenaDef, diff || "normal", prev); }; }
  const prevZ = (window.GCGames && GCGames.open && GCGames.open.zombie) || null;
  HM3D.register(Object.assign({}, zombieDef));
  window.HM3DBattle = { arenaDef, zombieDef, prevZ };
})();
