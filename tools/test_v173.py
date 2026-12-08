# v1.17.3 理科 小3・小4（星図・水の温度グラフ・てんびんの図、書いて答える問題）の画面テスト。iPhone 14 の WebKit
# 使い方: /workspace/pwvenv/bin/python tools/test_v173.py   → screenshots/v172/ に画像（HG_BASE でライブを指定できる）
import subprocess, sys, time, os
from playwright.sync_api import sync_playwright
NOAUTH = "window.__HM_NO_GK = true; Object.defineProperty(window, 'HM_FIREBASE', { configurable: true, get() { return { enabled: false }; }, set() {} }); try{localStorage.setItem('hoshigakuen:consent',JSON.stringify({v:'2026-11-21',t:1}))}catch(e){}"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, "screenshots", os.environ.get("HG_OUT", "v173" if os.environ.get("HG_SET", "34") == "34" else "v17-sci" + os.environ.get("HG_SET"))); os.makedirs(OUT, exist_ok=True)
PORT = 8826; BASE = os.environ.get("HG_BASE") or f"http://localhost:{PORT}/index.html"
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

SETS = {
 "34": [("sci", 4, "月と星", "星と星座", "star"), ("sci", 4, "水のゆくえとすがた", "水を熱する・冷やす（図）", "water"),
  ("sci", 3, "物の重さ", "てんびん（図）", "balance"), ("sci", 4, "水のゆくえとすがた", "固体・液体・気体と温度", "state"),
  ("sci", 3, "電気とじしゃく", "分けてみよう（電気・じしゃく）", "group"), ("sci", 3, "こん虫の育ち方とつくり", "こん虫の体（図）", "insect"),
  ("sci", 4, "月と星", "月の形の名前（図）", "moon"), ("sci", 4, "電流のはたらき", "かん電池のつなぎ方（図）", "cell")],
 "5": [("sci", 5, "メダカと人のたんじょう", "けんび鏡（図）", "microscope"), ("sci", 5, "流れる水のはたらき", "川の曲がっているところ（図）", "river"),
  ("sci", 5, "花から実へ", "花のつくり（図）", "flower"), ("sci", 5, "植物の発芽と成長", "発芽の条件", "germ"), ("sci", 5, "天気の変化", "雲と天気", "cloud")],
 "6": [("sci", 6, "月と太陽", "月・地球・太陽の位置（図）", "moonpos"), ("sci", 6, "物の燃え方", "燃える前と後の空気", "gas"),
  ("sci", 6, "土地のつくり", "地層の古さ（図）", "strata"), ("sci", 6, "人や動物の体", "体の中のつくりとはたらき", "organs"), ("sci", 6, "水よう液の性質", "酸性・中性・アルカリ性", "acid")],
 "7": [("sci", 7, "身のまわりの物質", "気体の集め方（図）", "gascol"), ("sci", 7, "水よう液と状態変化", "状態変化のグラフ（図）", "stategraph"),
  ("sci", 7, "動物の分類（表）", "動物のなかま分け", "animals"), ("sci", 7, "身のまわりの物質（表）", "気体の性質", "gasprop"), ("sci", 7, "大地の変化", "火山・地震・地層", "earth")],
 "8": [("sci", 8, "生物の体のつくり", "細胞のつくり（図）", "cell"), ("sci", 8, "天気とその変化", "天気記号と風向・風力（図）", "wsym"),
  ("sci", 8, "天気とその変化", "前線の記号（図）", "front"), ("sci", 8, "化学変化（表）", "化学式", "formula"), ("sci", 8, "電流と磁界", "静電気と電子", "static")],
 "9": [("sci", 9, "運動とエネルギー", "力の合成（方眼の図）", "force"), ("sci", 9, "生命の連続性", "遺伝の表（図）", "gene"),
  ("sci", 9, "地球と宇宙", "月の満ち欠け（図）", "moon"), ("sci", 9, "化学変化とイオン（表）", "イオンの記号", "ion"), ("sci", 9, "化学変化とイオン", "化学変化と電池", "battery")],
 "life": [("life", 1, "がっこうと つうがくろ", "しんごう（え）", "signal"), ("life", 1, "がっこうと つうがくろ", "がっこうの へや（え）", "room"), ("life", 1, "きせつと あそび", "きせつの しぜん", "tree"),
  ("life", 1, "いきものと はな", "あさがおの からだ（え）", "asagao"), ("life", 1, "きせつと あそび", "きせつ クイズ", "season"), ("life", 2, "まちたんけん", "まちの しせつ（え）", "town"),
  ("life", 2, "うごく おもちゃを つくろう", "かぜで うごく くるま（え）", "car"), ("life", 2, "のりものと こうきょう", "バスや でんしゃの マナー", "manner")],
 "tech7": [("tech", 7, "材料の加工", "両刃のこぎり（図）", "saw"), ("tech", 7, "材料の特徴", "木材の面（図）", "wood"), ("tech", 7, "製図と設計", "立体のかき方（図）", "box"),
  ("tech", 7, "製図と設計", "縮尺と寸法", "scale"), ("tech", 7, "生活や社会を支える技術", "安全な作業", "safety"), ("tech", 7, "材料の加工", "工程の順番", "order")],
 "tech8": [("tech", 8, "電気の回路と安全", "電気用図記号（図）", "sym"), ("tech", 8, "機械の運動と機構", "歯車の回転（図）", "gear"), ("tech", 8, "電気の回路と安全", "保守と生活の電気", "power"),
  ("tech", 8, "エネルギーの種類と変換", "変換装置", "device"), ("tech", 8, "生物育成の技術", "作物の育成技術", "crop")],
 "home7": [("home", 7, "栄養素の働き", "6つの基礎食品群", "fg6"), ("home", 7, "食品の選択", "食品表示（図）", "label"), ("home", 7, "日常食の調理", "切り方（図）", "cut"), ("home", 7, "家族と家庭生活", "家庭の機能", "func"), ("home", 7, "食の安全と衛生", "食中毒の予防", "food")],
 "home8": [("home", 8, "衣服の選択と着方", "取扱い表示（図）", "wash"), ("home", 8, "衣服の手入れと製作", "縫い方（図）", "stitch"), ("home", 8, "室内の安全", "平面表示記号（図）", "door"), ("home", 8, "衣服の選択と着方", "繊維の種類", "fib"), ("home", 8, "家計とお金の管理", "収支の計算", "money"), ("home", 8, "購入と契約", "支払いの方法", "pay")],
 "home9": [("home", 9, "幼児の発達と生活", "体の育ち（図）", "grow"), ("home", 9, "生活の課題と実践", "問題解決の流れ（図）", "cyc"), ("home", 9, "幼児との関わり", "遊びと支援", "play"), ("home", 9, "家族・地域との関わり", "福祉の考え方", "fuku")],
 "music7": [("music", 7, "音符と休符", "音符と休符（図）", "note"), ("music", 7, "音符と休符", "1小節の拍（図）", "meas"), ("music", 7, "音階と調", "音の高さ（図）", "pitch"), ("music", 7, "音階と調", "鍵盤（図）", "key"), ("music", 7, "音階と調", "記号の働き（図）", "mark"), ("music", 7, "リズムと拍子", "強弱記号（図）", "dyn"), ("music", 7, "楽器の仲間", "楽器の分類", "orc")],
 "music8": [("music", 8, "音程と和音", "音程（図）", "iv"), ("music", 8, "音程と和音", "三和音（図）", "chord"), ("music", 8, "音楽の形式", "形式（図）", "form"), ("music", 8, "オーケストラの楽器", "配置（図）", "orch"), ("music", 8, "和楽器", "箏（図）", "koto"), ("music", 8, "バロックの音楽", "作曲家と作品", "work")],
 "music9": [("music", 9, "世界の諸民族の音楽", "日本の音階（図）", "scale"), ("music", 9, "日本の伝統芸能", "能舞台（図）", "noh"), ("music", 9, "日本の伝統芸能", "歌舞伎の舞台（図）", "kab"), ("music", 9, "日本の伝統芸能", "成立の時期", "trad"), ("music", 9, "世界の諸民族の音楽", "世界の楽器と国", "inst"), ("music", 9, "ロマン派の音楽", "作曲家と作品", "rom")],
 "art7": [("art", 7, "色彩の基礎", "色相環（図）", "wheel"), ("art", 7, "光の三原色と色料の三原色", "光の三原色（図）", "light"), ("art", 7, "光の三原色と色料の三原色", "色料の三原色（図）", "ink"), ("art", 7, "素描と形", "明暗（図）", "ball"), ("art", 7, "構図と視点", "透視図法（図）", "persp"), ("art", 7, "身の回りの造形", "構成美（図）", "kosei"), ("art", 7, "色彩の基礎", "暖色と寒色", "warm")],
 "art8": [("art", 8, "デザインの基礎", "書体（図）", "font"), ("art", 8, "文字とピクトグラム", "ピクトグラム（図）", "pict"), ("art", 8, "浮世絵", "版木と見当（図）", "hangi"), ("art", 8, "日本の古美術", "時代と作品", "era"), ("art", 8, "浮世絵", "作者と作品", "uki"), ("art", 8, "水墨と日本画", "水墨の見方", "sumi")],
 "art9": [("art", 9, "西洋の美術（古代〜ルネサンス）", "柱の様式（図）", "col"), ("art", 9, "映像と写真", "ショットサイズ（図）", "shot"), ("art", 9, "映像と写真", "カメラアングル（図）", "angle"), ("art", 9, "映像と写真", "構図（図）", "comp"), ("art", 9, "近現代の美術", "様式と作品", "style"), ("art", 9, "近現代の美術", "様式の順に", "ord"), ("art", 9, "文化財と保存", "文化財とは", "bunka")],
 "pe7": [("pe", 7, "心身の発育と発達", "器官の働き", "scam"), ("pe", 7, "心身の発育と発達", "身長の伸び（図）", "grow"), ("pe", 7, "呼吸器と循環器の働き", "呼吸のしくみ", "lung"), ("pe", 7, "呼吸器と循環器の働き", "循環のしくみ", "heart"), ("pe", 7, "呼吸器と循環器の働き", "血液の流れ（並べ替え）", "flow"), ("pe", 7, "欲求と適応", "適応機制", "adj"), ("pe", 7, "思春期の体の変化", "第二次性徴", "puberty")],
 "pe8": [("pe", 8, "交通事故の防止", "内輪差（図）", "nai"), ("pe", 8, "交通事故の防止", "道路標識（図）", "sign"), ("pe", 8, "交通事故の防止", "停止距離の計算", "stop"), ("pe", 8, "心肺蘇生とAED", "胸骨圧迫とAED（図）", "cpr"), ("pe", 8, "心肺蘇生とAED", "救命の手順", "ord"), ("pe", 8, "運動の効果と原則", "超回復（図）", "super"), ("pe", 8, "運動の効果と原則", "体力テスト", "test"), ("pe", 8, "健康と環境", "空気と水", "env")],
 "pe9": [("pe", 9, "生活習慣病の予防", "動脈硬化（図）", "art"), ("pe", 9, "生活習慣病の予防", "BMIの計算", "bmi"), ("pe", 9, "感染症の予防", "3つの要因（図）", "inf"), ("pe", 9, "感染症の予防", "予防の組合せ", "meas"), ("pe", 9, "医薬品の正しい使い方", "血中濃度（図）", "drug"), ("pe", 9, "喫煙・飲酒・薬物から身を守る", "主流煙と副流煙（図）", "smoke"), ("pe", 9, "喫煙・飲酒・薬物から身を守る", "たばこの有害物質", "tob"), ("pe", 9, "スポーツの文化と共生", "スポーツの文化", "sport")],
 "tech9": [("tech", 9, "計測・制御のプログラミング", "フローチャート（図）", "flow"), ("tech", 9, "情報の表現", "2進数とデータ量", "bin"), ("tech", 9, "計測・制御のプログラミング", "センサーとアクチュエータ", "sensor"),
  ("tech", 9, "ネットワークと情報セキュリティ", "情報セキュリティ", "sec")],
}
SET = os.environ.get("HG_SET", "34"); STEPS = SETS[SET]
def answer(pg, q):
    t = q["t"]
    if t == "txt": return type_ans(pg, q, use_kanji=True)
    if t == "num":
        pg.wait_for_timeout(1100)
        for ch in str(q["a"]): pg.click(f'.key[data-key="{ch}"]', force=True)
        pg.click('.key[data-key="ok"]', force=True); pg.wait_for_selector(".fb", timeout=4000); pg.wait_for_timeout(300)
        return pg.evaluate("!!document.querySelector('.fb.ok')")
    if t == "tap":
        pg.wait_for_timeout(1100); tap_hit(pg, q["ans"]); pg.wait_for_selector(".fb", timeout=4000); pg.wait_for_timeout(300)
        return pg.evaluate("!!document.querySelector('.fb.ok')")
    return None
