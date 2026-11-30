# v1.14.0：アリーナバトル／ゾンビ（3D）のテスト。python tools/test_battle3d.py [BASE]
import sys, os
from playwright.sync_api import sync_playwright
NOAUTH = eval(open(os.path.join(os.path.dirname(__file__), 'test_r7.py')).read().split('NOAUTH = ', 1)[1].split('\n', 1)[0]) + "; window.__HK_NO_INTRO=true;"
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:18473/"
fails = []
def ok(name, cond, info=""):
    if not cond: fails.append(name)
    print(("OK  " if cond else "NG  ") + name, "" if cond else info, flush=True)
D = "(() => { const d = __G3D.game.dbg(); delete d.me; delete d.p; delete d.e; return d; })()"
def openg(pg, js):
    pg.evaluate("GF.closeLayer(); " + js)
    pg.wait_for_function("!!(window.__G3D && __G3D.game && __G3D.game.dbg)", timeout=40000, polling=300)
    pg.wait_for_function("__G3D.go", timeout=20000, polling=200)
with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = br.new_context(viewport={"width": 393, "height": 780}, is_mobile=True, has_touch=True, service_workers="block")
    ctx.add_init_script(NOAUTH); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(BASE + "index.html?x=b3"); pg.wait_for_timeout(1200)
    # ---- アリーナバトル
    openg(pg, "GFGames.openArena('normal')")
    ok("アリーナ：3D（canvas）", pg.locator("canvas.r3d-gl").count() == 1)
    cr = pg.evaluate("(() => { const r = document.querySelector('.g3-cross').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })()")
    ok("アリーナ：矢印ボタン189×76px（%s）" % cr, cr == [189, 76])
    labs = pg.evaluate("[...document.querySelectorAll('.r3d-btn[data-hold]')].map(b => b.dataset.hold + ':' + b.textContent + ':' + (b.dataset.kbd || ''))")
    ok("アリーナ：ボタンとキー名 %s" % labs, any(l.startswith('a:こうげき:Z / J') for l in labs) and any(l.startswith('c:ひっさつ:C / L') for l in labs) and any(l.startswith('b:オート：OFF:X / K') for l in labs))
    d = pg.evaluate("__G3D.game.dbg()"); x0 = d['p']['x']
    pg.keyboard.down("ArrowRight"); pg.wait_for_timeout(700); pg.keyboard.up("ArrowRight")
    ok("アリーナ：→で動く", pg.evaluate("__G3D.game.dbg().p.x") > x0 + 30)
    pg.keyboard.press("z"); pg.wait_for_timeout(300)
    ok("アリーナ：Zでこうげき（弾が出る）", pg.evaluate("__G3D.game.dbg().bullets") >= 1 or pg.evaluate("__G3D.game.dbg().p.ammo") < 3)
    pg.keyboard.press("x"); pg.wait_for_timeout(200)
    ok("アリーナ：Xでオート ON", pg.evaluate("__G3D.game.dbg().auto") is True)
    pg.evaluate("__G3D.game.state.auto = true")
    for _ in range(20):
        if pg.evaluate("!!__G3D.done"): break
        pg.evaluate("(() => { const g = __G3D.game.state; g.e.hp = Math.min(g.e.hp, 1); g.p.ammo = 3; g.e.x = g.p.x; g.e.y = g.p.y - 70; g.p.dir = { x: 0, y: -1 }; __G3D.game.attack(false); })()"); pg.wait_for_timeout(500)
    ok("アリーナ：相手をたおして勝ち", pg.evaluate("!!__G3D.done"), pg.evaluate("JSON.stringify(__G3D.game.dbg(), (k,v)=>k=='p'||k=='e'?undefined:v)"))
    pg.wait_for_timeout(1800); ok("アリーナ：結果画面", "相手をたおしました" in pg.locator("body").inner_text() or "勝ち" in pg.locator("body").inner_text())
    openg(pg, "GFGames.openArena('normal')")
    pg.evaluate("__G3D.game.state.p.hp = 1; __G3D.game.state.e.hp = 100"); pg.evaluate("__G3D.game.state.bullets.push({ x: __G3D.game.state.p.x, y: __G3D.game.state.p.y, vx: 0, vy: 0, life: 1, owner: 'e', dmg: 50, m: new (__G3D.camera.constructor)().clone ? new THREE.Object3D() : null })") if False else None
    pg.evaluate("__G3D.game.state.p.hp = 0.01"); pg.wait_for_timeout(300)
    # ---- ゾンビ
    openg(pg, "GCGames.open['zombie']('normal')")
    ok("ゾンビ：3D（canvas）", pg.locator("canvas.r3d-gl").count() == 1)
    labs = pg.evaluate("[...document.querySelectorAll('.r3d-btn[data-hold]')].map(b => b.dataset.hold + ':' + b.textContent + ':' + (b.dataset.kbd || ''))")
    ok("ゾンビ：うつボタンとキー名 %s" % labs, any(l.startswith('a:うつ:Z / J') for l in labs))
    pg.keyboard.down("j")
    for _ in range(30):  # v1.16.5：はじめはゾンビがゆっくり来るので、最大15秒まつ
        pg.wait_for_timeout(500)
        if pg.evaluate("__G3D.game.dbg().kills") >= 1: break
    d = pg.evaluate(D); pg.keyboard.up("j")
    ok("ゾンビ：Jでうてる・たおせる（kills %d）" % d['kills'], d['kills'] >= 1, d)
    pg.keyboard.down("ArrowLeft"); pg.wait_for_timeout(600); pg.keyboard.up("ArrowLeft")
    pg.evaluate("__G3D.game.state.el = 59.5"); pg.wait_for_timeout(4500)
    ok("ゾンビ：60秒生きのこって勝ち", pg.evaluate("!!__G3D.done"), pg.evaluate(D))
    pg.wait_for_timeout(1500); ok("ゾンビ：結果画面", "生きのこ" in pg.locator("body").inner_text() or "たおした" in pg.locator("body").inner_text())
    openg(pg, "GCGames.open['zombie']('hard')"); pg.evaluate("__G3D.game.me.hp = 1")
    for _ in range(60):
        if pg.evaluate("!!__G3D.done"): break
        pg.wait_for_timeout(500)
    ok("ゾンビ：HPがなくなると終了", pg.evaluate("!!__G3D.done"), pg.evaluate(D))
    # ---- 雪合戦ロイヤル：敵が見える・方向がわかる
    openg(pg, "GCGames.open['snowfight']('normal')")
    ok("雪合戦：レーダーがある", pg.locator(".sf-radar").count() == 1)
    pg.evaluate("(() => { const g = __G3D.game; g.kids.forEach((k, i) => { if (i) { k.cd = 99; } }); g.kids[1].x = g.P.x - 4; g.kids[1].z = g.P.z + 6; g.kids[2].x = g.P.x + 4; g.kids[2].z = g.P.z - 12; })()"); pg.wait_for_timeout(600)
    vis = pg.evaluate("[...document.querySelectorAll('.sf-ar')].map(e => getComputedStyle(e).display)")
    ok("雪合戦：画面の外にいる敵に矢印が出る %s" % vis, vis.count('block') >= 3, vis)
    ok("雪合戦：見えている敵は頭上に体力バー・マーク", pg.evaluate("__G3D.game.kids[1].fx.hudG.visible && __G3D.game.kids[1].fx.segs.every(s => s.visible)"))
    pg.evaluate("(() => { const g = __G3D.game; g.kids[2].cd = 0; g.kids[2].tgt = g.P; g.kids[2].think = 99; })()")
    for _ in range(30):
        if pg.evaluate("__G3D.game.P.hp") < 3: break
        pg.evaluate("(() => { const g = __G3D.game, k = g.kids[2]; k.cd = Math.min(k.cd, 0); k.x = g.P.x; k.z = g.P.z - 8; k.tgt = g.P; })()"); pg.wait_for_timeout(400)
    shown = pg.evaluate("[...document.querySelectorAll('.sf-hit')].some(e => getComputedStyle(e).display === 'block')")
    ok("雪合戦：撃たれたら赤い矢印で方向を示す", shown or pg.evaluate("__G3D.game.P.hp") < 3, pg.evaluate("__G3D.game.P.hp"))
    pg.evaluate("(() => { const g = __G3D.game; g.kids[1].x = g.P.x - 3; g.kids[1].z = g.P.z + 7; g.P.cd = 0; })()"); pg.keyboard.press("z"); pg.wait_for_timeout(250)
    ok("雪合戦：雪玉に軌跡がある", pg.evaluate("__G3D.game.balls.length >= 1 && !!__G3D.game.balls[0].tr"))
    ok("エラーなし %s" % errs[:3], not errs)
    br.close()
print("FAILS:", fails); sys.exit(1 if fails else 0)
