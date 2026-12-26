#!/usr/bin/env python3
"""Baja de Overture Maps (edificios de OpenStreetMap, calles y giros comerciales) lo que da a la Revolución y a la
Constitución, de la 1ra a la 10ma, y lo guarda en tools/fachadas.json, que usa make-track.mjs.

    pip install pyarrow shapely
    python3 tools/bake-overture.py

De los negocios solo se guarda el giro (farmacia, tacos, dentista...), nunca el nombre.
Datos: © OpenStreetMap contributors y Overture Maps Foundation, ODbL. Lugares: Meta, Microsoft, Foursquare, vía Overture."""
import collections, io, json, math, os, pickle, re, struct, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import pyarrow.compute as pc, pyarrow.parquet as pq
from shapely import wkb
from shapely.affinity import affine_transform
from shapely.geometry import LineString

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); CACHE = os.path.join(ROOT, '.cache', 'overture')
HOST = 'https://overturemaps-us-west-2.s3.amazonaws.com/'; RELEASE = os.environ.get('OVERTURE_RELEASE', '2026-12-16.0')
BB = (-117.0425, 32.5240, -117.0325, 32.5380)

def get(key, rng=None):
    for i in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(HOST + key, headers={'Range': 'bytes=%d-%d' % rng} if rng else {}), timeout=40).read()
        except OSError as e: err = e; time.sleep(1 + i)
    raise err

class Remote(io.RawIOBase):   # un parquet remoto, leído por rangos: solo se bajan los pedazos que tocan el Centro
    def __init__(s, key, size): s.k, s.n, s.p, s.c = key, size, 0, (size, b'')
    def readable(s): return True
    def seekable(s): return True
    def seek(s, o, w=0): s.p = o if w == 0 else s.p + o if w == 1 else s.n + o; return s.p
    def tell(s): return s.p
    def read(s, n=-1):
        n = s.n - s.p if n < 0 else n; a = s.p; s.p += n
        if n == 0: return b''
        if a >= s.c[0] and a + n <= s.n: return s.c[1][a - s.c[0]:a - s.c[0] + n]
        return get(s.k, (a, a + n - 1))

def rows(theme):
    f = os.path.join(CACHE, theme.split('=')[-1] + '.pkl')
    if os.path.exists(f): return pickle.load(open(f, 'rb'))
    keys, tok = [], ''
    while True:
        x = get('?list-type=2&prefix=release/%s/theme=%s/%s' % (RELEASE, theme, '&continuation-token=' + urllib.parse.quote(tok) if tok else '')).decode()
        keys += [(k, int(s)) for k, s in re.findall(r'<Key>([^<]*)</Key>.*?<Size>(\d+)</Size>', x)]; m = re.search(r'<NextContinuationToken>([^<]*)', x)
        if not m: break
        tok = m[1]
    def look(ks):
        key, n = ks; r = Remote(key, n); t = min(n, 1 << 20); r.c = (n - t, get(key, (n - t, n - 1))); ln = struct.unpack('<I', r.c[1][-8:-4])[0] + 8
        if ln > t: r.c = (n - ln, get(key, (n - ln, n - 1)))
        P = pq.ParquetFile(r); md = P.metadata; ix = {md.schema.column(i).path: i for i in range(md.num_columns)}; hit = []
        for g in range(md.num_row_groups):
            s = {c: md.row_group(g).column(ix['bbox.' + c]).statistics for c in ('xmin', 'xmax', 'ymin', 'ymax')}
            if s['xmin'].min <= BB[2] and s['xmax'].max >= BB[0] and s['ymin'].min <= BB[3] and s['ymax'].max >= BB[1]: hit.append(g)
        if not hit: return []
        T = P.read_row_groups(hit); b = T['bbox'].combine_chunks(); q = lambda c: pc.struct_field(b, c)
        return T.filter(pc.and_(pc.and_(pc.less_equal(q('xmin'), BB[2]), pc.greater_equal(q('xmax'), BB[0])), pc.and_(pc.less_equal(q('ymin'), BB[3]), pc.greater_equal(q('ymax'), BB[1])))).to_pylist()
    with ThreadPoolExecutor(12) as ex: out = [r for part in ex.map(look, keys) for r in part]
    os.makedirs(CACHE, exist_ok=True); pickle.dump(out, open(f, 'wb')); print(theme, len(out)); return out

