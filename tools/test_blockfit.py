# v1.13.0：ブロックはめ（ブロックブラスト風）— 下のブロックをつかんで盤へドラッグ→はなして置ける／置けない場所では元にもどる／影が出る。python tools/test_blockfit.py [BASE]
import sys, os
from playwright.sync_api import sync_playwright
NOAUTH = eval(open(os.path.join(os.path.dirname(__file__), 'test_r7.py')).read().split('NOAUTH = ', 1)[1].split('\n', 1)[0]) + "; window.__HK_NO_INTRO=true;"
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:18473/"
SHOT = os.environ.get("SHOT")
fails = []
def ok(name, cond, info=""):
    if not cond: fails.append(name)
    print(("OK  " if cond else "NG  ") + name, "" if cond else info, flush=True)
with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for kind in ["mouse", "touch"]:
        ctx = br.new_context(viewport={"width": 393, "height": 760}, is_mobile=(kind == "touch"), has_touch=(kind == "touch"), service_workers="block")
        ctx.add_init_script(NOAUTH); pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "index.html?x=bf"); pg.wait_for_timeout(1200)
        pg.evaluate("GF.closeLayer(); GCGames.open['blockfit']('easy')"); pg.wait_for_timeout(600)
        n0 = lambda: pg.evaluate("() => document.querySelectorAll('.bf .hg-cell').length")
        ok(f"[{kind}] 盤は8×8", n0() == 64)
        colored = lambda: pg.evaluate("() => [...document.querySelectorAll('.bf .hg-cell')].filter(e => (e.style.background.includes('rgb(') && !e.style.background.includes('rgba('))).length")
        pieceSize = pg.evaluate("() => { const b = document.querySelector('.bf-p[data-k=\"0\"]'); return b.querySelectorAll('i').length; }")
        cnt = pg.evaluate("() => [...document.querySelector('.bf-p[data-k=\"0\"]').querySelectorAll('i')].filter(i => i.style.background.includes('179') || i.style.background.includes('b39ddb')).length")
        pb = pg.locator('.bf-p[data-k="0"]').bounding_box(); sx, sy = pb["x"] + pb["width"] / 2, pb["y"] + pb["height"] / 2
        cell = pg.locator('.bf .hg-cell').nth(27).bounding_box(); tx, ty = cell["x"] + cell["width"] / 2, cell["y"] + cell["height"] / 2
        # 影の確認：ドラッグ中に盤のマスが光る
        def drag(to_x, to_y, lift_for_touch=True):
            if kind == "mouse":
                pg.mouse.move(sx, sy); pg.mouse.down(); pg.mouse.move((sx + to_x) / 2, (sy + to_y) / 2, steps=6); pg.mouse.move(to_x, to_y, steps=6)
            else:
                cdp = ctx.new_cdp_session(pg)
                cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": sx, "y": sy}]})
                for k in range(1, 9): cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": sx + (to_x - sx) * k / 8, "y": sy + (to_y - sy) * k / 8}]}); pg.wait_for_timeout(20)
                drag.cdp = cdp
        def release():
            if kind == "mouse": pg.mouse.up()
            else: drag.cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        # マウスは指の56px上、タッチはもっと上にブロックが出る。そのぶん下を指すと目標のマスに合う
        liftpx = 56 if kind == "mouse" else None
        drag(tx, ty + (56 if kind == "mouse" else 100))
        pg.wait_for_timeout(100)
        shadow = pg.evaluate("() => [...document.querySelectorAll('.bf .hg-cell')].filter(e => e.style.boxShadow.includes('inset')).length")
        float_ = pg.evaluate("() => !!document.querySelector('.bf-float')")
        ok(f"[{kind}] ドラッグ中、指の上にブロックが出る", float_)
        ok(f"[{kind}] ドラッグ中、置く場所の影が盤に出る（{shadow}マス）", shadow >= 1)
        if SHOT: pg.screenshot(path=SHOT.replace(".png", f"-{kind}.png"))
        release(); pg.wait_for_timeout(200)
        placed = colored()
        ok(f"[{kind}] はなすとその場所に置ける（{placed}マス）", placed >= 1 and not pg.evaluate("() => !!document.querySelector('.bf-float')"))
        ok(f"[{kind}] 置いたブロックは下の候補から消える", pg.evaluate("() => !document.querySelector('.bf-p[data-k=\"0\"]')"))
        # 盤の外ではなす→置かれない
        before = colored()
        pb = pg.locator('.bf-p[data-k="1"]').bounding_box(); sx, sy = pb["x"] + pb["width"] / 2, pb["y"] + pb["height"] / 2
        drag(40, 200)
        pg.wait_for_timeout(100); release(); pg.wait_for_timeout(200)
        ok(f"[{kind}] 盤の外ではなすと元にもどる（置かれない）", colored() == before and pg.evaluate("() => !!document.querySelector('.bf-p[data-k=\"1\"]')"))
        # すでに埋まった場所の上→置けず元にもどる
        occ = pg.evaluate("() => [...document.querySelectorAll('.bf .hg-cell')].findIndex(e => (e.style.background.includes('rgb(') && !e.style.background.includes('rgba(')))")
        cell = pg.locator('.bf .hg-cell').nth(occ).bounding_box(); tx, ty = cell["x"] + cell["width"] / 2, cell["y"] + cell["height"] / 2
        before = colored()
        drag(tx, ty + (56 if kind == "mouse" else 100)); pg.wait_for_timeout(100); release(); pg.wait_for_timeout(200)
        ok(f"[{kind}] 埋まっている場所には置かれず元にもどる", colored() == before)
        ok(f"[{kind}] ページエラーなし", not errs, errs[:2])
        ctx.close()
    br.close()
print("\nFAILED" if fails else "\nALL OK", fails)
sys.exit(1 if fails else 0)
