/* ほしの学園 — カート v1.13.0：Polytrack ふうのタイムアタック（オリジナル）。
   前・ブレーキ/バック・左・右だけ。ドリフトもアイテムもなし。高低差・ジャンプ台・バンク付きカーブのあるコースを、正確に速く走る。
   ベストタイム／ラップタイム／ゴースト（ライバルと自己ベスト）／リスタート（R）。物理は3Dなしでも動く（テスト用に HMKart に出す） */
(function () {
  "use strict";
  const H = window.HMGames, RK = window.HMRace3d;
  if (!H || !RK) return;
  const prevKart = (window.GCGames && GCGames.open && GCGames.open.kart) || null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const G = 9.81, WB = 1.9, ENG = 14.5, VMAX = 38, BRK = 30, REV = 7, REVMAX = 8, ENGB = 2.2, AGRIP = 21, GRIPK = 11;
  const HW = 5.6, SHO = 3.6; // 道はば（半分）／かたの はば（その外がかべ）
  const DT = 1 / 120;
  const DIFFS = ["easy", "normal", "hard", "ultra"], PACE = { easy: 0.8, normal: 0.88, hard: 0.95, ultra: 1.0 };

  // ===== コース =====
  const CP = [[0, -50], [0, 60], [0, 160], [28, 222], [85, 257], [155, 270], [218, 247], [258, 196], [268, 125], [255, 60], [222, 5], [180, -40], [135, -62], [92, -58], [55, -100], [15, -165], [-45, -170], [-75, -125], [-45, -80]];
  // 高さ（コース全体を0〜1にしたときの位置 → メートル）
  const ELEV = [[0, 0], [0.07, 0.4], [0.14, 2.6], [0.24, 6.5], [0.34, 8.6], [0.45, 5.2], [0.55, 1.6], [0.62, 0], [0.68, 3.6], [0.74, 3.4], [0.8, -0.8], [0.88, 0], [1, 0]];
  const JUMPS = [{ f: 0.125, h: 1.7, drop: 1.7 }, { f: 0.52, h: 1.3, drop: 1.3 }]; // ジャンプ台（登り12m→とつぜん下がる）
  const RISE = 12, DROPL = 3.5, RELAX = 38;
  let TRK = null;
  function buildTrack() {
    if (TRK) return TRK;
    const n = CP.length, M = 6000, dense = [];
    const cr = (t) => { const u = ((t % 1) + 1) % 1 * n, i = Math.floor(u), f = u - i, g = (k) => CP[((i + k) % n + n) % n]; const a = g(-1), b = g(0), c = g(1), d = g(2), f2 = f * f, f3 = f2 * f; return [0, 1].map((k) => 0.5 * (2 * b[k] + (-a[k] + c[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * f3)); };
    for (let i = 0; i < M; i++) dense.push(cr(i / M));
    const cum = [0]; for (let i = 0; i < M; i++) { const a = dense[i], b = dense[(i + 1) % M]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = cum[M], N = Math.round(L), step = L / N;
    const x = new Float32Array(N), z = new Float32Array(N); let j = 0;
    // スタート位置：まっすぐな所（x=0, z=20 あたり）。so[k] はコースを設計したときの道のり（高さ・ジャンプ台の位置に使う）
    let jn = 0, bdn = 1e18; for (let i = 0; i < M; i++) { const dd = Math.hypot(dense[i][0] - 0, dense[i][1] - 20); if (dd < bdn) { bdn = dd; jn = i; } }
    const s0 = cum[jn], so = new Float32Array(N);
    for (let k = 0; k < N; k++) { const s = (s0 + k * step) % L; so[k] = s; if (k === 0 || s < cum[j]) j = 0; while (j < M - 1 && cum[j + 1] < s) j++; const f = (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1), a = dense[j], b = dense[(j + 1) % M]; x[k] = a[0] + (b[0] - a[0]) * f; z[k] = a[1] + (b[1] - a[1]) * f; }
    const W = (k) => ((k % N) + N) % N;
    const tx = new Float32Array(N), tz = new Float32Array(N), hd = new Float32Array(N);
    for (let k = 0; k < N; k++) { const a = W(k - 1), b = W(k + 1); let dx = x[b] - x[a], dz = z[b] - z[a]; const l = Math.hypot(dx, dz) || 1; tx[k] = dx / l; tz[k] = dz / l; hd[k] = Math.atan2(tx[k], tz[k]); }
    const wrapA = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
    const kap0 = new Float32Array(N); for (let k = 0; k < N; k++) kap0[k] = -wrapA(hd[W(k + 2)] - hd[W(k - 2)]) / (4 * step); // 右カーブが正
    const smooth = (arr, r) => { const o = new Float32Array(N); for (let k = 0; k < N; k++) { let s = 0; for (let q = -r; q <= r; q++) s += arr[W(k + q)]; o[k] = s / (2 * r + 1); } return o; };
    const kap = smooth(kap0, 5);
    const sm = (t) => t * t * (3 - 2 * t);
    const elev = (f) => { for (let i = 0; i < ELEV.length - 1; i++) { const a = ELEV[i], b = ELEV[i + 1]; if (f >= a[0] && f <= b[0]) return a[1] + (b[1] - a[1]) * sm((f - a[0]) / (b[0] - a[0])); } return 0; };
    const y = new Float32Array(N), jumpSeg = [];
    JUMPS.forEach((jp) => jumpSeg.push({ s0: jp.f * L, h: jp.h, drop: jp.drop }));
    for (let k = 0; k < N; k++) {
      const s = so[k]; let yy = elev(s / L);
      for (const jp of jumpSeg) {
        const d = s - jp.s0;
        if (d >= -RISE && d < 0) yy += jp.h * (d + RISE) / RISE;
        else if (d >= 0 && d < DROPL) yy += jp.h - (jp.h + jp.drop) * sm(d / DROPL);
        else if (d >= DROPL && d < DROPL + RELAX) yy += -jp.drop * (1 - sm((d - DROPL) / RELAX));
      }
      y[k] = yy;
    }
    const tanb = smooth(Float32Array.from(kap, (v) => -clamp(v * 20, -0.12, 0.12)), 10); // 右カーブは左（外がわ）を高く
    const rx = new Float32Array(N), rz = new Float32Array(N); for (let k = 0; k < N; k++) { rx[k] = -tz[k]; rz[k] = tx[k]; }
    TRK = { N, L, step, so, x, z, y, tx, tz, rx, rz, tanb, kap, HW, WALL: HW + SHO, jumps: jumpSeg, startYaw: hd[0] };
    return TRK;
  }

  // 床の高さ・コースでの位置（hint の近くだけ探す）
  const SF = { i: 0, d: 0, y: 0, slope: 0, k: 0 };
  function surf(TR, px, pz, hint, full) {
    const N = TR.N, x = TR.x, z = TR.z; let b = 0, bd = 1e18;
    const R = full ? N : 16, h0 = Math.round(hint);
    for (let q = full ? 0 : -R; q <= (full ? N - 1 : R); q++) { const k = full ? q : ((h0 + q) % N + N) % N, dx = px - x[k], dz = pz - z[k], dd = dx * dx + dz * dz; if (dd < bd) { bd = dd; b = k; } }
    const along = ((px - x[b]) * TR.tx[b] + (pz - z[b]) * TR.tz[b]) / TR.step;
    let fi = b + clamp(along, -1.5, 1.5), i0 = Math.floor(fi), fr = fi - i0; i0 = ((i0 % N) + N) % N; const i1 = (i0 + 1) % N;
    const y0 = TR.y[i0], y1 = TR.y[i1], tb = TR.tanb[i0] + (TR.tanb[i1] - TR.tanb[i0]) * fr;
    const d = (px - (x[i0] + (x[i1] - x[i0]) * fr)) * TR.rx[i0] + (pz - (z[i0] + (z[i1] - z[i0]) * fr)) * TR.rz[i0];
    SF.i = ((fi % N) + N) % N; SF.k = i0; SF.d = d; SF.y = y0 + (y1 - y0) * fr + d * tb; SF.slope = (y1 - y0) / TR.step;
    return SF;
  }
  function newCar(TR) {
    const c = { x: TR.x[0], z: TR.z[0], y: TR.y[0], yaw: TR.startYaw, vx: 0, vz: 0, vy: 0, steer: 0, gr: true, idx: 0, prog: 0, d: 0, gy: TR.y[0], slope: 0, hs: 0, susp: 0, pitch: 0, roll: 0, ev: { land: 0, wall: 0 }, air: 0, lat: 0, ax: 0 };
    surf(TR, c.x, c.z, 0, true); c.y = c.gy = SF.y; c.idx = SF.i; return c;
  }
  // 1ステップ（dt はごく小さく）。inp: {up, down, left, right} か st（-1〜1）
  function stepCar(c, inp, dt, TR) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), rx = -fz, rz = fx;
    let vf = c.vx * fx + c.vz * fz, vl = c.vx * rx + c.vz * rz;
    const want = inp.st != null ? inp.st : (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const rate = want === 0 ? 9 : (want * c.steer < 0 ? 13 : 6.5);
    c.steer += clamp(want - c.steer, -rate * dt, rate * dt);
    const spd = Math.abs(vf), off = Math.abs(c.d) > TR.HW + 0.45;
    c.sa = c.steer * (0.6 / (1 + (spd / 13) * (spd / 13)) + 0.075);
    const vf0 = vf;
    if (c.gr) {
      let yr = vf * Math.tan(c.sa) / WB; const yrMax = AGRIP * 1.15 / Math.max(spd, 5); yr = clamp(yr, -yrMax, yrMax);
      c.yaw -= yr * dt;
      let a = 0;
      if (inp.up) a += vf >= -0.3 ? ENG * (1 - clamp(vf / VMAX, 0, 1)) : BRK;
      if (inp.down) a -= vf > 0.6 ? BRK : REV * (1 - clamp(-vf / REVMAX, 0, 1));
      if (!inp.up && !inp.down) a -= Math.sign(vf) * Math.min(ENGB, Math.abs(vf) / dt);
      a -= 0.0006 * vf * Math.abs(vf);
      a -= G * c.hs / Math.sqrt(1 + c.hs * c.hs);
      if (off) a -= Math.sign(vf) * (5 + 0.035 * vf * vf);
      vf += a * dt;
      const aG = AGRIP * (off ? 0.55 : 1);
      vl += clamp(-vl * GRIPK, -aG, aG) * dt;
      vf -= Math.sign(vf) * Math.min(Math.abs(vf), Math.abs(vl) * 0.5 * dt);
    } else {
      c.yaw -= c.steer * 0.35 * dt; // 空中ではほとんど曲がれない
    }
    c.ax = (vf - vf0) / dt;
    c.lat = vl;
    c.vx = fx * vf + rx * vl; c.vz = fz * vf + rz * vl;
    c.x += c.vx * dt; c.z += c.vz * dt;
    let s = surf(TR, c.x, c.z, c.idx);
    // かべ（コースのはしにある）
    if (Math.abs(s.d) > TR.WALL - 0.7) {
      const sg = Math.sign(s.d), over = Math.abs(s.d) - (TR.WALL - 0.7), k = s.k;
      c.x -= TR.rx[k] * sg * over; c.z -= TR.rz[k] * sg * over;
      const vn = (c.vx * TR.rx[k] + c.vz * TR.rz[k]) * sg;
      if (vn > 0) { c.vx -= 1.3 * vn * TR.rx[k] * sg; c.vz -= 1.3 * vn * TR.rz[k] * sg; c.vx *= 0.985; c.vz *= 0.985; c.ev.wall = Math.max(c.ev.wall, vn); }
      s = surf(TR, c.x, c.z, c.idx);
    }
    const oldGy = c.gy; c.vy -= G * dt; const ny = c.y + c.vy * dt;
    if (ny <= s.y + 0.02) {
      const vg = clamp((s.y - oldGy) / dt, -30, 30);
      if (!c.gr) { c.ev.land = Math.max(c.ev.land, vg - c.vy); c.air = 0; }
      c.y = s.y; c.vy = vg; c.gr = true;
    } else { c.y = ny; c.gr = false; c.air += dt; }
    c.gy = s.y; c.d = s.d; c.slope = s.slope; c.hs = s.slope * (Math.sin(c.yaw) * TR.tx[s.k] + Math.cos(c.yaw) * TR.tz[s.k]);
    let dI = s.i - c.idx; if (dI < -TR.N / 2) dI += TR.N; else if (dI > TR.N / 2) dI -= TR.N;
    c.prog += dI; c.idx = s.i;
    return c;
  }

  // ライバル（ゴースト）用：同じ物理で走る自動運転
  function speedProfile(TR) {
    const N = TR.N, v = new Float32Array(N);
    for (let k = 0; k < N; k++) { let kk = 0; for (let q = -3; q <= 3; q++) kk = Math.max(kk, Math.abs(TR.kap[(k + q + N) % N])); v[k] = Math.min(VMAX * 0.96, Math.sqrt(13 / Math.max(kk, 1e-4))); }
    for (let pass = 0; pass < 2; pass++) for (let k = N - 1; k >= 0; k--) { const nx = v[(k + 1) % N]; v[k] = Math.min(v[k], Math.sqrt(nx * nx + 2 * 17 * TR.step)); }
    return v;
  }
  function botInput(c, TR, prof, pace) {
    const vf = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw);
    const look = 7 + Math.abs(vf) * 0.4, tk = Math.round(c.idx + look / TR.step) % TR.N;
    const ex = TR.x[tk] - c.x, ez = TR.z[tk] - c.z; let e = Math.atan2(ex, ez) - c.yaw; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
    const st = c.gr ? clamp(-e * 2.2, -1, 1) : 0;
    let vt = 1e9; const ahead = Math.round((Math.abs(vf) * 0.9 + 6) / TR.step); for (let q = 0; q <= ahead; q += 4) vt = Math.min(vt, prof[(Math.round(c.idx) + q) % TR.N]);
    vt *= pace;
    return { up: vf < vt, down: vf > vt * 1.04 + 1, st };
  }
  function simRival(TR, laps, pace) {
    const prof = speedProfile(TR), c = newCar(TR), out = [], goal = laps * TR.N; let t = 0, k = 0;
    while (c.prog < goal && t < 420) { stepCar(c, botInput(c, TR, prof, pace), DT, TR); t += DT; if (k++ % 12 === 0) out.push([c.x, c.y, c.z, c.yaw, c.prog]); c.ev.land = c.ev.wall = 0; }
    out.push([c.x, c.y, c.z, c.yaw, c.prog]);
    return { s: out, dt: DT * 12, time: c.prog >= goal ? t : 999 };
  }
  // ゴースト（[x,y,z,yaw,prog] を 0.1 秒ごと）。time(prog) = そこまでにかかった秒
  function ghostTimeAt(gh, prog) {
    const a = gh.s; let lo = 0, hi = a.length - 1; if (prog <= a[0][4]) return 0; if (prog >= a[hi][4]) return (hi) * gh.dt;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m][4] <= prog) lo = m; else hi = m; }
    const f = (prog - a[lo][4]) / ((a[hi][4] - a[lo][4]) || 1); return (lo + f) * gh.dt;
  }
  function ghostPose(gh, t, out) {
    const a = gh.s, f = t / gh.dt, i = Math.min(a.length - 1, Math.max(0, Math.floor(f))), j = Math.min(a.length - 1, i + 1), r = f - i;
    for (let q = 0; q < 3; q++) out[q] = a[i][q] + (a[j][q] - a[i][q]) * r;
    let dy = a[j][3] - a[i][3]; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; out[3] = a[i][3] + dy * r; return out;
  }
  const LSK = (d, l) => "hoshigakuen:kart2:" + d + ":" + l;
  const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const fmt = (t) => { if (t == null || !isFinite(t)) return "–"; const m = Math.floor(t / 60), s = t - m * 60; return m + ":" + (s < 10 ? "0" : "") + s.toFixed(2); };

  window.HMKart = { buildTrack, surf, newCar, stepCar, speedProfile, botInput, simRival, ghostTimeAt, VMAX, DT, fmt, CONST: { HW, AGRIP, G } };

  // ===== 画面 =====
  function boot(T, body, opts, diff) {
    const FX = window.HMFx, GF = window.GF, TR = buildTrack();
    const laps = RK.clampLaps(opts.laps != null ? opts.laps : RK.pendingLaps);
    const st = { dead: false, unbind: [], body, t: 0, go: false, done: false, laps, id: "kart", diff };
    window.__KART = st; window.__R3D = st;
    body.className = (body.className || "") + " r3d-body";
    body.innerHTML = '<div class="r3d kg">' +
      '<canvas class="r3d-gl"></canvas><canvas class="r3d-fx"></canvas>' +
      '<div class="kg-hud"><div class="kg-lap">LAP 1/' + laps + '</div><div class="kg-time">0:00.00</div><div class="kg-best"></div><div class="kg-delta"></div></div>' +
      '<div class="kg-right"><div class="kg-spd"><b>0</b><small>km/h</small></div><canvas class="kg-map" width="120" height="120"></canvas><button type="button" class="kg-restart" data-kbd="R" aria-label="リスタート">↺ リスタート</button></div>' +
      '<div class="r3d-cheer" hidden></div><div class="r3d-cd"></div>' +
      '<div class="r3d-pad"><div class="r3d-col left"><div class="g3-cross">' +
      '<button type="button" class="r3d-btn arrow up" data-hold="up" aria-label="アクセル">▲</button>' +
      '<button type="button" class="r3d-btn arrow left" data-hold="left" aria-label="左">◀</button>' +
      '<button type="button" class="r3d-btn arrow down" data-hold="down" aria-label="ブレーキ">▼</button>' +
      '<button type="button" class="r3d-btn arrow right" data-hold="right" aria-label="右">▶</button></div></div></div></div>';
    const glcv = body.querySelector(".r3d-gl"), fxcv = body.querySelector(".r3d-fx"), mapcv = body.querySelector(".kg-map");
    const $ = (s) => body.querySelector(s);
    const hudLap = $(".kg-lap"), hudTime = $(".kg-time"), hudBest = $(".kg-best"), hudDelta = $(".kg-delta"), hudSpd = $(".kg-spd b"), cd = $(".r3d-cd"), cheer = $(".r3d-cheer");
    const overlay = new FX.Overlay(fxcv), shake = new FX.Shake(); st.engine = new FX.Engine(); st.overlay = overlay; st.shake = shake;
    const scene = new T.Scene(); const fogC = 0xcfe3f5;
    scene.fog = new T.Fog(fogC, 90, 430);
    const camera = new T.PerspectiveCamera(62, 1, 0.1, 900); st.camera = camera;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.6), renderer;
    try { renderer = new T.WebGLRenderer({ canvas: glcv, antialias: dpr < 1.4, alpha: false, powerPreference: "high-performance" }); }
    catch (e) { console.error(e); if (prevKart) prevKart(diff); return st; }
    if (T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace; st.renderer = renderer;
    scene.add(new T.HemisphereLight(0xeaf3ff, 0x4d6b4a, 1.05)); const sun = new T.DirectionalLight(0xfff1d6, 0.9); sun.position.set(60, 90, 30); scene.add(sun);

    // 空（上は青・地平線はうすい色）
    { const sg = new T.SphereGeometry(800, 16, 12), cols = []; const pos = sg.attributes.position;
      for (let i = 0; i < pos.count; i++) { const h = clamp(pos.getY(i) / 800, -0.2, 1); const a = new T.Color(0xcfe3f5), b = new T.Color(0x4f8fe0); const c = a.lerp(b, Math.pow(Math.max(h, 0), 0.6)); cols.push(c.r, c.g, c.b); }
      sg.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
      const sky = new T.Mesh(sg, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); scene.add(sky); st.sky = sky; }
    // 地面
    const ground = new T.Mesh(new T.PlaneGeometry(4000, 4000), new T.MeshLambertMaterial({ color: 0x4f9560 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -9; scene.add(ground);

    // 道（横にいくつかの帯：かた・縁石・白線・アスファルト・中央線）
    const N = TR.N, OFF = [-(HW + SHO), -(HW + 0.45), -HW, -(HW - 0.35), -0.15, 0.15, HW - 0.35, HW, HW + 0.45, HW + SHO];
    const SEG = OFF.length - 1;
    const pos = [], col = [], idx = [];
    const C = (hex) => { const c = new T.Color(hex); return [c.r, c.g, c.b]; };
    const jr = TR.jumps.map((j) => [j.s0 - RISE, j.s0]);
    const segColor = (sg, k) => {
      const s = k * TR.step, so = TR.so[k], blk = Math.floor(s / 3) % 2;
      if (sg === 0 || sg === 8) return C(Math.floor(s / 10) % 2 ? 0x5aaa6a : 0x4f9b60);
      if (sg === 1 || sg === 7) return C(blk ? 0xe03131 : 0xf8f9fa);
      if (sg === 2 || sg === 6) return C(0xf1f3f5);
      const ramp = jr.some((r) => so >= r[0] && so <= r[1]);
      if (ramp) return C(Math.floor(so / 1.5) % 2 ? 0xffd43b : 0x2a2d36);
      if (sg === 4) return C(Math.floor(s / 6) % 2 ? 0xf1f3f5 : 0x3a3e49);
      return C(Math.floor(s / 24) % 2 ? 0x3a3e49 : 0x353945);
    };
    for (let k = 0; k <= N; k++) {
      const kk = k % N;
      for (let sg = 0; sg < SEG; sg++) for (let e = 0; e < 2; e++) {
        const o = OFF[sg + e], px = TR.x[kk] + TR.rx[kk] * o, pz = TR.z[kk] + TR.rz[kk] * o, py = TR.y[kk] + o * TR.tanb[kk] + (sg === 0 || sg === 8 ? 0 : 0.01);
        pos.push(px, py, pz); col.push(...segColor(sg, kk));
      }
    }
    const rowV = SEG * 2;
    for (let k = 0; k < N; k++) for (let sg = 0; sg < SEG; sg++) { const a = k * rowV + sg * 2, b = a + 1, c2 = (k + 1) * rowV + sg * 2, d = c2 + 1; idx.push(a, c2, b, b, c2, d); }
    const rg = new T.BufferGeometry(); rg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); rg.setAttribute("color", new T.Float32BufferAttribute(col, 3)); rg.setIndex(idx); rg.computeVertexNormals();
    scene.add(new T.Mesh(rg, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
    // どて（道の下から地面まで）とかべ
    function strip(sideSign) {
      const p = [], cl = [], ix = [];
      for (let k = 0; k <= N; k++) {
        const kk = k % N, o = sideSign * (HW + SHO), y0 = TR.y[kk] + o * TR.tanb[kk], bx = TR.x[kk] + TR.rx[kk] * o, bz = TR.z[kk] + TR.rz[kk] * o;
        // どて：はし → 下へ
        p.push(bx, y0, bz, bx + TR.rx[kk] * sideSign * 10, -9, bz + TR.rz[kk] * sideSign * 10); const g1 = C(0x3f7d4f); cl.push(...g1, ...g1);
        // かべ：下 → 上
        p.push(bx, y0, bz, bx, y0 + 0.95, bz); const wc = C(Math.floor(k * TR.step / 6) % 2 ? 0x4dabf7 : 0xf1f3f5); cl.push(...wc, ...wc);
      }
      for (let k = 0; k < N; k++) { const a = k * 4, b = (k + 1) * 4; ix.push(a, b, a + 1, a + 1, b, b + 1, a + 2, b + 2, a + 3, a + 3, b + 2, b + 3); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("color", new T.Float32BufferAttribute(cl, 3)); g.setIndex(ix); g.computeVertexNormals();
      return new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    }
    scene.add(strip(-1)); scene.add(strip(1));

    // 木・遠くの山・スタートゲート・ジャンプ台の看板
    { const trees = [], rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
      for (let k = 0; k < N; k += 7) for (const sg of [-1, 1]) { if (rnd() < 0.35) continue; const o = sg * (HW + SHO + 6 + rnd() * 26), px = TR.x[k] + TR.rx[k] * o, pz = TR.z[k] + TR.rz[k] * o; let near = 1e9; for (let q = 0; q < N; q += 4) near = Math.min(near, Math.hypot(px - TR.x[q], pz - TR.z[q])); if (near < HW + SHO + 5) continue; trees.push([px, TR.y[k] - 1.2, pz, 0.8 + rnd() * 0.9]); }
      const nT = trees.length, cone = new T.InstancedMesh(new T.ConeGeometry(1.5, 4.2, 7), new T.MeshLambertMaterial({ color: 0x2f8a4a }), nT), trunk = new T.InstancedMesh(new T.CylinderGeometry(0.22, 0.28, 1.4, 5), new T.MeshLambertMaterial({ color: 0x6b4a2b }), nT), dm = new T.Object3D();
      trees.forEach((t, i) => { dm.position.set(t[0], t[1] + 0.7 * t[3] + 0.7, t[2]); dm.scale.setScalar(t[3]); dm.updateMatrix(); trunk.setMatrixAt(i, dm.matrix); dm.position.y = t[1] + 3.1 * t[3]; dm.updateMatrix(); cone.setMatrixAt(i, dm.matrix); });
      scene.add(cone); scene.add(trunk);
      const hm = new T.MeshLambertMaterial({ color: 0x6f9f86, fog: true });
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, r = 520 + rnd() * 80, m = new T.Mesh(new T.ConeGeometry(70 + rnd() * 70, 90 + rnd() * 90, 6), hm); m.position.set(120 + Math.sin(a) * r, 20, 40 + Math.cos(a) * r); scene.add(m); }
    }
    const tex = (w, h, fn) => RK.kit.canvasTex(T, w, h, fn);
    { // スタートゲート
      const k0 = 24, gx = TR.x[k0], gz = TR.z[k0], gy = TR.y[k0], yaw = Math.atan2(TR.tx[k0], TR.tz[k0]);
      const g = new T.Group(); g.position.set(gx, gy, gz); g.rotation.y = yaw;
      const postM = new T.MeshLambertMaterial({ color: 0x2b2155 });
      [-1, 1].forEach((s) => { const p = new T.Mesh(new T.BoxGeometry(0.5, 6.2, 0.5), postM); p.position.set(s * (HW + 0.9), 3.1, 0); g.add(p); });
      const ban = new T.Mesh(new T.PlaneGeometry(HW * 2 + 1.6, 1.5), new T.MeshBasicMaterial({ map: tex(512, 96, (c, w, h) => { c.fillStyle = "#2b2155"; c.fillRect(0, 0, w, h); c.fillStyle = "#ffe066"; c.font = "900 54px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("START / GOAL", w / 2, h / 2 + 3); }) }));
      ban.position.set(0, 5.6, 0); ban.rotation.y = Math.PI; g.add(ban); const ban2 = ban.clone(); ban2.rotation.y = 0; g.add(ban2);
      const chk = new T.Mesh(new T.PlaneGeometry(HW * 2, 1.8), new T.MeshBasicMaterial({ map: tex(256, 32, (c, w, h) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (x + y) % 2 ? "#f8f9fa" : "#1a1b1e"; c.fillRect(x * 16, y * 16, 16, 16); } }) }));
      chk.rotation.x = -Math.PI / 2; chk.position.set(0, 0.04, 0); g.add(chk); scene.add(g);
      TR.jumps.forEach((j) => { // 看板（JUMP!）
        let k = 0; { let bd = 1e9; for (let q = 0; q < N; q++) { const dd = Math.abs(TR.so[q] - (j.s0 - RISE - 26)); if (dd < bd) { bd = dd; k = q; } } } const s = new T.Mesh(new T.PlaneGeometry(4, 1.5), new T.MeshBasicMaterial({ map: tex(256, 96, (c, w, h) => { c.fillStyle = "#ffd43b"; c.fillRect(0, 0, w, h); c.fillStyle = "#2a2d36"; c.font = "900 56px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("JUMP!", w / 2, h / 2 + 3); }), side: T.DoubleSide }));
        s.position.set(TR.x[k] + TR.rx[k] * (HW + 1.6), TR.y[k] + 2.1, TR.z[k] + TR.rz[k] * (HW + 1.6)); s.rotation.y = Math.atan2(TR.tx[k], TR.tz[k]) + Math.PI; scene.add(s);
        const post = new T.Mesh(new T.BoxGeometry(0.2, 2.2, 0.2), postM); post.position.set(s.position.x, TR.y[k] + 1.1, s.position.z); scene.add(post);
      });
    }
    // 車・ゴースト
    const ghostMats = [];
    const mkLabel = (txt, col) => { const cv = document.createElement("canvas"); cv.width = 256; cv.height = 80; const c = cv.getContext("2d"); c.fillStyle = "rgba(10,14,30,.78)"; c.beginPath(); c.roundRect ? c.roundRect(6, 6, 244, 68, 18) : c.rect(6, 6, 244, 68); c.fill(); c.lineWidth = 5; c.strokeStyle = col; c.stroke(); c.fillStyle = "#fff"; c.font = "800 40px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(txt, 128, 42); const tx = new T.CanvasTexture(cv); const sp = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false })); sp.scale.set(1.9, 0.6, 1); sp.position.y = 1.9; sp.renderOrder = 9; return sp; };
    const mkCar = (col, acc, ghost, num, label, lcol) => {
      const m = RK.kit.buildKart(T, col, acc, !ghost, num);
      const body = m.userData.body, bas = (c) => new T.MeshBasicMaterial({ color: c });
      const lamp = (x, z, c, w) => { const l = new T.Mesh(new T.BoxGeometry(w || 0.2, 0.1, 0.06), bas(c)); l.position.set(x, 0.46, z); body.add(l); return l; };
      lamp(-0.34, 0.93, 0xfff3bf, 0.22); lamp(0.34, 0.93, 0xfff3bf, 0.22); lamp(-0.4, -0.84, 0xff4d4d, 0.2); lamp(0.4, -0.84, 0xff4d4d, 0.2);
      if (!ghost) { const glow = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.0, depthWrite: false })); void glow; }
      m.scale.setScalar(1.35);
      if (ghost) { m.traverse((o) => { if (o.material && !o.isSprite) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.55; o.material.depthWrite = false; if (o.material.emissive) o.material.emissive.set(col).multiplyScalar(0.45); ghostMats.push([m, o.material]); } }); m.add(mkLabel(label, lcol)); }
      m.rotation.order = "YXZ"; scene.add(m); return m;
    };
    const carM = mkCar(0xff2b2b, 0xffe066, false, 7); st.carM = carM;
    const rivalM = mkCar(0xffa500, 0xffffff, true, 1, "ライバル", "#ffa94d"), pbM = mkCar(0x2f9bff, 0xffffff, true, 2, "BEST", "#74c0fc");
    const fx3 = new FX.ThreeFx(T, scene); st.fx3 = fx3;

    // ライバル（自動運転の走り）と、自分のベスト
    const pace = PACE[diff] || 0.88;
    const rival = simRival(TR, laps, pace); st.rival = rival;
    const saved = lsGet(LSK(diff, laps)); let pb = saved && saved.gh && saved.gh.length > 10 ? { s: saved.gh, dt: saved.gdt || 0.1, time: saved.t } : null; st.pb = pb;
    const bestLapAll = lsGet("hoshigakuen:kart2:bestlap");
    hudBest.textContent = "ベスト " + (saved ? fmt(saved.t) : "–") + "　ベストラップ " + (bestLapAll ? fmt(bestLapAll.t) : "–");
    pbM.visible = !!pb; st.rivalM = rivalM; st.pbM = pbM; st.scene = scene;

    // 状態
    const car = newCar(TR); st.car = car; st.TR = TR;
    let tRace = 0, lapsDone = 0, lapStart = 0, lapTimes = [], rec = [], recAcc = 0, cdT = 3.2, cdShown = -1, bestLapRun = null, msgT = 0, acc = 0;
    const keys = { left: 0, right: 0, up: 0, down: 0 };
    st.keys = keys;
    const camP = new T.Vector3(), camL = new T.Vector3(); let camYaw = car.yaw, fov = 62, camInit = false, landDip = 0, dipV = 0;
    function say(t, ms) { cheer.textContent = t; cheer.hidden = false; msgT = ms || 1.6; }
    function restart(first) {
      Object.assign(car, newCar(TR)); tRace = 0; lapsDone = 0; lapStart = 0; lapTimes = []; rec = []; recAcc = 0; cdT = first ? 3.2 : 1.8; cdShown = -1; st.go = false; st.done = false; st.t = 0; camInit = false; bestLapRun = null; cheer.hidden = true; hudDelta.textContent = ""; landDip = 0;
      if (st.engine) st.engine.set(0, 0.02);
    }
    st.restart = () => restart(false);

    // 入力
    const syncBtns = () => body.querySelectorAll("[data-hold]").forEach((b) => b.classList.toggle("on", !!keys[b.dataset.hold]));
    const holdBtn = (b) => { const k = b.dataset.hold; const down = (e) => { keys[k] = 1; try { b.setPointerCapture(e.pointerId); } catch (er) {} e.preventDefault(); syncBtns(); }; const up = (e) => { keys[k] = 0; e.preventDefault && e.preventDefault(); syncBtns(); };
      b.addEventListener("pointerdown", down); b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up); b.addEventListener("lostpointercapture", up); b.addEventListener("contextmenu", (e) => e.preventDefault()); };
    body.querySelectorAll("[data-hold]").forEach(holdBtn);
    $(".kg-restart").addEventListener("click", () => restart(false));
    const KR = (e) => (window.HMKeys ? HMKeys.role(e) : null);
    const kd = (e) => { if ((e.key === "r" || e.key === "R") && !e.repeat && !e.metaKey && !e.ctrlKey) { restart(false); e.preventDefault(); return; } const r = KR(e); if (!r) return; if (r === "left" || r === "right" || r === "up" || r === "down") keys[r] = 1; if (r !== "enter") e.preventDefault(); syncBtns(); };
    const ku = (e) => { const r = KR(e); if (!r) return; if (r === "left" || r === "right" || r === "up" || r === "down") keys[r] = 0; if (r !== "enter") e.preventDefault(); syncBtns(); };
    const kblur = () => { keys.left = keys.right = keys.up = keys.down = 0; syncBtns(); };
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku); window.addEventListener("blur", kblur);
    st.unbind.push(() => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); window.removeEventListener("blur", kblur); });

    function resize() { const w = Math.max(260, body.clientWidth || 360), h = Math.max(320, body.clientHeight || 520); dpr = Math.min(window.devicePixelRatio || 1, 1.6); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); glcv.style.width = w + "px"; glcv.style.height = h + "px"; camera.aspect = w / h; camera.updateProjectionMatrix(); overlay.resize(w, h, dpr); }
    st.onResize = resize; window.addEventListener("resize", resize); resize();

    // ミニマップ
    const mapBase = document.createElement("canvas"); mapBase.width = mapBase.height = 120;
    { let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9; for (let k = 0; k < N; k += 6) { minx = Math.min(minx, TR.x[k]); maxx = Math.max(maxx, TR.x[k]); minz = Math.min(minz, TR.z[k]); maxz = Math.max(maxz, TR.z[k]); }
      const sc = 104 / Math.max(maxx - minx, maxz - minz), ox = 60 - (minx + maxx) / 2 * sc, oz = 60 + (minz + maxz) / 2 * sc; st.mapTf = (x, z) => [x * sc + ox, oz - z * sc];
      const c = mapBase.getContext("2d"); c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 4; c.lineJoin = "round"; c.beginPath(); for (let k = 0; k <= N; k += 4) { const p = st.mapTf(TR.x[k % N], TR.z[k % N]); k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.closePath(); c.stroke(); }
    function drawMap() { const c = mapcv.getContext("2d"); c.clearRect(0, 0, 120, 120); c.drawImage(mapBase, 0, 0); const dot = (x, z, col, r) => { const p = st.mapTf(x, z); c.fillStyle = col; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill(); }; if (pb) dot(pbM.position.x, pbM.position.z, "#74c0fc", 3); dot(rivalM.position.x, rivalM.position.z, "#ffa94d", 3); dot(car.x, car.z, "#ff6b6b", 4.5); }

    const pose = [0, 0, 0, 0];
    function finishRun() {
      st.done = true; st.go = false; const total = tRace;
      const win = total < rival.time;
      const best = !saved || total < saved.t, laps_ = lapTimes.slice();
      if (best) lsSet(LSK(diff, laps), { t: total, laps: laps_, gh: rec, gdt: 0.1 });
      const bl = Math.min(...laps_), prevBL = bestLapAll && bestLapAll.t;
      if (!prevBL || bl < prevBL) lsSet("hoshigakuen:kart2:bestlap", { t: bl });
      if (st.engine) st.engine.stop(); FX.SFX.finish(); overlay.flash(win ? "#ffe066" : "#9fb4ff", 0.45);
      say(win ? "ライバルに勝った！" : "ゴール！", 3);
      GF.reportGame("kart", diff, win, { metric: { v: Math.round(total * 100) / 100, unit: "秒", lower: true, label: "タイム", winOnly: false } });
      setTimeout(() => { if (st.dead) return;
        GF.showResult({ win, title: win ? "ライバルにかった！" : "ゴール！", text: "タイム " + fmt(total) + (best ? "（じこベスト！）" : "（ベスト " + fmt(saved.t) + "）") + "\n" + laps_.map((t, i) => "LAP" + (i + 1) + " " + fmt(t)).join("　") + "\nライバル " + fmt(rival.time),
          onRetry: () => { stopAll(st); start(Object.assign({}, opts, { diff, laps })); } }); }, 1100);
    }
    function stopAll(s) { s.dead = true; cancelAnimationFrame(s.raf); if (s.engine) try { s.engine.stop(); } catch (e) {} if (s.fx3) s.fx3.clear(); if (s.renderer) try { s.renderer.dispose(); } catch (e) {} if (s.onResize) window.removeEventListener("resize", s.onResize); (s.unbind || []).forEach((fn) => { try { fn(); } catch (e) {} }); if (s.body) s.body.innerHTML = ""; }
    st.stop = () => stopAll(st);

    let last = performance.now(), fpsE = 60;
    function loop(now) {
      if (st.dead) return; st.raf = requestAnimationFrame(loop);
      const dt0 = clamp((now - last) / 1000, 0, 0.05); last = now; fpsE += (1 / Math.max(dt0, 1e-3) - fpsE) * 0.05;
      // カウントダウン
      if (!st.go && !st.done) { const was = cdT; cdT -= dt0; const n = Math.ceil(cdT); if (n !== cdShown && cdT > 0) { cdShown = n; cd.textContent = n > 3 ? "" : String(n); if (n <= 3) FX.SFX.countdown(n); } if (cdT <= 0) { st.go = true; cd.textContent = "GO!"; setTimeout(() => { if (cd.textContent === "GO!") cd.textContent = ""; }, 800); if (st.engine) st.engine.start(); FX.SFX.countdown(0); } }
      if (msgT > 0) { msgT -= dt0; if (msgT <= 0) cheer.hidden = true; }
      acc += dt0; let n = 0;
      while (acc >= DT && n < 12) {
        acc -= DT; n++;
        const inp = st.go ? keys : { up: 0, down: st.done ? 0 : 0, left: 0, right: 0 };
        if (st.done) { inp.down = 1; inp.up = 0; }
        if (st.go || st.done) {
          stepCar(car, st.done ? { up: 0, down: 1, st: 0 } : inp, DT, TR);
          if (st.go) {
            tRace += DT; recAcc += DT; if (recAcc >= 0.1 - 1e-9) { recAcc -= 0.1; rec.push([+car.x.toFixed(2), +car.y.toFixed(2), +car.z.toFixed(2), +car.yaw.toFixed(3), +car.prog.toFixed(1)]); }
            if (car.prog >= (lapsDone + 1) * N) {
              lapsDone++; const lt = tRace - lapStart; lapStart = tRace; lapTimes.push(lt);
              const isBest = bestLapRun == null || lt < bestLapRun; if (isBest) bestLapRun = lt; if (lapsDone < laps) FX.SFX.itemGet();
              if (lapsDone >= laps) { rec.push([+car.x.toFixed(2), +car.y.toFixed(2), +car.z.toFixed(2), +car.yaw.toFixed(3), +car.prog.toFixed(1)]); finishRun(); }
              else say("LAP " + lapsDone + "　" + fmt(lt) + (isBest && lapsDone > 1 ? "　ベストラップ！" : ""), 2.4);
            }
          }
        }
      }
      // しょうげき（着地・かべ）
      if (car.ev.land > 5) { const k = clamp((car.ev.land - 5) / 14, 0, 1); landDip = Math.max(landDip, 0.18 + k * 0.5); car.susp = Math.max(car.susp, 0.1 + k * 0.25); shake.add(2 + k * 10); FX.SFX.hit(); fx3.burst(new T.Vector3(car.x, car.y + 0.2, car.z), 0xe8e8e8, 10, 5, 0.5); }
      if (car.ev.wall > 3) { shake.add(2 + car.ev.wall * 0.4); FX.SFX.crash(); }
      car.ev.land = 0; car.ev.wall = 0;
      shake.step(dt0); fx3.step(dt0);
      // 車の見た目：ピッチ・ロール・サスペンション
      const vf = car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw), spd = Math.abs(vf), sp01 = clamp(spd / VMAX, 0, 1);
      car.susp += (-car.susp) * (1 - Math.exp(-dt0 * 7));
      const tIdx = Math.round(car.idx) % N, slopeAng = Math.atan(car.hs);
      const tPitch = car.gr ? slopeAng - clamp(car.ax * 0.006, -0.06, 0.06) : -Math.atan2(car.vy, Math.max(8, spd)) * 0.9;
      car.pitch += (tPitch - car.pitch) * (1 - Math.exp(-dt0 * (car.gr ? 9 : 3.5)));
      const bankRoll = car.gr ? Math.atan(TR.tanb[tIdx]) : 0;
      const tRoll = -bankRoll + clamp(car.sa * spd * 0.02, -0.22, 0.22); // 右に曲がるとき外側（左）がしずむ
      if (!isFinite(car.roll)) car.roll = 0; { const dr = (isFinite(tRoll) ? tRoll : 0) - car.roll; car.roll += dr * (1 - Math.exp(-dt0 * 8)); if (!isFinite(car.roll)) { car.roll = 0; st.rollNaN = (st.rollNaN || 0) + 1; } }
      carM.position.set(car.x, car.y - car.susp * 0.4, car.z); carM.rotation.set(-car.pitch, car.yaw, car.roll);
      const ud = carM.userData; if (ud && ud.wheels) ud.wheels.forEach((w) => { if (w.front) w.grp.rotation.y = -car.sa * 1.0; w.tire.rotation.x += vf * dt0 / 0.22 * (car.gr ? 1 : 0.6); });
      // ゴースト
      const tg = st.go || st.done ? tRace : 0;
      ghostPose(rival, tg, pose); rivalM.position.set(pose[0], pose[1], pose[2]); rivalM.rotation.set(0, pose[3], 0);
      if (pb) { ghostPose(pb, tg, pose); pbM.position.set(pose[0], pose[1], pose[2]); pbM.rotation.set(0, pose[3], 0); }
      // ゴーストは自分に近いほどうすく（重なって見えにくくならないように）
      ghostMats.forEach(([m, mat]) => { const d = Math.hypot(m.position.x - car.x, m.position.z - car.z); mat.opacity = clamp(0.2 + (d - 1) / 6, 0.2, 0.55); });
      // カメラ：進む向きにゆっくり追いつく。速いほど遠く・視野ひろく
      const velYaw = spd > 4 ? Math.atan2(car.vx, car.vz) : car.yaw; let dy = (spd > 4 ? (vf >= 0 ? velYaw : velYaw + Math.PI) : car.yaw) - camYaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      const mixYaw = (() => { let a = car.yaw - camYaw; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a * 0.45 + dy * 0.2; })();
      if (!camInit) { camYaw = car.yaw; } else camYaw += mixYaw * (1 - Math.exp(-dt0 * 5.5));
      const back = 7.2 + sp01 * 2.2 + clamp(-car.ax * 0.04, -0.6, 0.6), up = 3.2 + sp01 * 0.5 - landDip * 0.7;
      const tx = car.x - Math.sin(camYaw) * back, tz = car.z - Math.cos(camYaw) * back, ty = Math.max(car.y + up, car.gy + 0.9);
      if (!camInit) { camP.set(tx, ty, tz); camInit = true; } else { const f = 1 - Math.exp(-dt0 * (car.gr ? 11 : 6)); camP.x += (tx - camP.x) * f; camP.z += (tz - camP.z) * f; camP.y += (ty - camP.y) * (1 - Math.exp(-dt0 * 8)); }
      camL.set(car.x + Math.sin(camYaw) * (4.2 + sp01 * 3.5), car.y + 0.5 - landDip * 0.4 + (car.gr ? 0 : car.vy * 0.04), car.z + Math.cos(camYaw) * (4.2 + sp01 * 3.5));
      landDip *= Math.exp(-dt0 * 4);
      const tFov = 62 + 20 * Math.pow(sp01, 1.3); fov += (tFov - fov) * (1 - Math.exp(-dt0 * 5)); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
      camera.position.set(camP.x + shake.x, camP.y + shake.y + Math.sin(st.t * 40) * sp01 * 0.012, camP.z + shake.z); camera.lookAt(camL);
      st.sky.position.copy(camera.position);
      st.t += dt0;
      if (st.engine && (st.go || cdT < 1)) st.engine.set(sp01 * 0.9 + (keys.up ? 0.1 : 0), 0.03);
      overlay.step(dt0, sp01);
      // HUD
      const shownT = st.done ? tRace : st.go ? tRace : 0;
      hudLap.textContent = "LAP " + Math.min(laps, lapsDone + 1) + "/" + laps; hudTime.textContent = fmt(shownT);
      hudSpd.textContent = Math.round(spd * 3.6);
      if (st.go && car.prog > 12) {
        const f = (dl) => '<b style="color:' + (dl <= 0 ? "#8ce99a" : "#ffa8a8") + '">' + (dl <= 0 ? "−" : "+") + Math.abs(dl).toFixed(1) + "秒</b>";
        let h = '<span style="color:#ffa94d">ライバル</span> ' + f(tRace - ghostTimeAt(rival, car.prog));
        if (pb) h += '<br><span style="color:#74c0fc">BEST</span> ' + f(tRace - ghostTimeAt(pb, car.prog));
        if (hudDelta._h !== h) { hudDelta._h = h; hudDelta.innerHTML = h; }
      }
      if (st.t * 8 % 1 < dt0 * 8) drawMap();
      renderer.render(scene, camera);
      st.fps = fpsE;
    }
    restart(true); st.raf = requestAnimationFrame(loop);
    // テスト用
    st.warp = (idx, lat, spd, lap) => { const k = ((Math.round(idx) % N) + N) % N; Object.assign(car, newCar(TR)); car.x = TR.x[k] + TR.rx[k] * (lat || 0); car.z = TR.z[k] + TR.rz[k] * (lat || 0); car.yaw = Math.atan2(TR.tx[k], TR.tz[k]); surf(TR, car.x, car.z, k, true); car.y = car.gy = SF.y; car.idx = SF.i; car.prog = SF.i + (lap || 0) * N; const s = spd == null ? 10 : spd; car.vx = Math.sin(car.yaw) * s; car.vz = Math.cos(car.yaw) * s; };
    st.finishNow = () => { car.prog = laps * N - 0.5; };
    return st;
  }

  function start(opts) {
    const GF = window.GF, diff = opts.diff || "normal", laps = RK.clampLaps(opts.laps != null ? opts.laps : RK.pendingLaps);
    opts = Object.assign({}, opts, { laps }); let cancelled = false;
    const body = GF.openLayer("カート（" + GF.diffName(diff) + "・" + laps + "周）", () => { cancelled = true; if (window.__KART && !window.__KART.dead) window.__KART.stop(); });
    body.innerHTML = '<div class="r3d-wait">コースを用意しているよ…</div>';
    RK.loadThree().then((T) => { if (!cancelled) boot(T, body, opts, diff); }).catch((err) => { console.error(err); if (!cancelled && prevKart) prevKart(diff); });
  }
  H.add({ id: "kart", e: "🏎️", n: "カート", c: "#e03131", genre: "race", fresh: true, pro: true,
    d: "高低差やジャンプ台のあるコースを、前・ブレーキ・左右だけで走る。ゴーストと競って、ベストタイムをのばそう。" },
  (diff) => start({ diff, laps: RK.pendingLaps || 2 }));
})();
