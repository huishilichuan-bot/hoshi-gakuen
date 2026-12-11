# v1.21 英語（4択を減らした新しい形式：日本語で書いて答える etx・〇× etf・線でつなぐ emt・絵を見てカード）の画面テスト。iPhone 14 の WebKit
# 使い方: /workspace/pwvenv/bin/python tools/test_v21.py   → screenshots/v21-en/ に画像（HG_BASE でライブ、HG_OUT で保存先）
import subprocess, sys, time, os
from playwright.sync_api import sync_playwright
NOAUTH = "window.__HM_NO_GK = true; window.__HM_NO_AUDIO = true; Object.defineProperty(window, 'HM_FIREBASE', { configurable: true, get() { return { enabled: false }; }, set() {} }); try{localStorage.setItem('hoshigakuen:consent',JSON.stringify({v:'2026-11-21',t:1}))}catch(e){}"
FAKE_SR = """(() => { class FakeSR { constructor(){ this._l={}; } addEventListener(t,f){ (this._l[t]=this._l[t]||[]).push(f); } _fire(t,e){ const h=this['on'+t]; if(h) h(e); (this._l[t]||[]).forEach(f=>f(e)); }
  start(){ setTimeout(()=>{ const said=String(window.__srSay||''); const res=[{transcript:said,confidence:.9}]; res.isFinal=true; this._fire('result',{resultIndex:0,results:[res]}); this._fire('end',{}); }, 300); } stop(){} abort(){} }
  window.webkitSpeechRecognition = FakeSR; window.SpeechRecognition = FakeSR; })();"""
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, "screenshots", os.environ.get("HG_OUT", "v21-en")); os.makedirs(OUT, exist_ok=True)
PORT = 8829; BASE = os.environ.get("HG_BASE") or f"http://localhost:{PORT}/index.html"
srv = None if os.environ.get("HG_BASE") else subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
res = []; errs = []; seen = set()
def ok(name, c, info=""): res.append((name, bool(c))); print(("PASS " if c else "FAIL ") + name + (" :: " + str(info) if info else ""), flush=True)
def shot(pg, name): pg.screenshot(path=f"{OUT}/{name}.png", full_page=False)
def cur(pg): return pg.evaluate("(() => { const Q = HM_APP.quiz(); return Q.qs[Q.i]; })()")
def start(pg, g, ui, si): pg.evaluate(f"HM_APP.startStep('en', {g}, {ui}, {si}, {{ noCard: true }})"); pg.wait_for_timeout(700)
def nxt(pg): pg.click('[data-q="next"]'); pg.wait_for_timeout(300)
def fb(pg): pg.wait_for_selector(".fb", timeout=5000); pg.wait_for_timeout(250); return pg.evaluate("!!document.querySelector('.fb.ok')")
def kind(q): return q["t"] + ("-pass" if q.get("passage") else "-dlg" if q.get("dlg") else "-au" if q.get("au") else "-pic" if q.get("pic") or q.get("pics") else "-txt" if q.get("text") else "")
def answer(pg, q, wrong=False):
    t = q["t"]; pg.wait_for_timeout(1100)
    if t == "tl":
        for piece in q["pieces"]: pg.evaluate("(p) => [...document.querySelectorAll('.e4-pool [data-tw]')].find(x => x.textContent === p).dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}))", piece) if False else None
        for piece in q["pieces"]:
            xy = pg.evaluate("(p) => { const b = [...document.querySelectorAll('.e4-pool [data-tw]')].find(x => x.textContent === p); b.scrollIntoView({block:'center'}); const r = b.getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; }", piece)
            pg.mouse.move(xy[0], xy[1]); pg.mouse.down(); pg.mouse.up(); pg.wait_for_timeout(60)
        pg.click("#work-ok"); return fb(pg)
    if t == "ty": pg.fill("#e4in", q["a"]); pg.click("#work-ok"); return fb(pg)
    if t == "sp": pg.evaluate("(s) => { window.__srSay = s; }", q["a"]); pg.click("#e4mic"); return fb(pg)
    if t == "mc": pg.click(f'[data-mo="{q["opts"].index(q["a"])}"]'); return fb(pg)
    if t == "etf": pg.click(f'[data-tf="{("×" if q["a"] == "〇" else "〇") if wrong else q["a"]}"]'); return fb(pg)
    if t == "etx":
        pg.click("#tx-in"); pg.wait_for_timeout(150); pg.keyboard.type("ちがう" if wrong else q["a"]); pg.keyboard.press("Enter"); return fb(pg)
    if t == "emt":
        n = len(q["pairs"])
        for i in range(n): pg.click(f'[data-ml="{i}"]'); pg.click(f'[data-mr="{(i + 1) % n if wrong else i}"]')
        pg.click("#work-ok"); return fb(pg)
    return None
