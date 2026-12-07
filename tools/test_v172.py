# v1.17.2 ほんものの形の地図（47都道府県・世界）の画面テスト。iPhone 14 の WebKit
# 使い方: /workspace/pwvenv/bin/python tools/test_v172.py   → screenshots/v172/ に画像（HG_BASE でライブを指定できる）
import subprocess, sys, time, os
from playwright.sync_api import sync_playwright
NOAUTH = "window.__HM_NO_GK = true; Object.defineProperty(window, 'HM_FIREBASE', { configurable: true, get() { return { enabled: false }; }, set() {} }); try{localStorage.setItem('hoshigakuen:consent',JSON.stringify({v:'2026-11-21',t:1}))}catch(e){}"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, "screenshots", os.environ.get("HG_OUT", "v172")); os.makedirs(OUT, exist_ok=True)
PORT = 8824; BASE = os.environ.get("HG_BASE") or f"http://localhost:{PORT}/index.html"
srv = None if os.environ.get("HG_BASE") else subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
res = []; errs = []; saved = []
def ok(name, c, info=""): res.append((name, bool(c))); print(("PASS " if c else "FAIL ") + name + (" :: " + str(info) if info else ""))
def shot(pg, name): p = f"{OUT}/{name}.png"; pg.screenshot(path=p); saved.append(p)
def cur(pg): return pg.evaluate("(() => { const Q = HM_APP.quiz(); return Q.qs[Q.i]; })()")
def idx(pg, s, g, un, sn): return pg.evaluate("([s,g,un,sn]) => { const us = HM.SUBJECTS[s][g]; const ui = us.findIndex(u => u.n === un); return [ui, us[ui].steps.findIndex(x => x.n === sn)]; }", [s, g, un, sn])
def start(pg, s, g, un, sn):
    ui, si = idx(pg, s, g, un, sn); assert si >= 0, sn
    pg.evaluate(f"HM_APP.startStep('{s}', {g}, {ui}, {si}, {{ noCard: true }})"); pg.wait_for_timeout(700)
def nxt(pg): pg.click('[data-q="next"]'); pg.wait_for_timeout(350)
# タップ先の図形の中の点（画面の座標）をさがす
PT_IN = """(id) => { const g = document.querySelector('.tapfig [data-hit="' + id + '"]'); if (!g) return null; g.scrollIntoView({block:'center'}); const r = g.getBoundingClientRect();
  for (let k = 0; k < 4000; k++) { const x = r.left + Math.random() * r.width, y = r.top + Math.random() * r.height; const e = document.elementFromPoint(x, y); if (e && e.closest('[data-hit]') === g) return [x, y]; } return null; }"""
def tap_hit(pg, hid):
    xy = pg.evaluate(PT_IN, hid); 
    if not xy: return False
    pg.mouse.click(xy[0], xy[1]); return True
def type_ans(pg, q, use_kanji=True):
    pg.wait_for_timeout(1100); pg.click("#tx-in"); pg.wait_for_timeout(300)
    pg.keyboard.type(q["a"] if use_kanji else pg.evaluate("(q) => HM.JT.yomiOf(q)", q)); pg.keyboard.press("Enter")
    pg.wait_for_selector(".fb", timeout=4000); pg.wait_for_timeout(400)
    return pg.evaluate("!!document.querySelector('.tx-in.right')")
