# v1.20 算数・数学（式を書く数学キーボード・時こく・帯分数・□の式・ことばを書く・なんばんめのタップ）の画面テスト。iPhone 14 の WebKit
# 使い方: /workspace/pwvenv/bin/python tools/test_v20.py   → screenshots/v20-math/ に画像（HG_BASE でライブ、HG_OUT で保存先）
import subprocess, sys, time, os, json
from playwright.sync_api import sync_playwright
NOAUTH = "window.__HM_NO_GK = true; Object.defineProperty(window, 'HM_FIREBASE', { configurable: true, get() { return { enabled: false }; }, set() {} }); try{localStorage.setItem('hoshigakuen:consent',JSON.stringify({v:'2026-11-21',t:1}))}catch(e){}"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, "screenshots", os.environ.get("HG_OUT", "v20-math")); os.makedirs(OUT, exist_ok=True)
PORT = 8827; BASE = os.environ.get("HG_BASE") or f"http://localhost:{PORT}/index.html"
srv = None if os.environ.get("HG_BASE") else subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
res = []; errs = []; saved = []
def ok(name, c, info=""): res.append((name, bool(c))); print(("PASS " if c else "FAIL ") + name + (" :: " + str(info) if info else ""))
def shot(pg, name): p = f"{OUT}/{name}.png"; pg.screenshot(path=p); saved.append(p)
def cur(pg): return pg.evaluate("(() => { const Q = HM_APP.quiz(); return Q.qs[Q.i]; })()")
def idx(pg, s, g, un, sn): return pg.evaluate("([s,g,un,sn]) => { const us = HM.SUBJECTS[s][g]; const ui = us.findIndex(u => u.n === un); return [ui, ui >= 0 ? us[ui].steps.findIndex(x => x.n === sn) : -1]; }", [s, g, un, sn])
def start(pg, s, g, un, sn):
    ui, si = idx(pg, s, g, un, sn); assert si >= 0, (un, sn)
    pg.evaluate(f"HM_APP.startStep('{s}', {g}, {ui}, {si}, {{ noCard: true }})"); pg.wait_for_timeout(700)
def nxt(pg): pg.click('[data-q="next"]'); pg.wait_for_timeout(350)
PT_IN = """(id) => { const g = document.querySelector('.tapfig [data-hit="' + id + '"]'); if (!g) return null; g.scrollIntoView({block:'center'}); const r = g.getBoundingClientRect();
  for (let k = 0; k < 4000; k++) { const x = r.left + Math.random() * r.width, y = r.top + Math.random() * r.height; const e = document.elementFromPoint(x, y); if (e && e.closest('[data-hit]') === g) return [x, y]; } return null; }"""
def tap_hit(pg, hid):
    xy = pg.evaluate(PT_IN, hid)
    if not xy: return False
    pg.mouse.click(xy[0], xy[1]); return True
def fb_ok(pg): pg.wait_for_selector(".fb", timeout=4000); pg.wait_for_timeout(300); return pg.evaluate("!!document.querySelector('.fb.ok')")
# 答えの文字を、キーボードのキーの列に（長いキーから）
MAP = {"−": "-", "＋": "+", "＝": "=", "×": "*", "、": ",", "，": ",", "：": ":", "{": "", "}": "", " ": "", "　": ""}
def mx_keys(pg, q):
    keys = pg.evaluate("[...document.querySelectorAll('.mx-pad [data-mk]')].map(b => b.dataset.mk)")
    s = "".join(MAP.get(c, c) for c in q["a"]); out = []; i = 0
    while i < len(s):
        m = max([k for k in keys if s.startswith(k, i)], key=len, default=None)
        if not m: return None, s[i:]
        out.append(m); i += len(m)
    return out, None
def press(pg, k): pg.click(f'.mx-pad [data-mk="{k}"]', force=True)
def answer(pg, q, wrong=False):
    t = q["t"]; pg.wait_for_timeout(1100)
    if t == "txt":
        pg.click("#tx-in"); pg.wait_for_timeout(200); pg.keyboard.type(q["a"]); pg.keyboard.press("Enter"); return fb_ok(pg)
    if t == "num":
        for ch in str(q["a"]): pg.click(f'.key[data-key="{ch}"]', force=True)
        pg.click('.key[data-key="ok"]', force=True); return fb_ok(pg)
    if t == "tap": tap_hit(pg, q["ans"]); return fb_ok(pg)
    if t == "mx":
        if wrong: press(pg, "1"); press(pg, "1"); pg.click("#work-ok"); return fb_ok(pg)
        seq, rest = mx_keys(pg, q)
        if seq is None: ok(f"キーで打てる：{q['a']}", False, rest); return None
        for k in seq: press(pg, k)
        shown = pg.inner_text("#mx-val")
        pg.click("#work-ok"); return fb_ok(pg)
    if t == "ch":
        pg.click(f'.opt[data-v="{q["a"]}"]', force=True) if pg.query_selector(f'.opt[data-v="{q["a"]}"]') else None; return None
    return None
