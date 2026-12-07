# v1.17 書いて答える問題（txt・穴うめ）と年表ならべ（chrono）の画面テスト。iPhone 14 の WebKit（390×664）
# 使い方: /workspace/pwvenv/bin/python tools/test_v17.py   → screenshots/v17/ に画像
import subprocess, sys, time, os, json
from playwright.sync_api import sync_playwright
NOAUTH = "window.__HM_NO_GK = true; Object.defineProperty(window, 'HM_FIREBASE', { configurable: true, get() { return { enabled: false }; }, set() {} }); try{localStorage.setItem('hoshigakuen:consent',JSON.stringify({v:'2026-11-21',t:1}))}catch(e){}"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, "screenshots", os.environ.get("HG_OUT", "v17")); os.makedirs(OUT, exist_ok=True)
PORT = 8823; BASE = os.environ.get("HG_BASE") or f"http://localhost:{PORT}/index.html"
srv = None if os.environ.get("HG_BASE") else subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
res = []; errs = []; saved = []
def ok(name, c, info=""): res.append((name, bool(c))); print(("PASS " if c else "FAIL ") + name + (" :: " + str(info) if info else ""))
def shot(pg, name): p = f"{OUT}/{name}.png"; pg.screenshot(path=p); saved.append(p)
def cur(pg): return pg.evaluate("(() => { const Q = HM_APP.quiz(); return Q.qs[Q.i]; })()")
def idx(pg, s, g, un, sn): return pg.evaluate("([s,g,un,sn]) => { const us = HM.SUBJECTS[s][g]; const ui = us.findIndex(u => u.n === un); return [ui, us[ui].steps.findIndex(x => x.n === sn)]; }", [s, g, un, sn])
def start(pg, s, g, un, sn):
    ui, si = idx(pg, s, g, un, sn); pg.evaluate(f"HM_APP.startStep('{s}', {g}, {ui}, {si}, {{ noCard: true }})"); pg.wait_for_timeout(700)
