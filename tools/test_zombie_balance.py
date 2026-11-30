# v1.16.5：ゾンビサバイバルのバランス。はじめはやさしく、ふつうでも勝てる（ボットが60秒生きのこる）、後半はふえる。python tools/test_zombie_balance.py [BASE]
import sys, os, time, math
from playwright.sync_api import sync_playwright
NOAUTH = eval(open(os.path.join(os.path.dirname(__file__), 'test_r7.py')).read().split('NOAUTH = ', 1)[1].split('\n', 1)[0]) + "; window.__HK_NO_INTRO=true;"
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:18473/"
fails = []
def ok(name, cond, info=""):
    if not cond: fails.append(name)
    print(("OK  " if cond else "NG  ") + name, "" if cond else info, flush=True)
D = "(() => { const d = __G3D.game.dbg(); const m = d.me; delete d.me; d.mx = m.x; d.my = m.y; d.zp = __G3D.game.state.zs.filter(z => !z.dead).map(z => [Math.round(z.x), Math.round(z.y)]); d.ip = __G3D.game.state.items.map(i => [i.kind, Math.round(i.x), Math.round(i.y)]); return d; })()"
with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = br.new_context(viewport={"width": 393, "height": 780}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block")
    ctx.add_init_script(NOAUTH); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE + "index.html?x=zb"); pg.wait_for_timeout(1200)
    pg.evaluate("GF.closeLayer(); GCGames.open['zombie']('normal')")
    pg.wait_for_function("!!(window.__G3D && __G3D.game && __G3D.game.dbg)", timeout=40000, polling=300)
    zb = pg.evaluate("__G3D.game.ZB")
    ok("ふつう：HP150・1回10ダメージ・1秒無敵", zb['hp'] == 150 and zb['dmg'] == 10 and zb['inv'] == 1.0, zb)
    ok("はじめの出現は2.5秒後・間かく1.9秒・同時に9体まで", zb['spawn0'] == 2.5 and zb['spawnBase'] == 1.9 and zb['cap'] == 9, zb)
    # ボット：うちつづけ、近いゾンビからにげ、❤️⚡を拾う
    pg.keyboard.down("j"); held = set(); shot20 = shot45 = False; hp20 = None; maxZ = [0, 0, 0]; got = 0
    t0 = time.time()
    while time.time() - t0 < 240:
        d = pg.evaluate(D)
        if d['done'] or d['over']: break
        w = d['wave']; maxZ[w - 1] = max(maxZ[w - 1], d['zombies'])
        if d['el'] >= 20 and hp20 is None: hp20 = d['hp']
        if d['el'] >= 20 and not shot20: pg.screenshot(path="/workspace/look-zombie-early.png"); shot20 = True
        if d['el'] >= 45 and not shot45: pg.screenshot(path="/workspace/look-zombie-late.png"); shot45 = True
        vx = vy = 0.0
        for zx, zy in d['zp']:
            dx, dy = d['mx'] - zx, d['my'] - zy; dd = math.hypot(dx, dy) or 1
            if dd < 140: vx += dx / dd * (140 - dd) / 140; vy += dy / dd * (140 - dd) / 140
        if d['ip'] and (d['hp'] < d['max'] * 0.8 or any(i[0] == 'bolt' for i in d['ip'])):
            k, ix, iy = min(d['ip'], key=lambda i: math.hypot(i[1] - d['mx'], i[2] - d['my']))
            dx, dy = ix - d['mx'], iy - d['my']; dd = math.hypot(dx, dy) or 1; vx += dx / dd * 0.8; vy += dy / dd * 0.8
        vx += (180 - d['mx']) / 400; vy += (250 - d['my']) / 500  # まんなか寄り
        want = set()
        if vx > 0.15: want.add("ArrowRight")
        if vx < -0.15: want.add("ArrowLeft")
        if vy > 0.15: want.add("ArrowDown")
        if vy < -0.15: want.add("ArrowUp")
        for k in held - want: pg.keyboard.up(k)
        for k in want - held: pg.keyboard.down(k)
        held = want
        pg.wait_for_timeout(60)
    for k in held: pg.keyboard.up(k)
    pg.keyboard.up("j")
    d = pg.evaluate(D)
    print("result", {k: d[k] for k in ('el', 'hp', 'kills', 'hits', 'over', 'done')}, "hp20", hp20, "maxZ per wave", maxZ)
    ok("ふつう：はじめの20秒はやさしい（HP %s 残り）" % hp20, hp20 is not None and hp20 >= 100, hp20)
    ok("ふつう：ボットが60秒生きのこって勝てる", d['el'] >= 60 and d['hp'] > 0, d)
    ok("後半はゾンビがふえる（ウェーブごとの最大 %s）" % maxZ, maxZ[2] > maxZ[0], maxZ)
    ok("エラーなし", not errs, errs[:3])
    br.close()
print("\n失敗:", fails if fails else "なし"); sys.exit(1 if fails else 0)
