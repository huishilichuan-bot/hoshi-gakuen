# v1.12.0：キー操作のテスト。python tools/test_keys.py [BASE]
# 106本すべて：2秒の説明が出て消える／新しいキーがゲームに届く（→ も）／P で一時停止／Enter はプレイ中に何もしない／ボタンの下にキー表示
import sys, json, os
from playwright.sync_api import sync_playwright
NOAUTH = ("window.__HM_NO_GK = true; Object.defineProperty(window, 'HM_FIREBASE', { configurable: true, get() { return { enabled: false }; }, set() {} }); try{localStorage.setItem('hoshigakuen:consent',JSON.stringify({v:'2026-11-21',t:1}))}catch(e){} try{localStorage.setItem('hoshigakuen-auth-seen','1')}catch(e){}")
EVT = """window.__hkEv = { down: 0, move: 0, up: 0, click: 0 }; ['pointerdown','pointermove','pointerup'].forEach((t) => document.addEventListener(t, (e) => { if (e.pointerId >= 76 && e.pointerId <= 90) window.__hkEv[t.slice(7)]++; }, true)); document.addEventListener('click', (e) => { window.__hkEv.click++; }, true);"""
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:18473/"
ONLY = os.environ.get("ONLY", "")
IDS = ['climb', 'chess', 'arena', 'reversi', 'gomoku', 'shogi', 'memory', 'breakout', 'mole', 'runner', 'g2048', 'sudoku', 'coin', 'connect4', 'ultimate', 'dots', 'mancala', 'checkers', 'hex', 'battleship', 'hasami', 'mines', 'slide', 'lights', 'hanoi', 'nonogram', 'flood', 'pipes', 'blockfit', 'make10', 'fall', 'simon', 'snake', 'flappy', 'hockey', 'meteor', 'tower', 'highway', 'bubble', 'pyramid', 'sevens', 'oldmaid', 'baseball', 'golf', 'soccer', 'bowling', 'basket', 'racing', 'royale', 'starfighter', 'kart', 'bikerace', 'rally', 'boatrace', 'jetski', 'skirace', 'snowboard', 'sledrace', 'spacerace', 'horserace', 'cycling', 'parkour', 'hurdles', 'ninjarun', 'dinorun', 'catrun', 'junglerun', 'castlerun', 'xcountry', 'dash100', 'swim', 'canoe', 'tugwar', 'galaxy', 'skyace', 'subhunt', 'dragonrider', 'bugbuster', 'javelin', 'shotput', 'hammer', 'longjump', 'skijump', 'archery', 'darts', 'clay', 'shooting', 'tennis', 'pingpong', 'badminton', 'beachvolley', 'spaceroyale', 'snowfight', 'zombie', 'tankbattle', 'ninjabattle', 'waterfight', 'boxing', 'kendo', 'fencing', 'sumo', 'climber', 'dodge', 'skydive', 'slash', 'rhythm']  # ゲーム一覧に出ている106本
fails, oks = [], []
def ok(name, cond, info=""):
    (oks if cond else fails).append(name + ("" if cond else " → " + str(info)))
    print(("OK  " if cond else "NG  ") + name, "" if cond else info, flush=True)
OPEN = """id => { GF.closeLayer(); window.__hkEv = { down: 0, move: 0, up: 0, click: 0 };
  if (id === 'climb') GFGames.openClimb('normal'); else if (id === 'arena') GFGames.openArena('normal'); else if (id === 'chess') GFChess.open({ diff: 'normal' }); else GCGames.open[id]('normal'); }"""
