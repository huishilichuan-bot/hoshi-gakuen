/* ほしの学園 — v1.17.2 ほんものの形の地図（47都道府県・世界の国）
   形のデータは Natural Earth（パブリックドメイン）を tools/build_jpmap.py / build_worldmap.py で簡略化したもの。
   赤くぬった県や国を「書いて答える」、地図をタップする、の2つの使い方をする。 */
(function (root) {
  "use strict";
  const HM = root.HM, U = HM.U, F = HM.F, { pick, shuf } = U;
  const JM = HM.JPMAP, WM = HM.WMAP;
  // ===== 都道府県の表：番号|名前|県庁所在地|地方 =====
  const PT = `1|北海道|札幌市|北海道地方
2|青森県|青森市|東北地方
3|岩手県|盛岡市|東北地方
4|宮城県|仙台市|東北地方
5|秋田県|秋田市|東北地方
6|山形県|山形市|東北地方
7|福島県|福島市|東北地方
8|茨城県|水戸市|関東地方
9|栃木県|宇都宮市|関東地方
10|群馬県|前橋市|関東地方
11|埼玉県|さいたま市|関東地方
12|千葉県|千葉市|関東地方
13|東京都|東京|関東地方
14|神奈川県|横浜市|関東地方
15|新潟県|新潟市|中部地方
16|富山県|富山市|中部地方
17|石川県|金沢市|中部地方
18|福井県|福井市|中部地方
19|山梨県|甲府市|中部地方
20|長野県|長野市|中部地方
21|岐阜県|岐阜市|中部地方
22|静岡県|静岡市|中部地方
23|愛知県|名古屋市|中部地方
24|三重県|津市|近畿地方
25|滋賀県|大津市|近畿地方
26|京都府|京都市|近畿地方
27|大阪府|大阪市|近畿地方
28|兵庫県|神戸市|近畿地方
29|奈良県|奈良市|近畿地方
30|和歌山県|和歌山市|近畿地方
31|鳥取県|鳥取市|中国地方
32|島根県|松江市|中国地方
33|岡山県|岡山市|中国地方
34|広島県|広島市|中国地方
35|山口県|山口市|中国地方
36|徳島県|徳島市|四国地方
37|香川県|高松市|四国地方
38|愛媛県|松山市|四国地方
39|高知県|高知市|四国地方
40|福岡県|福岡市|九州地方
41|佐賀県|佐賀市|九州地方
42|長崎県|長崎市|九州地方
43|熊本県|熊本市|九州地方
44|大分県|大分市|九州地方
45|宮崎県|宮崎市|九州地方
46|鹿児島県|鹿児島市|九州地方
47|沖縄県|那覇市|九州地方`.split("\n").map((l) => { const [c, n, cap, r] = l.split("|"); return { c: +c, n, cap, r, short: n === "北海道" ? n : n.replace(/[都府県]$/, "") }; });
  const RG = [["hokkaido", "北海道地方", "#74c0fc"], ["tohoku", "東北地方", "#63e6be"], ["kanto", "関東地方", "#ffa8a8"], ["chubu", "中部地方", "#ffd43b"], ["kinki", "近畿地方", "#b197fc"], ["chugoku", "中国地方", "#ffc078"], ["shikoku", "四国地方", "#8ce99a"], ["kyushu", "九州地方", "#ff8787"]];
  const rgOf = (name) => RG.find((r) => r[1] === name);
  // 形のデータとつなぐ（名前がちがえばエラー）
  const bbox = (d) => { const n = d.match(/-?\d+(\.\d+)?/g).map(Number); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); } return [x0, y0, x1, y1]; };
  PT.forEach((p) => { const m = JM.prefs.find((x) => x[0] === p.c); if (!m || m[1] !== p.n) throw new Error("地図データの県名がちがう: " + p.n); p.d = m[2]; p.bb = bbox(m[2]); p.lx = m[3]; p.ly = m[4]; });
  // 地図で小さすぎてタップしにくい県（タップ問題の答えにしない）
  const tapOK = (p) => p.bb[2] - p.bb[0] >= 13 && p.bb[3] - p.bb[1] >= 13 && p.c !== 47;
  const f1 = (x) => Math.round(x * 10) / 10;
  const svgOpen = (vb, w, cls) => { const h = Math.round((w * vb[3]) / vb[2]); return '<svg class="qsvg qfig jpm ' + (cls || "") + '" viewBox="' + vb.map(f1).join(" ") + '" width="' + w + '" height="' + h + '" overflow="hidden" style="overflow:hidden" role="img">'; };
  const SEA = "#e7f5ff", LAND = "#e9ecef", HI = "#fa5252";
  const pathEl = (d, fill) => '<path d="' + d + '" fill="' + fill + '" stroke="#fff" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>';
  // まわりをふくめて切り取る（ねらいの県が見やすい大きさに）
  function cropBox(bb, W, H, minW, ratio) {
    const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
    let w = Math.max(minW, (bb[2] - bb[0]) * 2.6, ((bb[3] - bb[1]) * 2.6) / ratio), h = w * ratio;
    w = Math.min(w, W); h = Math.min(h, H);
    const x = Math.max(0, Math.min(W - w, cx - w / 2)), y = Math.max(0, Math.min(H - h, cy - h / 2));
    return [x, y, w, h];
  }
  // opt: { hi: 県番号, tap: "pref" | "region", crop: true }
  function jpSvg(opt = {}) {
    const hiP = opt.hi ? PT.find((p) => p.c === opt.hi) : null;
    let vb = [0, 0, JM.w, JM.h];
    if (hiP && opt.crop && hiP.c !== 47 && hiP.c !== 1) vb = cropBox(hiP.bb, JM.w, JM.h, 70, 0.9);
    let s = '<rect x="' + vb[0] + '" y="' + vb[1] + '" width="' + vb[2] + '" height="' + vb[3] + '" fill="' + SEA + '"/>';
    const ok = JM.ok;
    if (vb[0] < ok[2] && vb[1] < ok[3]) s += '<rect x="' + ok[0] + '" y="' + ok[1] + '" width="' + ok[2] + '" height="' + ok[3] + '" rx="4" fill="none" stroke="#a5d8ff" stroke-width="1" stroke-dasharray="3 2" vector-effect="non-scaling-stroke"/>';
    const col = (p) => (hiP ? (p === hiP ? HI : LAND) : rgOf(p.r)[2]);
    if (opt.tap === "region") RG.forEach(([id, name, c]) => { s += '<g data-hit="' + id + '">' + PT.filter((p) => p.r === name).map((p) => pathEl(p.d, c)).join("") + "</g>"; });
    else if (opt.tap === "pref") PT.forEach((p) => { s += '<g data-hit="p' + p.c + '">' + pathEl(p.d, col(p)) + "</g>"; });
    else PT.forEach((p) => { s += pathEl(p.d, col(p)); });
    if (hiP && hiP.c === 47) s += '<circle cx="' + hiP.lx + '" cy="' + hiP.ly + '" r="9" fill="none" stroke="' + HI + '" stroke-width="2" vector-effect="non-scaling-stroke"/>';
    return svgOpen(vb, 300, opt.tap ? "jpm-tap" : "") + s + "</svg>";
  }
  const accPref = (p) => (p.short !== p.n ? [p.short] : []);
  const accCap = (p) => (/市$/.test(p.cap) ? [p.cap.replace(/市$/, "")] : []);
  const accReg = (p) => { const a = [p.r.replace(/地方$/, "")]; if (p.r === "中国地方" || p.r === "四国地方") a.push("中国・四国地方", "中国・四国"); if (p.c === 47) a.push("九州・沖縄地方", "九州・沖縄", "沖縄地方"); return a; };
  const regEx = (p) => p.n + "は" + p.r + "。" + p.r + "：" + PT.filter((x) => x.r === p.r).map((x) => x.n).join("・") + "。";
  // --- 問題 ---
  const nameQ = (pool) => () => { const p = pick(pool); return U.txt("地図の赤い都道府県の名前を書こう。" + jpSvg({ hi: p.c, crop: true }), p.n, regEx(p), { acc: accPref(p) }); };
  const capMapQ = (pool) => () => { const p = pick(pool); return U.txt("地図の赤い都道府県の、都道府県庁所在地はどこ？" + jpSvg({ hi: p.c, crop: true }), p.cap, "赤いのは" + p.n + "。" + p.n + "の" + (p.c === 1 ? "道" : p.c === 13 ? "都" : /府$/.test(p.n) ? "府" : "県") + "庁所在地は" + p.cap + "。", { acc: accCap(p) }); };
  const capQ = (pool) => () => { const p = pick(pool); const k = p.c === 1 ? "道" : /府$/.test(p.n) ? "府" : "県"; return U.txt(p.n + "の" + k + "庁所在地はどこ？", p.cap, p.n + "の" + k + "庁所在地は" + p.cap + "。" + (p.cap.replace(/市$/, "") !== p.short ? "（都道府県名と名前がちがう）" : ""), { acc: accCap(p) }); };
  const regMapQ = (pool) => () => { const p = pick(pool); return U.txt("地図の赤い都道府県は、何地方？" + jpSvg({ hi: p.c }), p.r, "赤いのは" + p.n + "。" + regEx(p), { acc: accReg(p) }); };
  const regQ = (pool) => () => { const p = pick(pool); return U.txt(p.n + "は何地方にある？（8地方で）", p.r, regEx(p), { acc: accReg(p) }); };
  const hitsR = RG.map((r) => [r[0], r[1]]), hitsP = PT.map((p) => ["p" + p.c, p.n]);
  const regTap = () => { const r = pick(RG); return F.tap(r[1] + "はどこ？ 地図をタップしよう", jpSvg({ tap: "region" }), hitsR, r[0], r[1] + "の都道府県：" + PT.filter((p) => p.r === r[1]).map((p) => p.n).join("・") + "。"); };
  const prefRegTap = () => { const p = pick(PT.filter((x) => x.c !== 1)); return F.tap(p.n + "がある地方を、地図でタップしよう", jpSvg({ tap: "region" }), hitsR, rgOf(p.r)[0], regEx(p)); };
  const prefTap = () => { const p = pick(PT.filter(tapOK)); return F.tap(p.n + "はどこ？ 地図でタップしよう（色は地方ごと）", jpSvg({ tap: "pref" }), hitsP, "p" + p.c, p.n + "は" + p.r + "。"); };
  HM.JP = { PT, RG, jpSvg, nameQ, capMapQ, capQ, regMapQ, regQ, regTap, prefRegTap, prefTap, tapOK };

  // ===== 世界地図 =====
  // 大陸からはなれた島国・島（大陸の色分けに入れない）
  const ISLE = "JPN PHL IDN LKA TWN GBR IRL ISL MDG CUB JAM HTI DOM BHS PRI TTO GRL NZL PNG SLB VUT FJI NCL TLS CYP CYN BRN FLK".split(" ");
  const CON = { eura: ["ユーラシア大陸", "#ffd43b"], afr: ["アフリカ大陸", "#ffa94d"], nam: ["北アメリカ大陸", "#8ce99a"], sam: ["南アメリカ大陸", "#b197fc"], aus: ["オーストラリア大陸", "#ff8787"], ant: ["南極大陸", "#ced4da"] };
  const conOf = (c) => { if (ISLE.includes(c[0])) return null; if (c[2] === "as" || c[2] === "eu") return "eura"; if (c[2] === "oc") return c[0] === "AUS" ? "aus" : null; return { af: "afr", na: "nam", sa: "sam", an: "ant" }[c[2]] || null; };
  // 国の表：記号|教科書での名前|別解|州
  const CT = `CHN|中国|中華人民共和国|アジア州
IND|インド||アジア州
IDN|インドネシア||アジア州
KOR|韓国|大韓民国|アジア州
SAU|サウジアラビア||アジア州
THA|タイ|タイ王国|アジア州
VNM|ベトナム||アジア州
PHL|フィリピン||アジア州
MYS|マレーシア||アジア州
MNG|モンゴル|モンゴル国|アジア州
IRN|イラン||アジア州
TUR|トルコ||アジア州
KAZ|カザフスタン||アジア州
PAK|パキスタン||アジア州
RUS|ロシア|ロシア連邦|
FRA|フランス||ヨーロッパ州
DEU|ドイツ||ヨーロッパ州
GBR|イギリス||ヨーロッパ州
ITA|イタリア||ヨーロッパ州
ESP|スペイン||ヨーロッパ州
NOR|ノルウェー||ヨーロッパ州
SWE|スウェーデン||ヨーロッパ州
FIN|フィンランド||ヨーロッパ州
UKR|ウクライナ||ヨーロッパ州
POL|ポーランド||ヨーロッパ州
EGY|エジプト||アフリカ州
ZAF|南アフリカ共和国|南アフリカ|アフリカ州
NGA|ナイジェリア||アフリカ州
KEN|ケニア||アフリカ州
ETH|エチオピア||アフリカ州
DZA|アルジェリア||アフリカ州
MAR|モロッコ||アフリカ州
GHA|ガーナ||アフリカ州
USA|アメリカ合衆国|アメリカ,米国|北アメリカ州
CAN|カナダ||北アメリカ州
MEX|メキシコ||北アメリカ州
CUB|キューバ||北アメリカ州
BRA|ブラジル||南アメリカ州
ARG|アルゼンチン||南アメリカ州
CHL|チリ||南アメリカ州
PER|ペルー||南アメリカ州
COL|コロンビア||南アメリカ州
VEN|ベネズエラ||南アメリカ州
AUS|オーストラリア||オセアニア州
NZL|ニュージーランド||オセアニア州
PNG|パプアニューギニア||オセアニア州`.split("\n").map((l) => { const [iso, n, acc, st] = l.split("|"); return { iso, n, acc: acc ? acc.split(",") : [], st }; });
  CT.forEach((t) => { const m = WM.c.find((c) => c[0] === t.iso); if (!m) throw new Error("世界地図に国がない: " + t.iso); t.d = m[3]; t.bb = bbox(m[3]); });
  const STC = { "アジア州": "#ffd43b", "ヨーロッパ州": "#74c0fc", "アフリカ州": "#ffa94d", "北アメリカ州": "#8ce99a", "南アメリカ州": "#b197fc", "オセアニア州": "#ff8787" };
  // 海洋の位置（地図の座標：x=経度+25（西経は+385）、y=80−緯度）
  const OCEAN = [["太平洋", [[230, 110], [195, 62]]], ["大西洋", [[330, 45], [12, 100]]], ["インド洋", [[100, 108]]]];
  // opt: { hi: ISO, tap: "cont" | "ocean", crop, ocean: 名前（？をつける） }
  function wSvg(opt = {}) {
    const hiC = opt.hi ? CT.find((t) => t.iso === opt.hi) : null;
    let vb = [0, 0, WM.w, WM.h];
    if (hiC && opt.crop) vb = cropBox(hiC.bb, WM.w, WM.h, 90, 0.62);
    let s = '<rect x="' + vb[0] + '" y="' + vb[1] + '" width="' + vb[2] + '" height="' + vb[3] + '" fill="' + SEA + '"/>';
    if (opt.tap === "cont") {
      const grp = {}; let other = "";
      WM.c.forEach((c) => { const k = conOf(c); if (k) grp[k] = (grp[k] || "") + pathEl(c[3], CON[k][1]); else other += pathEl(c[3], "#dee2e6"); });
      s += other + Object.keys(CON).map((k) => '<g data-hit="' + k + '">' + grp[k] + "</g>").join("");
    } else if (opt.conHi) {
      WM.c.forEach((c) => { s += pathEl(c[3], conOf(c) === opt.conHi ? HI : LAND); });
    } else {
      WM.c.forEach((c) => { s += pathEl(c[3], hiC && c[0] === hiC.iso ? HI : opt.plain ? LAND : STC[{ as: "アジア州", eu: "ヨーロッパ州", af: "アフリカ州", na: "北アメリカ州", sa: "南アメリカ州", oc: "オセアニア州" }[c[2]]] || LAND); });
    }
    if (opt.tap === "ocean") { const L = ["ア", "イ", "ウ"]; OCEAN.forEach((o, i) => { const [x, y] = o[1][0]; s += '<g data-hit="' + o[0] + '"><circle cx="' + x + '" cy="' + y + '" r="11" fill="#fff" stroke="#1971c2" stroke-width="1.5"/><text x="' + x + '" y="' + (y + 4.5) + '" font-size="13" font-weight="700" text-anchor="middle" fill="#1971c2">' + L[i] + "</text></g>"; }); }
    if (opt.ocean) { const o = OCEAN.find((x) => x[0] === opt.ocean); o[1].forEach(([x, y]) => { s += '<circle cx="' + x + '" cy="' + y + '" r="10" fill="' + HI + '"/><text x="' + x + '" y="' + (y + 4.5) + '" font-size="13" font-weight="700" text-anchor="middle" fill="#fff">？</text>'; }); }
    if (hiC && !opt.crop && hiC.bb[2] - hiC.bb[0] < 12) { const cx = (hiC.bb[0] + hiC.bb[2]) / 2, cy = (hiC.bb[1] + hiC.bb[3]) / 2; s += '<circle cx="' + f1(cx) + '" cy="' + f1(cy) + '" r="8" fill="none" stroke="' + HI + '" stroke-width="2" vector-effect="non-scaling-stroke"/>'; }
    return svgOpen(vb, 340, opt.tap ? "jpm-tap" : "") + s + "</svg>";
  }
  const stAcc = (st) => [st.replace(/州$/, "")];
  const countryQ = (pool) => () => { const t = pick(pool); return U.txt("地図の赤い国の名前を書こう。" + wSvg({ hi: t.iso, crop: true, plain: true }), t.n, t.n + (t.st ? "は" + t.st + "の国。" : "は、ユーラシア大陸の北にまたがる、世界でいちばん面積が大きい国。"), { acc: t.acc }); };
  const stateQ = (pool) => () => { const t = pick(pool.filter((x) => x.st)); return U.txt("地図の赤い国（" + t.n + "）は、六つの州のうちどの州？" + wSvg({ hi: t.iso, plain: true }), t.st, t.n + "は" + t.st + "。六つの州は アジア州・ヨーロッパ州・アフリカ州・北アメリカ州・南アメリカ州・オセアニア州。", { acc: stAcc(t.st) }); };
  const contTap = () => { const k = pick(Object.keys(CON)); return F.tap(CON[k][0] + "はどこ？ 地図をタップしよう", wSvg({ tap: "cont" }), Object.keys(CON).map((x) => [x, CON[x][0]]), k, "六大陸は ユーラシア・アフリカ・北アメリカ・南アメリカ・オーストラリア・南極。灰色は大陸からはなれた島。"); };
  const contName = () => { const k = pick(Object.keys(CON).filter((x) => x !== "ant")); return U.txt("地図の赤い大陸の名前を書こう。" + wSvg({ conHi: k }), CON[k][0], "六大陸は ユーラシア・アフリカ・北アメリカ・南アメリカ・オーストラリア・南極。", { acc: [CON[k][0].replace(/大陸$/, "")] }); };
  const oceanName = () => { const o = pick(OCEAN); return U.txt("地図の「？」の海（三大洋の一つ）の名前を書こう。" + wSvg({ ocean: o[0], plain: true }), o[0], "三大洋は 太平洋・大西洋・インド洋。日本は太平洋に面している。いちばん広いのは太平洋。", {}); };
  const oceanTap = () => { const o = pick(OCEAN); return F.tap(o[0] + "はどれ？ 地図の ア〜ウ をタップしよう", wSvg({ tap: "ocean", plain: true }), OCEAN.map((x) => [x[0], x[0]]), o[0], "三大洋は 太平洋・大西洋・インド洋。日本の東に広がるのが太平洋。"); };
  HM.WORLD = { CT, CON, wSvg, countryQ, stateQ, contTap, contName, oceanName, oceanTap };

  // ===== 前からあるステップの図を、ほんものの形の地図に入れかえる（名前はそのまま） =====
  const swap = (g, un, st, src) => { const u = (HM.SUBJECTS.soc[g] || []).find((x) => x.n === un); const s = u && u.steps.find((x) => x.n === st); if (!s) throw new Error("ステップがない: " + g + " " + un + " " + st); s.src = src; };
  swap(4, "47都道府県（表で練習）", "地図で地方をタップ", regTap);
  swap(4, "47都道府県（表で練習）", "県がある地方をタップ", prefRegTap);
  swap(5, "日本の国土", "地図で地方をタップ", regTap);
  swap(8, "日本の諸地域", "県がある地方をタップ", prefRegTap);
  swap(7, "世界の姿", "地図で大陸をタップ", contTap);
})(typeof window !== "undefined" ? window : globalThis);
