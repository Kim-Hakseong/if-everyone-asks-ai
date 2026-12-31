"""첫 막 ‘AI의 눈’의 자료: 잰 것만 센다. 엔진을 쓰지 않는다.
  실행: ../web/.raw/venv/bin/python dev/eyes.py      (numpy, shapely 2.1 이상)
읽는 것: public/d(등록부의 가게, 행정동 인구), 행정동 경계(data/raw/geo/dong.geojson), 서버 자료(server-data/named)
쓰는 것(public/e/ 만):
  e/seoul.bin, e/rest.bin   측정한 67곳의 등록부 식당 자리(공개 자료). AI의 답은 들어 있지 않다
  e/edges.json              67곳의 바깥 선(공개 자료)
  e/dong/{id}.json          행정동 경계와 인구(공개 자료)
  e/ai/eyes.json, lit.json, {id}.json   AI가 부른 곳. 화면에만 쓰고 파일 주소로 내주지 않는다(src/worker.js)
세는 법
  식당   = 등록부(상가정보)의 식당 + 서울 인허가 등록부에서만 확인한 곳 - 좌표가 자기 구 밖으로 적힌 곳. 이 작품의 다른 글과 같은 수
  이름   = AI의 답에 나온 서로 다른 이름. 가게가 아닌 것(예약 서비스 따위)은 뺀다
  불     = 이름 가운데 등록부에서 자리를 찾은 가게. 이웃 구를 물었을 때 불린 가게도 불린 것이므로 켠다
  동네   = 그 구에 속한 행정동. 가게는 좌표가 들어 있는 동에 센다(구마다 자기 동만 보므로 한 동을 두 번 세지 않는다)
"""
import json, os, struct, collections, statistics as st, numpy as np, shapely
from shapely.geometry import shape
from geo import world
H = os.path.dirname(os.path.abspath(__file__)); P = H + '/../public/d/'; E = H + '/../public/e/'
S = os.environ.get('SERVER_DATA', H + '/../../server-data') + '/named/'; GEO = os.environ.get('DONG', H + '/../../data/raw/geo/dong.geojson')
os.makedirs(E + 'ai', exist_ok=True); os.makedirs(E + 'dong', exist_ok=True)
J = lambda f: json.load(open(f)); dump = lambda f, x: open(E + f, 'w').write(json.dumps(x, ensure_ascii=False, separators=(',', ':')))
DD = J(P + 'districts.json'); T = {t['id']: t for t in J(P + 'trade.json')}; M = [d for d in DD['districts'] if d['measured']]; IDS = [d['id'] for d in M]
assert all(os.path.exists(P + f'points/{i}.bin') for i in IDS), '모든 구의 자료(public/d/points)가 있어야 합니다'
usable = lambda t: str((t.get('join') or {}).get('use', '')).startswith(('yes', 'care')) and not (t.get('coverage') or '').startswith(('none', 'poor'))   # src/data.js usable()과 같다
EAT = 1; STEP = .015   # 나라 그림의 칸(km). 가까이 가면 d/points의 정확한 자리로 바꾼다
pad = lambda k: k + (-k & 3)

def points(i):
    b = open(P + f'points/{i}.bin', 'rb').read(); n, = struct.unpack_from('<I', b, 4); lon0, lat0 = struct.unpack_from('<dd', b, 8); mx, my, u = struct.unpack_from('<fff', b, 24); reg, = struct.unpack_from('<I', b, 44); o = 48 + 2 * pad(2 * n)
    x, y = np.frombuffer(b, '<i2', n, 48), np.frombuffer(b, '<i2', n, 48 + pad(2 * n)); lon, lat = lon0 + x * u / mx, lat0 + y * u / my
    return dict(n=n, reg=reg, lon=lon, lat=lat, w=np.stack(world(lon, lat), 1), trade=np.frombuffer(b, 'u1', n, o), flag=np.frombuffer(b, 'u1', n, o + 2 * pad(n)))
Q = {i: points(i) for i in IDS}; N = {i: J(S + i + '.json') for i in IDS}
assert all(x['week'] == DD['week'] for x in N.values()), '답과 자료의 주가 다릅니다'

