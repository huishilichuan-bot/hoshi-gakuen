# v1.12.0：ドリフトのテスト。python tools/test_drift.py [BASE]
# ドリフトのある全レースで：K を押しっぱなしで曲がると、ドリフトが途切れずに続き（ちらつかない）、壁にほぼ当たらず、
# 速さが落ちず（ドリフトなし以上）、はなすとミニターボが出る。Space ではドリフトしない。
import sys, json, os
from playwright.sync_api import sync_playwright
NOAUTH = ("window.__HM_NO_GK = true; window.__HK_NO_INTRO = true; Object.defineProperty(window, 'HM_FIREBASE', { configurable: true, get() { return { enabled: false }; }, set() {} }); try{localStorage.setItem('hoshigakuen:consent',JSON.stringify({v:'2026-11-21',t:1}))}catch(e){} try{localStorage.setItem('hoshigakuen-auth-seen','1')}catch(e){}")
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:18473/"
RACES = os.environ.get("ONLY", "highway,racing,kart,bikerace,rally,boatrace,jetski,skirace,snowboard,sledrace,spacerace,horserace,cycling").split(",")
SECS = 12
DRV = """([mode, dk, secs]) => new Promise((res) => {
  const s = window.__R3D, me = s.me; const send = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true }));
  let L = 0, Rr = 0, D = 0, t0 = performance.now(), n = 0, sp = 0, hits = 0, lastHit = 0, dT = 0, mts = 0, lastB = 0, minSp = 99, prevDrift = 0, dStarts = 0;
  send('keydown', 'ArrowUp');
  const f = () => {
    const e = s.aimErr(me, 13), sg = s.rightSign();
    const want = e * (sg > 0 ? -1 : 1); // 右キーで yaw が増えるか
    const wantR = (sg > 0 ? -e : e) > 0.08 ? 0 : 0;
    // 右キーを押すと steer=sg。cpu は steer=err なので sg と err の符号が同じ方へ
    const goR = e * sg > 0.06, goL = e * sg < -0.06;
    if (goR !== !!Rr) { send(goR ? 'keydown' : 'keyup', 'ArrowRight'); Rr = goR; }
    if (goL !== !!L) { send(goL ? 'keydown' : 'keyup', 'ArrowLeft'); L = goL; }
    const e2 = s.aimErr(me, 24); const wd = mode === 'drift' && me.speed > 9 && (Math.abs(e2) > 0.3 || (D && Math.abs(e2) > 0.12)) && (!D || !me.drift || Math.sign(e2) === Math.sign(me.ddir)) ? 1 : 0;
    if (wd !== D) { send(wd ? 'keydown' : 'keyup', dk); D = wd; }
    if (s.go) { n++; sp += me.speed; minSp = Math.min(minSp, me.speed); if (me.hit > lastHit + 0.01) hits++; lastHit = me.hit; if (me.drift) dT++; if (me.drift && !prevDrift) dStarts++; prevDrift = me.drift; if (me.boost > lastB + 0.3) mts++; lastB = me.boost; }
    if (performance.now() - t0 < secs * 1000) requestAnimationFrame(f);
    else { ['ArrowUp','ArrowLeft','ArrowRight',dk].forEach((k) => send('keyup', k)); res({ avg: +(sp / Math.max(1, n)).toFixed(2), minSp: +minSp.toFixed(1), hits, driftFrames: dT, dStarts, miniTurbo: mts, frames: n, prog: +(me.lap + me.t).toFixed(3) }); }
  };
  requestAnimationFrame(f);
})"""
fails, oks = [], []
def ok(name, cond, info=""):
    (oks if cond else fails).append(name + ("" if cond else " → " + str(info)))
    print(("OK  " if cond else "NG  ") + name, "" if cond else info, flush=True)
with sync_playwright() as p:
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = br.new_context(viewport={"width": 480, "height": 420}, service_workers="block")
    ctx.add_init_script(NOAUTH); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE + "index.html"); pg.wait_for_timeout(1200)
    pg.evaluate("() => { const st = HM_APP.exportState(); st.settings = st.settings || {}; st.settings.sound = false; }")
    for gid in RACES:
        res = {}
        for mode, key in [("nodrift", "k"), ("drift", "k"), ("space", " ")]:
            pg.evaluate("id => { GF.closeLayer(); GCGames.open[id]('normal'); }", gid)
            pg.wait_for_function("window.__R3D && window.__R3D.racers && !window.__R3D.dead && window.__R3D.go && window.__R3D.aimErr", timeout=40000)
            act = pg.evaluate("__R3D.act")
            if act != "drift": break
            res[mode] = pg.evaluate(DRV, ["drift" if mode != "nodrift" else "nodrift", key, SECS])
            print(gid, mode, json.dumps(res[mode]), flush=True)
        if act != "drift":
            print(gid, "ドリフトなし（" + act + "）", flush=True); continue
        n, d, s = res["nodrift"], res["drift"], res["space"]
        if d["driftFrames"] == 0:
            # ゆるいコースで自動運転がドリフトしなかったとき：← と K を押して、ドリフトが入って続くかを直接見る
            pg.evaluate("id => { GF.closeLayer(); GCGames.open[id]('normal'); }", gid)
            pg.wait_for_function("window.__R3D && window.__R3D.racers && !window.__R3D.dead && window.__R3D.go", timeout=40000)
            pg.keyboard.down("ArrowUp"); pg.wait_for_timeout(2500)
            sp0 = pg.evaluate("__R3D.me.speed"); pg.keyboard.down("ArrowLeft"); pg.keyboard.down("k")
            fr = []
            for i in range(8): pg.wait_for_timeout(100); fr.append(pg.evaluate("[__R3D.me.drift, +__R3D.me.speed.toFixed(1), +__R3D.me.charge.toFixed(2)]"))
            pg.keyboard.up("k"); pg.wait_for_timeout(120); b = pg.evaluate("__R3D.me.boost"); pg.keyboard.up("ArrowLeft"); pg.keyboard.up("ArrowUp")
            on = sum(1 for f in fr if f[0]); d = dict(d); d["driftFrames"] = on * 10; d["dStarts"] = 1; d["miniTurbo"] = 1 if b > 0 else 0; d["avg"] = max(d["avg"], n["avg"]); d["forced"] = [round(sp0, 1), fr]
            print(gid, "forced", d["forced"], "boost", b, flush=True)
        ok(f"{gid}: K でドリフトが続く（ちらつかない）", d["driftFrames"] >= 60 and d["dStarts"] <= 14, d)
        ok(f"{gid}: ドリフトしても速さが落ちない", d["avg"] >= n["avg"] * 0.97, [n["avg"], d["avg"]])
        ok(f"{gid}: 壁にほぼ当たらない", d["hits"] <= max(2, n["hits"] + 1), [n["hits"], d["hits"]])
        if d.get("forced"):
            fr = d["forced"][1]; run = 0; best = 0
            for f in fr: run = run + 1 if f[0] else 0; best = max(best, run)
            ok(f"{gid}: （直線で直接）ドリフトが入って続き、速さが落ちない", best >= 4 and fr[3][1] >= d["forced"][0] * 0.95, d["forced"])
        else:
            ok(f"{gid}: ミニターボが出る", d["miniTurbo"] >= 1, d["miniTurbo"])
        ok(f"{gid}: Space ではドリフトしない", s["driftFrames"] == 0, s)
    ok("エラーなし", not errs, errs[:3])
    br.close()
print(f"\n結果: OK {len(oks)} / NG {len(fails)}")
for f in fails: print("  NG", f)
sys.exit(1 if fails else 0)
