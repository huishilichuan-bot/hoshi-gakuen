# v1.14.0：ラケット部（テニス・卓球・バドミントン・ビーチバレー）が別々のゲームで、3Dで遊べるか。python tools/test_rally3d.py [BASE]
import sys, os, time
from playwright.sync_api import sync_playwright
NOAUTH = eval(open(os.path.join(os.path.dirname(__file__), 'test_r7.py')).read().split('NOAUTH = ', 1)[1].split('\n', 1)[0]) + "; window.__HK_NO_INTRO=true;"
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:18473/"
fails = []
def ok(name, cond, info=""):
    if not cond: fails.append(name)
    print(("OK  " if cond else "NG  ") + name, "" if cond else info, flush=True)
with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = br.new_context(viewport={"width": 393, "height": 780}, is_mobile=True, has_touch=True, service_workers="block")
    ctx.add_init_script(NOAUTH); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(BASE + "index.html?x=r3"); pg.wait_for_timeout(1200)
    ents = pg.evaluate("HMCatalog.entries(['tennis','pingpong','badminton','beachvolley','kart'].map(id => (GCGames.list ? GCGames.list() : []).find(g => g.id === id) || { id, n: id }))")
    ids = [e['id'] for e in ents]
    ok("4つが別々の項目（グループなし）", all(i in ids for i in ['tennis', 'pingpong', 'badminton', 'beachvolley']) and not any(e.get('group') for e in ents), ids)
    ok("ラケット部のグループがない", pg.evaluate("!HMCatalog.GROUPS.some(g => g.id === 'pack-racket')"))
    for gid, word in (('badminton', 'スマッシュ'), ('beachvolley', 'スパイク')):
        pg.evaluate("GF.closeLayer(); GCGames.open['%s']('normal')" % gid)
        pg.wait_for_function("!!(window.__G3D && __G3D.game && __G3D.game.dbg)", timeout=40000, polling=300); pg.wait_for_timeout(1200)
        cr = pg.evaluate("(() => { const r = document.querySelector('.g3-lr, .g3-cross, .r3d-arrows'); return !!r; })()")
        ok(gid + "：矢印ボタンがある", cr)
        ok(gid + "：3D（canvas）", pg.locator("canvas").count() >= 1)
        # ボット：ボールの予測へ動いて、サーブして、点が入る
        t0 = time.time(); held = None; pts = 0; mx = 0
        while time.time() - t0 < 40:
            d = pg.evaluate("__G3D.game.dbg()")
            pts = d['my'] + d['op']; mx = max(mx, d['rallyN'])
            if d['phase'] == 'serve' and d['server'] == 'me': pg.keyboard.press("Space")
            if d['phase'] == 'rally' and d['hitter'] == 'cpu' and d['tc'] < 0.2 and pg.evaluate("__G3D.game.dbg().swingAt") < pg.evaluate("performance.now()") and not d.get('_p'):
                pg.keyboard.press("Space")
            tgt = d['pred']['x'] if (d['pred'] and d['hitter'] == 'cpu') else None
            dx = (tgt - d['px']) if tgt is not None else -d['px']
            th = 0.25 if tgt is not None else 0.4
            want = "ArrowLeft" if dx > th else ("ArrowRight" if dx < -th else None)
            if want != held:
                if held: pg.keyboard.up(held)
                if want: pg.keyboard.down(want)
                held = want
            if mx >= 3: break
            pg.wait_for_timeout(40)
        if held: pg.keyboard.up(held)
        ok(gid + "：ラリーが続く（最長%d）" % mx, mx >= 3)
        t1 = time.time()  # 動かないでいると、あいてに点が入る
        while time.time() - t1 < 40:
            d = pg.evaluate("__G3D.game.dbg()")
            if d['phase'] == 'serve' and d['server'] == 'me': pg.keyboard.press("Space")
            if d['op'] + d['my'] > pts: break
            pg.wait_for_timeout(100)
        ok(gid + "：点が入る（%d-%d）" % (d['my'], d['op']), d['op'] + d['my'] > pts)
        lab = pg.evaluate("[...document.querySelectorAll('.r3d-btn')].map(b => b.textContent).join('|')")
        ok(gid + "：ボタン名（%s）" % lab, ('サーブ' in lab) or (word in lab) or ('打つ' in lab))
    ok("エラーなし", not errs, errs[:3])
    br.close()
print("\n失敗:", fails if fails else "なし"); sys.exit(1 if fails else 0)
