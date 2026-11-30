"""소하동(경기도 광명시) 실제 지도 데이터 → 게임용 js/core/soha.js 생성기.

무료·무인증 API인 OpenStreetMap API(api.openstreetmap.org/api/0.6/map)로 소하로 일대를 받아서
  - 소하로(도로) 중심선
  - 소하로 양옆 건물(이름·층수·폭·깊이) — 소하로를 따라 잰 거리(s)와 도로에서 떨어진 거리(d)
  - 가장 가까운 아파트 단지(소하휴먼시아) — 우리 집
을 뽑아 js/core/soha.js 에 구워 넣는다. 게임은 이 파일만 읽으므로 오프라인·file:// 에서도 동작한다.

사용법:  python dev/soha-osm.py            (API에서 새로 받기)
         python dev/soha-osm.py saved.json (저장해 둔 응답으로 다시 만들기)
데이터: © OpenStreetMap contributors, ODbL 1.0
"""
import json, math, os, sys, urllib.request

BBOX = (126.8700, 37.4380, 126.8900, 37.4520)  # 서, 남, 동, 북 (소하2동 소하로 일대)
STREET = '소하로'
FICTION_APT = '햇살마을'  # 게임에 보이는 가상의 단지 이름 (실제 이름 대신)
HOME = '소하휴먼시아 3단지아파트'  # OSM에서 찾을 실제 단지. 우리 집: 소하로 남쪽 상가 줄(웅신아트·신성·한빛·제일·청학프라자)과 같은 편에 맞닿은 단지
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'js', 'core', 'soha.js')


def fetch():
    url = 'https://api.openstreetmap.org/api/0.6/map.json?bbox=%f,%f,%f,%f' % BBOX
    req = urllib.request.Request(url, headers={'User-Agent': 'HappyDogGame/1.0 (educational offline game data build)'})
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.loads(r.read().decode('utf-8'))


