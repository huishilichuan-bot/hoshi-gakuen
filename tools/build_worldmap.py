"""世界地図（国境つき）のSVGパスを Natural Earth 1:110m admin-0（パブリックドメイン）から作る。
太平洋中心（中央経線155°E、西経25°で切る）、正距円筒図法、北緯80°〜南緯76°。
使い方: python tools/build_worldmap.py ne_110m_admin_0_countries.geojson > q-worldmap-data.js"""
import json, sys
from shapely.geometry import shape, box, Polygon, MultiPolygon
src = json.load(open(sys.argv[1]))
SEAM = -25.0
N, S = 80.0, -76.0
K = 1.0  # 1度=1
def parts(g):
    return [p for p in (g.geoms if isinstance(g, MultiPolygon) else [g]) if isinstance(p, Polygon) and not p.is_empty]
def toxy(lon, lat, shift):
    return (round((lon + shift - SEAM) * K, 1), round((N - lat) * K, 1))
CONT = {'Asia': 'as', 'Europe': 'eu', 'Africa': 'af', 'North America': 'na', 'South America': 'sa', 'Oceania': 'oc', 'Antarctica': 'an'}
out = []
for f in src['features']:
    P = f['properties']
    c = CONT.get(P['CONTINENT'])
    if not c: continue
    g = shape(f['geometry']).buffer(0)
    d = []
    for bx, shift in ((box(SEAM, S, 180, N), 0), (box(-180, S, SEAM, N), 360)):
        cut = g.intersection(bx)
        for p in parts(cut) if not cut.is_empty else []:
            if p.area < 0.15: continue
            if P['ADM0_A3'] == 'FRA' and p.centroid.x < -30 and shift == 360: continue  # 仏領ギアナは省略（大陸の色分けがまぎれるため）
            s = p.simplify(0.35, preserve_topology=True)
            q = []
            for x, y in s.exterior.coords[:-1]:
                t = toxy(x, y, shift)
                if not q or q[-1] != t: q.append(t)
            if len(q) >= 3: d.append('M' + 'L'.join('%g,%g' % t for t in q) + 'Z')
    if not d: continue
    big = max(parts(g), key=lambda p: p.area)
    rp = big.representative_point()
    shift = 0 if rp.x >= SEAM else 360
    cx, cy = toxy(rp.x, rp.y, shift)
    out.append((P['ISO_A3'] if P['ISO_A3'] != '-99' else P['ADM0_A3'], P['NAME_JA'], c, ''.join(d), round(cx), round(cy), round(g.area, 1)))
out.sort(key=lambda r: -r[6])
print('/* 自動生成: tools/build_worldmap.py（Natural Earth 1:110m admin-0・パブリックドメインを簡略化）。手で直さない */')
print('(function (root) { "use strict"; root.HM.WMAP = { w: %d, h: %d, seam: %g, n: %g, c: [' % (round(360 * K), round((N - S) * K), SEAM, N))
for iso, name, c, d, cx, cy, a in out:
    print('[%s,%s,%s,%s,%d,%d,%g],' % (json.dumps(iso), json.dumps(name, ensure_ascii=False), json.dumps(c), json.dumps(d), cx, cy, a))
print('] }; })(typeof window !== "undefined" ? window : globalThis);')
