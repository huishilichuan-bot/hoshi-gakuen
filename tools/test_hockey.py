# v1.13.0：ネオンホッケーのパックが端・角で止まらないこと。python tools/test_hockey.py [BASE]
# 4つの角それぞれで「CPUのマレットが重なったまま」「自分のマレットが押し付けたまま」のどちらでも、パックが角から出ていくことを確かめる
import sys, os
from playwright.sync_api import sync_playwright
NOAUTH = eval(open(os.path.join(os.path.dirname(__file__), 'test_r7.py')).read().split('NOAUTH = ', 1)[1].split('\n', 1)[0]) + "; window.__HK_NO_INTRO=true;"
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:18473/"
fails = []
def ok(name, cond, info=""):
    if not cond: fails.append(name)
    print(("OK  " if cond else "NG  ") + name, "" if cond else info, flush=True)
SETUP = """([diff]) => { GF.closeLayer(); GCGames.open['hockey'](diff); }"""
CASE = """([ci, who, secs]) => new Promise((res) => {
  const g = window.__pro, d = g.dbg(), pk = d.pk, me = d.me, cp = d.cp;
  d.setPause(0);
  const sx = ci % 2 ? 1 : -1, sy = ci < 2 ? -1 : 1;
  const cxp = sx < 0 ? d.L + pk.r + 1 : d.R - pk.r - 1, cyp = sy < 0 ? d.T + pk.r + 1 : d.B - pk.r - 1;
  pk.x = cxp; pk.y = cyp; pk.vx = pk.vy = 0;
  const m = who === 'cpu' ? cp : me; m.x = cxp - sx * -12; m.y = cyp - sy * -12;   // マレットがパックにかぶさる
  const base = d.kicks(), t0 = performance.now(); let out = false, tOut = null, maxD = 0, hold = who === 'me'; const sc0 = d.score.join();
  const f = () => {
    const dd = Math.hypot(pk.x - cxp, pk.y - cyp); maxD = Math.max(maxD, dd);
    if (hold) { const r = document.querySelector('.pro-cv').getBoundingClientRect(); document.querySelector('.pro-cv').dispatchEvent(new PointerEvent('pointermove', { pointerId: 3, bubbles: true, clientX: r.left + cxp * r.width / g.W, clientY: r.top + (cyp + 30) * r.height / g.H, buttons: 1 })); }
    if (dd > 110 && !out) { out = d.score.join() === sc0; tOut = Math.round(performance.now() - t0); if (!out) { return res({ out: false, why: 'goal/reset', score: d.score.slice() }); } }
    if (performance.now() - t0 > secs * 1000) return res({ out, tOut, maxD: Math.round(maxD), kicks: d.kicks() - base, score: d.score.slice() });
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
})"""
with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = br.new_context(viewport={"width": 400, "height": 700}, service_workers="block")
    ctx.add_init_script(NOAUTH); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE + "index.html?x=hkt"); pg.wait_for_timeout(1200)
    for diff in ["easy", "ultra"]:
        for who in ["cpu", "me"]:
            for ci, nm in enumerate(["左上", "右上", "左下", "右下"]):
                pg.evaluate(SETUP, [diff]); pg.wait_for_function("!!(window.__pro && __pro.dbg)", timeout=20000, polling=200); pg.wait_for_timeout(300)
                if who == 'me':
                    pg.evaluate("() => { const cv = document.querySelector('.pro-cv'); const r = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 3, bubbles: true, clientX: r.left + 100, clientY: r.top + 500, buttons: 1 })); }")
                r = pg.evaluate(CASE, [ci, who, 5])
                ok(f"{diff}・{'CPU' if who == 'cpu' else 'じぶん'}がかぶさったまま・{nm}の角でも止まらない（{r.get('tOut')}ms で出た）", r['out'] and r['tOut'] < 3000, r)
    ok("ページエラーなし", not errs, errs[:2])
    br.close()
print("\nFAILED" if fails else "\nALL OK", fails)
sys.exit(1 if fails else 0)
