"""Openbaar vervoer ophalen voor het venster van een stad: spoorlijnen, perrons, overwegen en bushaltes uit OpenStreetMap
(Overpass, ODbL) en de landelijke dienstregeling van tram, bus en trein (GTFS van OVapi, vrij te gebruiken).
Gebruik: STAD=<id> python3 tools/bronnen/ov_ophalen.py   ->  <brongegevens>/ov_osm.json en <brongegevens>/ov_gtfs.pkl
De dienstregeling is een bestand van 230 MB voor heel Nederland; het staat naast de map met brongegevens, zodat elke stad hetzelfde bestand gebruikt."""
import collections
import io
import json
import os
import pickle
import sys
import time
import zipfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import requests
from stad import DATA as D, J, WSEN
from bronnen.ophalen import SESSIE, Bronfout, bewaar, haal, stop

GTFS = 'https://gtfs.ovapi.nl/nl/gtfs-nl.zip'
ZIP = os.environ.get('NG_GTFS') or os.path.join(os.path.dirname(os.path.abspath(D)), 'gtfs-nl.zip')
OVERPASS = ('https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter')
RAND = .004   # graden rond het venster: een halve kilometer extra, voor routes die langs de rand lopen


def osm():
    """Een vraag voor alles: de routes over het spoor met hun wegen in volgorde, haltes, perrons, los spoor, overwegen en bushaltes."""
    pad = f'{D}/ov_osm.json'
    if os.path.exists(pad):
        return json.load(open(pad, encoding='utf-8'))
    w, s, e, n = WSEN
    b = f'({s - RAND:.5f},{w - RAND:.5f},{n + RAND:.5f},{e + RAND:.5f})'
    vraag = f'''[out:json][timeout:90];
rel["type"="route"]["route"~"^(tram|light_rail|subway|train)$"]{b}->.r;
.r out body geom{b};
node(r.r){b};out;
(way(r.r:"platform"){b};way(r.r:"platform_entry_only"){b};way(r.r:"platform_exit_only"){b};);out tags;
way["railway"~"^(rail|light_rail|tram|subway)$"]{b};out body geom{b};
node["railway"~"^(level_crossing|tram_level_crossing)$"]{b};out;
node["highway"="bus_stop"]{b};out;'''
    for k, url in enumerate(OVERPASS):
        try:
            r = haal(url, 'OpenStreetMap (Overpass)', params={'data': vraag}, soort='application/json', keer=3, timeout=120).json()
            if r.get('remark') and not r['elements']:
                raise Bronfout('OpenStreetMap (Overpass): ' + r['remark'])
            break
        except Bronfout:
            if k == len(OVERPASS) - 1:
                raise
    bewaar(pad, json.dumps(r, separators=(',', ':'), ensure_ascii=False).encode())
    return r


