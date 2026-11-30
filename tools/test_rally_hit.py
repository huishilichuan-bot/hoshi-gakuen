# v1.16.5：テニス・卓球・バドミントン・ビーチバレーは自動で打たない。押さないと返らない／タイミングよく押すと返る。python tools/test_rally_hit.py [BASE]
import sys, os, time
from playwright.sync_api import sync_playwright
NOAUTH = eval(open(os.path.join(os.path.dirname(__file__), 'test_r7.py')).read().split('NOAUTH = ', 1)[1].split('\n', 1)[0]) + "; window.__HK_NO_INTRO=true;"
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:18473/"
SHOT = "/workspace"
fails = []
def ok(name, cond, info=""):
    if not cond: fails.append(name)
    print(("OK  " if cond else "NG  ") + name, "" if cond else info, flush=True)
with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = br.new_context(viewport={"width": 393, "height": 780}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block")
    ctx.add_init_script(NOAUTH); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE + "index.html?x=rh"); pg.wait_for_timeout(1200)
    D = lambda: pg.evaluate("__G3D.game.dbg()")
    for gid in ('tennis', 'pingpong', 'badminton', 'beachvolley'):
        pg.evaluate("GF.closeLayer(); GCGames.open['%s']('normal')" % gid)
        pg.wait_for_function("!!(window.__G3D && __G3D.game && __G3D.game.dbg)", timeout=40000, polling=300); pg.wait_for_timeout(1200)
        held = [None]
        def move(d):
            tgt = d['pred']['x'] if (d['pred'] and d['hitter'] == 'cpu') else None
            dx = (tgt - d['px']) if tgt is not None else -d['px']
            th = 0.08 if gid == 'pingpong' else 0.25
            want = "ArrowLeft" if dx > th else ("ArrowRight" if dx < -th else None)
            if want != held[0]:
                if held[0]: pg.keyboard.up(held[0])
                if want: pg.keyboard.down(want)
                held[0] = want
        # A：位置はあわせるが「打つ」を押さない → 1回も打ち返さない
        t0 = time.time(); d = D(); start = d['my'] + d['op']; came = False
        while time.time() - t0 < 45:
            d = D()
            if d['phase'] == 'serve' and d['server'] == 'me': pg.keyboard.press("Space")
            if d['hitter'] == 'cpu' and d['phase'] == 'rally': came = True
            move(d)
            if came and d['my'] + d['op'] > start: break
            pg.wait_for_timeout(40)
        if held[0]: pg.keyboard.up(held[0]); held[0] = None
        ok(gid + "：押さないと打ち返さない（自動で打たない）", came and d['myHits'] == 0, {k: d[k] for k in ('myHits', 'rallyN', 'my', 'op', 'missWhy')})
        # B：ボールが来るタイミングで押す → 打ち返せる
        t0 = time.time(); shot = False; pressed_for = None; best = None
        while time.time() - t0 < 60:
            d = D()
            if d['phase'] == 'serve' and d['server'] == 'me': pg.keyboard.press("Space")
            move(d)
            if d['phase'] == 'rally' and d['hitter'] == 'cpu' and d['tc'] < 0.17 and pressed_for != d['rallyN']:
                pg.keyboard.press("Space"); pressed_for = d['rallyN']
            if d['myHits'] >= 1 and not shot:
                pg.wait_for_timeout(120); pg.screenshot(path=os.path.join(SHOT, "look-%s-hit.png" % gid)); shot = True
            if d['lastQ']: best = d['lastQ']
            if d['myHits'] >= 3: break
            pg.wait_for_timeout(30)
        if held[0]: pg.keyboard.up(held[0]); held[0] = None
        d = D()
        ok(gid + "：タイミングよく押すと打ち返せる（%d回）" % d['myHits'], d['myHits'] >= 2, {k: d[k] for k in ('myHits', 'rallyN', 'my', 'op', 'missWhy', 'win')})
        ok(gid + "：タイミングの質が記録される", best is not None and 'tq' in best, best)
        lab = pg.evaluate("[...document.querySelectorAll('.r3d-btn')].map(b => b.textContent).join('|')")
        ok(gid + "：画面に打つ／サーブのボタン（%s）" % lab, any(w in lab for w in ('打つ', 'サーブ', 'スマッシュ', 'スパイク')))
    ok("エラーなし", not errs, errs[:3])
    br.close()
print("\n失敗:", fails if fails else "なし"); sys.exit(1 if fails else 0)
