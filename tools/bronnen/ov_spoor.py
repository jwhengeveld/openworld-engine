"""Tram-, trein- en metrolijnen op het spoor leggen dat de stad al heeft: rijlijnen, perrons, keerpunten en overwegen.
Invoer: ov_osm.json (OpenStreetMap, ODbL) en uit_objecten.pkl (tools/objects.py). Uitvoer: dezelfde uit_objecten.pkl, met
  lijnen     trams: [{n, soort, maat, naar: [heen, terug], eind: [heen, terug], r: [heen, terug], p: [heen, terug]}]
  treinen    elke rijrichting los: [{n, soort, naar, r, p, dicht}]
  overwegen  [[x, y, z, richting van de weg, halve breedte, halve lengte, slagboom]]
r = x, y, hoogte achter elkaar; p = [naam, begin, eind, kant (1 rechts, -1 links), binnenrand, buitenrand] in meters langs de rijlijn.
Heen eindigt in de stad als een van beide richtingen dat doet; eind = de lijn houdt daar echt op en loopt niet van de kaart.
Een stad met eigen tramroutes in pijplijn.json (Nieuwegein) houdt die."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import collections
import heapq
import json
import math
import pickle
import pyarrow.parquet as pq
import shapely.ops
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from rasters import *

land, cls, deck, topc, tun = laad('land', 'cls', 'deck', 'topc', 'tun')
SOORT = {'tram': 'tram', 'light_rail': 'tram', 'train': 'trein', 'subway': 'metro'}
INSTAP = {'tram': 1.52, 'trein': 1.72, 'metro': 1.6}   # hart van het spoor tot de rand van het perron
hyp = lambda a: np.hypot(a[..., 0], a[..., 1])


def px(x, y):
    return np.clip(((Y1 - np.asarray(y)) * 2).astype(int), 0, NY - 1), np.clip(((np.asarray(x) - X0) * 2).astype(int), 0, NX - 1)


def lok(g):
    """[{lat, lon} of None] -> stukken aaneengesloten punten in meters; buiten het gebied geeft de bron geen punten"""
    uit, nu = [], []
    for q in [*g, None]:
        if q:
            nu.append(q)
        elif nu:
            x, y = WGS.transform([a['lon'] for a in nu], [a['lat'] for a in nu])
            uit.append(np.column_stack([x, y]) - [CX, CY])
            nu = []
    return [u for u in uit if len(u) > 1]


kaal = lambda n: (n or '').split(', ', 1)[-1].strip()
if not os.path.exists(f'{D}/ov_osm.json'):
    sys.exit('GESTOPT: er zijn geen gegevens over openbaar vervoer (stap ov)')
E_ = json.load(open(f'{D}/ov_osm.json', encoding='utf-8'))['elements']
KN = {e['id']: e for e in E_ if e['type'] == 'node'}
TAG = {e['id']: e.get('tags') or {} for e in E_ if e['type'] == 'way'}
SPW = [e for e in E_ if e['type'] == 'way' and e.get('geometry') and (e.get('tags') or {}).get('railway')]
plek = lambda e: np.subtract(WGS.transform(e['lon'], e['lat']), [CX, CY])

# ---------- het spoor dat het spel tekent: daar gaat alles precies op liggen
RL = [l for l in (to_local(shapely.from_wkb(s['geometry'])) for s in pq.read_table(f'{D}/segment.parquet').to_pylist() if s['subtype'] == 'rail' and s['class'] in SPOOR)]
RLT = shapely.STRtree(RL) if RL else None


def opspoor(c, r=1.6):
    """elk punt naar het dichtstbijzijnde getekende spoor; verder weg blijft het staan (de bronnen verschillen hooguit centimeters)"""
    if RLT is None:
        return c
    P = shapely.points(c)
    i, j = RLT.query(P, predicate='dwithin', distance=r)
    if not len(i):
        return c
    L = np.array(RL, dtype=object)[j]
    q = shapely.line_interpolate_point(L, shapely.line_locate_point(L, P[i]))
    d = shapely.distance(q, P[i])
    uit, best = c.copy(), np.full(len(c), 9e9)
    for a, w, p in zip(i, d, shapely.get_coordinates(q)):
        if w < best[a]:
            best[a], uit[a] = w, p
    return uit


SP = np.load(f'{D}/spoor.npy')
st_ = cKDTree(SP[:, :2]) if len(SP) else None


def spoorz(c, vlak=False):
    """hoogte van het spoorbed; met vlak=True liggen de rails op overwegen gelijk met het wegdek (gelijk aan objects.py)"""
    if st_ is None:
        return land[px(*c.T)]
    z = SP[st_.query(c)[1], 2]
    if vlak:
        r, cc = px(*c.T)
        d = deck[r, cc]
        b = (topc[r, cc] > 0) & ~np.isnan(d) & ~((tun[r, cc] > 0) & (cls[r, cc] == 19))
        k = np.where(b, topc[r, cc], cls[r, cc])
        h = np.where(b, d, land[r, cc]) + OFFS[k]
        w = np.isin(k, [1, 2, 3, 4, 5, 6, 9, 14, 15]) & (np.abs(h - z) < .45)
        z = np.where(w, h - .055, z)
    return z


# ---------- een route uit de bron: wegen in volgorde, aan elkaar gelegd in de rijrichting
def ketting(rel):
    """[(punten, begint echt hier, eindigt echt hier)]: de aaneengesloten stukken van de route binnen het opgehaalde gebied"""
    W = [(m, lok(m['geometry']) if m.get('geometry') else []) for m in rel['members'] if m['type'] == 'way' and not m['role'].startswith(('platform', 'stop'))]
    S = [(i, len(W), g, all(m['geometry'])) for i, (m, G) in enumerate(W) for g in G if G]
    uit, nu, open_ = [], None, True
    for a, (i, n, g, heel) in enumerate(S):
        if nu is not None:
            e = nu[-1]
            d0, d1 = math.dist(e, g[0]), math.dist(e, g[-1])
            if min(d0, d1) < 1.5:
                nu = np.concatenate([nu, (g if d0 <= d1 else g[::-1])[1:]])
                laatst = i
                continue
            uit.append((nu, begin == 0, laatst == n - 1, zeker))
        begin = laatst = i
        # de richting van het eerste stuk volgt uit het tweede; staat het alleen, dan is ze onzeker
        zeker = False
        if a + 1 < len(S):
            h = S[a + 1][2]
            d = [min(math.dist(g[k], h[0]), math.dist(g[k], h[-1])) for k in (0, -1)]
            zeker = min(d) < 1.5
            if d[0] < d[1] and zeker:
                g = g[::-1]
        nu = g
    if nu is not None:
        uit.append((nu, begin == 0, laatst == len(W) - 1, zeker))
    return uit


ALLES = shapely.STRtree([shapely.LineString(g) for e in SPW for g in lok(e['geometry'])] or [shapely.LineString([(0, 0), (1, 1)])])


def rechts(c):
    """treinen rijden in Nederland rechts: het spoor van de andere richting ligt links. Ligt het rechts, dan loopt de route andersom."""
    m = c[len(c) // 2 - 1: len(c) // 2 + 1]
    if len(m) < 2:
        return c
    t = m[1] - m[0]
    t = t / max(hyp(t), 1e-6)
    q = m.mean(0)
    n = {s: any(3 < s * w < 7 for w in [float(np.dot(shapely.get_coordinates(shapely.ops.nearest_points(shapely.Point(q), ALLES.geometries[i])[1])[0] - q, [-t[1], t[0]])) for i in ALLES.query(shapely.Point(q), predicate='dwithin', distance=7)]) for s in (1, -1)}
    return c[::-1] if n[-1] and not n[1] else c


TUN = [shapely.LineString(g) for e in SPW if (e['tags'].get('tunnel', 'no') != 'no') for g in lok(e['geometry'])]
TUN = shapely.union_all(TUN).buffer(.8) if TUN else shapely.Polygon()
shapely.prepare(TUN)


def knip(c, a, b, rand, tunnel):
    """het langste stuk op de kaart, elke 5 m een punt; a, b = begint en eindigt de lijn hier echt"""
    c = shapely.get_coordinates(shapely.segmentize(shapely.LineString(c), 5.0))
    k = binnen(c, rand)
    if tunnel:
        k &= ~shapely.contains_xy(TUN, c[:, 0], c[:, 1])
    if not k.any():
        return None
    w = max(np.split(np.arange(len(c)), np.nonzero(np.diff(k.astype(int)))[0] + 1), key=lambda i: len(i) * k[i[0]])
    if len(w) < 12:
        return None
    return c[w], a and w[0] == 0, b and w[-1] == len(c) - 1


R = []
for e in E_:
    if e['type'] != 'relation':
        continue
    t = e['tags']
    so = SOORT[t['route']]
    st = [KN[m['ref']] for m in e['members'] if m['type'] == 'node' and m['role'].startswith('stop') and m['ref'] in KN]
    best = None
    for g, a, b, zeker in ketting(e):
        if not zeker and so == 'trein':
            g = rechts(g)
        q = knip(g, a, b, -12 if so == 'tram' else -4, so != 'trein')
        if q and (best is None or len(q[0]) > len(best[0])):
            best = q
    if best is None:
        continue
    c = opspoor(best[0])
    c = c[np.r_[True, hyp(np.diff(c, axis=0)) > .05]]
    R.append(dict(id=e['id'], n=t.get('ref') or t.get('name') or '?', so=so, maat=t.get('operator', ''), van=kaal(t.get('from')), naar=kaal(t.get('to')), c=c, a=best[1], b=best[2], st=[(kaal(k.get('tags', {}).get('name')), *plek(k), k.get('tags', {}).get('local_ref', '')) for k in st]))
print('routes over het spoor', collections.Counter(r['so'] for r in R))
HL = {}
for e in KN.values():
    t = e.get('tags') or {}
    if t.get('name') and (t.get('railway') in ('stop', 'station', 'halt', 'tram_stop') or t.get('public_transport') == 'stop_position'):
        x, y = plek(e)
        HL.setdefault((kaal(t['name']), round(x), round(y)), (kaal(t['name']), float(round(x, 1)), float(round(y, 1))))
HL = [h for h in HL.values() if binnen(np.array([h[1:]]), 40)[0]]


# ---------- perrons: de klasse perron (20) uit de basisregistratie langs de rijlijn, met de naam van de dichtstbijzijnde halte
def perrons(q, so, st):
    c = q[:, :2]
    s = np.r_[0, np.cumsum(hyp(np.diff(c, axis=0)))]
    S = np.arange(0, s[-1], 1.)
    P = np.column_stack([np.interp(S, s, c[:, 0]), np.interp(S, s, c[:, 1])])
    t = np.gradient(P, axis=0)
    t /= np.maximum(hyp(t), 1e-6)[:, None]
    ver, o = 120 if so != 'tram' else 60, []

    def kl(w):
        r, cc = px(P[:, 0] + t[:, 1] * w, P[:, 1] - t[:, 0] * w)
        a = topc[r, cc]
        return np.where(a > 0, a, cls[r, cc]) == 20
    for kant in (1, -1):
        ws = np.arange(0., 10., .25)
        M = np.array([kl(w * kant) for w in ws])
        j = ndi.binary_opening(ndi.binary_closing(M[:14].any(0), iterations=6), iterations=10)
        for a in ndi.find_objects(ndi.label(j)[0]):
            m = M[:, a[0]]
            r_ = [(ws[(i := int(np.argmax(v)))], ws[i + (int(np.argmin(v[i:])) if not v[i:].all() else len(v) - i - 1)]) for v in m.T if v[:14].any()]
            w0, w1 = map(float, np.median(np.array(r_), 0))
            i0, i1 = a[0].start, a[0].stop
            h = [(float(np.hypot(P[i0:i1, 0] - h[1], P[i0:i1, 1] - h[2]).min()), h[0]) for h in st]
            if h and min(h)[0] < ver and w1 - w0 > .7:
                o.append([min(h)[1], int(i0), int(i1), kant, w0, w1, round(min(h)[0])])
    # ligt er aan beide kanten een perron bij dezelfde halte, dan telt het langste; daarna haltes zonder perron in de bron
    o.sort(key=lambda x: x[1])
    o = [x for x in o if not any(y is not x and y[0] == x[0] and min(x[2], y[2]) > max(x[1], y[1]) and (y[2] - y[1], y[3]) > (x[2] - x[1], x[3]) for y in o)]
    for h in st:
        d = np.hypot(P[:, 0] - h[1], P[:, 1] - h[2])
        i = int(np.argmin(d))
        if d[i] < 4 and so == 'tram' and not any(x[0] == h[0] or x[1] - 15 < i < x[2] + 15 for x in o):
            o.append([h[0], max(1, i - 20), min(int(S[-1]) - 1, i + 20), 1, 1.5, 3.4, 0])
    return sorted(o, key=lambda x: x[1])


VER = [np.zeros((0, 4))]   # verschuivingen van het spoor langs een perron: punt en verplaatsing


def langs_perron(q, so, st):
    """het spoor langs elk perron precies op instapafstand leggen (de hartlijnen in de bron liggen er tot een meter naast)"""
    c0 = q.copy()
    for _ in (0, 1):
        s = np.r_[0, np.cumsum(hyp(np.diff(q, axis=0)))]
        d = np.zeros(len(q))
        t = np.gradient(q, axis=0)
        t /= np.maximum(hyp(t), 1e-6)[:, None]
        for n, a, b, kant, w0, w1, ver in perrons(q, so, st):
            if w0 != 1.5 or w1 != 3.4:
                u = np.clip(1 - np.maximum(a - 6 - s, s - b - 6) / 50, 0, 1)
                d += kant * np.clip(w0 - INSTAP[so], -1, 1) * u * u * (3 - 2 * u)
        q = q + np.column_stack([t[:, 1], -t[:, 0]]) * d[:, None]
    VER.append(np.column_stack([c0, q - c0]))
    return np.round(q, 2)


# ---------- keren aan het eind van een tramlijn: is er een wissel, dan rijdt de tram terug over het spoor waar hij aankwam
KNP, BUUR = {}, collections.defaultdict(set)
for e in SPW:
    for (i, a), (j, b) in zip(zip(e['nodes'], e['geometry']), list(zip(e['nodes'], e['geometry']))[1:]):
        if a and b:
            for n, g in ((i, a), (j, b)):
                if n not in KNP:
                    KNP[n] = np.subtract(WGS.transform(g['lon'], g['lat']), [CX, CY])
            BUUR[i].add(j)
            BUUR[j].add(i)
KI = list(KNP)
KT = cKDTree(np.array([KNP[i] for i in KI])) if KI else None


def keerweg(heen, terug, ver=900):
    """van het eind van heen achteruit over het spoornet tot op terug; geeft de nieuwe rijlijn terug, of None"""
    if KT is None:
        return None
    d, i = KT.query(heen[-1])
    if d > 8:
        return None
    r = heen[-1] - heen[max(0, len(heen) - 4)]
    tt = cKDTree(terug)
    H, klaar, tel = [(0., 0, KI[i], -r / hyp(r), None)], set(), 0
    while H:
        l, _, n, r, v = heapq.heappop(H)
        if n in klaar or l > ver:
            continue
        klaar.add(n)
        w, j = tt.query(KNP[n])
        if l > 15 and w < 3 and j < len(terug) - 3:
            q = terug[j + 1] - terug[j]
            if np.dot(q, r) / max(hyp(q), 1e-6) > .9 and float(shapely.LineString(terug).distance(shapely.Point(KNP[n]))) < .35:
                P, k = [KNP[n]], v
                while k:
                    P.append(KNP[k[0]])
                    k = k[1]
                P = P[::-1]
                s = shapely.LineString(terug)
                rest = shapely.get_coordinates(shapely.ops.substring(s, s.project(shapely.Point(P[-1])), s.length))
                return np.concatenate([[heen[-1]], [p for p in P if np.dot(p - heen[-1], heen[-4] - heen[-1]) > .5], rest[1:]]), l
        for m in BUUR[n]:
            q = KNP[m] - KNP[n]
            L = hyp(q)
            if L > .01 and np.dot(q / L, r) > .8:
                tel += 1
                heapq.heappush(H, (l + L, tel, m, q / L, (n, v)))
    return None


def glad(c):
    c = shapely.get_coordinates(shapely.segmentize(shapely.LineString(c), 5.0))
    return c[np.r_[True, hyp(np.diff(c, axis=0)) > .05]]


U = pickle.load(open(f'{D}/uit_objecten.pkl', 'rb'))
W = U['W']
lijnen, treinen = [], []
vast = bool(PIJP.get('tram'))
for n in sorted({r['n'] for r in R if r['so'] == 'tram'}, key=lambda n: (len(n), n)) if not vast else ():
    V = sorted([r for r in R if r['so'] == 'tram' and r['n'] == n], key=lambda r: -len(r['c']))
    A = V[0]
    anders = lambda r: math.dist(r['c'][0], A['c'][-1]) + math.dist(r['c'][-1], A['c'][0]) - math.dist(r['c'][0], A['c'][0]) - math.dist(r['c'][-1], A['c'][-1])
    B = min(V[1:], key=anders, default=None)
    if B is None or anders(B) > 0:   # maar een richting bekend: terug over hetzelfde spoor
        B = dict(A, c=A['c'][::-1], a=A['b'], b=A['a'], naar=A['van'], van=A['naar'])
    if A['b'] < B['b']:
        A, B = B, A
    hc, tc, eind = A['c'], B['c'], [bool(A['b']), bool(B['b'])]
    st = [s[:3] for s in A['st'] + B['st']]
    naad = [math.dist(hc[-1], tc[0]), math.dist(tc[-1], hc[0])]
    if eind[0] and naad[0] > 1 and (k := keerweg(hc, tc)):
        tc, naad[0] = glad(opspoor(k[0])), 0
        print(f"  lijn {n}: keert in {A['naar']} over het aankomstspoor, wissel na {k[1]:.0f} m")
    if eind[1] and naad[1] > 1 and (k := keerweg(tc, hc)):
        hc, naad[1] = glad(opspoor(k[0])), 0
    q = [langs_perron(c, 'tram', st) for c in (hc, tc)]
    p = [perrons(c, 'tram', st) for c in q]
    if not (p[0] and p[1]):
        print(f'  lijn {n}: geen haltes op de kaart, rijdt niet')
        continue
    lijnen.append(dict(n=n, soort='tram', maat=A['maat'], naar=[A['naar'], B['naar']], eind=eind, naad=[round(x, 1) for x in naad], r=[np.column_stack([c, np.round(spoorz(c), 2)]) for c in q], p=p))
    print(f"  lijn {n}: {A['naar']} / {B['naar']}", [len(c) * 5 for c in q], 'm, eindpunt op de kaart', eind, 'haltes', [[x[0] for x in y] for y in p])
for r in sorted([r for r in R if r['so'] != 'tram'], key=lambda r: (-len(r['c']), r['n'])):   # treinen: veel diensten delen een spoor, dat leggen we een keer
    l = shapely.LineString(r['c'])
    z = next((t for t in treinen if t['so'] == r['so'] and math.dist(t['c'][0], r['c'][0]) < 40 and math.dist(t['c'][-1], r['c'][-1]) < 40 and shapely.hausdorff_distance(t['l'], l) < 40 and shapely.distance(t['l'], shapely.points(r['c'])).max() < 1.2), None)
    if z:
        z['n'].add(r['n'])
        z['st'] += r['st']
    else:
        treinen.append(dict(r, n={r['n']}, l=l))
uit = []
for t in treinen:
    c = langs_perron(t['c'], t['so'], [s[:3] for s in t['st']])
    d = shapely.contains_xy(TUN, c[:, 0], c[:, 1])
    s = np.r_[0, np.cumsum(hyp(np.diff(c, axis=0)))]
    dicht = [[round(float(s[i[0]])), round(float(s[i[-1]]))] for i in np.split(np.arange(len(c)), np.nonzero(np.diff(d.astype(int)))[0] + 1) if d[i[0]]]
    uit.append(dict(n=sorted(t['n']), soort=t['so'], naar=t['naar'], r=np.column_stack([c, np.round(spoorz(c), 2)]), p=perrons(c, t['so'], [s[:3] for s in t['st']]), dicht=dicht, spoor=sorted({s[3] for s in t['st'] if s[3]})))
    print('  spoor', t['so'], '/'.join(uit[-1]['n']), 'naar', t['naar'], len(c) * 5, 'm', [x[:3] for x in uit[-1]['p']])
treinen = uit

# ---------- de rails opnieuw, met de verschuiving langs de perrons (zoals in objects.py)
if not vast:
    v = np.concatenate(VER)
    vt = cKDTree(v[:, :2]) if len(v) else None
    rails = []
    for l in sorted(shapely.get_parts(shapely.line_merge(shapely.union_all(RL))), key=lambda q: -q.length) if RL else ():
        c = shapely.get_coordinates(shapely.segmentize(l, 5.0))
        k = binnen(c)
        for i in np.split(np.arange(len(c)), np.nonzero(np.diff(k.astype(int)))[0] + 1):
            if k[i[0]] and len(i) > 2:
                q = c[i]
                z_ = spoorz(q, True)
                if vt is not None:   # tussen twee punten van de rijlijn in, dus gewogen naar afstand
                    dd, ii = vt.query(q, k=2)
                    w = 1 / np.maximum(dd, .01)
                    q = q + np.where(dd[:, 0] < 3, 1, 0)[:, None] * (v[ii, 2:] * w[..., None]).sum(1) / w.sum(1)[:, None] * (np.abs(shapely.distance(shapely.points(q), shapely.points(v[ii[:, 0], :2]))) < 3)[:, None]
                rails.append(np.round(np.column_stack([q, z_]), 2).ravel().tolist())
    W['rails'] = rails
    W['lijnen'] = [dict(l, r=[q.ravel().tolist() for q in l['r']]) for l in lijnen]
    W['haltes'] = [[h, round(sum(x[1] for x in g) / len(g), 1), round(sum(x[2] for x in g) / len(g), 1)] for h in sorted({h[0] for h in HL}) for g in [[x for x in HL if x[0] == h]]]
W['treinen'] = [dict(t, r=t['r'].ravel().tolist()) for t in treinen]

# ---------- overwegen van de trein: waar de weg ligt, hoe breed hij is en of er slagbomen zijn
ow, TL = [], [shapely.LineString(t['r'][:, :2]) for t in treinen]
Q = [(plek(e), (e.get('tags') or {})) for e in KN.values() if (e.get('tags') or {}).get('railway') == 'level_crossing']
Q = [(p, t) for p, t in Q if binnen(p[None])[0] and any(l.distance(shapely.Point(p)) < 2.5 for l in TL)]
NW = [e for e in W['edges'] if e['k'] <= 10]
NL = shapely.STRtree([shapely.LineString(np.array(e['p']).reshape(-1, 3)[:, :2]) for e in NW]) if NW else None
while Q:
    p, t = Q[0]
    j = [i for i in NL.query(shapely.Point(p), predicate='dwithin', distance=4)] if NL is not None else []
    if not j:
        Q.pop(0)
        continue
    i = min(j, key=lambda i: (NW[i]['k'], NL.geometries[i].distance(shapely.Point(p))))
    l = NL.geometries[i]
    s = l.project(shapely.Point(p))
    a, b = (np.array(l.interpolate(x).coords[0]) for x in (max(0, s - 3), min(l.length, s + 3)))
    u = (b - a) / max(hyp(b - a), .01)
    zelf = [q for q in Q if abs(np.dot(q[0] - p, [-u[1], u[0]])) < 6 and abs(np.dot(q[0] - p, u)) < 45]
    d = [float(np.dot(q[0] - p, u)) for q in zelf]
    m = p + u * (min(d) + max(d)) / 2
    ow.append([round(float(m[0]), 2), round(float(m[1]), 2), round(float(spoorz(m[None])[0]), 2), round(math.atan2(u[1], u[0]), 3), 3.6 if NW[i]['k'] <= 6 else 1.6, round((max(d) - min(d)) / 2 + 4, 1), int(t.get('crossing:barrier', 'no') != 'no')])
    Q = [q for q in Q if not any(q is z for z in zelf)]
W['overwegen'] = ow
pickle.dump(U, open(f'{D}/uit_objecten.pkl', 'wb'), 4)
print('lijnen', len(lijnen), 'treinsporen', len(treinen), 'overwegen', len(ow), 'haltes', len(W['haltes']))