try:
  with sync_playwright() as p:
    br = p.webkit.launch(); ctx = br.new_context(**p.devices["iPhone 14"]); pg = ctx.new_page(); pg.add_init_script(NOAUTH); pg.add_init_script(FAKE_SR)
    pg.on("pageerror", lambda e: (errs.append(str(e)), print("PAGEERR", e, flush=True)))
    pg.goto(BASE + "?v=" + str(time.time()), wait_until="networkidle"); pg.wait_for_timeout(1500)
    ok("バージョン 1.21.0", pg.evaluate("HM_APP.version") == "1.21.0", pg.evaluate("HM_APP.version"))
    plan = [(3, 0, 0), (3, 2, 1), (4, 1, 2), (5, 0, 0), (5, 1, 1), (6, 3, 2), (7, 2, 0), (7, 5, 1), (8, 4, 2), (9, 1, 1), (9, 6, 2)]
    mc_all = 0
    for (g, ui, si) in plan:
        start(pg, g, ui, si); allok = True; types = []; mc = 0
        for n in range(12):
            q = cur(pg); k = kind(q); types.append(q["t"]); mc += q["t"] == "mc"
            first = k not in seen; seen.add(k)
            if first: pg.wait_for_timeout(1100); shot(pg, f"g{g}-{k}-q")
            r = answer(pg, q)
            if first: shot(pg, f"g{g}-{k}-a")
            if not r: allok = False; print("   x", g, ui, si, k, q.get("a"), pg.evaluate("document.querySelector('.fb') && document.querySelector('.fb').innerText.slice(0,100)"))
            nxt(pg)
        mc_all += mc
        ok(f"英語{g}年 単元{ui + 1} ステップ{si + 1}：12問ぜんぶ正解できる", allok, " ".join(types))
        if si >= 1: ok(f"英語{g}年 ステップ{si + 1}：4択が出ない", mc == 0, mc)
    # まちがえたときの表示
    def find(g, pred):
        for ui in range(0, 8):
            for si in range(3):
                start(pg, g, ui, si)
                for n in range(12):
                    q = cur(pg)
                    if pred(q): return q
                    answer(pg, q); nxt(pg)
        return None
    q = find(5, lambda q: q["t"] == "etx")
    ok("書いて答える：まちがうと不正解", answer(pg, q, wrong=True) is False)
    ok("書いて答える：正しい答えを表示", q["a"] in pg.inner_text(".tx-model"), q["a"]); shot(pg, "wrong-etx"); nxt(pg)
    q = find(7, lambda q: q["t"] == "etf" and q["a"] == "×")
    ok("〇×：まちがうと不正解", answer(pg, q, wrong=True) is False)
    ok("〇×：正しい答えを表示", q["ans"] in pg.inner_text(".e4-st"), q["ans"]); shot(pg, "wrong-etf"); nxt(pg)
    q = find(6, lambda q: q["t"] == "emt")
    ok("線でつなぐ：まちがうと不正解", answer(pg, q, wrong=True) is False)
    ok("線でつなぐ：正しい組み合わせを表示", pg.evaluate("!!document.querySelector('.e4-mt-ans')") and pg.evaluate("document.querySelectorAll('.e4-mt-i.L.wrong').length") == 3); shot(pg, "wrong-emt"); nxt(pg)
    # 線つなぎ：つないだ線を外して、つなぎ直せる
    q = find(3, lambda q: q["t"] == "emt"); pg.wait_for_timeout(1100)
    pg.click('[data-ml="0"]'); pg.click('[data-mr="1"]'); pg.click('[data-ml="0"]'); pg.click('[data-mr="0"]')
    pg.click('[data-ml="1"]'); pg.click('[data-mr="1"]'); pg.click('[data-ml="2"]'); pg.click('[data-mr="2"]')
    ok("線つなぎ：つなぎ直して正解できる", (pg.click("#work-ok") or fb(pg)))
    # はみ出しがない
    ok("画面の横はみ出しなし", pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
    ok("ページのエラーなし", not errs, errs[:3])
    br.close()
finally:
    if srv: srv.terminate()
n = sum(1 for _, c in res if c); print(f"{n}/{len(res)} PASS"); sys.exit(0 if n == len(res) else 1)
