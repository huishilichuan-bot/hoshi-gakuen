"""日本地図（47都道府県）のSVGパスを Natural Earth 1:10m admin-1（パブリックドメイン）から作る。
使い方: python tools/build_jpmap.py ne_10m_admin_1_states_provinces.geojson > q-jpmap-data.js"""
import json, sys, math
from shapely.geometry import shape, Polygon, MultiPolygon
from shapely.ops import unary_union
src = json.load(open(sys.argv[1]))
feats = [f for f in src['features'] if f['properties'].get('adm0_a3') == 'JPN']
W = 300  # 本土の横幅
LON0, LON1, LAT0, LAT1 = 128.4, 146.0, 30.1, 45.6
K = math.cos(math.radians(37))
sx = W / ((LON1 - LON0) * K)
H = round((LAT1 - LAT0) * sx)
# 沖縄は左上の別枠: 経度126.6〜128.4, 緯度25.9〜27.0 を (6,6) 付近に
OK = dict(lon0=126.6, lat1=27.0, x=8, y=8, s=sx * 1.25)
def proj(lon, lat, pref):
    if pref == 47:
        return (OK['x'] + (lon - OK['lon0']) * K * OK['s'], OK['y'] + (OK['lat1'] - lat) * OK['s'])
    return ((lon - LON0) * K * sx, (LAT1 - lat) * sx)
out = []
for f in feats:
    code = int(f['properties']['iso_3166_2'].split('-')[1])
    name = f['properties']['name_ja']
    g = shape(f['geometry'])
    polys = list(g.geoms) if isinstance(g, MultiPolygon) else [g]
    keep = []
    for p in polys:
        c = p.centroid
        if code == 47 and not (126.6 < c.x < 128.4 and 25.9 < c.y < 27.0): continue  # 沖縄本島まわりだけ
        if code == 13 and c.y < 34.0: continue  # 小笠原・伊豆南部は省略
        if code == 46 and c.y < 30.0: continue
        if p.area < 0.004 and not (code == 47 and p.area > 0.002): continue
        keep.append(p)
    tol = 0.012
    d = []
    for p in keep:
        s = p.simplify(tol, preserve_topology=True)
        if s.is_empty: continue
        pts = [proj(x, y, code) for x, y in s.exterior.coords[:-1]]
        q = []
        for x, y in pts:
            t = (round(x, 1), round(y, 1))
            if not q or q[-1] != t: q.append(t)
        if len(q) < 3: continue
        d.append('M' + 'L'.join('%g,%g' % t for t in q) + 'Z')
    cen = max(keep, key=lambda p: p.area).representative_point()
    if code == 13: cen = max(keep, key=lambda p: p.area).centroid
    cx, cy = proj(cen.x, cen.y, code)
    out.append((code, name, ''.join(d), round(cx), round(cy)))
out.sort()
print('/* 自動生成: tools/build_jpmap.py（Natural Earth 1:10m admin-1・パブリックドメインを簡略化）。手で直さない */')
print('(function (root) { "use strict"; root.HM.JPMAP = { w: %d, h: %d, ok: [%g, %g, %g, %g], prefs: [' % (W, H, 2, 2, round(1.8 * K * OK['s'] + 12), round(1.1 * OK['s'] + 12)))
for code, name, d, cx, cy in out:
    print('[%d,%s,%s,%d,%d],' % (code, json.dumps(name, ensure_ascii=False), json.dumps(d), cx, cy))
print('] }; })(typeof window !== "undefined" ? window : globalThis);')
