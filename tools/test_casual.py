# v1.16.6〜：かんたん・ハマる系ミニゲーム。python tools/test_casual.py [BASE]
import sys, os, time
from playwright.sync_api import sync_playwright
NOAUTH = eval(open(os.path.join(os.path.dirname(__file__), 'test_r7.py')).read().split('NOAUTH = ', 1)[1].split('\n', 1)[0]) + "; window.__HK_NO_INTRO=true;"
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:18473/"
fails = []
def ok(name, cond, info=""):
    if not cond: fails.append(name)
    print(("OK  " if cond else "NG  ") + name, "" if cond else info, flush=True)
def val(n, op):
    s, k = op
    return max(0, int(n + k if s == "+" else n - k if s == "−" else n * k if s == "×" else n // k))
with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = br.new_context(viewport={"width": 393, "height": 800}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block")
    ctx.add_init_script(NOAUTH); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE + "index.html?x=cas"); pg.wait_for_timeout(1500)
    ok("ぐんだんラン：ゲーム一覧にある", pg.evaluate("HMGames.list.some(g => g.id === 'crowdrun')"))
    def crowd(mode, shot=None):
        pg.evaluate("localStorage.removeItem('hm-casual-lv:crowdrun:easy'); GF.closeLayer && GF.closeLayer(); GCGames.open.crowdrun('easy')")
        pg.wait_for_timeout(500)
        box = pg.locator(".hg canvas").bounding_box()
        t0 = time.time(); took = False
        while time.time() - t0 < 60:
            d = pg.evaluate("__CR.dbg()")
            if d['over'] or d['phase'] == 'done': break
            if d['next']:
                a, b = val(d['n'], d['next'][0]), val(d['n'], d['next'][1])
                left = (a >= b) if mode == "best" else (a < b)
                x = box['x'] + box['width'] * (0.25 if left else 0.75)
                pg.mouse.move(x, box['y'] + box['height'] * 0.8); pg.mouse.down(); pg.mouse.up()
            if shot and not took and d['cam'] > d['endY'] * 0.45: pg.screenshot(path=shot); took = True
            pg.wait_for_timeout(80)
        pg.wait_for_timeout(1500)
        return pg.evaluate("__CR.dbg()")
    d = crowd("best", "/workspace/look-game-crowdrun.png")
    ok("ぐんだんラン：よいゲートをえらぶと勝てる（のこり %d人）" % d['n'], d['phase'] == 'done' and d['n'] > 0 and d['en'] == 0 and d['tw'] == 0, d)
    ok("ぐんだんラン：勝つとレベルが上がる", pg.evaluate("localStorage.getItem('hm-casual-lv:crowdrun:easy')") == "2")
    d = crowd("worst")
    ok("ぐんだんラン：わるいゲートばかりだと負ける", d['phase'] == 'done' and d['n'] == 0, d)
    ok("エラーなし", not errs, errs[:3])
    br.close()
print("\n失敗:", fails if fails else "なし"); sys.exit(1 if fails else 0)