def zip_halen(dagen=30):
    """De landelijke dienstregeling, eenmaal voor alle steden. Een afgebroken ronde gaat verder waar hij bleef."""
    if os.path.exists(ZIP) and time.time() - os.path.getmtime(ZIP) < dagen * 86400:
        return ZIP
    deel, waarom = ZIP + '.deel', ''
    if os.path.exists(deel) and time.time() - os.path.getmtime(deel) > 86400:
        os.remove(deel)   # van een andere dag: het bestand bij de bron is dan al vernieuwd
    for k in range(6):
        al = os.path.getsize(deel) if os.path.exists(deel) else 0
        try:
            with SESSIE.get(GTFS, headers={'Range': f'bytes={al}-'} if al else {}, stream=True, timeout=60) as r:
                if r.status_code != 416:
                    r.raise_for_status()
                    with open(deel, 'ab' if r.status_code == 206 else 'wb') as f:
                        for stuk in r.iter_content(1 << 20):
                            f.write(stuk)
            if zipfile.is_zipfile(deel):
                os.replace(deel, ZIP)
                print('dienstregeling opgehaald', os.path.getsize(ZIP) // 1000000, 'MB', flush=True)
                return ZIP
            waarom = 'het bestand is niet compleet'
        except (requests.RequestException, OSError) as e:
            waarom = f'{type(e).__name__}: geen verbinding of te traag'
        time.sleep(2 ** k)
    if os.path.exists(ZIP):
        return ZIP   # liever de vorige dan geen
    raise Bronfout(f'De dienstregeling van OVapi is niet binnengekomen.\n  adres: {GTFS}\n  reden: {waarom}')


def csvrij(l):
    """eenvoudige csv met aanhalingstekens"""
    if '"' not in l:
        return l.rstrip('\r\n').split(',')
    import csv
    return next(csv.reader([l]))


def uittreksel(pad):
    """Alles uit de landelijke GTFS dat door het gebied komt: vormen, ritten met tijden, lijnen, vervoerders, haltes en dagen."""
    import numpy as np
    from common import WGS, CX, CY, SPEEL, binnen
    Z = zipfile.ZipFile(pad)
    RUIM = SPEEL.buffer(450)
    plat, plon = J.get('plek', [52.03, 5.08])
    w, s, e, n = WSEN
    lo0, lo1, la0, la1 = min(plon - .14, w - .02), max(plon + .14, e + .02), min(plat - .09, s - .02), max(plat + .09, n + .02)

    def rijen(naam):
        f = io.TextIOWrapper(Z.open(naam), 'utf8')
        return {a: i for i, a in enumerate(f.readline().rstrip('\r\n').split(','))}, f

    # 1. routevormen die door het gebied lopen
    k, f = rijen('shapes.txt')
    a, b, c, d, q_ = (k[q] for q in ('shape_id', 'shape_pt_lat', 'shape_pt_lon', 'shape_dist_traveled', 'shape_pt_sequence'))
    V = collections.defaultdict(list)
    for l in f:
        r = l.split(',')
        la, lo = float(r[b]), float(r[c])
        if la0 < la < la1 and lo0 < lo < lo1:
            V[r[a]].append((int(r[q_]), la, lo, float(r[d])))
    S, grof = {}, set()
    for q, v in V.items():
        v.sort()
        v = np.array(v)
        x, y = WGS.transform(v[:, 2], v[:, 1])
        p = np.stack([x - CX, y - CY], 1)
        i = np.nonzero(binnen(p, 0, RUIM))[0]
        if len(i) and binnen(p[i], 0, SPEEL).any():
            i0, i1 = max(0, i[0] - 1), min(len(p), i[-1] + 2)
            S[q] = (p[i0:i1], v[i0:i1, 3])
        elif len(p) > 1 and len(p) < 400:   # een grof getekende vorm (trein) kan het gebied kruisen zonder er een punt te hebben
            import shapely
            if SPEEL.intersects(shapely.LineString(p)):
                S[q] = (p, v[:, 3])
                grof.add(q)
    print('routevormen', len(S), flush=True)
    # 2. ritten, lijnen, haltes, dagen
    k, f = rijen('trips.txt')
    T = {}
    for l in f:
        r = csvrij(l)
        if r[k['shape_id']] in S:
            T[r[k['trip_id']]] = (r[k['route_id']], r[k['service_id']], r[k['realtime_trip_id']], r[k['trip_headsign']], r[k['shape_id']])
    k, f = rijen('routes.txt')
    L = {}
    for l in f:
        r = csvrij(l)
        L[r[0]] = (r[k['agency_id']], r[k['route_short_name']], r[k['route_long_name']], int(r[k['route_type']]), r[k['route_color']], r[k['route_text_color']])
    T = {q: t for q, t in T.items() if t[4] not in grof or L[t[0]][3] in (1, 2) or 100 <= L[t[0]][3] < 200}
    k, f = rijen('agency.txt')
    AG = {r[0]: r[1] for r in map(csvrij, f)}
    k, f = rijen('stops.txt')
    H = {}
    for l in f:
        r = csvrij(l)
        if r[k['stop_lat']]:
            H[r[0]] = (r[k['stop_name']], float(r[k['stop_lat']]), float(r[k['stop_lon']]), r[k['platform_code']], r[k['stop_ifopt']] if 'stop_ifopt' in k else '')
    k, f = rijen('calendar_dates.txt')
    diensten = {t[1] for t in T.values()}
    DG = collections.defaultdict(set)
    for l in f:
        r = l.rstrip().split(',')
        if r[0] in diensten and r[2] == '1':
            DG[r[0]].add(r[1])
    # 3. tijden per rit
    sec = lambda s: int(s[-8:-6]) * 3600 + int(s[-5:-3]) * 60 + int(s[-2:])
    k, f = rijen('stop_times.txt')
    a, b, c, d, e, g = (k[q] for q in ('trip_id', 'stop_id', 'arrival_time', 'departure_time', 'shape_dist_traveled', 'stop_sequence'))
    R = collections.defaultdict(list)
    for l in f:
        q = l[:l.find(',')]
        if q in T:
            r = csvrij(l)
            R[q].append((int(r[g]), r[b], sec(r[c]), sec(r[d]), float(r[e] or 0)))
    gebruikt = {w[1] for v in R.values() for w in v}
    print('ritten', len(T), 'met tijden', len(R), flush=True)
    return dict(S=S, T=T, L={q: L[q] for q in {t[0] for t in T.values()}}, AG=AG, H={q: H[q] for q in gebruikt if q in H}, DG=dict(DG), R=dict(R))


def gtfs():
    """Het deel van de dienstregeling van deze stad; daarna is het landelijke bestand niet meer nodig."""
    pad = f'{D}/ov_gtfs.pkl'
    if os.path.exists(pad):
        return pickle.load(open(pad, 'rb'))
    u = uittreksel(zip_halen())
    bewaar(pad, pickle.dumps(u, 4))
    return u


if __name__ == '__main__':
    try:
        e = osm()['elements']
        t = collections.Counter((x['tags'].get('route') if x['type'] == 'relation' else 'overweg' if 'crossing' in (x.get('tags') or {}).get('railway', '') else 'bushalte' if (x.get('tags') or {}).get('highway') == 'bus_stop' else 'spoor en haltes') for x in e)
        print('OpenStreetMap', dict(t), flush=True)
        gtfs()
    except Bronfout as f:
        stop(f)