try:
  with sync_playwright() as p:
    br = p.webkit.launch()
    ctx = br.new_context(**p.devices["iPhone 14"]); pg = ctx.new_page(); pg.add_init_script(NOAUTH)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_timeout(1500)
    print("version", pg.evaluate("window.HM_VERSION || ''"))
    # 1) 赤い都道府県の名前を書く（漢字・ひらがな）
    start(pg, "soc", 4, "47都道府県（表で練習）", "地図の都道府県名（図）")
    for n in range(3):
        q = cur(pg); ok("地図の問題は書いて答える形", q["t"] == "txt" and "<svg" in q["q"])
        ok("地図が画面に入っている", pg.evaluate("(() => { const s = document.querySelector('.qz-q svg.jpm'); if (!s) return false; const r = s.getBoundingClientRect(); return r.width > 200 && r.bottom <= innerHeight; })()"))
        shot(pg, f"01-pref-name-q{n}")
        good = type_ans(pg, q, use_kanji=(n != 1)); ok("正解になる：" + q["a"] + ("（ひらがな）" if n == 1 else ""), good)
        if n == 0: shot(pg, "02-pref-name-right")
        nxt(pg)
    # 2) 県庁所在地（地図）
    start(pg, "soc", 4, "47都道府県（表で練習）", "県庁所在地（名前がちがう）")
    for n in range(4):
        q = cur(pg)
        if "<svg" in q["q"]: shot(pg, "03-capital-map"); ok("県庁所在地（地図）で正解：" + q["a"], type_ans(pg, q)); break
        type_ans(pg, q); nxt(pg)
    # 3) 都道府県をタップ
    start(pg, "soc", 4, "47都道府県（表で練習）", "都道府県をタップ（図）")
    q = cur(pg); shot(pg, "04-pref-tap-q"); pg.wait_for_timeout(1100)
    ok("答えの県をタップできる", tap_hit(pg, q["ans"]), q["a"]); pg.wait_for_selector(".fb", timeout=4000); pg.wait_for_timeout(300)
    ok("タップで正解", pg.evaluate("!!document.querySelector('.fb.ok')"))
    ok("正解の県が緑になる", pg.evaluate("(() => { const g = document.querySelector('.hit-ok path'); return !!g && getComputedStyle(g).fill.replace(/ /g,'') === 'rgb(81,207,102)'; })()"))
    shot(pg, "05-pref-tap-right"); nxt(pg)
    q = cur(pg); pg.wait_for_timeout(1100)
    wrong = pg.evaluate("(a) => [...document.querySelectorAll('.tapfig [data-hit]')].map(e => e.dataset.hit).find(h => h !== a && ['p1','p20','p46','p15','p3'].includes(h))", q["ans"])
    tap_hit(pg, wrong); pg.wait_for_selector(".fb", timeout=4000); pg.wait_for_timeout(300)
    ok("ちがう県のタップは赤、正解は緑で示す", pg.evaluate("!!document.querySelector('.hit-ng') && !!document.querySelector('.hit-ok')")); shot(pg, "06-pref-tap-wrong")
    # 4) 地方をタップ（ほんものの形）
    start(pg, "soc", 4, "47都道府県（表で練習）", "地図で地方をタップ")
    q = cur(pg); pg.wait_for_timeout(1100); shot(pg, "07-region-tap-q")
    ok("地方をタップできる", tap_hit(pg, q["ans"]), q["a"]); pg.wait_for_selector(".fb", timeout=4000); pg.wait_for_timeout(300); ok("地方タップで正解", pg.evaluate("!!document.querySelector('.fb.ok')")); shot(pg, "08-region-tap-right")
    # 5) 世界地図：大陸タップ・大洋・国名・州
    start(pg, "soc", 5, "日本の国土", "六大陸と三大洋（世界地図）")
    seen = set()
    for n in range(8):
        q = cur(pg); kind = q["t"] + ("-ocean" if "ア〜ウ" in q["q"] or "三大洋" in q["q"] else "")
        if kind not in seen: shot(pg, f"09-world-{kind}")
        if q["t"] == "tap": pg.wait_for_timeout(1100); ok("世界地図をタップ：" + q["a"], tap_hit(pg, q["ans"])); pg.wait_for_selector(".fb", timeout=4000)
        else: ok("世界地図で書いて正解：" + q["a"], type_ans(pg, q))
        pg.wait_for_timeout(300)
        if kind not in seen: shot(pg, f"10-world-{kind}-ans"); seen.add(kind)
        nxt(pg)
    start(pg, "soc", 7, "世界の姿", "国の名前（世界地図）")
    q = cur(pg); shot(pg, "11-country-q"); ok("国の名前で正解：" + q["a"], type_ans(pg, q)); shot(pg, "12-country-right")
    start(pg, "soc", 7, "世界の姿", "国と州（世界地図）")
    q = cur(pg); shot(pg, "13-state-q"); ok("州で正解（「州」なしでもOK）：" + q["a"], (lambda: (pg.wait_for_timeout(1100), pg.click("#tx-in"), pg.keyboard.type(q["a"].replace("州", "")), pg.keyboard.press("Enter"), pg.wait_for_selector(".fb", timeout=4000), pg.evaluate("!!document.querySelector('.tx-in.right')"))[-1])())
    # 6) 小3 地図記号（図）を書いて答える
    start(pg, "soc", 3, "わたしたちのまち", "地図記号（図）")
    q = cur(pg); shot(pg, "14-symbol-q"); ok("地図記号（図）で正解：" + q["a"], type_ans(pg, q)); shot(pg, "15-symbol-right")
    # 7) せまい画面（キーボードが出たとき）でも入力らんが見える
    ctx2 = br.new_context(viewport={"width": 390, "height": 420}, device_scale_factor=3, is_mobile=True, has_touch=True); pg2 = ctx2.new_page(); pg2.add_init_script(NOAUTH); pg2.goto(BASE); pg2.wait_for_timeout(1500)
    start(pg2, "soc", 4, "47都道府県（表で練習）", "地図の都道府県名（図）"); pg2.wait_for_timeout(1100); pg2.click("#tx-in"); pg2.wait_for_timeout(700)
    ok("せまい画面でも入力らんが見える", pg2.evaluate("(() => { const r = document.getElementById('tx-in').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()")); shot(pg2, "16-short-viewport")
    br.close()
finally:
    if srv: srv.terminate()
ok("ページのエラーなし", not errs, errs[:3])
bad = [n for n, c in res if not c]
print(f"{len(res) - len(bad)}/{len(res)} PASS"); print("\n".join(saved))
sys.exit(1 if bad else 0)