# ---------- 업종마다, 구마다: 이름과 불 ----------
names = collections.defaultdict(int); own = collections.defaultdict(lambda: collections.defaultdict(set)); via = collections.defaultdict(lambda: collections.defaultdict(set)); asked = collections.defaultdict(dict)
for i in IDS:
    for t, a in N[i]['trades'].items():
        t = int(t)
        for e in a['ent']:
            if e.get('why') == 'not_a_shop': continue
            names[i, t] += 1; m = {k for k, _ in e['m']}
            if e['i'] is not None: own[i, t][e['i']] |= m
            elif e.get('at') and e['at'][0] in Q: j, k = e['at']; via[j, t][k] |= m; asked[j, t].setdefault(k, i)   # 이웃 구(또는 다른 도시)를 물었을 때 불린 가게

def lights(i, t):
    """[가게 번호, 부른 AI의 수, 물은 구(자기 구면 없음)]. 좌표가 틀린 가게는 그리지 않으므로 뺀다"""
    a, b = own.get((i, t), {}), via.get((i, t), {}); f = Q[i]['flag']
    return [[k, len(a.get(k, set()) | b.get(k, set())), None if k in a else asked[i, t][k]] for k in sorted(set(a) | set(b)) if not f[k] & 8]

# ---------- 행정동 ----------
G = {f['properties']['adm_cd2']: shapely.make_valid(shape(f['geometry'])) for f in J(GEO)['features']}
def rings_of(s, least=2e-7):
    out = []
    for p in sorted(getattr(s, 'geoms', [s]), key=lambda p: -p.area):
        if p.geom_type != 'Polygon' or (out and p.area < least): continue
        X, Y = world(*np.array(p.exterior.coords).T); out.append(np.round(np.stack([X, Y], 1), 3).ravel().tolist())
    return out
def dongs(i):
    L = [q for q in J(P + f'demand/{i}.json')['dongs'] if not q.get('out')]; g = [G[q['code']] for q in L]; q = Q[i]
    pt = shapely.points(q['lon'], q['lat']); tr = shapely.STRtree(g); a, c = tr.query(pt, predicate='within'); r = np.full(q['n'], -1); r[a] = c; o = np.flatnonzero(r < 0)
    if len(o): r[o] = tr.nearest(pt[o])   # 경계선 위와 물가의 몇 곳은 가장 가까운 동
    # 이웃한 동의 선이 어긋나지 않게 함께 단순하게 한다(약 15 m)
    out = []
    for q_, s in zip(L, shapely.coverage_simplify(np.array(g), .00018)):
        out.append([q_['code'], q_['name'], q_['pop'] or 0, rings_of(s)])
    return out, r

# ---------- 나라 그림: 구마다 이어 놓고, 구 안에서는 가까운 칸끼리(모턴 순서) 차이만 적는다 ----------
def spread(v):
    v = v.astype(np.uint64)
    for s, m in ((16, 0x0000FFFF0000FFFF), (8, 0x00FF00FF00FF00FF), (4, 0x0F0F0F0F0F0F0F0F), (2, 0x3333333333333333), (1, 0x5555555555555555)): v = (v | (v << np.uint64(s))) & np.uint64(m)
    return v
def pack(path, ids):
    head, body = [], bytearray()
    for i in ids:
        q = Q[i]; k = base[i]; w = q['w'][k]; o = np.floor(w.min(0) / STEP).astype(int); c = np.floor(w / STEP).astype(int) - o; key = spread(c[:, 0]) | (spread(c[:, 1]) << np.uint64(1)); s = np.argsort(key, kind='stable'); base[i] = k[s]; d = np.diff(np.r_[0, key[s].astype(np.int64)]); at = len(body)
        for v in d.tolist():
            while v > 127: body.append(v & 127 | 128); v >>= 7
            body.append(v)
        head.append([i, len(k), int(o[0]), int(o[1]), len(body) - at])
    h = json.dumps(dict(step=STEP, d=head), separators=(',', ':')).encode(); h += b' ' * (-len(h) & 3)
    open(E + path, 'wb').write(struct.pack('<I', len(h)) + h + bytes(body)); print(path, sum(x[1] for x in head), '곳', os.path.getsize(E + path), 'bytes')
eat = {i: np.isin(q['trade'], T[EAT]['pool']) & ((q['flag'] & 8) == 0) for i, q in Q.items()}
base = {i: np.flatnonzero(eat[i] & (np.arange(q['n']) < q['reg'])) for i, q in Q.items()}   # 인허가에만 있는 곳은 AI가 불러서 더한 것이므로 공개 파일에 넣지 않는다
seoul = [i for i in IDS if i.startswith('seoul-')]; pack('seoul.bin', seoul); pack('rest.bin', [i for i in IDS if i not in seoul])

