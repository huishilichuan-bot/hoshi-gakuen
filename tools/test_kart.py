# v1.13.0：カート（Polytrack ふう）のテスト。python tools/test_kart.py [BASE]
# ドリフト／アイテムのボタンがない・矢印が189×76・前/ブレーキ/左右で走れる・ジャンプで宙に浮く・ラップとゴール・リスタート(R)・ベストとゴーストが残る
import sys, os, json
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
    pg.goto(BASE + "index.html?x=kt"); pg.wait_for_timeout(1200)
    pg.evaluate("GF.closeLayer(); GCGames.open['kart']('normal')")
    pg.wait_for_function("!!(window.__KART && __KART.car)", timeout=40000, polling=300)
    ok("ドリフトのボタンがない", pg.locator('.r3d-btn.drift, [data-hold="drift"]').count() == 0)
    ok("アイテムのボタンがない", pg.locator('.r3d-btn.item, [data-item]').count() == 0 and pg.locator('.r3d-item').count() == 0)
    cr = pg.evaluate("(() => { const r = document.querySelector('.g3-cross').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.left), Math.round(innerHeight - r.bottom)]; })()")
    ok("矢印ボタンは189×76px・左下（%s）" % cr, cr[0] == 189 and cr[1] == 76 and cr[2] < 20 and cr[3] < 60)
    ok("矢印は上段に▲、下段に◀▼▶", pg.evaluate("(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(); const u = q('.g3-cross .up'), l = q('.g3-cross .left'), d = q('.g3-cross .down'), r = q('.g3-cross .right'); return u.bottom <= l.top + 1 && l.right <= d.left + 1 && d.right <= r.left + 1 && Math.abs((u.left + u.right) / 2 - (d.left + d.right) / 2) < 2; })()"))
    ok("リスタートボタンがある（R）", pg.locator('.kg-restart').count() == 1)
    # スタート前は動かない → GO で走れる
    pg.keyboard.down("ArrowUp"); pg.wait_for_timeout(600)
    ok("カウントダウン中は動かない", pg.evaluate("__KART.car.prog < 1 && !__KART.go"))
    pg.wait_for_function("!!(__KART.go)", timeout=20000, polling=200); pg.wait_for_timeout(2500)
    v = pg.evaluate("Math.hypot(__KART.car.vx, __KART.car.vz)")
    ok("↑で加速する（%.1f m/s）" % v, v > 12)
    ok("自分の車が表示されている（姿勢の数値が正常）", pg.evaluate("__KART.carM.matrixWorld.elements.every(Number.isFinite) && __KART.carM.visible"))
    ok("ライバルとBESTのラベルがある", pg.evaluate("__KART.rivalM.children.some(c => c.isSprite)") and pg.evaluate("__KART.pbM.children.some(c => c.isSprite)"))
    pg.keyboard.up("ArrowUp"); pg.keyboard.down("ArrowDown"); pg.wait_for_timeout(2500)
    v2 = pg.evaluate("Math.hypot(__KART.car.vx, __KART.car.vz)")
    ok("↓でブレーキがかかる（%.1f → %.1f m/s）" % (v, v2), v2 < v - 8)
    pg.keyboard.up("ArrowDown")
    # ハンドル：右キーで画面の右へ（カートの進む向きが右へ回る＝yaw が減る）
    pg.evaluate("__KART.warp(30, 0, 16)"); y0 = pg.evaluate("__KART.car.yaw"); pg.keyboard.down("ArrowUp"); pg.keyboard.down("ArrowRight"); pg.wait_for_timeout(500); y1 = pg.evaluate("__KART.car.yaw")
    ok("→で右へ曲がる", y1 < y0 - 0.08, (y0, y1)); pg.keyboard.up("ArrowRight"); pg.keyboard.down("ArrowLeft"); pg.wait_for_timeout(1100); y2 = pg.evaluate("__KART.car.yaw"); pg.keyboard.up("ArrowLeft")
    ok("←で左へ曲がる", y2 > y1 + 0.05, (y1, y2))
    # ジャンプ台
    pg.evaluate("__KART.warp(55, 0, 24)"); airs = 0
    for i in range(14):
        pg.wait_for_timeout(120); airs += 1 if not pg.evaluate("__KART.car.gr") else 0
    ok("ジャンプ台で宙に浮く（%dフレーム）" % airs, airs >= 3)
    pg.wait_for_timeout(1500); ok("着地して走りつづける", pg.evaluate("__KART.car.gr"))
    # ラップ：1周めの終わり → LAP 2/2
    pg.evaluate("__KART.warp(%d, 0, 22)" % (pg.evaluate("__KART.TR.N") - 25)); pg.wait_for_timeout(2000)
    ok("1周めをこえて LAP 2/2", pg.locator('.kg-lap').inner_text().startswith("LAP 2/2"), pg.locator('.kg-lap').inner_text())
    # リスタート（Rキー）
    pg.keyboard.press("r"); pg.wait_for_timeout(300)
    ok("Rでリスタート（位置・タイムがもどる）", pg.evaluate("__KART.car.prog < 3") and pg.locator('.kg-time').inner_text().startswith("0:00.0") and pg.locator('.kg-lap').inner_text().startswith("LAP 1/2"))
    pg.wait_for_function("!!(__KART.go)", timeout=20000, polling=200)
    pg.locator('.kg-restart').click(); pg.wait_for_timeout(300)
    ok("画面のボタンでもリスタート", pg.evaluate("!__KART.go"))
    pg.wait_for_function("!!(__KART.go)", timeout=20000, polling=200)
    # ゴール：最終ラップの終わり → けっか画面・ベストとゴーストが保存される
    pg.keyboard.down("ArrowUp")
    pg.evaluate("__KART.warp(%d, 0, 22, 1)" % (pg.evaluate("__KART.TR.N") - 25)); pg.wait_for_timeout(2500)
    ok("ゴールで結果画面", pg.locator("#gl-result, .gl-result, .result").count() > 0 or pg.evaluate("__KART.done"))
    saved = pg.evaluate("JSON.parse(localStorage.getItem('hoshigakuen:kart2:normal:2') || 'null')")
    ok("ベストタイムとゴーストが保存される", bool(saved) and saved.get('t', 0) > 0 and len(saved.get('gh', [])) >= 1 and len(saved.get('laps', [])) == 2, str(saved)[:100])
    ok("ライバルのゴーストがある（%.1f秒）" % pg.evaluate("__KART.rival.time"), 20 < pg.evaluate("__KART.rival.time") < 400)
    ok("エラーなし", not errs, errs[:3])
    br.close()
print("\nFAILED" if fails else "\nALL OK", fails)
sys.exit(1 if fails else 0)