LON0, LAT0 = -117.0370, 32.5310; KY = 111200; KX = KY * math.cos(math.radians(LAT0)); M = [KX, 0, 0, KY, -LON0 * KX, -LAT0 * KY]
seg, bld, plc = rows('transportation/type=segment'), rows('buildings/type=building'), rows('places/type=place')
lines = collections.defaultdict(list)
for e in seg:
    n = (e.get('names') or {}).get('primary')
    if n and e['geometry']: lines[n].append(affine_transform(wkb.loads(e['geometry']), M))
CROSS = [('1ra', 'Primera|Artículo 123'), ('2da', 'Benito Juárez'), ('3ra', 'Carrillo Puerto'), ('4ta', 'Díaz Mirón'), ('5ta', 'Emiliano Zapata'), ('6ta', 'Flores Magón$'), ('7ma', 'Galeana'), ('8va', 'Miguel Hidalgo'), ('9na', 'Zaragoza'), ('10ma', 'Sarabia')]
B = [(affine_transform(wkb.loads(e['geometry']), M), e) for e in bld]; P = [(affine_transform(wkb.loads(e['geometry']), M), e) for e in plc]
cat = lambda e: ' '.join(filter(None, [e.get('basic_category'), (e.get('taxonomy') or {}).get('primary')]))
GIROS = [('dental', ['local-4']), ('pharmac', ['local-1']), ('hotel|motel|hostel', ['hotel']), ('dance_club|night_club', ['terraza-2']), ('seafood', ['local-7']), ('coffee|cafe|bakery', ['local-11']), ('billiard|pool_hall|casino|arcade', ['local-10']), ('bar$|bar |pub|brewery|cantina', ['local-6']),
  ('jewel|leather|luggage', ['local-5']), ('gift|souvenir|arts_crafts|art_gallery', ['local-2']), ('music|book|record', ['local-12']), ('shoe', ['terraza-4']), ('fashion|cloth|apparel', ['local-9', 'terraza-5']), ('furniture|home_and_garden', ['terraza-3']), ('restaurant|eatery|food_stand', ['local-3', 'local-8']), ('clinic|health|hospital|lab', ['clinica'])]
def giro(cs, floors, h):
    for c, k in cs:
        for pat, pics in GIROS:
            if re.search(pat, c):
                p = pics[k % len(pics)]
                if p == 'hotel': p = 'terraza-1' if floors <= 4 else ('alto-1' if k & 1 else 'alto-3')
                elif p == 'clinica': p = 'alto-4' if floors >= 4 else 'local-4'
                elif floors >= 5: continue
                return p
    return None