# ---------- 세기 ----------
C = {}; lit = {}
for d in M:
    i, q = d['id'], Q[d['id']]; D, r = dongs(i); dump(f'dong/{i}.json', dict(d=D)); pop = np.array([x[2] for x in D]); tr = {}
    for t in sorted({t for (a, t) in names if a == i}):
        if not usable(T[t]): continue
        ok = np.isin(q['trade'], T[t]['pool']) & ((q['flag'] & 8) == 0); L = lights(i, t); lit_d = np.bincount(r[[x[0] for x in L]], minlength=len(D)) if L else np.zeros(len(D), int); n = np.bincount(r[ok], minlength=len(D))
        a = N[i]['trades'][str(t)]; e = [x for x in a['ent'] if x.get('why') != 'not_a_shop' and x['i'] is None]
        # un: 등록부에서 자리를 찾지 못한 이름, out: 다른 곳에 있는 가게의 이름
        tr[T[t]['key']] = dict(q=a['text'], a=len(a['models']), un=sum(1 for x in e if not x.get('at')), out=sum(1 for x in e if x.get('at')), names=names[i, t], shops=int(ok.sum()), n=n.tolist(), s=[[k, c, int(r[k])] + ([IDS.index(v)] if v else []) for k, c, v in L])
        if t == EAT:
            dark = lit_d == 0; pos = {int(k): j for j, k in enumerate(base[i])}; lit[i] = [[pos.get(k, -1), c, *np.round(q['w'][k], 3).tolist()] for k, c, _ in L]
            # 인허가 등록부에만 있고 식당 질문에서는 불리지 않은 곳: 공개 파일에 없으므로 여기에 수 0으로 적어 꺼지는 불로 그린다
            on = {x[0] for x in L}; lit[i] += [[-1, 0, *np.round(q['w'][k], 3).tolist()] for k in np.flatnonzero(ok & (np.arange(q['n']) >= q['reg'])) if int(k) not in on]
            C[i] = dict(shops=int(ok.sum()), names=names[i, t], lights=len(L), other=sum(1 for x in L if not ok[x[0]]), via=sum(1 for x in L if x[2]), licence=int((ok & (np.arange(q['n']) >= q['reg'])).sum()), placed=len([k for k in own[i, t] if not q['flag'][k] & 8]), astray=int((np.isin(q['trade'], T[EAT]['pool']) & ((q['flag'] & 8) > 0)).sum()), dongs=len(D), dark=int(dark.sum()), pop=int(pop.sum()), popDark=int(pop[dark].sum()))
    dump(f'ai/{i}.json', dict(week=DD["week"], ids=IDS, trades=tr))
# 구의 바깥 선: 어디를 쟀는지 보이게. 재지 않은 곳은 불이 없는 곳이 아니라 비워 둔 곳이다
whole = [shapely.union_all([G[q['code']] for q in J(P + f'demand/{i}.json')['dongs'] if not q.get('out')]) for i in IDS]
dump('edges.json', {i: rings_of(s, 2e-4) for i, s in zip(IDS, shapely.coverage_simplify(np.array(whole), .0016))})
add = lambda ids: {k: sum(C[i][k] for i in ids) for k in next(iter(C.values()))} | dict(places=len(ids))
# 목록의 길이는 도시의 크기를 따르지 않는다: 식당이 적은 4분의 1과 많은 4분의 1
o = sorted(IDS, key=lambda i: C[i]['shops']); k = len(o) // 4; part = lambda a: dict(n=len(a), first=C[a[0]]['shops'], last=C[a[-1]]['shops'], shops=st.median_high([C[i]['shops'] for i in a]), names=st.median_high([C[i]['names'] for i in a]))
R = dict(week=DD['week'], nation=add(IDS), seoul=add(seoul), length=dict(all=st.median_high([C[i]['names'] for i in IDS]), min=min(C[i]['names'] for i in IDS), max=max(C[i]['names'] for i in IDS), small=part(o[:k]), big=part(o[-k:])), d=C)
dump('ai/eyes.json', R); dump('ai/lit.json', dict(week=DD['week'], d=lit)); print(json.dumps({k: v for k, v in R.items() if k != 'd'}, ensure_ascii=False, indent=1))
