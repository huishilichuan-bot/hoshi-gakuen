# v1.13.0：スカイダイビング — パラシュートをひらくと、カメラが真上からの視点になめらかに切り替わる。python tools/test_skydive_top.py [BASE]
import sys, os
from playwright.sync_api import sync_playwright
NOAUTH = eval(open(os.path.join(os.path.dirname(__file__), 'test_r7.py')).read().split('NOAUTH = ', 1)[1].split('\n', 1)[0]) + "; window.__HK_NO_INTRO=true;"
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:18473/"
SHOT = os.environ.get("SHOT")
fails = []
def ok(name, cond, info=""):
    if not cond: fails.append(name)
    print(("OK  " if cond else "NG  ") + name, "" if cond else info, flush=True)
GET = """() => { const s = window.__G3D, c = s.camera, d = s.game.dbg(); const f = new c.position.constructor(); c.getWorldDirection(f); return { ph: d.phase, alt: d.alt, x: d.x, z: d.z, cy: c.position.y, cx: c.position.x, cz: c.position.z, dy: f.y, up: [c.up.y, c.up.z] }; }"""
with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = br.new_context(viewport={"width": 393, "height": 780}, is_mobile=True, has_touch=True, service_workers="block")
    ctx.add_init_script(NOAUTH); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE + "index.html?x=sd"); pg.wait_for_timeout(1200)
    pg.evaluate("GF.closeLayer(); GCGames.open['skydive']('normal')")
    pg.wait_for_function("window.__G3D && window.__G3D.game && !window.__G3D.dead && __G3D.go", timeout=30000, polling=300)
    # 高いところ（フリーフォール中）はふつうの追いかけ視点（まだ真上ではない）
    pg.wait_for_timeout(1500); a = pg.evaluate(GET)
    ok("フリーフォール中は真上視点ではない（カメラの向き y=%.2f）" % a["dy"], a["ph"] == "fall" and a["dy"] > -0.99, a)
    # 600m より下で「ひらく」
    pg.wait_for_function("window.__G3D.game.dbg().alt < 560", timeout=60000, polling=200)
    pg.keyboard.press(" "); pg.wait_for_timeout(120); b0 = pg.evaluate(GET)
    ok("ひらくと chute になる", b0["ph"] == "chute", b0)
    seq = []
    for i in range(6):
        pg.wait_for_timeout(250); seq.append(pg.evaluate(GET))
    dys = [round(q["dy"], 2) for q in seq]
    ok("カメラが少しずつ真下へ向いていく（なめらか）%s" % dys, all(dys[i + 1] <= dys[i] + 0.02 for i in range(5)) and dys[0] > dys[-1])
    pg.wait_for_timeout(1200); c = pg.evaluate(GET)
    ok("1.5秒ほどで、ほぼ真上から見下ろす視点（y=%.3f）" % c["dy"], c["dy"] < -0.97, c)
    ok("カメラはダイバーの真上（横ずれ %.1fm）" % max(abs(c["cx"] - c["x"]), abs(c["cz"] - c["z"])), abs(c["cx"] - c["x"]) < 3 and abs(c["cz"] - c["z"]) < 3, c)
    # 画面の右＝世界の -x、上＝+z のまま：→ を押すと x が減る
    x0 = pg.evaluate("__G3D.game.dbg().x"); pg.keyboard.down("ArrowRight"); pg.wait_for_timeout(700); x1 = pg.evaluate("__G3D.game.dbg().x"); pg.keyboard.up("ArrowRight")
    ok("真上視点でも → で画面の右へ進む", x1 < x0 - 0.5, (x0, x1))
    if SHOT: pg.screenshot(path=SHOT)
    # 着地まで
    pg.wait_for_function("window.__G3D.game.dbg().phase === 'landed' || window.__G3D.game.dbg().phase === 'end'", timeout=60000, polling=300)
    ok("そのまま着地できる", True)
    ok("エラーなし", not errs, errs[:2])
    br.close()
print("\nFAILED" if fails else "\nALL OK", fails)
sys.exit(1 if fails else 0)