def nxt(pg): pg.click('[data-q="next"]'); pg.wait_for_timeout(350)
try:
  with sync_playwright() as p:
    br = p.webkit.launch()
    ctx = br.new_context(**p.devices["iPhone 14"]); pg = ctx.new_page(); pg.add_init_script(NOAUTH)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_timeout(1500)
    ver = pg.evaluate("window.HM_VERSION || (document.querySelector('.ver') || {}).textContent || ''"); print("version", ver)
    # ---- 1) 書いて答える：ひらがなで正解 ----
    start(pg, "soc", 9, "民主政治と経済", "政治のしくみ")
    done = set()
    for n in range(8):
        q = cur(pg)
        if q["t"] == "txt":
            y = pg.evaluate("(q) => HM.JT.yomiOf(q)", q)
            shot(pg, f"01-txt-{'fill' if q.get('fill') else 'q'}-{n}") if "q" not in done else None
            pg.wait_for_timeout(1100); pg.click("#tx-in"); pg.wait_for_timeout(400)
            ans = y or q["a"]
            pg.keyboard.type(ans); pg.wait_for_timeout(200)
            ok("決定ボタンが入力で有効", pg.evaluate("!document.getElementById('work-ok').disabled"))
            pg.keyboard.press("Enter"); pg.wait_for_selector(".fb", timeout=4000); pg.wait_for_timeout(400)
            good = pg.evaluate("!!document.querySelector('.tx-in.right')")
            ok("ひらがなで正解になる：" + q["a"] + "（" + ans + "）", good)
            if "q" not in done: shot(pg, f"02-txt-right-{n}"); done.add("q")
        else:
            if q["t"] == "num": pg.wait_for_timeout(1100); pg.evaluate("(a) => { const i = document.querySelector('#num-in, input'); }", q["a"])
            break
        nxt(pg)
    # ---- 2) まちがい と「わからない」 ----
    start(pg, "soc", 6, "日本の歴史（古代〜中世）", "鎌倉から室町")
    q = cur(pg)
    while q["t"] != "txt": nxt(pg); q = cur(pg)
    pg.wait_for_timeout(1100); pg.click("#tx-in"); pg.keyboard.type("あいうえお"); pg.click("#work-ok"); pg.wait_for_selector(".fb", timeout=4000); pg.wait_for_timeout(400)
    ok("ちがう答えは×", pg.evaluate("!!document.querySelector('.tx-in.wrong')"))
    ok("正しい答えと読みを表示", pg.evaluate("(document.querySelector('.tx-model')||{}).textContent||''").find(q["a"]) >= 0)
    shot(pg, "03-txt-wrong"); nxt(pg)
    q = cur(pg)
    while q["t"] != "txt": nxt(pg); q = cur(pg)
    pg.wait_for_timeout(1100); pg.click('[data-tx="idk"]'); pg.wait_for_selector(".fb", timeout=4000); pg.wait_for_timeout(300)
    ok("「わからない」で答えが出る", pg.evaluate("!!document.querySelector('.tx-model')")); shot(pg, "04-txt-idk")
    # ---- 3) 漢字で正解・おしい ----
    start(pg, "soc", 8, "近代の日本", "明治の改革と近代化")
    q = cur(pg)
    while q["t"] != "txt": nxt(pg); q = cur(pg)
    pg.wait_for_timeout(1100); pg.fill("#tx-in", q["a"]); pg.click("#work-ok"); pg.wait_for_selector(".fb", timeout=4000)
    ok("漢字で正解：" + q["a"], pg.evaluate("!!document.querySelector('.tx-in.right')")); nxt(pg)
    # IME：変換中の Enter では送らない
    q = cur(pg)
    while q["t"] != "txt": nxt(pg); q = cur(pg)
    pg.wait_for_timeout(1100)
    sent = pg.evaluate("""() => { const i = document.getElementById('tx-in'); i.focus(); i.value = 'ちそ'; i.dispatchEvent(new Event('input', {bubbles:true}));
      i.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', keyCode:229, bubbles:true, isComposing:true})); return !!document.querySelector('.fb'); }""")
    ok("変換中の Enter では送らない", not sent)
    # キーボードが出て画面が低くなっても入力欄が見える
    pg.set_viewport_size({"width": 390, "height": 400}); pg.evaluate("window.dispatchEvent(new Event('resize')); window.visualViewport && window.visualViewport.dispatchEvent(new Event('resize'))"); pg.wait_for_timeout(900)
    box = pg.evaluate("(() => { const r = document.getElementById('tx-in').getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; })()")
    ok("低い画面でも入力欄が見える", box[0] >= 0 and box[1] <= box[2], box); shot(pg, "05-txt-short-viewport")
    pg.set_viewport_size({"width": 390, "height": 664}); pg.wait_for_timeout(300)
    # ---- 4) 年表ならべ ----
    start(pg, "soc", 8, "年代の整理（表で練習）", "年表のならべかえ")
    q = cur(pg); ok("年表の問題", q["t"] == "chrono", q["t"])
    shot(pg, "06-chrono-q"); pg.wait_for_timeout(1100)
    labels = [it[0] for it in q["items"]]
    for lab in labels:
        pg.evaluate("(l) => [...document.querySelectorAll('[data-cw]')].find(b => b.textContent === l).click()", lab); pg.wait_for_timeout(120)
    shot(pg, "07-chrono-placed"); pg.click("#work-ok"); pg.wait_for_selector(".fb", timeout=4000); pg.wait_for_timeout(400)
    ok("正しい順で正解", pg.evaluate("document.querySelectorAll('.cr-slot.right').length") == len(labels)); shot(pg, "08-chrono-right"); nxt(pg)
    q = cur(pg); pg.wait_for_timeout(1100)
    for lab in reversed([it[0] for it in q["items"]]):
        pg.evaluate("(l) => [...document.querySelectorAll('[data-cw]')].find(b => b.textContent === l).click()", lab); pg.wait_for_timeout(120)
    pg.click("#work-ok"); pg.wait_for_selector(".fb", timeout=4000); pg.wait_for_timeout(400)
    ok("ちがう順は×で正しい順を表示", pg.evaluate("!!document.querySelector('.cr-ans')")); shot(pg, "09-chrono-wrong")
    # ---- 5) 小6 人物（書く）・ことばカード ----
    start(pg, "soc", 6, "人物とできごと（表で練習）", "人物となしとげたこと"); shot(pg, "10-g6-person")
    # ---- 6) 定期テスト（中3 社会）：書く問題も答案に出て採点できる ----
    pg.evaluate("HM_APP.render()"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#quiz') && (document.querySelector('#quiz').hidden = true)")
    pg.goto(BASE); pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelector('[data-act=\"mode-exam\"]').click()"); pg.wait_for_timeout(500)
    pg.evaluate("(() => { const g = [...document.querySelectorAll('[data-act=\"ex-g\"]')].find(b => b.dataset.g === '9'); g && g.click(); })()"); pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('[data-act=\"ex-open\"][data-s=\"soc\"]').click()"); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('[data-act=\"ex-start\"]').click()"); pg.wait_for_timeout(700)
    pg.evaluate("document.querySelector('[data-ex=\"go\"]').click()"); pg.wait_for_timeout(900)
    n_in = pg.evaluate("document.querySelectorAll('.ex-in[lang=ja]').length"); ok("定期テストに書く問題が出る", n_in > 0, n_in)
    # 書く問題の半分に正解（ひらがな）、残りは空らん
    info = pg.evaluate("""() => { const EXq = [...document.querySelectorAll('.ex-in[lang=ja]')]; return EXq.length; }""")
    filled = pg.evaluate("""() => { const items = []; HM.SUBJECTS.soc[9].forEach(u => u.steps.forEach(st => { if (Array.isArray(st.src)) st.src.forEach(q => { if (q && q.t === 'txt') items.push(q); }); }));
      const strip = (t) => String(t).replace(/<[^>]+>/g, '').replace(/\\s/g, ''); let n = 0;
      [...document.querySelectorAll('.ex-in[lang=ja]')].forEach((inp, k) => { if (k % 2) return; let el = inp; for (let d = 0; d < 2 && el; d++) el = el.parentElement; const tx = strip(el ? el.textContent : '');
        const q = items.find(q => tx.includes(strip(q.q).slice(0, 18))); if (!q) return; inp.value = HM.JT.yomiOf(q) || q.a; inp.dispatchEvent(new Event('input', {bubbles: true})); n++; });
      return n; }""")
    ok("答案の書く問題に答えを入れた", filled > 0, filled)
    shot(pg, "11-exam-paper")
    pg.evaluate("document.querySelector('[data-ex=\"grade\"]').click()"); pg.wait_for_timeout(900)
    sc = pg.evaluate("(() => { const b = document.querySelector('.ex-score-hero b'); return b ? +b.textContent : -1; })()")
    ok("定期テストの採点で、書いた正解に点がつく", sc > 0, sc)
    shot(pg, "12-exam-graded")
    ok("エラーなし", not errs, errs[:3])
    ctx.close(); br.close()
finally:
    if srv: srv.terminate()
print(json.dumps({"pass": sum(1 for r in res if r[1]), "fail": [r[0] for r in res if not r[1]], "shots": saved}, ensure_ascii=False))
sys.exit(1 if any(not r[1] for r in res) else 0)