out = {'atribucion': '© OpenStreetMap contributors, Overture Maps Foundation (ODbL)', 'release': RELEASE, 'fachadas': [], 'altos': [], 'hitos': [], 'ejes': {}}
for street, name in (('revu', 'Avenida Revolución'), ('consti', 'Avenida Constitución')):
    pts = [p for l in lines[name] for p in l.coords if -760 < p[1] < 660]; my = sum(p[1] for p in pts) / len(pts); mx = sum(p[0] for p in pts) / len(pts)
    k = sum((p[0] - mx) * (p[1] - my) for p in pts) / sum((p[1] - my) ** 2 for p in pts); axis = LineString([(mx + k * (y - my), y) for y in (900, -900)]); n = math.hypot(1, k)
    print(street, 'desviación máxima del eje', round(max(abs(p[0] - mx - k * (p[1] - my)) for p in pts), 1), 'm')
    ca = []   # dónde cruza cada calle, en metros a lo largo del eje (norte a sur)
    for label, pat in CROSS:
        a = [axis.project(x.centroid) for nm, ls in lines.items() if re.search(pat, nm) and not nm.startswith('Callejón') for l in ls for x in [l.intersection(axis)] if not x.is_empty]; ca.append(sum(a) / len(a) if a else None)
    for i, v in enumerate(ca):
        if v is None: lo = max(j for j in range(i) if ca[j]); hi = min(j for j in range(i + 1, 10) if ca[j]); ca[i] = ca[lo] + (ca[hi] - ca[lo]) * (i - lo) / (hi - lo); print('  interpolada', CROSS[i][0])
    print('  cuadras (m):', [round(b - a) for a, b in zip(ca, ca[1:])])
    def u(a):
        i = max(0, min(8, sum(a > c for c in ca) - 1)); return i + (a - ca[i]) / (ca[i + 1] - ca[i])
    eje = []   # por dónde pasa de verdad la avenida (lon, lat), para medir el relieve sobre ella
    for q in range(-2, 54):
        v = q / 5; i = max(0, min(8, int(v // 1))); a = ca[i] + (v - i) * (ca[i + 1] - ca[i]); y = 900 - a / n; xs = [x.centroid.x for l in lines[name] for x in [l.intersection(LineString([(mx + k * (y - my) - 60, y), (mx + k * (y - my) + 60, y)]))] if not x.is_empty]
        x = sum(xs) / len(xs) if xs else mx + k * (y - my); eje.append([round(v, 1), round(LON0 + x / KX, 6), round(LAT0 + y / KY, 6)])
    out['ejes'][street] = eje
    def rel(g):   # (a lo largo, a un lado) de cada vértice; lado + = oriente
        c = g.exterior.coords if g.geom_type == 'Polygon' else [p for q in getattr(g, 'geoms', [g]) for p in (q.exterior.coords if q.geom_type == 'Polygon' else q.coords)]
        return [((900 - y) * n - (x - mx - k * (y - my)) * k / n, (x - mx - k * (y - my)) / n) for x, y in c]
    L = int(ca[-1] + 60); near = {s: [(1e9, None)] * L for s in (-1, 1)}; R = {}
    for i, (g, e) in enumerate(B):
        r = rel(g); lat = [p[1] for p in r]; a0, a1 = min(p[0] for p in r), max(p[0] for p in r)
        if min(abs(v) for v in lat) > 160 or min(lat) < -3 < 3 < max(lat): continue
        s = 1 if sum(lat) > 0 else -1; d = min(abs(v) for v in lat); R[i] = (a0, a1, s, d, max(abs(v) for v in lat) - d)
        if d < 32 and a1 - a0 > 3:
            for m in range(max(0, int(a0)), min(L, int(math.ceil(a1)))):
                if d < near[s][m][0] - 0.5: near[s][m] = (d, i)
    ds = sorted(near[s][m][0] for s in (-1, 1) for m in range(int(ca[0]), int(ca[-1])) if near[s][m][1] is not None); typ = ds[len(ds) // 2]
    trade = collections.defaultdict(list)
    for j, (g, e) in enumerate(P):
        (a, lat), = rel(g); s = 1 if lat > 0 else -1; m = int(a)
        if abs(lat) < 45 and 0 <= m < L and near[s][m][1] is not None and (e.get('confidence') or 0) > 0.5: trade[near[s][m][1]].append((cat(e), j))
    cnt = 0
    for s in (-1, 1):
        m = int(ca[0]) + 4
        while m < ca[-1] - 4:
            i = near[s][m][1]; e = m
            while e < L and near[s][e][1] == i: e += 1
            if i is not None and e - m >= 5:
                q = B[i][1]; fl = q.get('num_floors') or max(1, round((q.get('height') or 7) / 3.4)); h = q.get('height') or fl * 3.4
                out['fachadas'].append([street, round(u(m), 4), round(u(e), 4), s, round(max(0, near[s][m][0] - typ), 1), q.get('subtype') or 'commercial', round(max(h, fl * 3.2), 1), giro(trade[i], fl, h), round(min(30, R[i][4]))]); cnt += e - m
            m = e
    print('  ', sum(f[0] == street for f in out['fachadas']), 'fachadas,', round(100 * cnt / 2 / (ca[-1] - ca[0])), '% del frente; con giro', sum(f[0] == street and bool(f[7]) for f in out['fachadas']), '; distancia típica al eje', round(typ, 1))
    for i, (a0, a1, s, d, dep) in R.items():
        h = B[i][1].get('height') or (B[i][1].get('num_floors') or 0) * 3.4; c = (a0 + a1) / 2
        if h > 24 and 35 < d < 160 and ca[0] < c < ca[-1]: out['altos'].append([street, round(u(c), 4), s, round(d), round(h), round(min(40, a1 - a0))])
        nm = ((B[i][1].get('names') or {}).get('primary') or '')
        if re.search('jai|front[oó]n', nm, re.I) and d < 40: out['hitos'].append(['jaialai', street, round(u(a0), 3), round(u(a1), 3), s]); print('  hito', nm, round(u(c), 2), 'lado', s, 'h', h)
json.dump(out, open(os.path.join(ROOT, 'tools', 'fachadas.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(collections.Counter(f[7] for f in out['fachadas'])); print('altos', len(out['altos']), 'alturas', collections.Counter(round(f[6] / 3.4) for f in out['fachadas']).most_common(9))