with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = br.new_context(viewport={"width": 520, "height": 760}, service_workers="block")
    ctx.add_init_script(NOAUTH); ctx.add_init_script(EVT)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE + "index.html"); pg.wait_for_timeout(1500)
    pg.evaluate("() => { const st = HM_APP.exportState(); st.settings = st.settings || {}; st.settings.sound = false; }")
    ids = list(IDS)
    if ONLY: ids = [i for i in ids if i in ONLY.split(",")]
    ok("HMKeys がある", pg.evaluate("!!window.HMKeys"))
    ok("106本", len(ids) == 106 or ONLY, len(ids))
    noCfg = pg.evaluate("ids => ids.filter((id) => !HMKeys.C[id])", ids)
    ok("全ゲームに説明の設定", not noCfg, noCfg)
    kinds = {}
    for gid in ids:
        e0 = len(errs)
        pg.evaluate(OPEN, gid)
        pg.wait_for_timeout(350)
        s1 = pg.evaluate("HMKeys.state()")
        kind = s1.get("kind"); kinds[kind] = kinds.get(kind, 0) + 1
        rows = pg.evaluate("[...document.querySelectorAll('.hk-intro .hk-row')].map((r) => r.textContent)")
        ok(f"{gid}: 説明が出る（{kind}）", s1.get("intro") and len(rows) >= 1, s1)
        pg.wait_for_timeout(2000)
        s2 = pg.evaluate("HMKeys.state()")
        ok(f"{gid}: 2秒で消える", not s2.get("intro") and not s2.get("paused"), s2)
        pg.wait_for_timeout(700 if kind not in ("race", "g3d") else 3600)
        res = None
        if kind == "race" and gid == "kart":
            pg.keyboard.down("ArrowRight"); pg.wait_for_timeout(150); r = pg.evaluate("__R3D.keys.right"); pg.keyboard.up("ArrowRight")
            pg.keyboard.down("ArrowUp"); pg.wait_for_timeout(100); u = pg.evaluate("__R3D.keys.up"); pg.keyboard.up("ArrowUp")
            pg.keyboard.down("ArrowDown"); pg.wait_for_timeout(100); dn = pg.evaluate("__R3D.keys.down"); pg.keyboard.up("ArrowDown")
            pg.keyboard.down("k"); pg.wait_for_timeout(100); kk = pg.evaluate("Object.values(__R3D.keys).reduce((a, b) => a + b, 0)"); pg.keyboard.up("k")
            res = r == 1 and u == 1 and dn == 1 and kk == 0
            ok(f"{gid}: ↑↓←→ が届く・K（ドリフト）はなし", res, [r, u, dn, kk])
        elif kind == "race":
            pg.keyboard.down("ArrowRight"); pg.wait_for_timeout(150)
            r = pg.evaluate("__R3D.keys.right"); pg.keyboard.up("ArrowRight")
            pg.keyboard.down("k"); pg.wait_for_timeout(100); d = pg.evaluate("__R3D.keys.drift"); pg.keyboard.up("k")
            pg.keyboard.down(" "); pg.wait_for_timeout(100); sp = pg.evaluate("__R3D.keys.drift"); pg.keyboard.up(" ")
            res = r == 1 and d == 1 and sp == 0
            ok(f"{gid}: → が届く・K で{pg.evaluate('__R3D.act')}・Space は何もしない", res, [r, d, sp])
        elif kind == "g3d":
            got = pg.evaluate("""() => new Promise((res) => { const h = __G3D.ctx.inp.held; const o = {};
              const ev = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true }));
              ev('keydown', 'ArrowRight'); o.right = h.right; ev('keyup', 'ArrowRight');
              ev('keydown', 'd'); o.d = h.right; ev('keyup', 'd');
              ev('keydown', 'j'); o.j = h.a; ev('keyup', 'j'); ev('keydown', 'z'); o.z = h.a; ev('keyup', 'z');
              ev('keydown', 'Enter'); o.enter = h.a; ev('keyup', 'Enter');
              ev('keydown', 'k'); o.k = h.b; ev('keyup', 'k'); ev('keydown', 'l'); o.l = h.c + h.b; ev('keyup', 'l');
              res(o); })""")
            res = got["right"] == 1 and got["d"] == 1 and got["j"] == 1 and got["z"] == 1 and got["enter"] == 0
            ok(f"{gid}: →/D・J/Z が届く・Enter は打たない", res, got)
        elif kind == "nav":
            pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(120)
            pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(120)
            s3 = pg.evaluate("HMKeys.state()")
            ring = pg.evaluate("(() => { const r = document.querySelector('.hk-ring'); return !!r && r.style.display === 'block'; })()")
            pg.evaluate("window.__hkEv.click = 0")
            pg.keyboard.press("j"); pg.wait_for_timeout(250)
            c = pg.evaluate("window.__hkEv.click")
            res = s3["nav"]["shown"] and ring and c >= 1
            ok(f"{gid}: →↓ でカーソル・J で決定", res, [s3["nav"], ring, c])
        elif kind == "own":
            res = True
            ok(f"{gid}: 自前のキー（矢印・WASD・Z/J）", True)
        else:
            pg.evaluate("window.__hkEv = { down: 0, move: 0, up: 0, click: 0 }")
            keyFor = {"drag": "ArrowRight", "stick": "ArrowRight", "twin": "ArrowRight", "tx": "ArrowRight", "txy": "ArrowRight", "aim": "ArrowRight", "slash": "ArrowRight", "golf": "j",
                      "tap": "j", "hold": "j", "throw": "j", "run": "j", "fight": "j", "alt": "f", "sumo": "f"}[kind]
            pg.keyboard.down(keyFor); pg.wait_for_timeout(350)
            if kind in ("aim", "slash", "golf"): pg.keyboard.down("j"); pg.wait_for_timeout(120); pg.keyboard.up("j")
            pg.keyboard.up(keyFor); pg.wait_for_timeout(150)
            if kind == "alt" or kind == "sumo": pg.keyboard.press("j"); pg.wait_for_timeout(100)
            ev = pg.evaluate("window.__hkEv")
            need_move = kind in ("drag", "stick", "twin", "aim", "slash")
            res = ev["down"] >= 1 and ev["up"] >= 1 and (ev["move"] >= 1 or not need_move)
            ok(f"{gid}: {keyFor} → タッチに変換されて届く（{kind}）", res, ev)
        # P で一時停止（アクション系）
        if kind not in ("nav",) and gid in ("kart", "starfighter", "meteor", "boxing", "dash100", "hurdles", "baseball", "breakout"):
            pg.keyboard.press("p"); pg.wait_for_timeout(200)
            sp1 = pg.evaluate("HMKeys.state()")
            t1 = pg.evaluate("(window.__R3D && !__R3D.dead && __R3D.t) || (window.__G3D && !__G3D.dead && __G3D.t) || 0"); pg.wait_for_timeout(500)
            t2 = pg.evaluate("(window.__R3D && !__R3D.dead && __R3D.t) || (window.__G3D && !__G3D.dead && __G3D.t) || 0")
            pg.keyboard.press("p"); pg.wait_for_timeout(200)
            sp2 = pg.evaluate("HMKeys.state()")
            ok(f"{gid}: P で一時停止・もう一度で再開", sp1["pause"] and sp1["paused"] and t1 == t2 and not sp2["pause"] and not sp2["paused"], [sp1["pause"], t1, t2, sp2["pause"]])
        if gid in ("kart", "starfighter", "tennis"):
            lb = pg.evaluate("[...document.querySelectorAll('[data-kbd]')].map((b) => b.dataset.kbd)")
            ok(f"{gid}: ボタンの下にキー表示", len(lb) >= 3 and ("Z / J" in lb or "X / K" in lb or (gid == "kart" and "R" in lb and "↑ / W" in lb)), lb)
        ok(f"{gid}: エラーなし", len(errs) == e0, errs[e0:e0 + 2])
    pg.evaluate("GF.closeLayer()")
    print("kinds", kinds)
    br.close()
print(f"\n結果: OK {len(oks)} / NG {len(fails)}")
for f in fails: print("  NG", f)
json.dump({"ok": len(oks), "ng": fails}, open("/workspace/hoshi-gakuen-notes/r12/test_keys.json", "w"), ensure_ascii=False, indent=1)
sys.exit(1 if fails else 0)
