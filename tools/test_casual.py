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
    # ---- くだものドロップ ----
    ok("くだものドロップ：ゲーム一覧にある", pg.evaluate("HMGames.list.some(g => g.id === 'fruitdrop')"))
    pg.evaluate("GF.closeLayer && GF.closeLayer(); GCGames.open.fruitdrop('easy')"); pg.wait_for_timeout(600)
    W = pg.evaluate("document.querySelector('.hg canvas').clientWidth")
    for i in range(36):
        pg.evaluate("__FD.dropAt(%f)" % (W * (0.15 + 0.7 * ((i * 0.37) % 1))))
        pg.wait_for_timeout(450)
        if i == 30: pg.screenshot(path="/workspace/look-game-fruitdrop.png")
    d = pg.evaluate("__FD.dbg()")
    ok("くだものドロップ：同じくだもの同士が合体して大きくなる（最大 %d・%d点）" % (d['maxK'], d['score']), d['maxK'] >= 3 and d['score'] > 0, d)
    ok("くだものドロップ：くだものは箱の中にのこる", d['n'] > 0 and d['n'] < 36, d)
    # タップでも落とせる
    n0 = pg.evaluate("__FD.dbg().n"); box = pg.locator(".hg canvas").bounding_box()
    if not pg.evaluate("__FD.dbg().done"):
        pg.mouse.move(box['x'] + 40, box['y'] + 60); pg.mouse.down(); pg.mouse.move(box['x'] + 60, box['y'] + 60); pg.mouse.up(); pg.wait_for_timeout(400)
        ok("くだものドロップ：指をはなすと落ちる", pg.evaluate("__FD.dbg().n") != n0 or pg.evaluate("__FD.dbg().score") > d['score'])
    # ---- いろみずパズル ----
    ok("いろみずパズル：ゲーム一覧にある", pg.evaluate("HMGames.list.some(g => g.id === 'colorsort')"))
    pg.evaluate("localStorage.removeItem('hm-casual-lv:colorsort:normal'); GF.closeLayer && GF.closeLayer(); GCGames.open.colorsort('normal')"); pg.wait_for_timeout(600)
    box = pg.locator(".hg canvas").bounding_box(); d = pg.evaluate("__CS.dbg()")
    sc = box['width'] / d['W']
    def tapT(i):
        r = d['rects'][i]; pg.mouse.click(box['x'] + (r['x'] + r['w'] / 2) * sc, box['y'] + (r['y'] + r['h'] / 2) * sc); pg.wait_for_timeout(60)
    ok("いろみずパズル：ふつうは4色＋空びん2本", d['nCol'] == 4 and d['nT'] == 6, d['nCol'])
    tb0 = d['tb']
    bad = next(((a, b) for a in range(d['nT']) for b in range(d['nT']) if a != b and tb0[a] and tb0[b] and tb0[a][-1] != tb0[b][-1]), None)
    if bad:
        tapT(bad[0]); tapT(bad[1]); ok("いろみずパズル：ちがう色の上には入れられない", pg.evaluate("__CS.dbg()")['tb'] == tb0)
    sol = pg.evaluate("__CS.solve()"); shot = False
    for k, (a, b) in enumerate(sol):
        tapT(a); tapT(b)
        if k == len(sol) // 2: pg.wait_for_timeout(150); pg.screenshot(path="/workspace/look-game-colorsort.png"); shot = True
    pg.wait_for_timeout(300); d2 = pg.evaluate("__CS.dbg()")
    ok("いろみずパズル：タップで正しく注ぐとクリア（%d手）" % d2['moves'], d2['done'] and d2['moves'] == len(sol), d2['moves'])
    pg.wait_for_timeout(1500)
    ok("いろみずパズル：クリアでレベルが上がる", pg.evaluate("localStorage.getItem('hm-casual-lv:colorsort:normal')") == "2")
    # ---- やじるしぬけ ----
    ok("やじるしぬけ：ゲーム一覧にある", pg.evaluate("HMGames.list.some(g => g.id === 'arrowout')"))
    pg.evaluate("localStorage.removeItem('hm-casual-lv:arrowout:easy'); GF.closeLayer && GF.closeLayer(); GCGames.open.arrowout('easy')"); pg.wait_for_timeout(600)
    box = pg.locator(".hg canvas").bounding_box(); d = pg.evaluate("__AR.dbg()"); sc = box['width'] / d['W']
    def tapC(x, y):
        pg.mouse.click(box['x'] + (d['ox'] + (x + 0.5) * d['cs']) * sc, box['y'] + (d['oy'] + (y + 0.5) * d['cs']) * sc); pg.wait_for_timeout(70)
    fs = set(map(tuple, d['free']))
    blocked = next(((x, y) for y in range(d['N']) for x in range(d['N']) if d['grid'][y][x] >= 0 and (x, y) not in fs), None)
    if blocked:
        h0 = d['hearts']; tapC(*blocked); d2 = pg.evaluate("__AR.dbg()")
        ok("やじるしぬけ：前がふさがっているとぶつかってハートがへる", d2['hearts'] == h0 - 1 and d2['left'] == d['total'], d2['hearts'])
    k = 0
    while k < 200:
        d = pg.evaluate("__AR.dbg()")
        if d['done'] or not d['free']: break
        tapC(*d['free'][0]); k += 1
        if k == 6: pg.wait_for_timeout(60); pg.screenshot(path="/workspace/look-game-arrowout.png")
    d = pg.evaluate("__AR.dbg()")
    ok("やじるしぬけ：出せる順にタップするとぜんぶぬけてクリア（%d本）" % d['total'], d['done'] and d['left'] == 0 and d['hearts'] > 0, d['left'])
    pg.wait_for_timeout(1500)
    ok("やじるしぬけ：クリアでレベルが上がる", pg.evaluate("localStorage.getItem('hm-casual-lv:arrowout:easy')") == "2")
    # ---- とりでガード ----
    ok("とりでガード：ゲーム一覧にある", pg.evaluate("HMGames.list.some(g => g.id === 'towerguard')"))
    pg.evaluate("localStorage.removeItem('hm-casual-lv:towerguard:easy'); GF.closeLayer && GF.closeLayer(); GCGames.open.towerguard('easy')"); pg.wait_for_timeout(600)
    box = pg.locator(".hg canvas").bounding_box(); d = pg.evaluate("__TD.dbg()"); sc = box['width'] / d['W']
    clk = lambda x, y: (pg.mouse.click(box['x'] + x * sc, box['y'] + y * sc), pg.wait_for_timeout(40))
    g0 = d['gold']; p0 = d['pads'][0]; clk(p0['x'], p0['y']); m = pg.evaluate("__TD.dbg().menu")
    ok("とりでガード：＋をタップすると3種類のタワーが出る", [b['label'] for b in m] == ["🏹", "💣", "❄️"], m)
    b = m[0]; clk(b['x'], b['y']); d = pg.evaluate("__TD.dbg()")
    ok("とりでガード：タップでタワーを建てるとコインがへる", d['pads'][0]['tw'] == 'arrow' and d['gold'] == g0 - 50, d['gold'])
    pg.evaluate("__TD.fast(6)"); order = ["❄️", "🏹", "💣", "🏹", "🏹", "💣", "❄️", "🏹"]; t0 = time.time(); took = False
    while time.time() - t0 < 120:
        d = pg.evaluate("__TD.dbg()")
        if d['done']: break
        em = [i for i, q in enumerate(d['pads']) if not q['tw']]
        if em:
            want = order[(len(d['pads']) - len(em) - 1) % len(order)]
            if d['gold'] >= {"🏹": 50, "💣": 80, "❄️": 60}[want]:
                q = d['pads'][em[0]]; clk(q['x'], q['y']); b = next((b for b in pg.evaluate("__TD.dbg().menu") if b['label'] == want), None)
                if b: clk(b['x'], b['y'])
        if d['phase'] == 'build': pg.click("#td-go")
        if not took and d['wave'] >= 2 and d['foes'] > 3: pg.screenshot(path="/workspace/look-game-towerguard.png"); took = True
        pg.wait_for_timeout(250)
    d = pg.evaluate("__TD.dbg()")
    ok("とりでガード：タワーを建てれば全ウェーブまもれる（❤️%d）" % d['lives'], d['done'] and d['lives'] > 0 and d['wave'] == d['waves'], d)
    pg.wait_for_timeout(1500)
    ok("とりでガード：勝つとレベルが上がる", pg.evaluate("localStorage.getItem('hm-casual-lv:towerguard:easy')") == "2")
    pg.evaluate("GF.closeLayer && GF.closeLayer(); GCGames.open.towerguard('normal')"); pg.wait_for_timeout(500); pg.evaluate("__TD.fast(6)"); pg.click("#td-go")
    t0 = time.time()
    while time.time() - t0 < 60 and not pg.evaluate("__TD.dbg().done"):
        if pg.evaluate("__TD.dbg().phase") == 'build': pg.click("#td-go")
        pg.wait_for_timeout(300)
    d = pg.evaluate("__TD.dbg()")
    ok("とりでガード：タワーなしだとお城がやられる", d['done'] and d['lives'] == 0, d)
    # ---- ひとふでがき ----
    ok("ひとふでがき：ゲーム一覧にある", pg.evaluate("HMGames.list.some(g => g.id === 'onestroke')"))
    pg.evaluate("localStorage.removeItem('hm-casual-lv:onestroke:normal'); GF.closeLayer && GF.closeLayer(); GCGames.open.onestroke('normal')"); pg.wait_for_timeout(600)
    box = pg.locator(".hg canvas").bounding_box(); d = pg.evaluate("__OS.dbg()"); sc = box['width'] / d['W']
    P = lambda i: (box['x'] + d['nodes'][i]['x'] * sc, box['y'] + d['nodes'][i]['y'] * sc)
    def stroke(seq, shot=None):
        pg.mouse.move(*P(seq[0])); pg.mouse.down()
        for k in range(1, len(seq)):
            (x0, y0), (x1, y1) = P(seq[k - 1]), P(seq[k])
            for j in range(1, 7): pg.mouse.move(x0 + (x1 - x0) * j / 6, y0 + (y1 - y0) * j / 6)
            if shot and k == len(seq) - 2: pg.wait_for_timeout(80); pg.screenshot(path=shot)
        pg.mouse.up(); pg.wait_for_timeout(120)
    sol = d['sol']
    ok("ひとふでがき：ふつうは9本の線", len(d['edges']) == 9, len(d['edges']))
    stroke(sol[:3]); pg.wait_for_timeout(600); d2 = pg.evaluate("__OS.dbg()")
    ok("ひとふでがき：とちゅうで指をはなすとやりなおし", d2['tries'] == 1 and not any(e[2] for e in d2['edges']) and not d2['done'], d2['tries'])
    pg.mouse.move(*P(sol[0])); pg.mouse.down()
    for k in (1, 2):
        (x0, y0), (x1, y1) = P(sol[k - 1]), P(sol[k])
        for j in range(1, 7): pg.mouse.move(x0 + (x1 - x0) * j / 6, y0 + (y1 - y0) * j / 6)
    (x0, y0), (x1, y1) = P(sol[2]), P(sol[1])
    for j in range(1, 7): pg.mouse.move(x0 + (x1 - x0) * j / 6, y0 + (y1 - y0) * j / 6)
    ok("ひとふでがき：1つ前の点にもどると線が消える", sum(e[2] for e in pg.evaluate("__OS.dbg()")['edges']) == 1)
    pg.mouse.up(); pg.wait_for_timeout(700)
    stroke(sol, "/workspace/look-game-onestroke.png"); d3 = pg.evaluate("__OS.dbg()")
    ok("ひとふでがき：指をはなさずぜんぶなぞるとクリア", d3['done'] and all(e[2] for e in d3['edges']), d3['trail'])
    pg.wait_for_timeout(1500)
    ok("ひとふでがき：クリアでレベルが上がる", pg.evaluate("localStorage.getItem('hm-casual-lv:onestroke:normal')") == "2")
    ok("エラーなし", not errs, errs[:3])
    br.close()
print("\n失敗:", fails if fails else "なし"); sys.exit(1 if fails else 0)