try:
  with sync_playwright() as p:
    br = p.webkit.launch()
    ctx = br.new_context(**p.devices["iPhone 14"]); pg = ctx.new_page(); pg.add_init_script(NOAUTH)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_timeout(1500)
    print("version", pg.evaluate("window.HM_VERSION || ''"))
    k = 0
    for s, g, un, sn, tag in STEPS:
        start(pg, s, g, un, sn); types = set()
        for _ in range(10):
            if cur(pg)['t'] in ('txt', 'num', 'tap'): break
            if 'sort' not in types: types.add(cur(pg)['t']); k += 1; shot(pg, f"{k:02d}-{tag}-{cur(pg)['t']}-q")
            start(pg, s, g, un, sn)
        total = pg.evaluate("HM_APP.quiz().qs.length")
        for n in range(min(6, total)):
            q = cur(pg); t = q["t"]
            ok(f"{sn}: 4択ではない（{t}）", t != "ch")
            if "<svg" in q["q"]:
                rr = pg.evaluate("(() => { const v = [...document.querySelectorAll('svg')].map(s => s.getBoundingClientRect()).filter(r => r.width > 0 && r.left >= -1).sort((a, b) => b.width * b.height - a.width * a.height)[0]; return v ? [v.left|0, v.top|0, v.width|0, v.height|0, innerWidth, innerHeight] : null; })()")
                ok(f"{sn}: 図が画面に入る", rr and rr[2] > 150 and rr[3] < rr[5] * 0.62 and rr[0] >= -1 and rr[0] + rr[2] <= rr[4] + 1, rr)
            first = t not in types; types.add(t)
            if first: k += 1; shot(pg, f"{k:02d}-{tag}-{t}-q")
            try: r = answer(pg, q)
            except Exception as e: shot(pg, f'err-{tag}-{n}'); ok(f'{sn}: 答えを入れられる', False, str(e)[:120]); r = None
            if r is not None: ok(f"{sn}: 正解になる（{t}）：{q.get('a')}", r)
            if first and r is not None: shot(pg, f"{k:02d}-{tag}-{t}-ans")
            if r is None: break
            if n < min(6, total) - 1: nxt(pg)
    br.close()
finally:
    if srv: srv.terminate()
ok("ページのエラーなし", not errs, errs[:3])
bad = [n for n, c in res if not c]
print(f"{len(res) - len(bad)}/{len(res)} PASS"); print("\n".join(saved))
sys.exit(1 if bad else 0)
