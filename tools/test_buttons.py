# ほしの学園 — 学習・テスト・ゲーム・ガチャの主要ボタンが正しい画面を開くこと
# （v1.7.2: 学年の data-g がガチャと取り違えられないこと／v1.7.3: 漢字テストの学年→学期→回）
import json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

NOAUTH = (
    "window.__HM_NO_GK = true; "
    "Object.defineProperty(window, 'HM_FIREBASE', { configurable: true, get() { return { enabled: false }; }, set() {} }); "
    "try{localStorage.setItem('hoshigakuen:consent',JSON.stringify({v:'2026-11-21',t:1}))}catch(e){}"
    "try{localStorage.setItem('hoshigakuen-auth-seen','1')}catch(e){}"
)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOT = os.path.join(ROOT, "screenshots", "v173")
os.makedirs(SHOT, exist_ok=True)
PORT = 8782
srv = subprocess.Popen(
    [sys.executable, "-m", "http.server", str(PORT)],
    cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
)
time.sleep(0.8)
results = []
errors = []


def ok(name, cond, info=""):
    results.append((name, bool(cond), info if isinstance(info, str) else str(info)))
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(info)) if info else ""))


try:
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        ctx.add_init_script(NOAUTH)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
        pg.goto(f"http://localhost:{PORT}/index.html")
        pg.wait_for_timeout(1500)
        E = pg.evaluate

        def dismiss():
            for sel in ["#consent .btn", "#consent button", "[data-consent-ok]", ".auth-skip", "#auth-sheet .btn", ".greet .btn", "[data-auth='later']", "[data-auth='skip']"]:
                loc = pg.locator(sel)
                if loc.count():
                    try:
                        loc.first.click(timeout=800)
                        pg.wait_for_timeout(200)
                    except Exception:
                        pass

        def seed():
            E("""() => {
              const st = HM_APP.exportState();
              st.pulls = 10; st.pullsUsed = 0; st.totalStars = 10;
              st.settings = st.settings || {};
              st.settings.grade = 7; st.settings.sound = false; st.settings.haptic = false;
              const day = HM_APP.today();
              st.days = st.days || {};
              st.days[day] = Object.assign({ stars: 0, steps: {} }, st.days[day] || {}, { stars: 4 });
              if (!st.partner) st.partner = (st.gk && st.gk.partner) || 'ren';
              HM_APP.importState(st);
            }""")
            pg.wait_for_timeout(300)

        def gacha_on():
            return E("!!document.getElementById('gacha-show')") or pg.locator(".gacha-show").count() > 0

        def toast_text():
            try:
                return pg.locator("#toast-root").inner_text(timeout=200)
            except Exception:
                return ""

        def no_gacha(name):
            t = toast_text()
            ok(name + " でガチャが出ない", (not gacha_on()) and ("ガチャ" not in t), t)

        def close_quiz():
            if E("document.getElementById('quiz') && !document.getElementById('quiz').hidden"):
                q = pg.locator('#quiz [data-q="quit"]')
                if q.count():
                    q.first.click()
                    pg.wait_for_timeout(200)
                else:
                    E("HM_APP.setTab('home')")
                    pg.wait_for_timeout(200)

        def go_home():
            close_quiz()
            if gacha_on():
                E("document.getElementById('gacha-show') && document.getElementById('gacha-show').remove()")
            pg.locator('.tab[data-tab="home"]').click()
            pg.wait_for_timeout(250)

        def tap(sel, timeout=8000):
            loc = pg.locator(sel).first
            loc.scroll_into_view_if_needed(timeout=timeout)
            loc.click(timeout=timeout)
            pg.wait_for_timeout(250)

        dismiss()
        seed()
        dismiss()
        ver = E("HM_APP.version")
        ok("VERSION が 1.16.11", ver == "1.16.11", ver)
        ok("ガチャ回数が残っている（再現用）", E("HM_APP.pullsLeft()") >= 1, E("HM_APP.pullsLeft()"))
        ok("ホームにテスト入口がある", pg.locator('[data-act="mode-kj"]').count() == 1 and pg.locator('[data-act="mode-color"]').count() == 1 and pg.locator('[data-act="mode-exam"]').count() == 1)

        # ---- 漢字テスト（学年→学期→回） ----
        tap('[data-act="mode-kj"]')
        no_gacha("漢字テストの入口")
        ok("漢字の学年チップが 小1〜中3 とまとめ", pg.locator('[data-act="kj-g"]').count() == 10 and pg.locator('[data-act="kj-g"][data-g="M"]').count() == 1)
        ok("中1（6回）の回ボタンが並ぶ", pg.locator('[data-act="kj-round"]').count() == 6 and "1学期" in pg.inner_text("#main") and "3学期" in pg.inner_text("#main"))
        tap('[data-act="kj-g"][data-g="4"]')
        no_gacha("漢字の学年チップ")
        ok("学年チップで小4になる（5回）", pg.locator('[data-act="kj-g"][data-g="4"].on').count() == 1 and pg.locator('[data-act="kj-round"]').count() == 5)
        tap('[data-act="kj-g"][data-g="8"]')
        ok("学年チップで中2になる（6回）", pg.locator('[data-act="kj-g"][data-g="8"].on').count() == 1 and pg.locator('[data-act="kj-round"]').count() == 6)
        tap('[data-act="kj-round"][data-key="8|2|1"]')
        no_gacha("漢字テスト第1回スタート")
        cover = pg.locator(".kj-cover").count() == 1 and "漢字テスト" in pg.inner_text("#quiz") and "書き 56 問" in pg.inner_text("#quiz")
        quiz_mode = E("HM_APP.quiz() && HM_APP.quiz().mode")
        ok("漢字テストの表紙が開く", cover and quiz_mode == "kj50", quiz_mode)
        pg.screenshot(path=os.path.join(SHOT, "kanji50.png"))
        pg.screenshot(path="/workspace/hoshigakuen-fix-kanji50.png")
        # 読み・書きの練習ボタンも
        close_quiz()
        if pg.locator('[data-act="kj-start"][data-mode="read"]').count() == 0:
            go_home(); tap('[data-act="mode-kj"]')
        tap('[data-act="kj-start"][data-mode="read"]')
        no_gacha("漢字の読み練習")
        ok("漢字の読み練習が開く", E("!!HM_APP.quiz() && HM_APP.quiz().mode==='kj50'") and pg.locator(".kj50, .kj-cover").count() > 0)
        close_quiz()
        if pg.locator('[data-act="kj-start"][data-mode="write"]').count() == 0:
            go_home(); tap('[data-act="mode-kj"]')
        tap('[data-act="kj-start"][data-mode="write"]')
        no_gacha("漢字の書き練習")
        ok("漢字の書き練習が開く", E("!!HM_APP.quiz() && HM_APP.quiz().mode==='kj50'"))
        close_quiz()

        # ---- カラーテスト ----
        go_home()
        tap('[data-act="mode-color"]')
        no_gacha("カラーテストの入口")
        ok("カラーテストの学年チップが 小1〜中3", pg.locator('[data-act="ct-g"]').count() == 9
           and all(pg.locator(f'[data-act="ct-g"][data-g="{g}"]').count() == 1 for g in range(1, 10)))
        tap('[data-act="ct-g"][data-g="7"]')
        no_gacha("カラーテストの学年チップ")
        started = False
        n_units = pg.locator('[data-act="ct-start"]').count()
        ok("カラーテストの単元がある", n_units >= 1, n_units)
        for i in range(min(n_units, 6)):
            pg.locator('[data-act="ct-start"]').nth(i).scroll_into_view_if_needed()
            pg.locator('[data-act="ct-start"]').nth(i).click()
            pg.wait_for_timeout(300)
            no_gacha(f"カラーテスト開始#{i+1}")
            if pg.locator(".ct-cover").count() and E("HM_APP.quiz() && HM_APP.quiz().mode==='color'"):
                started = True
                break
            # 問題不足のトーストなら次の単元へ
        ok("カラーテストの表紙が開く", started)
        if started:
            pg.screenshot(path=os.path.join(SHOT, "color.png"))
        close_quiz()

        # ---- カラーテスト 小1〜小6（v1.15.8）----
        go_home()
        tap('[data-act="mode-color"]')
        tap('[data-act="ct-g"][data-g="1"]')
        pg.wait_for_timeout(250)
        home1 = pg.locator("#main").inner_text()
        ok("小1のリードが全学年向け", "小1から中3" in home1 and "中学の単元を、小学校のカラーテストみたいな" not in home1, home1[:80])
        ok("小1に生活と算数がある", pg.locator('[data-act="ct-s"][data-s="life"]').count() == 1 and pg.locator('[data-act="ct-s"][data-s="math"]').count() == 1)
        ok("小1に英語はまだ出さない", pg.locator('[data-act="ct-s"][data-s="en"]').count() == 0)
        if pg.locator('[data-act="ct-s"][data-s="math"].on').count() == 0:
            tap('[data-act="ct-s"][data-s="math"]')
        math_names = [el.inner_text() for el in pg.locator('[data-act="ct-start"]').all()]
        ok("小1算数の単元が12ある", len(math_names) == 12, len(math_names))
        ok("漢字を書こうはカラーテストに出ない（小1算数）", all("漢字を書こう" not in n for n in math_names))
        tap('[data-act="ct-s"][data-s="life"]')
        pg.wait_for_timeout(200)
        life_n = pg.locator('[data-act="ct-start"]').count()
        ok("小1の生活の単元がある", life_n == 5, life_n)
        # 国語：漢字を書こうが混ざらない
        if pg.locator('[data-act="ct-s"][data-s="ja"]').count():
            tap('[data-act="ct-s"][data-s="ja"]')
            pg.wait_for_timeout(200)
            ja_txt = "\n".join(el.inner_text() for el in pg.locator('[data-act="ct-start"]').all())
            ok("漢字を書こうは国語の一覧にも出ない", "漢字を書こう" not in ja_txt, ja_txt[:200])
            ok("小1国語の紙テスト単元がある", pg.locator('[data-act="ct-start"]').count() >= 3, pg.locator('[data-act="ct-start"]').count())
        tap('[data-act="ct-s"][data-s="math"]')
        pg.wait_for_timeout(200)
        tap('[data-act="ct-start"]')
        pg.wait_for_timeout(400)
        ok("小1算数のカラーテスト表紙が開く", pg.locator(".ct-cover").count() >= 1 and "小1" in pg.locator(".ct-cover").inner_text(), pg.locator(".ct-cover").inner_text()[:120] if pg.locator(".ct-cover").count() else "no cover")
        if pg.locator('[data-ct="open"]').count():
            tap('[data-ct="open"]')
            pg.wait_for_timeout(400)
        nq = pg.locator(".ct-q").count()
        ok("小学生の問題用紙が開く（おもて10問）", pg.locator(".ct-sheet").count() >= 1 and nq == 10, nq)
        close_quiz()

        # ---- カラーテスト 英語（v1.15.9）----
        go_home()
        tap('[data-act="mode-color"]')
        tap('[data-act="ct-g"][data-g="3"]')
        pg.wait_for_timeout(250)
        ok("小3に英語がある", pg.locator('[data-act="ct-s"][data-s="en"]').count() == 1)
        tap('[data-act="ct-s"][data-s="en"]')
        pg.wait_for_timeout(250)
        en_n = pg.locator('[data-act="ct-start"]').count()
        ok("小3英語の単元がある", en_n == 10, en_n)
        tap('[data-act="ct-start"]')
        pg.wait_for_timeout(400)
        cover = pg.locator(".ct-cover").inner_text() if pg.locator(".ct-cover").count() else ""
        ok("小3英語のカラーテスト表紙が開く", "小3" in cover and "英語" in cover, cover[:160])
        if pg.locator('[data-ct="open"]').count():
            tap('[data-ct="open"]')
            pg.wait_for_timeout(400)
        opts = pg.locator(".ct-opt").count()
        stem = pg.locator(".ct-pass, .ct-pic").count()
        ok("英語の問題用紙に本文と選択肢がある", pg.locator(".ct-sheet").count() >= 1 and opts >= 4 and stem >= 1, f"opts={opts} stem={stem} q={pg.locator('.ct-q').count()}")
        close_quiz()

        go_home()
        tap('[data-act="mode-color"]')
        tap('[data-act="ct-g"][data-g="7"]')
        pg.wait_for_timeout(200)
        if pg.locator('[data-act="ct-s"][data-s="en"]').count():
            tap('[data-act="ct-s"][data-s="en"]')
            pg.wait_for_timeout(200)
        ok("中1英語の単元がある", pg.locator('[data-act="ct-start"]').count() >= 10, pg.locator('[data-act="ct-start"]').count())
        tap('[data-act="ct-start"]')
        pg.wait_for_timeout(400)
        ok("中1英語のカラーテスト表紙が開く", pg.locator(".ct-cover").count() >= 1 and "英語" in pg.locator(".ct-cover").inner_text(), pg.locator(".ct-cover").inner_text()[:120] if pg.locator(".ct-cover").count() else "no")
        if pg.locator('[data-ct="open"]').count():
            tap('[data-ct="open"]')
            pg.wait_for_timeout(400)
        ok("中1英語の問題用紙が開く", pg.locator(".ct-sheet").count() >= 1 and pg.locator(".ct-opt").count() >= 4, pg.locator(".ct-opt").count())
        close_quiz()

        # ---- 定期テスト（模試・中間期末） ----
        go_home()
        tap('[data-act="mode-exam"]')
        no_gacha("定期テストの入口")
        ok("定期テストの画面（学年・教科）", pg.locator(".ex-hero").count() == 1 and pg.locator('[data-act="ex-g"]').count() >= 3)
        tap('[data-act="ex-g"][data-g="8"]')
        no_gacha("定期テストの学年チップ")
        ok("定期テストの学年が中2", "中2" in pg.inner_text(".ex-hero") or pg.locator('[data-act="ex-g"][data-g="8"].on').count() == 1)
        ok("教科ボタンがある", pg.locator('[data-act="ex-open"]').count() >= 1)
        tap('[data-act="ex-open"]')
        no_gacha("定期テストの教科")
        ok("範囲画面から問題用紙を開ける", pg.locator('[data-act="ex-start"]').count() == 1)
        tap('[data-act="ex-start"]')
        no_gacha("定期テスト開始")
        ok("定期テストの導入が開く", pg.locator(".mock-intro").count() == 1 and E("HM_APP.quiz() && HM_APP.quiz().mode==='exam'"), E("HM_APP.quiz() && HM_APP.quiz().mode"))
        tap('[data-ex="go"]')
        no_gacha("定期テストのはじめる")
        ok("定期テストの問題用紙が開く", pg.locator(".ex-sheet, .ex-paper").count() >= 1)
        if pg.locator(".ex-sheet").count():
            pg.screenshot(path=os.path.join(SHOT, "exam.png"))
        close_quiz()

        # ---- テスト対策・復習・予習（学年や単元の data-g） ----
        go_home()
        tap('[data-act="mode-test"]')
        no_gacha("テスト対策")
        ok("テスト対策の画面", "テスト" in pg.inner_text("#main") and pg.locator(".gacha-show").count() == 0)
        # 模試（登録テスト）への入口と定期テストへの入口
        if pg.locator('[data-act="mode-exam"]').count():
            # テスト対策内の定期テストボタン（data-g は無いが経路確認）
            pass
        go_home()
        tap('[data-act="mode-review"]')
        no_gacha("復習")
        if pg.locator('[data-act="go-unit"], [data-act="go-unit-start"]').count():
            tap('[data-act="go-unit"], [data-act="go-unit-start"]')
            no_gacha("復習の単元")
            ok("復習の単元が開く（ガチャではない）", not gacha_on() and (pg.locator("[data-step], .map-node, .units-page, #quiz:not([hidden])").count() > 0 or E("document.getElementById('quiz') && !document.getElementById('quiz').hidden")))
        go_home()
        tap('[data-act="mode-prep"]')
        no_gacha("予習")
        ok("予習の学年チップがある", pg.locator('[data-act="prep-grade"]').count() >= 7)
        tap('[data-act="prep-grade"][data-g="7"]')
        no_gacha("予習の学年チップ")
        ok("予習画面のまま", pg.locator('[data-act="prep-grade"]').count() >= 1 and not gacha_on())
        if pg.locator('[data-act="go-unit-start"]').count():
            tap('[data-act="go-unit-start"]')
            no_gacha("予習の単元開始")
            close_quiz()

        # ---- 学ぶタブ ----
        go_home()
        E("""() => { const st = HM_APP.exportState(); st.settings.grade = 0; HM_APP.importState(st); }""")
        pg.wait_for_timeout(250)
        tap('.tab[data-tab="study"]')
        no_gacha("学ぶタブ")
        ok("教科一覧", pg.locator("[data-subj]").count() >= 8)
        tap('[data-subj="math"]')
        no_gacha("教科")
        ok("学年一覧", pg.locator("[data-grade]").count() >= 6)
        tap('[data-grade="7"]')
        no_gacha("学年")
        ok("単元一覧", pg.locator("[data-unit]").count() >= 1)
        tap("[data-unit]")
        no_gacha("単元")
        ok("ステップ一覧", pg.locator("[data-step]").count() >= 1)
        # 単元ページのカラーテスト入口（data-g あり）
        if pg.locator('[data-act="ct-start"]').count():
            tap('[data-act="ct-start"]')
            no_gacha("単元ページのカラーテスト")
            close_quiz()

        # ---- ゲーム ----
        go_home()
        tap('.tab[data-tab="games"]')
        no_gacha("ゲームタブ")
        ok("ゲームが解放されている", E("HM_APP.gamesOpen()") is True)
        ok("ゲーム一覧がある", pg.locator("[data-game]").count() >= 5)
        # カート（あれば）と、別の普通のゲーム
        target = "kart" if pg.locator('[data-game="kart"]').count() else None
        if not target:
            target = E("document.querySelector('[data-game]') && document.querySelector('[data-game]').dataset.game")
        tap(f'[data-game="{target}"]')
        no_gacha("ゲームを開く")
        ok("ゲームの難易度メニューが開く", pg.locator("#mode-sel, .ms-btn, [data-diff]").count() >= 1)
        # メニューを閉じて別ゲームも
        if pg.locator("#mode-sel").count() or pg.locator("#gl-close").count() == 0:
            E("document.getElementById('mode-sel') && document.getElementById('mode-sel').remove()")
            pg.wait_for_timeout(100)
        other = E("""(() => {
          const ks = [...document.querySelectorAll('[data-game]')].map(b => b.dataset.game).filter(id => id && id !== 'kart');
          return ks[0] || '';
        })()""")
        if other:
            tap(f'[data-game="{other}"]')
            no_gacha("別のゲームを開く")
            ok("別ゲームのメニューも開く", pg.locator("#mode-sel, .ms-btn, [data-diff]").count() >= 1)
            E("document.getElementById('mode-sel') && document.getElementById('mode-sel').remove()")

        # ---- 相棒タブ（旧ガチャタブ）。ガチャ演出は出さない ----
        go_home()
        tap('.tab[data-tab="gacha"]')
        no_gacha("相棒タブを開くだけ")
        partner_ui = pg.locator(".gk-hero, .gk-pv, .gk-card, [data-gk]").count() > 0
        old_gacha = pg.locator('[data-gacha], .gacha-top, .capsule-machine').count() > 0
        ok("相棒の画面が開く（ガチャ画面ではない）", partner_ui and not gacha_on(), f"partner={partner_ui} old={old_gacha}")

        # ---- 属性の取り違え防止：data-g はガチャにしない / data-gacha だけがガチャ ----
        go_home()
        pulls0 = E("HM_APP.pullsLeft()")
        E("""() => {
          const m = document.getElementById('main');
          const a = document.createElement('button');
          a.id = 't-fake-grade'; a.setAttribute('data-g', '1'); a.textContent = 'fake-g';
          const b = document.createElement('button');
          b.id = 't-real-pull'; b.setAttribute('data-gacha', '1'); b.textContent = 'real-pull';
          m.appendChild(a); m.appendChild(b);
        }""")
        tap("#t-fake-grade")
        no_gacha("data-g だけのボタン")
        ok("data-g だけではガチャ回数を消費しない", E("HM_APP.pullsLeft()") == pulls0, E("HM_APP.pullsLeft()"))
        tap("#t-real-pull")
        ok("data-gacha のボタンだけがガチャを開く", gacha_on())
        if gacha_on():
            E("document.getElementById('gacha-show') && document.getElementById('gacha-show').remove()")
        ok("ガチャ回数は data-gacha のときだけ減る", E("HM_APP.pullsLeft()") == pulls0 - 1, E("HM_APP.pullsLeft()"))

        # ---- v1.12.2: アイテム・必殺・ボム・ニトロのボタンの下にキー名が出ること（切れていないこと）----
        ITEM_JS = r"""() => {
  const body = document.querySelector('#gl-body'); if (!body) return [];
  const re = /アイテム|必殺|ひっさつ|ボム|ニトロ|bomb|special|super/i;
  const out = [];
  body.querySelectorAll('button,[data-item],[data-hold],#ar-super,#ar-fire').forEach((b) => {
    const t = (b.textContent || '').replace(/\s+/g, ' ').trim();
    const isItem = b.hasAttribute('data-item') || re.test(t) || /super|bomb/i.test(b.id + ' ' + b.className);
    if (!isItem) return;
    const r = b.getBoundingClientRect(); if (r.width < 8 || r.height < 8) return;
    const kbd = b.getAttribute('data-kbd') || '';
    // ラベルは下端の3px下・高さ12px。祖先の overflow で切られていないか
    const lab = { l: r.left + r.width / 2 - 14, r: r.left + r.width / 2 + 14, t: r.bottom + 3, b: r.bottom + 15 };
    let clipped = false;
    for (let e = b.parentElement; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e); if (cs.overflow === 'visible' && cs.overflowY === 'visible') continue;
      const q = e.getBoundingClientRect();
      if (lab.b > q.bottom + 0.5 || lab.t < q.top) { clipped = true; break; }
    }
    const own = getComputedStyle(b).overflow !== 'visible';
    let ok = !!kbd && !clipped && !own, why = !kbd ? 'キー名なし' : clipped ? '祖先で切れる' : own ? 'ボタン自身がoverflow' : '';
    out.push({ t: t.slice(0, 14), kbd, ok, why, cls: b.className.toString().slice(0, 30), id: b.id });
  });
  return out;
}"""
        ITEM_GAMES = {"racing": "C / L", "bikerace": "C / L", "rally": "C / L", "boatrace": "C / L", "jetski": "C / L", "snowboard": "C / L", "sledrace": "C / L", "spacerace": "C / L", "highway": "X / K", "starfighter": "C / L", "arena": "C / L"}
        pg.set_viewport_size({"width": 393, "height": 852})
        for gid, want in ITEM_GAMES.items():
            E("id => { GF.closeLayer(); if (id === 'arena') GFGames.openArena('normal'); else GCGames.open[id]('normal'); }", gid)
            pg.wait_for_timeout(2500)
            bs = E(ITEM_JS)
            ok(f"{gid}: アイテム/必殺/ボム/ニトロのボタンを検出", len(bs) >= 1, bs)
            ok(f"{gid}: そのボタンの下にキー名「{want}」が出ている（切れていない）", len(bs) >= 1 and all(b["ok"] for b in bs) and any(b["kbd"] == want for b in bs), bs)
        E("GF.closeLayer()")

        # ---- プレゼント v1.15.7 ----
        def close_gk_ui():
            E("""() => {
              try { HMGK.closeOverlay(true); } catch (e) {}
              const ov = document.getElementById('gk-ov'); if (ov) ov.remove();
              try { HM_APP.closeSheet(true); } catch (e) {
                document.querySelectorAll('.sheet,.scrim').forEach((n) => n.remove());
              }
            }""")
            pg.wait_for_timeout(150)

        def setup_gift(coins=2000, bond=10, gift=None, partner="ren"):
            E("""(opt) => {
              try { HM_APP.setClockOffset(0); } catch (e) {}
              const st = HM_APP.exportState();
              st.partner = opt.partner;
              st.gk = st.gk || {};
              st.gk.partner = opt.partner;
              st.gk.coins = { e: opt.coins, s: 0 };
              st.gk.bond = Object.assign({}, st.gk.bond || {});
              st.gk.bond[opt.partner] = opt.bond;
              st.gk.login = Object.assign({}, st.gk.login || {}, { last: HM_APP.today() });
              if (opt.gift == null) delete st.gk.gift;
              else st.gk.gift = opt.gift;
              HM_APP.importState(st);
              try { HMGK.closeOverlay(true); } catch (e) {}
              const ov = document.getElementById('gk-ov'); if (ov) ov.remove();
              try { HM_APP.closeSheet(true); } catch (e) {}
              HM_APP.setTab('gacha');
            }""", {"coins": coins, "bond": bond, "gift": gift, "partner": partner})
            close_gk_ui()
            E("HM_APP.setTab('gacha')")
            pg.wait_for_timeout(300)

        setup_gift(2000, 10)
        ok("パートナー画面にプレゼントボタンがある", pg.locator('[data-gk="gifts"]').count() >= 1, pg.inner_text(".gk-pv")[:80] if pg.locator(".gk-pv").count() else "no .gk-pv")
        tap('[data-gk="gifts"]')
        pg.wait_for_timeout(300)
        sheet = pg.locator(".gk-gifts, .sheet").first
        stxt = ""
        try:
            stxt = pg.locator(".gk-gifts").inner_text(timeout=2000)
        except Exception as e:
            stxt = "NO_SHEET " + str(e)
        ok("ギフトリストが開く（7つ・価格つき）",
           pg.locator('[data-gk="giftpick"]').count() == 7
           and "キャンディ" in stxt and "50" in stxt
           and "クッキー" in stxt and "100" in stxt
           and "和菓子" in stxt and "200" in stxt
           and "一輪の花" in stxt and "350" in stxt
           and "ショートケーキ" in stxt and "550" in stxt
           and "花束" in stxt and "800" in stxt
           and "星の贈り物" in stxt and "1,100" in stxt,
           stxt[:240])
        tap('[data-gk="giftpick"][data-g="candy"]')
        ok("選んだあとあげるボタンが出る（2タップ）", pg.locator('[data-gk="giftgive"]').count() == 1, pg.locator(".gk-gi-bar").inner_text() if pg.locator(".gk-gi-bar").count() else "no bar")
        tap('[data-gk="giftgive"]')
        pg.wait_for_timeout(400)
        after = E("""() => ({ bal: HMGK.bal(), bond: HMGK.bondOf('ren'), day: (HMGK.G().gift || {}).day, today: HM_APP.today(), given: HMGK.giftGivenToday(), thx: !!document.querySelector('.gk-thx'), line: (document.querySelector('.gk-lv-say') || {}).textContent || '' })""")
        ok("あげるとうれしいオーバーレイが出る", after["thx"] and "サンキュー" in after["line"], after)
        ok("コインが減り仲良し度が増える（キャンディ 50/+4）", after["bal"] == 1950 and after["bond"] == 14, after)
        ok("同じ日のフラグが立つ", after["given"] and after["day"] == after["today"], after)
        close_gk_ui()
        E("HM_APP.setTab('gacha')")
        pg.wait_for_timeout(200)
        tap('[data-gk="gifts"]')
        pg.wait_for_timeout(250)
        same = pg.locator(".gk-gifts").inner_text() if pg.locator(".gk-gifts").count() else ""
        ok("同じ日は2回目をあげられない", pg.locator('[data-gk="giftgive"]').count() == 0 and "今日はありがとう" in same, same[:160])
        close_gk_ui()

        setup_gift(2000, 900)
        tap('[data-gk="gifts"]')
        pg.wait_for_timeout(250)
        lv10 = pg.locator(".gk-gifts").inner_text() if pg.locator(".gk-gifts").count() else ""
        ok("仲良し度Lv10ではあげられない", pg.locator('[data-gk="giftgive"]').count() == 0 and "もう最高の相棒だよ" in lv10, lv10[:160])
        close_gk_ui()

        setup_gift(100, 10)
        tap('[data-gk="gifts"]')
        tap('[data-gk="giftpick"][data-g="star"]')
        pg.wait_for_timeout(200)
        short = pg.locator(".gk-gifts").inner_text() if pg.locator(".gk-gifts").count() else ""
        ok("コイン不足のときはあとNと出し、あげられない", pg.locator('[data-gk="giftgive"]').count() == 0 and "あと" in short and "1,000" in short, short[-200:])
        close_gk_ui()

        # 翌日（時差なしの +1日）。ログインボーナスが乗らないよう先に日付を合わせておく
        setup_gift(2000, 10, gift={"day": E("HM_APP.today()"), "id": "candy"})
        E("""() => {
          const nxt = HM_APP.dkey(Date.now() + 86400000);
          const st = HM_APP.exportState();
          st.gk.login = Object.assign({}, st.gk.login || {}, { last: nxt });
          HM_APP.importState(st);
          HM_APP.setClockOffset(86400000);
          try { HMGK.closeOverlay(true); } catch (e) {}
        }""")
        close_gk_ui()
        E("HM_APP.setTab('gacha')")
        pg.wait_for_timeout(250)
        ok("翌日はまだあげていない", E("HMGK.giftGivenToday()") is False, E("() => ({today: HM_APP.today(), gift: HMGK.G().gift, given: HMGK.giftGivenToday()})"))
        tap('[data-gk="gifts"]')
        tap('[data-gk="giftpick"][data-g="cookie"]')
        ok("翌日はまたあげられる", pg.locator('[data-gk="giftgive"]').count() == 1)
        tap('[data-gk="giftgive"]')
        pg.wait_for_timeout(400)
        nxtg = E("""() => ({ bal: HMGK.bal(), bond: HMGK.bondOf('ren'), given: HMGK.giftGivenToday(), id: (HMGK.G().gift || {}).id, thx: !!document.querySelector('.gk-thx') })""")
        ok("翌日のプレゼントでコインと仲良し度が変わる（クッキー 100/+8）", nxtg["bal"] == 1900 and nxtg["bond"] == 18 and nxtg["given"] and nxtg["id"] == "cookie" and nxtg["thx"], nxtg)
        close_gk_ui()
        E("HM_APP.setClockOffset(0)")

        setup_gift(2000, 10)
        tap('[data-gk="gifts"]')
        tap('[data-gk="giftpick"][data-g="star"]')
        tap('[data-gk="giftgive"]')
        pg.wait_for_timeout(500)
        star = E("""() => ({ thx: !!document.querySelector('.gk-thx.star'), bond: HMGK.bondOf('ren'), bal: HMGK.bal(), line: (document.querySelector('.gk-lv-say') || {}).textContent || '' })""")
        ok("星の贈り物は大きな演出と +90", star["thx"] and star["bond"] == 100 and star["bal"] == 900 and "星" in star["line"], star)
        close_gk_ui()
        E("HM_APP.setClockOffset(0)")

        mer = E("""() => {
          const a = { coins:{e:10,s:0}, bond:{}, gift:{ day:'2026-11-28', id:'candy' } };
          const b = { coins:{e:20,s:5}, bond:{ren:3}, gift:{ day:'2026-11-29', id:'star' } };
          const m1 = HMMerge.mergeGK(a, b, true);
          const m2 = HMMerge.mergeGK(b, a, false);
          const m3 = HMMerge.mergeGK({ coins:{e:1,s:0}, bond:{} }, { coins:{e:2,s:0}, bond:{}, gift:{ day:'2026-11-29', id:'cookie' } }, true);
          return { d1: (m1.gift||{}).day, i1: (m1.gift||{}).id, d2: (m2.gift||{}).day, i3: (m3.gift||{}).id, e: m1.coins.e, s: m1.coins.s };
        }""")
        ok("クラウドマージは新しい日付のギフトを残す", mer["d1"] == "2026-11-29" and mer["i1"] == "star" and mer["d2"] == "2026-11-29" and mer["i3"] == "cookie" and mer["e"] == 20 and mer["s"] == 5, mer)
        # ---- v1.16.0 学年ルール・XP・連続記録・キャラ表示・はじめての設定 ----
        close_gk_ui()
        E("HM_APP.setClockOffset(0)")
        E("""() => { const st = HM_APP.exportState(); st.settings.grade = 7; st.gradeAt = 0; st.grow = { xp: 0, best: 0, d: {} }; st.gk = st.gk || {}; st.gk.coins = { e: 0, s: 0 }; st.gk.partner = 'ren'; st.gk.bond = {}; HM_APP.importState(st); }""")
        tr = E("""() => [HMGrow.tier(7), HMGrow.tier(9), HMGrow.tier(6), HMGrow.tier(5), HMGrow.tier(1), HMGrow.tier('M')]""")
        ok("学年ルール：中1なら 中1/中3=全部・小6=半分・小5/小1=復習・漢字M=全部", tr == ["full", "full", "half", "review", "review", "full"], tr)
        co = E("""() => { const r = []; for (const t of ['full','half','review']) { const b = HMGK.bal(), bo = HMGK.bondOf('ren'); HMGK.onAnswer(true, 1, t); r.push([HMGK.bal() - b, HMGK.bondOf('ren') - bo]); } return r; }""")
        ok("コイン：自分の学年 +10・1学年下 +5・復習モード 0（仲良し度も 0）", co == [[10, 1], [5, 1], [0, 0]], co)
        xp = E("""() => { const r = []; for (const g of [7, 6, 5]) { const a = HMGrow.W().xp; HMGrow.onAnswer(true, g); r.push(HMGrow.W().xp - a); } return r; }""")
        ok("XP：自分の学年 +10・1学年下 +5・復習モード 0", xp == [10, 5, 0], xp)
        gl = E("""() => { for (let i = 0; i < 6; i++) HMGrow.onAnswer(true, 7); const a = HMGrow.W().xp; HMGrow.onAnswer(true, 7); const d = HMGrow.W().d[HM_APP.today()]; return { ok: d.ok, gain: HMGrow.W().xp - a, goal: d.goal, after: (HMGrow.onAnswer(true, 7), HMGrow.W().xp - a) }; }""")
        ok("今日の目標 10問で +50XP（1日1回）", gl["ok"] == 10 and gl["gain"] == 60 and gl["goal"] == 1 and gl["after"] == 70, gl)
        lvc = E("""() => [HMGrow.level(0).lv, HMGrow.level(99).lv, HMGrow.level(100).lv, HMGrow.level(249).lv, HMGrow.level(250).lv, HMGrow.need(1), HMGrow.need(2), HMGrow.need(10), HMGrow.level(100).need]""")
        ok("レベル曲線：Lv n→n+1 は 100+50×(n−1) XP", lvc == [1, 1, 2, 2, 3, 100, 150, 550, 150], lvc)
        stk = E("""() => { const w = HMGrow.W(), t = HM_APP.today(), k = (n) => { const d = new Date(t + 'T12:00:00'); d.setDate(d.getDate() - n); return HM_APP.dkey(d.getTime()); };
          w.d = {}; w.d[k(0)] = { ok: 2, xp: 0 }; w.d[k(1)] = { ok: 1, xp: 0 }; w.d[k(2)] = { ok: 5, xp: 0 }; w.d[k(4)] = { ok: 3, xp: 0 }; const a = HMGrow.streak();
          delete w.d[k(0)]; const b = HMGrow.streak(); w.d[k(1)] = { ok: 0, xp: 0 }; const c = HMGrow.streak(); return [a.cur, a.done, b.cur, b.done, c.cur]; }""")
        ok("連続記録：今日まで3日→3／今日まだ→昨日までの2（消えない）／昨日0問→0", stk == [3, True, 2, False, 0], stk)
        wk = E("""() => HMGrow.week().length""")
        ok("週のグラフは7日", wk == 7, wk)
        # すがたLv：1学年下の合格は数えない
        ps = E("""() => { const st = HM_APP.exportState(); st.progress = {}; for (let i = 0; i < 50; i++) st.progress['x|7|u|' + i] = { passed: true, best: 1, n: 1, plays: 1 }; for (let i = 0; i < 50; i++) st.progress['x|6|u|' + i] = { passed: true, nc: 1, best: 1, n: 1, plays: 1 }; HM_APP.importState(st); return [HMGK.passedSections(), HMGK.lookLv()]; }""")
        ok("すがたLv：1学年以上下の合格（nc）は数えない", ps == [50, 2], ps)
        E("""() => { const st = HM_APP.exportState(); st.progress = {}; st.settings.grade = 7; HM_APP.importState(st); }""")
        E("HM_APP.startStep('math', 5, 0, 0)")
        pg.wait_for_timeout(300)
        bd = E("""() => (document.querySelector('#quiz .tier-badge.review') || {}).textContent || ''""")
        ok("2学年以上下の単元に「復習モード」ラベル", "復習モード" in bd, bd)
        pg.screenshot(path=os.path.join(SHOT, "v1160-review.png"))
        tap('[data-q="card-go"]')
        for _ in range(30):
            if not E("!!(HM_APP.quiz() && HM_APP.quiz().mode === 'main' && !document.querySelector('.sum'))"): break
            E("HM_APP._ans(true)"); pg.wait_for_timeout(60)
            if pg.locator('[data-q="next"]').count(): pg.locator('[data-q="next"]').first.click(); pg.wait_for_timeout(60)
        pr = E("""() => { const p = Object.entries(HM_APP.state().progress).find(([k]) => k.startsWith('math|5|')); return p ? { passed: !!p[1].passed, nc: p[1].nc || 0, sec: HMGK.passedSections() } : null; }""")
        ok("復習モードで合格：記録は残る・すがたLvには入らない", pr and pr["passed"] and pr["nc"] == 1 and pr["sec"] == 0, pr)
        close_quiz()
        E("HM_APP.startStep('math', 6, 0, 0)")
        pg.wait_for_timeout(300)
        hb = E("""() => (document.querySelector('#quiz .tier-badge.half') || {}).textContent || ''""")
        ok("1学年下の単元に「コイン半分」ラベル", "コイン半分" in hb, hb)
        close_quiz()
        E("HM_APP.startStep('math', 7, 0, 0)")
        pg.wait_for_timeout(300)
        ok("自分の学年にはラベルなし", E("!document.querySelector('#quiz .tier-badge')"))
        close_quiz()
        # 学年の変更は30日に1回・4月の進級
        lk = E("""() => { const st = HM_APP.exportState(); st.settings.grade = 7; st.gradeAt = Date.now(); st.gradeUp = ''; HM_APP.importState(st);
          const a = HMGrow.setGrade(8); const g1 = HM_APP.state().settings.grade; HM_APP.state().gradeAt = Date.now() - 31 * 864e5; const b = HMGrow.setGrade(8); return [a, g1, b, HM_APP.state().settings.grade, HMGrow.lockedUntil() > Date.now()]; }""")
        ok("学年の変更：30日以内は変えられない・31日後は変えられる", lk == [False, 7, True, 8, True], lk)
        apr_off = E("""() => { const n = new Date(); const t = new Date(n.getFullYear() + 1, 3, 10, 12).getTime(); return t - Date.now(); }""")
        E("(o) => HM_APP.setClockOffset(o)", apr_off)
        ad = E("HMGrow.aprilDue()")
        E("HMGrow.maybeApril()")
        pg.wait_for_timeout(500)
        ok("4月は「学年が上がった？」が出る", ad and E("!!document.querySelector('[data-grow=\"up\"]')"), ad)
        tap('[data-grow="up"]')
        ap = E("""() => [HM_APP.state().settings.grade, HMGrow.aprilDue()]""")
        ok("4月の進級は30日の制限なしで +1・その年はもう出ない", ap == [9, False], ap)
        E("HM_APP.setClockOffset(0)")
        # キャラ表示オン/オフ
        E("""() => { HMGrow.setChar(false); HM_APP.setTab('home'); }""")
        pg.wait_for_timeout(300)
        off = E("""() => ({ tab: getComputedStyle(document.querySelector('.tab[data-tab="gacha"]')).display, hero: !!document.querySelector('.gk-hero') && getComputedStyle(document.querySelector('.gk-hero')).display !== 'none', dash: !!document.querySelector('#dash .lv-badge'), cls: document.documentElement.classList.contains('char-off') })""")
        ok("キャラ オフ：相棒タブ・相棒の絵を隠し、レベル表示は出る", off["tab"] == "none" and not off["hero"] and off["dash"] and off["cls"], off)
        HG = E("() => { HM_APP.setTab('gacha'); return HM_APP.tab(); }")
        ok("キャラ オフ：相棒の画面は開かない", HG == "home", HG)
        ev = E("""() => { const b = HMGK.bal(); const e = HMGK.onAnswer(true, 1, 'full'); return [HMGK.bal() - b, !!document.querySelector('.gk-coinpop:not(.x)') && getComputedStyle(document.querySelector('.gk-coinpop')).display !== 'none']; }""")
        ok("キャラ オフ：コインの演出は出ない", ev[1] is False, ev)
        E("() => HM_APP.setTab('settings')")
        pg.wait_for_timeout(200)
        sw = E("""() => { const i = document.querySelector('[data-set="charOn"]'); return i ? i.checked : null; }""")
        ok("マイページにキャラクターのスイッチ（オフ）", sw is False, sw)
        pg.locator('[data-set="charOn"]').first.scroll_into_view_if_needed()
        pg.locator('[data-set="charOn"]').first.click()
        pg.wait_for_timeout(200)
        E("() => HM_APP.setTab('home')")
        on = E("""() => ({ on: HMGrow.charOn(), tab: getComputedStyle(document.querySelector('.tab[data-tab="gacha"]')).display })""")
        ok("スイッチでキャラ オン：相棒タブがもどる", on["on"] and on["tab"] != "none", on)
        # はじめての設定 v1.16.2：①ようこそ→②年れい（13さい未満は保護者）→③同意→（④アカウント）→⑤学年→⑥スタイル。キャラの絵は出さない
        def no_char_in(sel):
            return E("""(sel) => { const r = document.querySelector(sel); if (!r) return true; return !r.querySelector('.char, .gk-face, .au-char, .gk-stand, img[src*="img/gk/"]') && !/img\\/gk\\//.test(r.innerHTML); }""", sel)
        E("""() => { window.__HM_OB_FORCE = true; const st = HM_APP.exportState(); delete st.ob; delete st.consent; st.settings.grade = 0; st.gradeAt = 0; delete st.settings.charOn; st.partner = 'mori'; HM_APP.importState(st); HMGrow.startOb('pre', true); }""")
        pg.wait_for_timeout(300)
        seen = []
        ok("はじめての設定①ようこそ（ロゴだけ・キャラなし）", E("document.querySelector('#ob .ob-card').dataset.step") == "welcome" and E("!!document.querySelector('#ob .ob-logo svg')") and no_char_in("#ob"))
        tap('#ob [data-ob="next"]')
        ok("②年れい", E("document.querySelector('#ob .ob-card').dataset.step") == "age" and no_char_in("#ob"))
        tap('#ob [data-ob="age"][data-a="8"]'); tap('#ob [data-ob="next"]')
        ok("13さい未満は保護者の同意画面（チェックするまで進めない）", E("!!document.querySelector('#ob #ob-pc') && document.querySelector('#ob [data-ob=\"next\"]').disabled") and no_char_in("#ob"))
        pg.locator('#ob-pc').check(); pg.wait_for_timeout(100); tap('#ob [data-ob="next"]')
        pol = E("""() => ({ step: document.querySelector('#ob .ob-card').dataset.step, box: !!document.querySelector('#ob .ob-policy li'), pp: !!document.querySelector('#ob a[href="./privacy.html"]'), tm: !!document.querySelector('#ob a[href="./terms.html"]'), dis: document.querySelector('#ob [data-ob="agree"]').disabled })""")
        ok("③プライバシーポリシーと利用規約（本文・全文リンク・チェックするまで進めない）", pol == {"step": "policy", "box": True, "pp": True, "tm": True, "dis": True}, pol)
        ok("同意画面にもキャラなし", no_char_in("#ob"))
        pg.screenshot(path=os.path.join(SHOT, "v1162-policy.png"))
        pg.locator('#ob-agree').check(); pg.wait_for_timeout(100); tap('#ob [data-ob="agree"]')
        pg.wait_for_timeout(500)
        cs = E("""() => { const s = HM_APP.state(); let ls = null; try { ls = JSON.parse(localStorage.getItem('hoshigakuen:consent')); } catch (e) {} return { v: s.consent && s.consent.v, ok: s.consent && s.consent.v === HM_CONSENT.version, ls: !!(ls && ls.v === HM_CONSENT.version), pre: !!(s.ob && s.ob.pre), u13: s.ob && s.ob.u13, pc: !!(s.ob && s.ob.pc), gone: !document.getElementById('ob') || (document.querySelector('#ob .ob-card') || {dataset:{}}).dataset.step === 'grade', need: HMGrow.preNeeded() }; }""")
        ok("同意は版つきで記録（state と端末）・年れいと保護者の同意も記録", cs["ok"] and cs["ls"] and cs["pre"] and cs["u13"] == 1 and cs["pc"] and cs["gone"] and not cs["need"], cs)
        E("HMGrow.startOb('post')")
        pg.wait_for_timeout(300)
        ok("⑤学年えらび（小1〜中3の9つ）", E("document.querySelectorAll('#ob [data-ob=\"g\"]').length") == 9 and no_char_in("#ob"))
        tap('#ob [data-ob="g"][data-g="3"]'); tap('#ob [data-ob="next"]')
        dflt = E("""() => (document.querySelector('#ob .ob-st.on b') || {}).textContent""")
        ok("⑥新しい人のスタイルは最初「シンプル」（キャラ オフ）", dflt == "シンプル" and no_char_in("#ob"), dflt)
        tap('#ob [data-ob="done"]')
        pg.wait_for_timeout(500)
        ob = E("""() => { const s = HM_APP.state(); return { g: s.settings.grade, ch: s.settings.charOn, u13: s.ob && s.ob.u13, pc: !!(s.ob && s.ob.pc), done: !!(s.ob && s.ob.done), gone: !document.getElementById('ob') }; }""")
        ok("はじめての設定の保存（学年・キャラ・保護者の同意）", ob == {"g": 3, "ch": False, "u13": 1, "pc": True, "done": True, "gone": True}, ob)
        # 版が変わったら、もう一度同意
        ver = E("""() => { HM_APP.state().consent.v = '2000-01-01'; const a = HMGrow.consentNeeded(); HM_APP.state().consent.v = HM_CONSENT.version; return [a, HMGrow.consentNeeded()]; }""")
        ok("ポリシーの版が変わると同意をもう一度", ver == [True, False], ver)
        # 今までの人（v1.16.0 の設定ずみ・同意の記録なし・キャラ オフ）：同意だけ1回
        E("""() => { const st = HM_APP.exportState(); st.ob = { v: 1, done: 1 }; delete st.consent; st.totalStars = 5; st.settings.charOn = false; HM_APP.importState(st); }""")
        ok("今までの人で同意の記録がない → 同意が必要", E("HMGrow.preNeeded()") is True)
        E("HMGrow.startOb('pre')")
        pg.wait_for_timeout(300)
        exs = E("""() => ({ step: document.querySelector('#ob .ob-card').dataset.step, age: !!document.querySelector('#ob [data-ob="age"]'), dots: !!document.querySelector('#ob .ob-dots') })""")
        ok("今までの人は同意の画面だけ（年れい・学年は出ない）", exs == {"step": "policy", "age": False, "dots": False}, exs)
        pg.screenshot(path=os.path.join(SHOT, "v1162-policy-existing.png"))
        pg.locator('#ob-agree').check(); pg.wait_for_timeout(100); tap('#ob [data-ob="agree"]')
        pg.wait_for_timeout(500)
        ok("同意のあとはそのまま続ける（もう出ない）", E("!document.getElementById('ob') && !HMGrow.preNeeded() && !HMGrow.obNeeded()"))
        # 今までの人（v1.15）：学年→スタイル、キャラ オンが最初
        E("""() => { const st = HM_APP.exportState(); delete st.ob; st.totalStars = 5; HM_APP.importState(st); HMGrow.startOb('post'); }""")
        pg.wait_for_timeout(300)
        tap('#ob [data-ob="next"]')
        ex = E("""() => ({ age: !!document.querySelector('#ob [data-ob="age"]'), st: !!document.querySelector('#ob .ob-st'), on: (document.querySelector('#ob .ob-st.on b') || {}).textContent })""")
        ok("今までの人は 学年→スタイル だけ（キャラ オンが最初）", not ex["age"] and ex["st"] and ex["on"] == "キャラクターあり", ex)
        tap('#ob [data-ob="done"]')
        E("() => { window.__HM_OB_FORCE = false; }")
        # ログインまわりの画面にキャラを出さない（オン・オフどちらでも）
        for chon in (True, False):
            E("(v) => HMGrow.setChar(v)", chon)
            for v in ("welcome", "done", "carry"):
                E("(v) => { try { HMAuthUI.show(v, { guest: { totalStars: 1, chars: {}, progress: {} } }); } catch (e) {} }", v)
                pg.wait_for_timeout(150)
                ok(f"ログイン画面「{v}」にキャラなし（キャラ{'オン' if chon else 'オフ'}）", E("!!document.querySelector('#auth-layer')") and no_char_in("#auth-layer"))
        E("() => { try { HMAuthUI.hide(); } catch (e) {} }")
        pg.wait_for_timeout(400)
        E("() => HMGrow.setChar(false)")
        ok("キャラ オフ：キャラの絵は作らない", E("HM_APP.charHtml('mori', 60)") == "")
        # マイページ：キャラクター表示の設定（見つけやすい場所・オンにすると出るもの）
        E("() => HM_APP.setTab('settings')"); pg.wait_for_timeout(200)
        cset = E("""() => { const c = document.getElementById('ch-set'); return c ? { on: c.classList.contains('on'), chips: c.querySelectorAll('.ch-chips span').length, top: c.getBoundingClientRect().top < 900, title: c.querySelector('b').textContent } : null; }""")
        ok("マイページの上の方に「キャラクター表示」（オンで出るものの見本つき）", cset and cset["title"] == "キャラクター表示" and cset["chips"] >= 5 and not cset["on"] and cset["top"], cset)
        pg.locator('#ch-set [data-set="charOn"]').click(); pg.wait_for_timeout(300)
        ok("キャラクター表示 オフ→オン", E("HMGrow.charOn() && document.getElementById('ch-set').classList.contains('on')"))
        pg.locator('#ch-set [data-set="charOn"]').click(); pg.wait_for_timeout(300)
        ok("キャラクター表示 オン→オフ", E("!HMGrow.charOn() && !document.getElementById('ch-set').classList.contains('on')"))
        E("() => HMGrow.setChar(true)")
        # ゲームに赤い照準（丸と十字）を出さない（タッチ・マウス）
        E("""() => { const st = HM_APP.exportState(); st.days[HM_APP.today()] = Object.assign({ stars: 0, steps: {} }, st.days[HM_APP.today()] || {}, { stars: 4 }); HM_APP.importState(st); }""")
        for gid in ("shooting", "golf", "darts"):
            E("(id) => { window.__HK_NO_INTRO = true; HM_APP.startGame(id, 0); }", gid)
            pg.wait_for_timeout(700)
            pg.mouse.click(195, 420); pg.wait_for_timeout(300)
            vis = E("""() => { const c = document.querySelector('.hk-cross'); return !!(c && getComputedStyle(c).display !== 'none'); }""")
            inl = E("() => !document.getElementById('game-layer').hidden")
            ok(f"ゲーム「{gid}」で赤い照準が出ない", inl and not vis, [inl, vis])
            E("() => { const b = document.getElementById('gl-close'); if (b) b.click(); }")
            pg.wait_for_timeout(300)
        E("() => { window.__HK_NO_INTRO = false; }")
        mc = E("""() => { const m = HMMerge.mergeStates({ schema: 1, consent: { v: 'X', t: 5 }, ob: { pre: 5, u13: 1, pc: 5 } }, { schema: 1, totalStars: 3, progress: { a: { passed: true } } }); return [m.consent && m.consent.v, m.ob && m.ob.u13]; }""")
        ok("マージ：まっさらな端末でした同意と年れいの確認は、ログイン後も残る", mc == ["X", 1], mc)
        # クラウドのマージ
        mg = E("""() => { const g = HMMerge.mergeGrow({ xp: 100, best: 3, d: { a: { ok: 2, xp: 20 } } }, { xp: 80, best: 5, d: { a: { ok: 4, xp: 10, goal: 1 }, b: { ok: 1, xp: 10 } } });
          const L = { schema: 1, totalStars: 1, progress: { k: { passed: true, nc: 1 } }, grow: { xp: 5 } }, C = { schema: 1, totalStars: 1, progress: { k: { passed: true } }, grow: { xp: 9 } };
          const m = HMMerge.mergeStates(L, C); return { xp: g.xp, best: g.best, a: g.d.a, b: g.d.b.ok, nc: m.progress.k.nc || 0, mx: m.grow.xp }; }""")
        ok("マージ：XPは多い方・日ごとは多い方・自分の学年での合格が優先", mg == {"xp": 100, "best": 5, "a": {"ok": 4, "xp": 20, "goal": 1}, "b": 1, "nc": 0, "mx": 9}, mg)
        # ---- v1.16.1 復習モードは⭐なし・キャラ オフのコイン表示とログインボーナス・紺のテーマ ----
        E("""() => { const st = HM_APP.exportState(); st.settings.grade = 9; st.gradeAt = 0; HM_APP.importState(st); }""")
        st0 = E("() => [HM_APP.state().totalStars, HM_APP.starsToday()]")
        E("HM_APP.startStep('math', 5, 0, 1)")
        pg.wait_for_timeout(300)
        inf = E("""() => (document.querySelector('#quiz .cp-info') || {}).textContent || ''""")
        ok("復習モードのカードは「〇問正解で合格」", "合格" in inf and "⭐" not in inf, inf)
        tap('[data-q="card-go"]')
        for _ in range(30):
            if pg.locator('#quiz .sum').count(): break
            E("HM_APP._ans(true)"); pg.wait_for_timeout(60)
            if pg.locator('[data-q="next"]').count(): pg.locator('[data-q="next"]').first.click(); pg.wait_for_timeout(60)
        pg.wait_for_timeout(300)
        st1 = E("() => [HM_APP.state().totalStars, HM_APP.starsToday()]")
        sm = E("""() => (document.querySelector('#quiz .sum-star') || {}).textContent || ''""")
        ok("復習モードで合格しても⭐は増えない", st1 == st0, [st0, st1])
        ok("復習モードの結果は「復習モードの練習として記録」", "復習モード" in sm, sm)
        close_quiz()
        E("""() => { const st = HM_APP.exportState(); st.settings.grade = 7; HM_APP.importState(st); }""")
        E("HM_APP.startStep('math', 7, 0, 1)")
        pg.wait_for_timeout(300)
        tap('[data-q="card-go"]')
        st2 = E("() => HM_APP.state().totalStars")
        for _ in range(30):
            if pg.locator('#quiz .sum').count(): break
            E("HM_APP._ans(true)"); pg.wait_for_timeout(60)
            if pg.locator('[data-q="next"]').count(): pg.locator('[data-q="next"]').first.click(); pg.wait_for_timeout(60)
        pg.wait_for_timeout(300)
        ok("自分の学年の合格は⭐+1", E("() => HM_APP.state().totalStars") == st2 + 1, [st2, E("() => HM_APP.state().totalStars")])
        qbg = E("() => getComputedStyle(document.getElementById('quiz')).backgroundColor")
        qimg = E("() => getComputedStyle(document.getElementById('quiz')).backgroundImage + getComputedStyle(document.getElementById('quiz')).backgroundColor")
        ok("クイズ画面は白のテーマ（標準・紺ではない）", "7, 11, 23" not in qimg and not E("document.documentElement.classList.contains('theme-dark')"), qimg[:80])
        close_quiz()
        # キャラ オフ：ログインボーナスはトーストで・コインを表示
        lg = E("""() => { HMGrow.setChar(false); const g = HMGK.G(); const t = HM_APP.today(); const d = new Date(t + 'T12:00:00'); d.setDate(d.getDate() - 1);
          g.login = { last: HM_APP.dkey(d.getTime()), streak: 6, best: 6 }; const b = HMGK.bal(); const rw = HMGK.quietLogin(); const again = HMGK.quietLogin();
          return { gain: HMGK.bal() - b, rw: rw, again: again, streak: g.login.streak, toast: document.getElementById('toast-root').textContent }; }""")
        ok("キャラ オフ：今日はじめてのログイン +30 と 7日連続 +200 がトーストで出る（1日1回）", lg["gain"] == 230 and lg["again"] is None and lg["streak"] == 7 and "+30" in lg["toast"] and "+200" in lg["toast"], lg)
        lg2 = E("""() => { const g = HMGK.G(); const t = HM_APP.today(); const d = new Date(t + 'T12:00:00'); d.setDate(d.getDate() - 3); g.login = { last: HM_APP.dkey(d.getTime()), streak: 6, best: 6 }; const b = HMGK.bal(); HMGK.quietLogin(); return [HMGK.bal() - b, g.login.streak]; }""")
        ok("連続がとぎれたら +30 だけ・連続1日目", lg2 == [30, 1], lg2)
        E("() => HM_APP.setTab('settings')"); pg.wait_for_timeout(200)
        mc = E("""() => { const el = document.querySelector('#me-coin b'); return el ? el.textContent.replace(/,/g, '') : null; }""")
        ok("キャラ オフ：マイページにコイン", mc is not None and int(mc) == E("HMGK.bal()"), mc)
        sv = E("() => getComputedStyle(document.body).getPropertyValue('--surface').trim()")
        ok("マイページは白のテーマ（標準）", sv != "#141d35" and E("() => getComputedStyle(document.body).backgroundColor") != "rgb(7, 11, 23)", sv)
        thr = E("() => [...document.querySelectorAll('[data-seg=\"theme\"]')].map((b) => b.dataset.v + (b.classList.contains('on') ? '*' : ''))")
        ok("マイページ＞表示に「画面の色 白／紺」・標準は白", thr == ["light*", "dark"], thr)
        E("() => HM_APP.setTab('home')"); pg.wait_for_timeout(200)
        ok("キャラ オフ：ホームのレベル欄にコイン", E("!!document.querySelector('#dash-coin')"))
        E("() => HM_APP.setTab('games')"); pg.wait_for_timeout(200)
        ok("ゲーム画面も白のテーマ（標準）", E("() => getComputedStyle(document.body).getPropertyValue('--surface').trim()") != "#141d35")
        E("() => { HMGrow.setChar(true); HM_APP.setTab('settings'); }"); pg.wait_for_timeout(200)
        ok("キャラ オン：マイページのコイン欄は出さない（相棒の画面にある）", E("!document.querySelector('#me-coin')"))
        E("() => HM_APP.setTab('home')")
        # ---- v1.16.3/v1.16.4 白（標準）と紺の両方で 答えのボタンが くっきり（文字のコントラスト 4.5 以上） ----
        CR = """(el) => { const P = (s) => { const m = s.match(/rgba?\\(([^)]+)\\)/); const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
          const F = (img) => { const m = img.match(/rgba?\\([^)]+\\)/g); return m ? P(m[0]) : null; };
          const L = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
          const O = (t, b) => [t[0] * t[3] + b[0] * (1 - t[3]), t[1] * t[3] + b[1] * (1 - t[3]), t[2] * t[3] + b[2] * (1 - t[3]), 1];
          const st = []; let e = el; while (e && e.nodeType === 1) { const cs = getComputedStyle(e); let c = P(cs.backgroundColor); const g = cs.backgroundImage !== 'none' ? F(cs.backgroundImage) : null; if (g && g[3] > 0) c = g; if (c[3] > 0) { st.push(c); if (c[3] >= 1) break; } e = e.parentElement; }
          let bg = [7, 11, 23, 1]; for (let i = st.length - 1; i >= 0; i--) bg = O(st[i], bg); const fg = O(P(getComputedStyle(el).color), bg);
          const a = L(fg), b = L(bg); return Math.round((Math.max(a, b) + .05) / (Math.min(a, b) + .05) * 100) / 100; }"""
        def min_cr(sel):
            return E("(sel) => { const cr = " + CR + "; const a = [...document.querySelectorAll(sel)].filter((x) => x.getBoundingClientRect().width > 0); return a.length ? Math.min(...a.map(cr)) : -1; }", sel)
        for TN, TV in (("白", "light"), ("紺", "dark")):
            E("(v) => { const st = HM_APP.exportState(); st.settings.theme = v; HM_APP.importState(st); }", TV)
            ok(TN + "：テーマのクラス", E("document.documentElement.classList.contains('theme-dark')") == (TV == "dark"))
            E("() => { const st = HM_APP.exportState(); st.settings.grade = 7; HM_APP.importState(st); HM_APP.setTab('study'); }")
            E("HM_APP.startStep('tech', 7, 0, 0, { noCard: true })"); pg.wait_for_timeout(400)
            c0 = min_cr('#quiz .opt')
            ok(TN + "の背景：4択の答えボタンの文字が 4.5 以上", c0 >= 4.5, c0)
            obg = E("() => getComputedStyle(document.querySelector('#quiz .opt')).backgroundImage")
            ok(TN + "：答えボタンは問題カードと分かれる面", ("34, 48, 90" in obg) if TN == "紺" else (E("() => getComputedStyle(document.querySelector('#quiz .opt')).backgroundColor") == "rgb(255, 255, 255)" and E("() => getComputedStyle(document.querySelector('#quiz .opt')).borderTopColor") != "rgba(0, 0, 0, 0)"), obg[:80])
            E("() => { const a = document.querySelectorAll('#quiz .opt'); a[0].classList.add('right'); a[1].classList.add('wrong'); a.forEach((b) => b.disabled = true); }")
            c1 = [min_cr('#quiz .opt.right'), min_cr('#quiz .opt.wrong'), min_cr('#quiz .opt:not(.right):not(.wrong)')]
            ok(TN + "：正解・まちがい・ほかの答えも 4.5 以上", min(c1) >= 4.5, c1)
            mk = E("() => [getComputedStyle(document.querySelector('#quiz .opt.right'), '::after').content, getComputedStyle(document.querySelector('#quiz .opt.wrong'), '::after').content]")
            ok(TN + "：正解に ✓・まちがいに ✕ のしるし（色だけにたよらない）", mk == ['"✓"', '"✕"'], mk)
            close_quiz()
            for key, sel in (("match", ".mt-item"), ("pair", ".pc-card"), ("ord", ".ord-chip"), ("tf", ".tf-b small")):
                a = {"match": "'math', 2, 4, 9", "pair": "'math', 1, 3, 8", "ord": "'math', 1, 0, 5", "tf": "'tech', 7, 0, 4"}[key]
                E("HM_APP.startStep(" + a + ", { noCard: true })"); pg.wait_for_timeout(400)
                c = min_cr('#quiz ' + sel)
                ok(TN + "の背景：" + key + " の答えの文字が 4.5 以上", c >= 4.5, c)
                close_quiz()
        E("() => { const st = HM_APP.exportState(); delete st.settings.theme; HM_APP.importState(st); }")
        ok("前のデータ（テーマなし）は白になる", not E("document.documentElement.classList.contains('theme-dark')"))
        ok("SCHEMA は 1 のまま", E("HM_APP.exportState().schema") == 1, E("HM_APP.exportState().schema"))

        js_err = [e for e in errors if "Failed to load" not in e and "net::" not in e]
        ok("ページ全体でJSエラーなし", not js_err, js_err[:5])
        br.close()
finally:
    srv.terminate()

passed = sum(1 for r in results if r[1])
print(f"\n{passed}/{len(results)} passed")
out = os.path.join(ROOT, "tools", "test-buttons-report.json")
json.dump({"passed": passed, "total": len(results), "results": results, "errors": errors[:20]}, open(out, "w"), ensure_ascii=False, indent=1)
sys.exit(0 if passed == len(results) else 1)
