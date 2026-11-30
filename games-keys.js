/* ほしの学園 — キー操作の共通ルール（v1.12.0）
   移動：矢印キー と WASD ／ メイン（発射・ジャンプ・打つ・投げる）：Z・J（Space も）
   2つめ（ドリフト・ターンなど）：X・K（Shift も）／ アイテム・ボム・ひっさつ：C・L（E も）
   P：一時停止 ／ Enter：メニュー・結果の決定だけ ／ 交互連打のゲーム：F と J
   ・どのゲームも始まる前に 2 秒だけ操作の説明を出す（タップで飛ばせる）
   ・画面のボタンの下に小さくキーを書く
   ・タップだけのゲームには、キーをタッチ操作に置きかえる「アダプター」をつける */
(() => {
  "use strict";
  const LBL = { move: "←→↑↓ / WASD", lr: "← → / A D", ud: "↑ ↓ / W S", a: "Z / J", b: "X / K", c: "C / L", fj: "F ・ J", p: "P", enter: "Enter" };
  const ALT_IDS = new Set(["dash100", "swim", "canoe", "tugwar", "rhythm", "sumo"]);
  let cur = null; // { id, kind, cfg }
  // ---- キー → 役割 ----
  function role(e, alt) {
    const k = e.key || "", kl = k.length === 1 ? k.toLowerCase() : k;
    if (alt === undefined) alt = !!(cur && ALT_IDS.has(cur.id));
    if (k === "ArrowLeft" || kl === "a") return "left";
    if (k === "ArrowRight" || kl === "d") return "right";
    if (k === "ArrowUp" || kl === "w") return "up";
    if (k === "ArrowDown" || kl === "s") return "down";
    if (alt && kl === "f") return "fl";
    if (alt && kl === "j") return "fr";
    if (kl === "j" || kl === "z" || k === " " || k === "Spacebar") return "a";
    if (kl === "k" || kl === "x" || k === "Shift") return "b";
    if (kl === "l" || kl === "c" || kl === "e") return "c";
    if (kl === "p") return "pause";
    if (k === "Enter") return "enter";
    return null;
  }
  const HOLD_LBL = { left: "← / A", right: "→ / D", up: "↑ / W", down: "↓ / S", accel: "↑ / W", brake: "↓ / S", drift: LBL.b, a: LBL.a, b: LBL.b, c: LBL.c, item: LBL.c };

  // ---- ゲームごとの説明（役割の名前はゲームの言葉で） ----
  const R = (k, t) => [k, t];
  const RACE = (act, item) => ({ kind: "race", rows: [R("↑ / W", "アクセル"), R("↓ / S", "ブレーキ"), R(LBL.lr, "ハンドル（画面の右へ）"), R(LBL.b, act)].concat(item ? [R(LBL.c, "アイテム")] : []), touch: "◀ ▶ でハンドル・すすむ／とまる・右のボタン" });
  const C = {
    // 3D レース
    highway: RACE("ニトロ", false), racing: RACE("ドリフト（はなすとミニターボ）", true), kart: { kind: "race", rows: [R("↑ / W", "アクセル"), R("↓ / S", "ブレーキ・バック"), R(LBL.lr, "ハンドル（画面の右へ）"), R("R", "リスタート")], touch: "▲ アクセル・▼ ブレーキ・◀ ▶ ハンドル・↺ リスタート" },
    bikerace: RACE("ドリフト（はなすとミニターボ）", true), rally: RACE("ドリフト（はなすとミニターボ）", true), boatrace: RACE("ターン（はなすとミニターボ）", true),
    jetski: RACE("ドリフト（はなすとミニターボ）", true), skirace: RACE("クラウチ（前かがみ）", false), snowboard: RACE("カービング", true),
    sledrace: RACE("かけ声（スパート）", true), spacerace: RACE("ドリフト（はなすとミニターボ）", true), horserace: RACE("ムチ（スパート）", false), cycling: RACE("ダンシング（スパート）", false),
    // 3D スポーツ・アクション
    baseball: { kind: "g3d", rows: [R(LBL.move, "カーソル（バット）を動かす"), R(LBL.a + " / Space", "スイング")], touch: "画面をなぞってカーソル → 指をはなすとスイング" },
    bowling: { kind: "g3d", rows: [R(LBL.lr, "位置・ねらい"), R(LBL.a, "決定・投げる")], touch: "◀ ▶ と 決定ボタン" },
    basket: { kind: "g3d", rows: [R(LBL.lr, "位置"), R(LBL.a, "シュート（はなす瞬間）")], touch: "◀ ▶ と シュートボタン" },
    tennis: { kind: "g3d", rows: [R(LBL.lr, "移動"), R(LBL.a, "サーブ・打つ")], touch: "◀ ▶ と サーブボタン" },
    pingpong: { kind: "g3d", rows: [R(LBL.lr, "移動"), R(LBL.a, "サーブ・打つ")], touch: "◀ ▶ と サーブボタン" },
    badminton: { kind: "g3d", rows: [R(LBL.lr, "移動"), R(LBL.a, "サーブ・スマッシュ")], touch: "◀ ▶ と サーブボタン" },
    beachvolley: { kind: "g3d", rows: [R(LBL.lr, "移動"), R(LBL.a, "サーブ・スパイク")], touch: "◀ ▶ と サーブボタン" },
    starfighter: { kind: "g3d", rows: [R(LBL.move, "移動"), R(LBL.a, "ショット"), R(LBL.c, "ボム")], touch: "十字ボタンで移動・ショット／ボム", lbl: { b: LBL.c } },
    parkour: { kind: "g3d", rows: [R(LBL.move, "移動"), R(LBL.a, "ジャンプ")], touch: "十字ボタンで移動・ジャンプボタン" },
    snowfight: { kind: "g3d", rows: [R(LBL.move, "移動"), R(LBL.a, "投げる"), R(LBL.b, "かがむ")], touch: "十字ボタンで移動・投げる／かがむ" },
    tankbattle: { kind: "g3d", rows: [R(LBL.move, "移動・向き"), R(LBL.a, "発射")], touch: "十字ボタンで移動・発射ボタン" },
    skydive: { kind: "g3d", rows: [R(LBL.move, "移動"), R(LBL.a, "パラシュートをひらく")], touch: "十字ボタンで移動・ひらくボタン" },
    // 2D：撃つ（ドラッグで動かす）
    meteor: { kind: "drag", rows: [R(LBL.move, "移動")], touch: "指でドラッグして動かす" },
    galaxy: { kind: "drag", rows: [R(LBL.move, "移動（ショットは自動）")], touch: "指でドラッグして動かす" },
    skyace: { kind: "drag", rows: [R(LBL.move, "移動（ショットは自動）")], touch: "指でドラッグして動かす" },
    subhunt: { kind: "drag", rows: [R(LBL.move, "移動（攻撃は自動）")], touch: "指でドラッグして動かす" },
    dragonrider: { kind: "drag", rows: [R(LBL.move, "移動（ブレスは自動）")], touch: "指でドラッグして動かす" },
    bugbuster: { kind: "drag", rows: [R(LBL.move, "移動（ショットは自動）")], touch: "指でドラッグして動かす" },
    dodge: { kind: "drag", rows: [R(LBL.move, "移動・よける")], touch: "指でドラッグして動かす" },
    // 2D：戦う（スティック＋攻撃）
    spaceroyale: { kind: "stick", rows: [R(LBL.move, "移動"), R(LBL.a, "発射（押している間）")], touch: "左でスティック・右をタッチで発射" },
    zombie: { kind: "g3d", rows: [R(LBL.move, "移動"), R(LBL.a + "（押している間）", "うつ（自動ねらい）")], touch: "十字ボタンで移動・うつボタン" },
    ninjabattle: { kind: "stick", rows: [R(LBL.move, "移動"), R(LBL.a, "手裏剣（押している間）")], touch: "左でスティック・右をタッチで攻撃" },
    waterfight: { kind: "stick", rows: [R(LBL.move, "移動"), R(LBL.a, "水鉄砲（押している間）")], touch: "左でスティック・右をタッチで発射" },
    soccer: { kind: "stick", rows: [R(LBL.move, "移動"), R(LBL.a, "シュート")], touch: "左でスティック・右をタップでシュート" },
    royale: { kind: "twin", rows: [R(LBL.move, "移動"), R(LBL.a, "撃つ（向いている方へ）")], touch: "左右2本のスティック" },
    boxing: { kind: "fight", rows: [R(LBL.a, "パンチ"), R(LBL.b, "ガード（押している間）"), R(LBL.c, "ひっさつ")], touch: "下の3つのボタン" },
    kendo: { kind: "fight", rows: [R(LBL.a, "面（攻撃）"), R(LBL.b, "ガード（押している間）"), R(LBL.c, "ひっさつ")], touch: "下の3つのボタン" },
    fencing: { kind: "fight", rows: [R(LBL.a, "突き（攻撃）"), R(LBL.b, "ガード（押している間）"), R(LBL.c, "ひっさつ")], touch: "下の3つのボタン" },
    sumo: { kind: "sumo", rows: [R(LBL.fj, "交互に押してつっぱり"), R(LBL.b, "こらえる（押している間）")], touch: "下の左・右を交互にタップ／まんなかでこらえる" },
    // 2D：走る
    runner: { kind: "own", rows: [R(LBL.a + " / ↑", "ジャンプ"), R("↓ / S", "スライディング")], touch: "タップでジャンプ・下へスワイプでスライディング" },
    hurdles: { kind: "run", rows: [R(LBL.a + " / ↑", "ジャンプ"), R("↓ / S", "スライディング")], touch: "タップでジャンプ・下へスワイプでスライディング" },
    ninjarun: { kind: "run", rows: [R(LBL.a + " / ↑", "ジャンプ"), R("↓ / S", "スライディング")], touch: "タップでジャンプ・下へスワイプでスライディング" },
    dinorun: { kind: "run", rows: [R(LBL.a + " / ↑", "ジャンプ"), R("↓ / S", "しゃがむ")], touch: "タップでジャンプ・下へスワイプでしゃがむ" },
    catrun: { kind: "run", rows: [R(LBL.a + " / ↑", "ジャンプ"), R("↓ / S", "スライディング")], touch: "タップでジャンプ・下へスワイプでスライディング" },
    junglerun: { kind: "run", rows: [R(LBL.a + " / ↑", "ジャンプ"), R("↓ / S", "スライディング")], touch: "タップでジャンプ・下へスワイプでスライディング" },
    castlerun: { kind: "run", rows: [R(LBL.a + " / ↑", "ジャンプ"), R("↓ / S", "スライディング")], touch: "タップでジャンプ・下へスワイプでスライディング" },
    xcountry: { kind: "run", rows: [R(LBL.a + " / ↑", "ジャンプ"), R("↓ / S", "スライディング")], touch: "タップでジャンプ・下へスワイプでスライディング" },
    flappy: { kind: "own", rows: [R(LBL.a + " / ↑", "はばたく")], touch: "タップではばたく" },
    snake: { kind: "own", rows: [R(LBL.move, "向きを変える")], touch: "スワイプで向きを変える" },
    climber: { kind: "tx", rows: [R(LBL.lr, "左右に動く（ジャンプは自動）")], touch: "指を左右に動かす" },
    slash: { kind: "slash", rows: [R(LBL.move, "刃を動かす"), R(LBL.a, "押している間 切る")], touch: "指でなぞって切る" },
    // 2D：投げる・とぶ
    javelin: { kind: "throw", rows: [R(LBL.a, "スタート・決定"), R(LBL.fj + " / " + LBL.a, "連打でパワー")], touch: "タップで決定・連打でパワー" },
    shotput: { kind: "throw", rows: [R(LBL.a, "スタート・決定"), R(LBL.fj + " / " + LBL.a, "連打でパワー")], touch: "タップで決定・連打でパワー" },
    hammer: { kind: "throw", rows: [R(LBL.a, "スタート・決定"), R(LBL.fj + " / " + LBL.a, "連打でパワー")], touch: "タップで決定・連打でパワー" },
    longjump: { kind: "throw", rows: [R(LBL.a, "スタート・決定"), R(LBL.fj + " / " + LBL.a, "連打でスピード")], touch: "タップで決定・連打でスピード" },
    skijump: { kind: "throw", rows: [R(LBL.a, "スタート・決定"), R(LBL.fj + " / " + LBL.a, "連打でパワー")], touch: "タップで決定・連打でパワー" },
    archery: { kind: "hold", rows: [R(LBL.a, "押してひく → はなして射る")], touch: "長押しでひいて、はなして射る" },
    darts: { kind: "hold", rows: [R(LBL.a, "押してねらう → はなして投げる")], touch: "長押しでねらって、はなして投げる" },
    golf: { kind: "golf", rows: [R(LBL.a, "押している間 ひっぱる"), R(LBL.move, "ひっぱる向き・強さ"), R("はなす", "打つ")], touch: "ボールから引っぱって、はなすと打つ" },
    clay: { kind: "aim", rows: [R(LBL.move, "照準を動かす"), R(LBL.a, "撃つ")], touch: "ねらってタップ" },
    shooting: { kind: "aim", rows: [R(LBL.move, "照準を動かす"), R(LBL.a, "撃つ")], touch: "ねらってタップ" },
    bubble: { kind: "aim", rows: [R(LBL.move, "ねらう"), R(LBL.a, "発射")], touch: "ねらってタップ", aimY: 0.45 },
    tower: { kind: "tap", rows: [R(LBL.a, "ブロックを落とす")], touch: "タップで落とす" },
    // 2D：ラリー・追いかけ
    hockey: { kind: "txy", rows: [R(LBL.move, "マレットを動かす")], touch: "指でマレットを動かす" },
    // 交互連打
    dash100: { kind: "alt", rows: [R(LBL.fj, "交互に押して走る")], touch: "下の左・右を交互にタップ" },
    swim: { kind: "alt", rows: [R(LBL.fj, "交互に押して泳ぐ")], touch: "下の左・右を交互にタップ" },
    canoe: { kind: "alt", rows: [R(LBL.fj, "交互に押してこぐ")], touch: "下の左・右を交互にタップ" },
    tugwar: { kind: "alt", rows: [R(LBL.fj, "交互に押して引く")], touch: "下の左・右を交互にタップ" },
    rhythm: { kind: "alt", rows: [R("F", "ドン（左）"), R("J", "カッ（右）")], touch: "画面の左・右をリズムに合わせてタップ" },
    climb: { kind: "g3d", rows: [R(LBL.move, "手をのばす向き"), R(LBL.a + "（長押し）", "ひと息（スタミナ回復）"), R(LBL.b, "ジャンプ")], touch: "十字ボタンで向き・ひと息／ジャンプ" },
    arena: { kind: "g3d", rows: [R(LBL.move, "移動"), R(LBL.a, "こうげき（自動ねらい）"), R(LBL.c, "ひっさつ"), R(LBL.b, "オート ON/OFF")], touch: "十字ボタンで移動・こうげき／ひっさつ" },
    // 個別（キーを自分で持っているもの）
    breakout: { kind: "own", rows: [R(LBL.lr, "パドルを動かす"), R(LBL.a, "ボールを打ち出す")], touch: "指でパドルを動かす" },
    g2048: { kind: "own", rows: [R(LBL.move, "タイルをよせる")], touch: "スワイプ・ボタンでよせる" },
    fall: { kind: "own", rows: [R(LBL.lr, "左右に動かす"), R("↑ / W ・ " + LBL.a, "回す"), R("↓ / S", "落とす")], touch: "下のボタンで操作" }
  };
  const BOARD = { kind: "nav", rows: [R(LBL.move, "カーソルを動かす"), R(LBL.a + " / Enter", "決定")], touch: "タップでえらぶ" };
  const BOARD_IDS = ["reversi", "gomoku", "shogi", "memory", "mole", "sudoku", "coin", "connect4", "ultimate", "dots", "mancala", "checkers", "hex", "battleship", "hasami", "mines", "slide", "lights", "hanoi", "nonogram", "flood", "pipes", "blockfit", "make10", "simon", "pyramid", "sevens", "oldmaid", "chess"];
  BOARD_IDS.forEach((id) => { if (!C[id]) C[id] = BOARD; });
  C.sudoku = { kind: "nav", rows: [R(LBL.move, "マスをえらぶ"), R(LBL.a + " / Enter", "決定"), R("1〜9", "数字を入れる")], touch: "タップでえらぶ" };
  C.mines = { kind: "nav", rows: [R(LBL.move, "マスをえらぶ"), R(LBL.a + " / Enter", "決定（ひらく・旗は切りかえボタン）")], touch: "タップでえらぶ" };
  // キャンバスに描いたボタンの下にキー名を出す位置（x, y はキャンバスの割合。y を略すと下端）
  const CVL = {
    fight: [[1 / 6, LBL.b], [0.5, LBL.a], [5 / 6, LBL.c]],
    alt: [[0.25, "F"], [0.75, "J"]],
    sumo: [[1 / 6, "F"], [0.5, LBL.b], [5 / 6, "J"]],
    stick: [[0.8, 0.97, LBL.a]],           // 右下の「うつ／発射／手裏剣」
    run: [[0.2, 0.95, "↓ / S"]]            // 左下の「スライド」
  };
  const cfgOf = (id) => C[id] || BOARD;

  // ---- 見た目 ----
  const css = `
.hk-intro{position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(10,14,20,.46);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);animation:hkIn .18s ease-out;cursor:pointer}
.hk-intro.out{opacity:0;transition:opacity .22s ease}
.hk-card{width:min(360px,100%);background:#fffdf8;color:#1c2024;border-radius:20px;box-shadow:0 18px 50px rgba(20,24,28,.32);padding:16px 16px 12px;font-weight:700}
.hk-ttl{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:900;color:#1f5c55;margin-bottom:10px}
.hk-ttl b{font-size:17px;color:#1c2024}
.hk-row{display:flex;align-items:center;gap:10px;margin:7px 0;font-size:15px;line-height:1.35}
.hk-row kbd{flex:0 0 auto;min-width:96px;text-align:center;font:inherit;font-size:13px;font-weight:900;background:#1f5c55;color:#fff;border-radius:9px;padding:5px 8px;box-shadow:0 2px 0 rgba(0,0,0,.25)}
.hk-touch{margin-top:10px;padding:8px 10px;border-radius:12px;background:rgba(31,92,85,.09);font-size:13px;color:#2b3a38}
.hk-foot{display:flex;justify-content:space-between;margin-top:9px;font-size:11px;color:#6a6f76}
.hk-bar{height:4px;border-radius:4px;background:rgba(31,92,85,.14);margin-top:8px;overflow:hidden}
.hk-bar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#1f5c55,#b8892b);transform-origin:left;animation:hkBar 2s linear forwards}
@keyframes hkBar{from{transform:scaleX(1)}to{transform:scaleX(0)}}
@keyframes hkIn{from{opacity:0}to{opacity:1}}
.hk-pause{position:absolute;inset:0;z-index:41;display:flex;align-items:center;justify-content:center;background:rgba(10,14,20,.55);color:#fff;font-weight:900;text-align:center;cursor:pointer}
.hk-pause div{background:rgba(255,253,248,.97);color:#1c2024;border-radius:20px;padding:18px 26px;box-shadow:0 18px 50px rgba(0,0,0,.35)}
.hk-pause b{display:block;font-size:22px;margin-bottom:6px;color:#1f5c55}
.hk-pause small{font-size:13px;color:#6a6f76}
[data-kbd]{position:relative}
[data-kbd]::after{content:attr(data-kbd);position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:3px;white-space:nowrap;font:800 10px/1.2 system-ui,sans-serif;letter-spacing:.02em;color:#fff;background:rgba(16,18,24,.62);padding:2px 6px;border-radius:7px;pointer-events:none}
.hk-labels .r3d-pad{padding-bottom:calc(24px + var(--sab,0px))}
.hk-labels .r3d-col{gap:19px}
.hk-labels .g3-cross{margin-top:16px}
.hk-labels .g3-cross .r3d-btn[data-kbd]::after{font-size:9px;padding:1px 4px;margin-top:2px}
.hk-labels .g3-cross .r3d-btn.up[data-kbd]::after{top:auto;bottom:100%;margin:0 0 2px}
.hk-cvl{position:fixed;z-index:30;pointer-events:none;transform:translate(-50%,-100%);white-space:nowrap;font:800 10px/1.2 system-ui,sans-serif;color:#fff;background:rgba(16,18,24,.62);padding:2px 6px;border-radius:7px}
.hk-cvl.below{transform:translate(-50%,0)}
.hk-ring{position:fixed;z-index:2147483000;pointer-events:none;border:3px solid #ffd43b;border-radius:10px;box-shadow:0 0 0 3px rgba(31,92,85,.55),0 0 14px rgba(255,212,59,.8);transition:all .08s ease-out}
.hk-cross{position:fixed;z-index:2147483000;pointer-events:none;width:34px;height:34px;margin:-17px 0 0 -17px;border:3px solid #ff3b3b;border-radius:50%;box-shadow:0 0 0 2px #fff}
.hk-cross::before,.hk-cross::after{content:"";position:absolute;background:#ff3b3b;left:50%;top:50%}
.hk-cross::before{width:2px;height:44px;margin:-22px 0 0 -1px}.hk-cross::after{width:44px;height:2px;margin:-1px 0 0 -22px}
`;
  function injectCss() { if (document.getElementById("hk-css")) return; const s = document.createElement("style"); s.id = "hk-css"; s.textContent = css; document.head.appendChild(s); }

  const $ = (q, r) => (r || document).querySelector(q);
  const layer = () => $("#game-layer");
  const inGame = () => { const l = layer(); return !!(l && !l.hidden); };
  const resultOpen = () => { const r = $("#gl-result"); return !!(r && !r.hidden); };
  const coarse = () => { try { return matchMedia("(pointer: coarse)").matches || "ontouchstart" in window; } catch (e) { return false; } };
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

  // ---- 一時停止：requestAnimationFrame を止めておく（どのゲームでも同じに止まる）----
  const rAF0 = window.requestAnimationFrame.bind(window), cAF0 = window.cancelAnimationFrame.bind(window);
  const held = new Map(); let hid = 0;
  const HK = { role, LBL, C, paused: false, intro: false, cur: null, cfgOf };
  window.requestAnimationFrame = (cb) => { if (!HK.paused) return rAF0(cb); hid -= 1; held.set(hid, cb); return hid; };
  window.cancelAnimationFrame = (id) => { if (id < 0) held.delete(id); else cAF0(id); };
  function setPaused(v) {
    HK.paused = !!v;
    if (!HK.paused && held.size) { const list = [...held.values()]; held.clear(); list.forEach((cb) => rAF0(cb)); }
    try { const a = window.HMFx && HMFx.ctx && HMFx.ctx(); if (a && a.suspend) { if (HK.paused && !HK.intro) a.suspend(); else a.resume(); } } catch (e) {}
  }

  // ---- 2秒の説明 ----
  let introEl = null, introT = 0;
  function showIntro(id) {
    const cfg = cfgOf(id), l = layer(); if (!l) return;
    hideIntro(true);
    const meta = (window.HMGames && HMGames.list.find((g) => g.id === id)) || {};
    const title = (meta.n || $("#gl-title")?.textContent || "").trim();
    const rows = cfg.rows.map(([k, t]) => '<div class="hk-row"><kbd>' + esc(k) + "</kbd><span>" + esc(t) + "</span></div>").join("");
    const el = document.createElement("div"); el.className = "hk-intro"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "操作のしかた");
    el.innerHTML = '<div class="hk-card"><div class="hk-ttl">⌨️ そうさ <b>' + esc(title) + "</b></div>" + rows +
      (coarse() ? '<div class="hk-touch">📱 ' + esc(cfg.touch || "タップで操作") + "</div>" : "") +
      '<div class="hk-foot"><span>' + (cfg.kind === "nav" ? "" : "P 一時停止") + "</span><span>タップでスキップ</span></div><div class=\"hk-bar\"><i></i></div></div>";
    const skip = (e) => { e.preventDefault(); e.stopPropagation(); hideIntro(); };
    el.addEventListener("pointerdown", skip); el.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); });
    l.appendChild(el); introEl = el; HK.intro = true; setPaused(true);
    introT = setTimeout(() => hideIntro(), 2000);
  }
  function hideIntro(now) {
    clearTimeout(introT);
    if (!introEl) return;
    const el = introEl; introEl = null; HK.intro = false;
    if (!pauseEl) setPaused(false);
    if (now) el.remove(); else { el.classList.add("out"); setTimeout(() => el.remove(), 230); }
  }
  // ---- P：一時停止 ----
  let pauseEl = null;
  function togglePause() {
    if (introEl) { hideIntro(); return; }
    if (pauseEl) { pauseEl.remove(); pauseEl = null; setPaused(false); return; }
    if (resultOpen() || !inGame()) return;
    releaseAll();
    const el = document.createElement("div"); el.className = "hk-pause";
    el.innerHTML = "<div><b>⏸ 一時停止</b><small>P かタップでつづける</small></div>";
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); togglePause(); });
    layer().appendChild(el); pauseEl = el; setPaused(true);
  }

  // ---- ボタンの下にキーを書く ----
  function labelButtons() {
    if (!cur || !inGame()) return;
    const body = $("#gl-body"); if (!body) return;
    const cfg = cur.cfg, lbl = cfg.lbl || {};
    let any = false;
    body.querySelectorAll("[data-hold],[data-item]").forEach((b) => {
      const k = b.hasAttribute("data-item") ? "item" : b.getAttribute("data-hold");
      const t = lbl[k] || HOLD_LBL[k];
      if (t && b.getAttribute("data-kbd") !== t) b.setAttribute("data-kbd", t);
      if (t) any = true;
    });
    if (cur.id === "g2048" || cur.id === "fall" || cur.id === "snake") {
      const map = { "◀": "← / A", "▶": "→ / D", "▲": "↑ / W", "▼": "↓ / S", "←": "← / A", "→": "→ / D", "↑": "↑ / W", "↓": "↓ / S", "⬇落とす": "↓ / S", "⟳回す": "↑ / W" };
      body.querySelectorAll("button").forEach((b) => { const t = map[(b.textContent || "").replace(/\s/g, "")]; if (t && b.getAttribute("data-kbd") !== t) { b.setAttribute("data-kbd", t); any = true; } });
    }
    const SEL = { climb: { '[data-c="left"]': "← / A", '[data-c="lh"]': "F", '[data-c="rh"]': "J", '[data-c="right"]': "→ / D" }, arena: { "#ar-fire": LBL.a, "#ar-super": LBL.c } }[cur.id];
    if (SEL) Object.keys(SEL).forEach((q) => { const b = body.querySelector(q); if (b && b.getAttribute("data-kbd") !== SEL[q]) b.setAttribute("data-kbd", SEL[q]); if (b) any = true; });
    layer().classList.toggle("hk-labels", any);
  }

  // キャンバスに描かれたボタン（戦う・交互連打）にもキーを小さく書く
  let cvl = [];
  function canvasLabels() {
    const list = cur && CVL[cur.cfg.kind];
    if (!list || !inGame()) { cvl.forEach((e) => e.remove()); cvl = []; return; }
    const cv = canvasEl(); if (!cv) return;
    if (!cvl.length) cvl = list.map((row) => { const fx = row[0], t = row[row.length - 1], fy = row.length > 2 ? row[1] : 1; const e = document.createElement("div"); e.className = "hk-cvl" + (fy < 1 ? " below" : ""); e.textContent = t; e.dataset.fx = fx; e.dataset.fy = fy; layer().appendChild(e); return e; });
    const r = cv.getBoundingClientRect();
    cvl.forEach((e) => { const fy = +e.dataset.fy; e.style.left = r.left + (+e.dataset.fx) * r.width + "px"; e.style.top = (fy < 1 ? r.top + fy * r.height + 3 : r.bottom - 3) + "px"; e.style.display = r.width > 10 ? "block" : "none"; });
  }
  // ---- 合成ポインター（タップだけのゲーム用）----
  const canvasEl = () => {
    const body = $("#gl-body"); if (!body) return null;
    const pro = body.querySelector("canvas.pro-cv"); if (pro) return pro;
    let best = null, ba = 0;
    body.querySelectorAll("canvas").forEach((c) => { const r = c.getBoundingClientRect(); const a = r.width * r.height; if (a > ba) { ba = a; best = c; } });
    return best;
  };
  function ptr(type, id, x, y, target) {
    const cv = target || canvasEl(); if (!cv) return null;
    const r = cv.getBoundingClientRect();
    const cx = r.left + x * r.width, cy = r.top + y * r.height;
    const init = { pointerId: id, bubbles: true, cancelable: true, composed: true, clientX: cx, clientY: cy, pointerType: "mouse", isPrimary: true, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1 };
    cv.dispatchEvent(new PointerEvent(type, init));
    if (type === "pointerdown") cv.dispatchEvent(new MouseEvent("mousedown", init));
    if (type === "pointerup") { cv.dispatchEvent(new MouseEvent("mouseup", init)); }
    return { x, y };
  }
  const P = {}; // 押しているポインター { id: {x,y} }
  const down = (id, x, y) => { if (P[id]) up(id); P[id] = { x, y }; ptr("pointerdown", id, x, y); };
  const move = (id, x, y) => { if (!P[id]) return; P[id] = { x, y }; ptr("pointermove", id, x, y); };
  const up = (id) => { const p = P[id]; if (!p) return; delete P[id]; ptr("pointerup", id, p.x, p.y); };
  const tap = (id, x, y) => { down(id, x, y); up(id); };
  const dirs = { left: 0, right: 0, up: 0, down: 0 };
  const vec = () => { let x = dirs.right - dirs.left, y = dirs.down - dirs.up; const m = Math.hypot(x, y) || 1; return { x: x / m, y: y / m, any: !!(x || y) }; };
  const cvPx = () => { const cv = canvasEl(); const r = cv ? cv.getBoundingClientRect() : { width: 300, height: 600 }; return { w: Math.max(1, r.width), h: Math.max(1, r.height) }; };
  const clamp01 = (v, a, b) => Math.max(a, Math.min(b, v));
  let ad = null; // アダプターの状態
  let cross = null;
  // タッチやマウスで遊びはじめたら照準は消す
  document.addEventListener("pointerdown", (e) => { if (e.isTrusted && cross) showCross(false); }, true);
  function showCross(on) {
    if (on && !cross) { cross = document.createElement("div"); cross.className = "hk-cross"; document.body.appendChild(cross); }
    if (!on && cross) { cross.remove(); cross = null; }
  }
  function placeCross() {
    if (!cross || !ad) return; const cv = canvasEl(); if (!cv) return; const r = cv.getBoundingClientRect();
    cross.style.left = r.left + ad.cx * r.width + "px"; cross.style.top = r.top + ad.cy * r.height + "px";
  }
  function adapterReset() {
    Object.keys(P).forEach((k) => up(+k));
    dirs.left = dirs.right = dirs.up = dirs.down = 0;
    const k = cur ? cur.cfg.kind : "";
    ad = { k, cx: 0.5, cy: k === "aim" ? (cur.cfg.aimY || 0.4) : 0.5, tx: 0.5, ty: 0.8, last: 0, face: { x: 0, y: -1 }, dragX: 0.5, dragY: 0.72 };
    // 赤い照準は、キーボードの矢印で動かしたときだけ（タッチ・マウスでは出さない）。ゴルフはゲームの矢印で十分なので出さない
    showCross(false);
  }
  function releaseAll() { Object.keys(P).forEach((k) => up(+k)); dirs.left = dirs.right = dirs.up = dirs.down = 0; if (nav) nav.keys = {}; }
  const ID = { main: 77, sub: 78, stick: 79, aim: 80, drag: 81 };
  function adapterKey(r, isDown, e) {
    const k = ad && ad.k; if (!k) return false;
    if (r in dirs) {
      dirs[r] = isDown ? 1 : 0;
      if (isDown && (k === "aim" || k === "slash")) { showCross(true); placeCross(); }
      if (k === "run") { if (isDown && !e.repeat) { if (r === "up") tap(ID.main, 0.5, 0.45); if (r === "down") { down(ID.main, 0.5, 0.35); move(ID.main, 0.5, 0.35 + 70 / cvPx().h); up(ID.main); } } return true; }
      return ["drag", "stick", "twin", "tx", "txy", "aim", "slash", "golf"].includes(k);
    }
    if (r === "a" || r === "b" || r === "c" || r === "fl" || r === "fr") {
      if (e.repeat) return true;
      switch (k) {
        case "tap": if (r === "a") { isDown ? down(ID.main, 0.5, 0.5) : up(ID.main); } return r === "a";
        case "run": if (r === "a" && isDown) tap(ID.main, 0.5, 0.45); if (r === "b" && isDown) { down(ID.main, 0.5, 0.35); move(ID.main, 0.5, 0.35 + 70 / cvPx().h); up(ID.main); } return true;
        case "throw": if ((r === "a" || r === "fl" || r === "fr") && isDown) tap(ID.main, 0.5, 0.5); return true;
        case "hold": if (r === "a") { isDown ? down(ID.main, 0.5, 0.5) : up(ID.main); } return r === "a";
        case "alt": if (isDown && (r === "fl" || r === "fr")) tap(ID.main, r === "fl" ? 0.25 : 0.75, 0.94); return r === "fl" || r === "fr";
        case "sumo": if (isDown && (r === "fl" || r === "fr")) tap(ID.main, r === "fl" ? 0.14 : 0.86, 0.95); if (r === "b") { isDown ? down(ID.sub, 0.5, 0.95) : up(ID.sub); } return true;
        case "fight": { const x = r === "a" ? 0.5 : r === "b" ? 1 / 6 : r === "c" ? 5 / 6 : null; if (x == null) return false; isDown ? down(ID.main + (r === "b" ? 1 : 0), x, 0.96) : up(ID.main + (r === "b" ? 1 : 0)); return true; }
        case "stick": if (r === "a") { isDown ? down(ID.main, 0.8, 0.5) : up(ID.main); } return r === "a";
        case "twin": if (r === "a") { if (isDown) { const px = cvPx(); down(ID.main, 0.78, 0.8); move(ID.main, 0.78 + ad.face.x * 40 / px.w, 0.8 + ad.face.y * 40 / px.h); } else up(ID.main); } return r === "a";
        case "aim": if (r === "a") { isDown ? down(ID.main, ad.cx, ad.cy) : up(ID.main); } return r === "a";
        case "slash": if (r === "a") { isDown ? down(ID.main, ad.cx, ad.cy) : up(ID.main); } return r === "a";
        case "golf": if (r === "a") { if (isDown) { ad.cx = 0.5; ad.cy = 0.5; down(ID.main, 0.5, 0.5); } else up(ID.main); } return r === "a";
        default: return false;
      }
    }
    return false;
  }
  // 押している矢印に合わせて毎フレーム動かす
  let tickLast = 0;
  function tick(ts) {
    rAF0(tick);
    const dt = tickLast ? Math.min(0.05, (ts - tickLast) / 1000) : 0.016; tickLast = ts;
    if (nav) navRing();
    if (cur || cvl.length) canvasLabels();
    if (!cur || !ad || HK.paused || !inGame()) return;
    const v = vec(), px = cvPx(), k = ad.k;
    if (k === "drag") {
      if (v.any) {
        if (!P[ID.drag]) { ad.dragX = 0.5; ad.dragY = 0.7; down(ID.drag, ad.dragX, ad.dragY); }
        ad.dragX += v.x * 300 * dt / px.w; ad.dragY += v.y * 300 * dt / px.h;
        if (ad.dragX < 0.03 || ad.dragX > 0.97 || ad.dragY < 0.05 || ad.dragY > 0.97) { up(ID.drag); ad.dragX = 0.5; ad.dragY = 0.7; down(ID.drag, 0.5, 0.7); }
        else move(ID.drag, ad.dragX, ad.dragY);
      } else if (P[ID.drag]) up(ID.drag);
    } else if (k === "stick" || k === "twin") {
      if (v.any) {
        ad.face = { x: v.x, y: v.y };
        const bx = 0.22, by = 0.8;
        if (!P[ID.stick]) down(ID.stick, bx, by);
        move(ID.stick, bx + v.x * 44 / px.w, by + v.y * 44 / px.h);
        if (k === "twin" && P[ID.main]) move(ID.main, 0.78 + v.x * 40 / px.w, 0.8 + v.y * 40 / px.h);
      } else if (P[ID.stick]) up(ID.stick);
    } else if (k === "tx" || k === "txy") {
      if (v.any) {
        if (!ad.txInit) { ad.txInit = 1; ad.tx = 0.5; ad.ty = 0.82; }
        ad.tx = clamp01(ad.tx + v.x * 280 * dt / px.w, 0.03, 0.97);
        if (k === "txy") ad.ty = clamp01(ad.ty + v.y * 280 * dt / px.h, 0.52, 0.97);
        tap(ID.drag, ad.tx, ad.ty);
      }
    } else if (k === "aim" || k === "slash" || k === "golf") {
      if (v.any) {
        const sp = k === "slash" ? 520 : k === "golf" ? 160 : 330;
        ad.cx = clamp01(ad.cx + v.x * sp * dt / px.w, 0.02, 0.98); ad.cy = clamp01(ad.cy + v.y * sp * dt / px.h, 0.04, 0.96);
        if (P[ID.main]) move(ID.main, ad.cx, ad.cy);
      }
      placeCross();
    }
  }

  // ---- 盤・パズル・カード：カーソルで選んで決定 ----
  let nav = null, ring = null;
  const visible = (el) => { const r = el.getBoundingClientRect(); if (r.width + r.height < 10 || r.width < 1 && r.height < 1) return false; if (r.bottom < 0 || r.top > innerHeight) return false; const cs = getComputedStyle(el); return cs.visibility !== "hidden" && cs.display !== "none" && cs.pointerEvents !== "none"; };
  function navItems() {
    const body = $("#gl-body"); if (!body) return [];
    const sel = "button,[data-e],[data-i],[data-k],[data-c],[data-cell],[data-idx],[data-x],[data-r],[data-col],[data-pos],[data-id],[role=button],.cell,td";
    let list = [...body.querySelectorAll(sel)].filter((el) => !el.disabled && !el.closest("#gl-close") && visible(el));
    // カーソルが pointer の要素も（盤のマスなど）
    if (list.length < 3) list = list.concat([...body.querySelectorAll("*")].filter((el) => !list.includes(el) && getComputedStyle(el).cursor === "pointer" && visible(el)));
    // 中に別の候補を持つ外側の要素は外す
    list = list.filter((el) => !list.some((o) => o !== el && el.contains(o)));
    return list;
  }
  const ctr = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };
  function navMove(dir) {
    const items = navItems(); if (!items.length) { freeMove(dir); return; }
    let curEl = nav.el && document.contains(nav.el) && items.includes(nav.el) ? nav.el : null;
    if (!curEl) { // 前の場所にいちばん近いもの
      const p = nav.pos; let best = items[0], bd = 1e9;
      if (p) items.forEach((el) => { const c = ctr(el), d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = el; } });
      nav.el = best; nav.pos = ctr(best); if (!p) return;
      curEl = best; if (!dir) return;
    }
    if (!dir) return;
    const c0 = ctr(curEl), dv = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
    let best = null, bs = 1e9;
    items.forEach((el) => {
      if (el === curEl) return;
      const c = ctr(el), dx = c.x - c0.x, dy = c.y - c0.y;
      const along = dx * dv[0] + dy * dv[1]; if (along < 4) return;
      const perp = Math.abs(dx * dv[1] - dy * dv[0]);
      const s = along + perp * 2.5; if (s < bs) { bs = s; best = el; }
    });
    if (best) { nav.el = best; nav.pos = ctr(best); try { best.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {} }
  }
  // ボタンが無いゲーム（線を引く・マスが絵など）は自由カーソル
  function freeMove(dir) {
    const body = $("#gl-body"); if (!body) return;
    const br = body.getBoundingClientRect();
    if (!nav.free) nav.free = { x: br.left + br.width / 2, y: br.top + br.height / 2 };
    const st = 18, dv = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir] || [0, 0];
    nav.free.x = Math.max(br.left + 4, Math.min(br.right - 4, nav.free.x + dv[0] * st));
    nav.free.y = Math.max(br.top + 4, Math.min(br.bottom - 4, nav.free.y + dv[1] * st));
    nav.el = null;
  }
  function navRing() {
    if (!nav || !inGame() || resultOpen() || HK.paused) { if (ring) ring.style.display = "none"; return; }
    if (!ring) { ring = document.createElement("div"); ring.className = "hk-ring"; document.body.appendChild(ring); }
    if (!nav.shown) { ring.style.display = "none"; return; }
    let r = null;
    if (nav.el && document.contains(nav.el)) r = nav.el.getBoundingClientRect();
    else if (nav.free) r = { left: nav.free.x - 12, top: nav.free.y - 12, width: 24, height: 24 };
    else if (nav.pos) { nav.el = null; navMove(null); return; }
    if (!r) { ring.style.display = "none"; return; }
    ring.style.display = "block"; ring.style.left = r.left - 4 + "px"; ring.style.top = r.top - 4 + "px"; ring.style.width = r.width + 8 + "px"; ring.style.height = r.height + 8 + "px";
  }
  function navActivate() {
    let el = nav.el && document.contains(nav.el) ? nav.el : null;
    let x, y;
    if (el) { const c = ctr(el); x = c.x; y = c.y; }
    else if (nav.free) { x = nav.free.x; y = nav.free.y; el = document.elementFromPoint(x, y); }
    if (!el) return;
    const init = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 76, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1 };
    el.dispatchEvent(new PointerEvent("pointerdown", init));
    el.dispatchEvent(new MouseEvent("mousedown", init));
    el.dispatchEvent(new PointerEvent("pointerup", Object.assign({}, init, { buttons: 0 })));
    el.dispatchEvent(new MouseEvent("mouseup", Object.assign({}, init, { buttons: 0 })));
    el.dispatchEvent(new MouseEvent("click", Object.assign({}, init, { buttons: 0 })));
  }

  // ---- キー入力の入口（どのゲームより先に受け取る）----
  const GAME_ROLES = new Set(["left", "right", "up", "down", "a", "b", "c", "fl", "fr", "pause", "enter"]);
  function onKey(e) {
    if (!inGame() || !cur) return;
    const t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    const isDown = e.type === "keydown";
    const r = role(e);
    if (!r || !GAME_ROLES.has(r)) return;
    // ボタンにフォーカスが残っていると Space / Enter で押されてしまうので外す
    const ae = document.activeElement; if (ae && ae !== document.body && layer().contains(ae) && ae.tagName === "BUTTON") { try { ae.blur(); } catch (er) {} }
    if (r !== "enter" || !resultOpen()) e.preventDefault();
    // 結果画面：Enter で「もう一回」
    if (resultOpen()) {
      if (isDown && r === "enter" && !e.repeat) { e.preventDefault(); const b = $("#res-retry") || $("#gl-result .btn"); if (b) b.click(); }
      e.stopImmediatePropagation(); return;
    }
    if (introEl) { if (isDown && (r === "enter" || r === "a" || r === "pause")) hideIntro(); e.stopImmediatePropagation(); return; }
    if (r === "pause") { if (isDown && !e.repeat) togglePause(); e.stopImmediatePropagation(); return; }
    if (pauseEl) { if (isDown && r === "enter") togglePause(); e.stopImmediatePropagation(); return; }
    const kind = cur.cfg.kind;
    if (kind === "nav") {
      if (isDown) {
        if (r in dirs) { nav.shown = true; navMove(r); }
        else if ((r === "a" || r === "enter") && !e.repeat) { if (!nav.shown) { nav.shown = true; navMove(null); } else navActivate(); }
      }
      e.stopImmediatePropagation(); return;
    }
    if (r === "enter") { e.stopImmediatePropagation(); return; } // プレイ中の Enter は何もしない
    if (kind === "race" || kind === "g3d" || kind === "own") return; // ゲームが自分で受け取る
    if (adapterKey(r, isDown, e)) e.stopImmediatePropagation();
  }
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", onKey, true);
  window.addEventListener("blur", () => { releaseAll(); });

  // ---- ゲームの開始をつかまえる ----
  function begin(id) {
    injectCss();
    const cfg = cfgOf(id);
    cur = { id, cfg }; HK.cur = cur;
    cvl.forEach((e) => e.remove()); cvl = [];
    if (pauseEl) { pauseEl.remove(); pauseEl = null; }
    nav = cfg.kind === "nav" ? { el: null, pos: null, shown: false } : null;
    if (ring) ring.style.display = "none";
    adapterReset();
    setTimeout(() => { if (cur && cur.id === id && inGame()) { labelButtons(); adapterReset(); } }, 60);
    // 説明はゲームを開いたときに1回（「もう一回」では出さない）
    if (!window.__HK_NO_INTRO && introFor !== id) { introFor = id; setTimeout(() => { if (cur && cur.id === id && inGame()) showIntro(id); }, 0); }
  }
  HK.begin = begin; HK.showIntro = showIntro; HK.togglePause = togglePause;
  HK.state = () => ({ id: cur && cur.id, kind: cur && cur.cfg.kind, intro: !!introEl, paused: HK.paused, pause: !!pauseEl, nav: nav ? { shown: nav.shown, tag: nav.el ? nav.el.tagName + "." + nav.el.className : null } : null, ad: ad && { cx: ad.cx, cy: ad.cy, tx: ad.tx }, ptrs: Object.keys(P) });
  function wrap(obj, key, idOf) {
    if (!obj || typeof obj[key] !== "function" || obj[key].__hk) return;
    const f = obj[key];
    const w = function (...a) { const r = f.apply(this, a); try { begin(idOf(a)); } catch (e) { console.error(e); } return r; };
    w.__hk = true; obj[key] = w;
  }
  function hookAll() {
    if (window.GCGames && GCGames.open) Object.keys(GCGames.open).forEach((id) => wrap(GCGames.open, id, () => id));
    if (window.GFGames) { wrap(GFGames, "openClimb", () => "climb"); wrap(GFGames, "openArena", () => "arena"); }
    if (window.GFChess) wrap(GFChess, "open", () => "chess");
  }
  hookAll();
  document.addEventListener("DOMContentLoaded", hookAll);
  // 閉じたら片づける・ボタンが作り直されたらキーを書き直す
  let moT = 0, introFor = null;
  const mo = new MutationObserver(() => {
    if (moT) return;
    moT = setTimeout(() => { moT = 0; moRun(); }, 80);
  });
  function moRun() {
    if (!inGame()) { introFor = null; if (cur) { releaseAll(); hideIntro(true); if (pauseEl) { pauseEl.remove(); pauseEl = null; setPaused(false); } showCross(false); if (ring) ring.style.display = "none"; cur = null; HK.cur = null; } return; }
    labelButtons();
  }
  function startMo() { const l = layer(); if (l) mo.observe(l, { attributes: true, attributeFilter: ["hidden"], childList: true, subtree: true }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startMo); else startMo();
  rAF0(tick);
  window.HMKeys = HK;
})();