STEPS = [
  ("math", 1, "なんばんめ", "まえから なんばんめ", "nb1"), ("math", 1, "なんばんめ", "まえ・うしろ・みぎ・ひだり", "nb2"), ("math", 1, "とけい", "5ふんきざみ", "clock"), ("math", 1, "かたち", "まる・さんかく・しかく", "shape*"),
  ("math", 3, "□をつかった式", "式にする", "box"), ("math", 3, "時こくと時間", "くり上がりのある時間", "time"), ("math", 4, "分数", "仮分数・帯分数", "mixed"),
  ("math", 7, "正負の数", "素因数分解", "prime"), ("math", 7, "文字と式", "1次式の加法・減法", "lin"), ("math", 7, "平面図形", "おうぎ形の面積", "sector"), ("math", 7, "比例と反比例", "座標を読もう（図）", "coord"), ("math", 7, "比例と反比例", "座標", "quad"),
  ("math", 8, "1次関数", "2点を通る直線", "line"), ("math", 8, "1次関数", "グラフから式を読む", "graph"), ("math", 8, "式の計算", "多項式の加法・減法", "poly"),
  ("math", 9, "因数分解", "x²＋(a＋b)x＋ab", "factor"), ("math", 9, "2次方程式", "解の公式", "formula"), ("math", 9, "平方根", "平方根のいみ", "sqrt"), ("math", 9, "相似な図形", "面積比・体積比", "ratio"), ("math", 9, "三平方の定理", "√を使う答え", "pyth"), ("math", 9, "式の展開", "(x＋a)(x＋b)", "expand"),
]
try:
  with sync_playwright() as p:
    br = p.webkit.launch()
    ctx = br.new_context(**p.devices["iPhone 14"]); pg = ctx.new_page(); pg.add_init_script(NOAUTH)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_timeout(1500)
    print("version", pg.evaluate("window.HM_VERSION || (HM_APP && HM_APP.version) || ''"))
    k = 0; wrong_done = False
    for s, g, un, sn, tag in STEPS:
        start(pg, s, g, un, sn); types = set()
        total = pg.evaluate("HM_APP.quiz().qs.length"); n4 = 0; seen = 0
        for n in range(min(6, total)):
            q = cur(pg); t = q["t"]; seen += 1
            nopt = len(q.get("opts") or ([q["a"]] + (q.get("o") or []))) if t in ("ch", "mc") else 0
            if nopt == 4: n4 += 1
            if t == "mx":
                vw = pg.evaluate("[innerWidth, document.querySelector('.mx-pad').getBoundingClientRect().right, document.querySelector('.mx-pad').getBoundingClientRect().left]")
                ok(f"{sn}: キーボードが画面に入る", vw[2] >= -1 and vw[1] <= vw[0] + 1, vw)
            first = t not in types; types.add(t)
            if first: k += 1; shot(pg, f"{k:02d}-{tag}-{t}-q")
            want_wrong = (t == "mx" and not wrong_done and tag == "factor")
            try: r = answer(pg, q, wrong=want_wrong)
            except Exception as e: shot(pg, f"err-{tag}-{n}"); ok(f"{sn}: 答えを入れられる", False, str(e)[:160]); r = None
            if want_wrong:
                wrong_done = True; model = pg.evaluate("(document.querySelector('.tx-model b')||{}).textContent || ''")
                ok(f"{sn}: まちがえると × と正しい答えが出る", r is False and model.startswith(q["a"]), model); k += 1; shot(pg, f"{k:02d}-{tag}-mx-wrong")
            elif r is not None:
                ok(f"{sn}: 正解になる（{t}）：{q.get('a')}", r)
                if first: shot(pg, f"{k:02d}-{tag}-{t}-ans")
            if r is None and not want_wrong: break
            if n < min(6, total) - 1: nxt(pg)
        if not tag.endswith("*"): ok(f"{sn}: 4択が出ない", n4 == 0, f"{n4}/{seen}")
    # 定期テスト（紙の形）：式の問題は入力＋記号ボタン、ボタンで記号が入る、正解の式で○になる
    try:
        pg.evaluate("(() => { const us = HM.SUBJECTS.math[9]; const sc = ['式の展開','因数分解','平方根','2次方程式'].map(n => us.findIndex(u => u.n === n)).filter(i => i >= 0).map(ui => ({ s: 'math', g: 9, ui, un: us[ui].n })); HM_APP.startExamPaper({ s: 'math', g: 9, system: '3', kind: 'mid1', scope: sc, timerOn: false }); })()")
        pg.wait_for_timeout(800); pg.click('[data-ex="go"]'); pg.wait_for_timeout(900)
        n_mx = pg.evaluate("document.querySelectorAll('.mxp').length"); ok("定期テスト：式を書く問題が出る", n_mx > 0, n_mx)
        if n_mx:
            pg.evaluate("document.querySelector('.mxp').scrollIntoView({block:'center'})"); pg.wait_for_timeout(300)
            inp = pg.query_selector(".mxp input"); inp.click(); pg.keyboard.type("x")
            btn = pg.query_selector(".mxp-ins .mxp-k"); lab = btn.inner_text(); btn.click(); pg.wait_for_timeout(200)
            v = inp.input_value(); ok("定期テスト：記号ボタンで記号が入る", v.startswith("x") and len(v) > 1, v + " / " + lab)
            k += 1; shot(pg, f"{k:02d}-exam-mx")
    except Exception as e: ok("定期テスト：開ける", False, str(e)[:160])
    br.close()
finally:
    if srv: srv.terminate()
ok("ページのエラーなし", not errs, errs[:3])
bad = [n for n, c in res if not c]
print(f"{len(res) - len(bad)}/{len(res)} PASS"); print("\n".join(saved[:6]))
sys.exit(1 if bad else 0)