def main():
    data = json.load(open(sys.argv[1], encoding='utf-8')) if len(sys.argv) > 1 else fetch()
    E = data['elements']
    nodes = {e['id']: e for e in E if e['type'] == 'node'}
    ways = [e for e in E if e['type'] == 'way' and e.get('tags')]
    lat0 = (BBOX[1] + BBOX[3]) / 2
    lon0 = (BBOX[0] + BBOX[2]) / 2
    kx = 111320 * math.cos(math.radians(lat0))
    ky = 110540

    def xy(nid):
        n = nodes[nid]
        return ((n['lon'] - lon0) * kx, (n['lat'] - lat0) * ky)  # 동쪽 +x, 북쪽 +y (미터)

    # 1) 소하로 중심선: 같은 이름의 도로 조각을 이어 붙인다
    segs = [[xy(i) for i in w['nodes'] if i in nodes] for w in ways if w['tags'].get('highway') and w['tags'].get('name') == STREET]
    segs = [s for s in segs if len(s) > 1]
    line = segs.pop(0)
    while segs:
        best = None
        for i, s in enumerate(segs):
            for rev in (False, True):
                c = s[::-1] if rev else s
                for end in ('head', 'tail'):
                    a = line[0] if end == 'head' else line[-1]
                    b = c[-1] if end == 'head' else c[0]
                    d = math.dist(a, b)
                    if best is None or d < best[0]:
                        best = (d, i, c, end)
        _, i, c, end = best
        segs.pop(i)
        line = c + line if end == 'head' else line + c

    cum = [0.0]
    for a, b in zip(line, line[1:]):
        cum.append(cum[-1] + math.dist(a, b))
    L = cum[-1]

    def project(p):
        best = None
        for k, (a, b) in enumerate(zip(line, line[1:])):
            ax, ay = a; bx, by = b
            vx, vy = bx - ax, by - ay
            ll = vx * vx + vy * vy or 1e-9
            t = max(0, min(1, ((p[0] - ax) * vx + (p[1] - ay) * vy) / ll))
            qx, qy = ax + vx * t, ay + vy * t
            dist = math.hypot(p[0] - qx, p[1] - qy)
            side = 1 if (vx * (p[1] - ay) - vy * (p[0] - ax)) > 0 else -1  # 진행 방향 왼쪽 +
            if best is None or dist < best[0]:
                best = (dist, cum[k] + math.sqrt(ll) * t, side * dist, math.atan2(vy, vx))
        return best[1], best[2], best[3]

    def footprint(w):
        pts = [xy(i) for i in w['nodes'] if i in nodes]
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        s, d, ang = project((cx, cy))
        ux, uy = math.cos(ang), math.sin(ang)
        along = [(p[0] - cx) * ux + (p[1] - cy) * uy for p in pts]
        across = [-(p[0] - cx) * uy + (p[1] - cy) * ux for p in pts]
        return s, d, max(along) - min(along), max(across) - min(across)

    # 아파트 단지(주거지역) 경계: 건물이 어느 단지에 속하는지 알아내는 데 쓴다
    def inside(pt, poly):
        x, y = pt; c = False
        for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / ((y2 - y1) or 1e-9) + x1:
                c = not c
        return c
    areas = [(w['tags']['name'], [xy(i) for i in w['nodes'] if i in nodes]) for w in ways if w['tags'].get('landuse') == 'residential' and w['tags'].get('name')]

    # 2) 소하로 양옆 건물
    blds = []
    for w in ways:
        t = w['tags']
        if 'building' not in t:
            continue
        s, d, wid, dep = footprint(w)
        if abs(d) > 90 or s < -10 or s > L + 10:
            continue
        lv = t.get('building:levels')
        kind = t['building']
        pts = [xy(i) for i in w['nodes'] if i in nodes]
        cen = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
        cx = next((n for n, poly in areas if inside(cen, poly)), '')
        blds.append({
            'name': t.get('name', ''), 'kind': kind,
            'levels': int(lv) if lv and lv.isdigit() else (15 if kind == 'apartments' else 4),
            's': round(s, 1), 'd': round(d, 1), 'w': round(min(wid, 70), 1), 'dep': round(min(dep, 40), 1),
            'complex': cx,
        })
    blds.sort(key=lambda b: b['s'])

    # 3) 우리 집: HOME 단지 (없으면 소하로 가까이 아파트 동이 가장 많이 늘어선 단지)
    homes = []
    for w in ways:
        t = w['tags']
        if t.get('landuse') == 'residential' and '아파트' in t.get('name', ''):
            s, d, _, _ = footprint(w)
            mine = [b for b in blds if b['complex'] == t['name']]
            homes.append((-1000 if t['name'] == HOME else -len(mine), t['name'], round(s, 1), round(d, 1), max([b['levels'] for b in mine] or [15])))
    homes.sort()
    home = homes[0] if homes else (0, '소하휴먼시아', L / 2, 40, 15)

    # 가게(POI): 이름 · 종류 · 소하로 기준 위치 → 게임에서 가장 가까운 건물 1층 간판이 된다
    shops = []
    for n in E:
        t = n.get('tags', {})
        if n['type'] != 'node' or not t.get('name'):
            continue
        kind = t.get('shop') or t.get('amenity')
        if not kind or kind in ('place_of_worship', 'parking_entrance', 'bench'):
            continue
        s, d, _ = project(((n['lon'] - lon0) * kx, (n['lat'] - lat0) * ky))
        if abs(d) < 120:
            shops.append({'name': t['name'], 'kind': kind, 's': round(s, 1), 'd': round(d, 1)})
    cross = sorted({w['tags']['name'] for w in ways if w['tags'].get('highway') in ('residential', 'secondary', 'tertiary') and w['tags'].get('name', '').startswith(STREET) and w['tags']['name'] != STREET})

    out = {
        'source': 'OpenStreetMap API (api.openstreetmap.org) · © OpenStreetMap contributors, ODbL 1.0',
        'bbox': BBOX, 'street': STREET, 'length': round(L, 1),
        'home': {'name': home[1], 's': home[2], 'd': home[3], 'levels': home[4]},
        'buildings': blds, 'shops': shops, 'sideStreets': cross,
        'complexes': [h[1] for h in homes],
    }
    # 실제 아파트 단지 이름은 게임에서 개인의 주소처럼 읽힐 수 있어 가상의 이름으로 바꿔 저장한다
    data = json.dumps(out, ensure_ascii=False, indent=1).replace('소하휴먼시아', FICTION_APT)
    js = ('/* 자동 생성 파일 — dev/soha-osm.py 가 OpenStreetMap API에서 받은 경기도 광명시 소하동(소하로 일대) 실제 지도 데이터.\n'
          '   s: 소하로를 따라 잰 거리(m), d: 도로 중심선에서 떨어진 거리(m, 진행 방향 왼쪽 +), w/dep: 건물 폭·깊이(m)\n'
          f'   아파트 단지 이름은 가상의 이름({FICTION_APT})으로 바꿨다 (배치·층수는 실제 데이터).\n'
          '   데이터 © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright) */\n'
          '(function () {\n  const HG = (window.HG = window.HG || {})\n  HG.soha = ' + data + '\n})()\n')
    open(OUT, 'w', encoding='utf-8').write(js)
    print('wrote', OUT, 'street length', round(L), 'm,', len(blds), 'buildings, home =', home[1])


if __name__ == '__main__':
    main()
