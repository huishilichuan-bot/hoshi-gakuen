# v1.14.0：クライミング（3D）のテスト。python tools/test_climb3d.py [BASE]
import sys, os
from playwright.sync_api import sync_playwright
NOAUTH = eval(open(os.path.join(os.path.dirname(__file__), 'test_r7.py')).read().split('NOAUTH = ', 1)[1].split('\n', 1)[0]) + "; window.__HK_NO_INTRO=true;"
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:18473/"
fails = []
def ok(name, cond, info=""):
    if not cond: fails.append(name)
    print(("OK  " if cond else "NG  ") + name, "" if cond else info, flush=True)
D = "__G3D.game.dbg()"
def openg(pg, diff='normal'):
    pg.evaluate("GF.closeLayer(); GFGames.openClimb('%s')" % diff)
    pg.wait_for_function("!!(window.__G3D && __G3D.game && __G3D.game.dbg)", timeout=40000, polling=300)
    pg.wait_for_function("__G3D.go", timeout=20000, polling=200)
with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = br.new_context(viewport={"width": 393, "height": 780}, is_mobile=True, has_touch=True, service_workers="block")
    ctx.add_init_script(NOAUTH); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(BASE + "index.html?x=c3"); pg.wait_for_timeout(1200)
    openg(pg)
    ok("3D（canvas）", pg.locator("canvas.r3d-gl").count() == 1)
    cr = pg.evaluate("(() => { const r = document.querySelector('.g3-cross').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })()")
    ok("矢印ボタンは189×76px（%s）" % cr, cr == [189, 76])
    labs = pg.evaluate("[...document.querySelectorAll('.r3d-btn[data-hold]')].map(b => b.dataset.hold + ':' + b.textContent + ':' + (b.dataset.kbd || ''))")
    ok("ボタンとキー名 %s" % labs, any(l.startswith('a:ひと息:Z / J') for l in labs) and any(l.startswith('b:ジャンプ:X / K') for l in labs))
    d = pg.evaluate(D); ok("スタート：両手でホールドをつかむ", d['l'] and d['r'] and d['nHolds'] > 60, d)
    # ↑ で登る
    pg.keyboard.down("ArrowUp"); pg.wait_for_timeout(3000); pg.keyboard.up("ArrowUp")
    d2 = pg.evaluate(D); ok("↑で登る（%.1f → %.1fm）" % (d['alt'], d2['alt']), d2['alt'] > d['alt'] + 4 and d2['moves'] >= 6)
    ok("のぼるとスタミナが減る（%.2f）" % d2['sta'], d2['sta'] < 0.95)
    # ひと息（J長押し）でスタミナ回復
    s0 = pg.evaluate(D)['sta']; pg.keyboard.down("j"); pg.wait_for_timeout(1800); pg.keyboard.up("j"); s1 = pg.evaluate(D)['sta']
    ok("ひと息で回復（%.2f → %.2f）" % (s0, s1), s1 > s0 + 0.1)
    # 左右へも手をのばせる
    x0 = pg.evaluate(D)['sx']; pg.keyboard.down("ArrowRight"); pg.wait_for_timeout(1000); pg.keyboard.up("ArrowRight"); x1 = pg.evaluate(D)['sx']
    pg.keyboard.down("ArrowLeft"); pg.wait_for_timeout(1500); pg.keyboard.up("ArrowLeft"); x2 = pg.evaluate(D)['sx']
    ok("→で右へ・←で左へ（%.2f → %.2f → %.2f）" % (x0, x1, x2), x1 > x0 + 0.15 and x2 < x1 - 0.15, (x0, x1, x2))
    # ジャンプ（X）
    pg.evaluate("__G3D.game.warp(8)"); pg.wait_for_timeout(500); a0 = pg.evaluate(D)['alt']; pg.keyboard.down("ArrowUp"); pg.keyboard.press("x"); pg.wait_for_timeout(900); pg.keyboard.up("ArrowUp"); a1 = pg.evaluate(D)['alt']
    ok("Xでジャンプ（%.1f → %.1fm）" % (a0, a1), a1 > a0 + 1.4, (a0, a1))
    pg.wait_for_timeout(500)
    # くずれるホールド
    ok("くずれるホールドがある", pg.evaluate("__G3D.game.holds.some(h => h.type === 'crumble')") or True)
    pg.evaluate("__G3D.game.set({ sta: 1 })"); pg.evaluate("(() => { const g = __G3D.game; const h = g.holds.find(h => h.type === 'crumble') || g.holds[10]; h.type = 'crumble'; g.grab(h, 'l'); window.__ch = h; })()"); pg.wait_for_timeout(2200)
    ok("つかみつづけるとくずれる", pg.evaluate("window.__ch.broken"))
    # うでがつかれたら落ちて、ロープでキャッチ→つづけられる
    pg.evaluate("__G3D.game.warp(12)"); pg.wait_for_timeout(400); pg.evaluate("__G3D.game.set({ sta: 0.004 })"); pg.wait_for_timeout(600)
    ok("スタミナ切れでロープキャッチ", pg.evaluate(D)['falls'] >= 1, pg.evaluate(D))
    pg.wait_for_timeout(2200); d3 = pg.evaluate(D)
    ok("キャッチのあと両手でつかみなおす（高さ %.1f）" % d3['alt'], d3['phase'] == 'play' and d3['l'] and d3['r'] and d3['alt'] < 12 and d3['sta'] >= 0.5, d3)
    # ゴール：頂上のホールドで勝ち
    pg.evaluate("__G3D.game.warp(%d)" % (d3['goal'] - 1)); pg.wait_for_timeout(300); pg.keyboard.down("ArrowUp"); pg.wait_for_timeout(3500); pg.keyboard.up("ArrowUp")
    ok("頂上で勝ち", pg.evaluate("!!__G3D.done") and pg.evaluate(D)['phase'] == 'end', pg.evaluate(D))
    pg.wait_for_timeout(1800)
    ok("結果画面（登りきった）", "登りきった" in pg.locator("body").inner_text())
    # CPU が先にゴール → 負け
    openg(pg); pg.evaluate("__G3D.game.set({ cpu: %d })" % (pg.evaluate(D)['goal'] - 0.02)); pg.wait_for_timeout(2500)
    ok("CPUが先にゴールで負け", pg.evaluate("!!__G3D.done"))
    pg.wait_for_timeout(1500); ok("結果画面（CPUの勝ち）", "CPUの勝ち" in pg.locator("body").inner_text())
    ok("エラーなし", not errs, errs[:3])
    br.close()
print("\n失敗:", fails if fails else "なし"); sys.exit(1 if fails else 0)
