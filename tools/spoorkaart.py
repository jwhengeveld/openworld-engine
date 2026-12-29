"""De spoorkaart van Nederland: alle stations, het net ertussen, perrons, overwegen, bruggen en een gewone werkdag aan treinen, in één klein bestand.
Gebruik: python3 -I tools/spoorkaart.py <werkmap> <gtfs-nl.zip> [jjjjmmdd]   ->  game/data/spoor.json
De werkmap bewaart wat er is opgehaald (één keer, twee vragen aan Overpass), zodat opnieuw bouwen niets meer vraagt.
Bronnen: OpenStreetMap (ODbL) voor spoor, stations en perrons; de landelijke GTFS van OVapi (CC0, gtfs.ovapi.nl) voor de treinen.
Het bestand zelf valt daarom onder de ODbL; de bronvermelding staat in game/licenties.txt. Coördinaten zijn in Rijksdriehoek, halve meters."""
import collections
import csv
import heapq
import io
import json
import math
import os
import sys
import urllib.parse
import urllib.request
import zipfile

HIER = os.path.dirname(os.path.abspath(__file__))
OVERPASS = 'https://overpass-api.de/api/interpreter'
GEBIED = 'area["ISO3166-1"="NL"][admin_level=2]->.a;'
VRAGEN = {
    'spoor_osm.json': f'[out:json][timeout:240][maxsize:1073741824];{GEBIED}way(area.a)[railway=rail][service!~"^(yard|spur)$"];out body geom qt;node(area.a)[railway~"^(station|halt|level_crossing)$"];out body qt;',
    'perron_osm.json': f'[out:json][timeout:180];{GEBIED}(way(area.a)[railway=platform];rel(area.a)[railway=platform];);out body geom qt;',
}

# hier kan de trein alleen komen door onderweg te keren: { (van, naar): (code, naam) van de plek waar hij omdraait }
KEREN = {p: ('blauwkapel', 'Utrecht Blauwkapel') for p in (('uto', 'utm'), ('utm', 'uto'))}


def ophalen(map_):
    for naam, q in VRAGEN.items():
        p = f'{map_}/{naam}'
        if os.path.exists(p) and os.path.getsize(p) > 1e5:
            continue
        r = urllib.request.Request(OVERPASS, urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'spoorkaart-hulp/1.0'})
        with urllib.request.urlopen(r, timeout=300) as a, open(p, 'wb') as f:
            f.write(a.read())


# ---------- meetkunde
def rd(la, lo):
    """WGS84 naar Rijksdriehoek, dezelfde benadering als engine/maak/bronnen.js"""
    a, b = .36 * (la - 52.1551744), .36 * (lo - 5.38720621)
    return (155000 + 190094.945 * b - 11832.228 * a * b - 114.221 * a * a * b - 32.391 * b ** 3 - .705 * a - 2.34 * a ** 3 * b - .608 * a * b ** 3 - .008 * b * b + .148 * a * a * b ** 3,
            463000 + 309056.544 * a + 3638.893 * b * b + 73.077 * a * a - 157.984 * a * b * b + 59.788 * a ** 3 + .433 * b - 6.439 * a * a * b * b - .032 * a * b + .092 * b ** 4 - .054 * a * b ** 4)


def dun(P, tol):
    """Douglas-Peucker: zo weinig punten als kan, hooguit `tol` meter ernaast"""
    if len(P) < 3:
        return list(P)
    houd, S = {0, len(P) - 1}, [(0, len(P) - 1)]
    while S:
        a, b = S.pop()
        (x0, y0), (x1, y1) = P[a][:2], P[b][:2]
        dx, dy = x1 - x0, y1 - y0
        L = dx * dx + dy * dy
        m, k = 0, -1
        for i in range(a + 1, b):
            u = max(0, min(1, ((P[i][0] - x0) * dx + (P[i][1] - y0) * dy) / L)) if L else 0
            d = math.hypot(P[i][0] - x0 - u * dx, P[i][1] - y0 - u * dy)
            if d > m:
                m, k = d, i
        if m > tol:
            houd.add(k)
            S += [(a, k), (k, b)]
    return [P[i] for i in sorted(houd)]


def delta(P):
    """halve meters, elk punt ten opzichte van het vorige"""
    uit, x, y = [], 0, 0
    for p in P:
        a, b = round(p[0] * 2), round(p[1] * 2)
        uit += [a - x, b - y]
        x, y = a, b
    return uit


# ---------- de treinen van een gewone werkdag
def dienst(zip_, dag, map_):
    p = f'{map_}/dienst_{dag}.json'
    if os.path.exists(p):
        return json.load(open(p, encoding='utf-8'))
    Z = zipfile.ZipFile(zip_)
    lees = lambda n: csv.reader(io.TextIOWrapper(Z.open(n), 'utf-8-sig', newline=''))

    def rijen(n):
        r = lees(n)
        k = {v: i for i, v in enumerate(next(r))}
        return k, r
    k, r = rijen('routes.txt')
    ro = {q[k['route_id']]: q[k['route_short_name']] or q[k['route_long_name']] for q in r if q[k['route_type']] == '2'}
    k, r = rijen('calendar_dates.txt')
    sv = {q[k['service_id']] for q in r if q[k['date']] == dag and q[k['exception_type']] == '1'}
    k, r = rijen('trips.txt')
    tr = {q[k['trip_id']]: (ro[q[k['route_id']]], q[k['trip_headsign']]) for q in r if q[k['route_id']] in ro and q[k['service_id']] in sv}
    k, r = rijen('stops.txt')
    st = {q[k['stop_id']]: (q[k['zone_id']].split(':')[1] if q[k['zone_id']].startswith('IFF:') else '', q[k['stop_name']], float(q[k['stop_lat']]), float(q[k['stop_lon']]), q[k['platform_code']]) for q in r if q[k['stop_lat']]}
    k, r = rijen('stop_times.txt')
    T, S, A, D, N, U = (k[q] for q in ('trip_id', 'stop_id', 'arrival_time', 'departure_time', 'stop_sequence', 'pickup_type'))
    F = k['drop_off_type']
    m = lambda t: int(t[:2]) * 60 + int(t[3:5]) + int(t[6:8]) / 60
    R = collections.defaultdict(list)
    for q in r:
        if q[T] in tr and not (q[U] == '1' and q[F] == '1'):
            R[q[T]].append((int(q[N]), q[S], m(q[A]), m(q[D])))
    ST = {}
    uit = []
    for t, v in R.items():
        v.sort()
        h = []
        for _, s, a, d in v:
            c, n, la, lo, _p = st[s]
            if not c:
                continue
            ST.setdefault(c, (n, la, lo))
            h.append((c, a, d))
        if len(h) > 1:
            uit.append((tr[t][0], h))
    o = {'st': ST, 'ritten': uit}
    json.dump(o, open(p, 'w', encoding='utf-8'))
    return o


# ---------- het spoor als net van punten
class Net:
    def __init__(self, E):
        self.P, self.weg = {}, []
        for e in E:
            if e['type'] != 'way':
                continue
            for i, g in zip(e['nodes'], e['geometry']):
                if i not in self.P:
                    self.P[i] = rd(g['lat'], g['lon'])
            self.weg.append([list(e['nodes']), e['tags']])
        self.vak = collections.defaultdict(list)
        for w, (N, _) in enumerate(self.weg):
            for j in range(len(N) - 1):
                a, b = self.P[N[j]], self.P[N[j + 1]]
                for c in {(int((a[0] + (b[0] - a[0]) * u / 8) // 100), int((a[1] + (b[1] - a[1]) * u / 8) // 100)) for u in range(9)}:
                    self.vak[c].append((w, j, a, b))

    def bij(self, x, y, r):
        """alle stukjes spoor binnen r: (afstand, weg, plek in de weg, voetpunt, richting)"""
        for i in range(int((x - r) // 100), int((x + r) // 100) + 1):
            for j in range(int((y - r) // 100), int((y + r) // 100) + 1):
                for w, k, a, b in self.vak.get((i, j), ()):
                    dx, dy = b[0] - a[0], b[1] - a[1]
                    L = dx * dx + dy * dy
                    if not L:
                        continue
                    u = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L))
                    q = (a[0] + u * dx, a[1] + u * dy)
                    d = math.hypot(x - q[0], y - q[1])
                    if d <= r:
                        s = math.sqrt(L)
                        yield d, w, k, q, (dx / s, dy / s)

    def zetStation(self, code, x, y, r):
        """een punt dwars naast het station op elk spoor dat erlangs loopt"""
        best = {}
        for d, w, k, q, t in self.bij(x, y, r):
            if w not in best or d < best[w][0]:
                best[w] = (d, k, q, abs((x - q[0]) * t[0] + (y - q[1]) * t[1]))
        # een spoor dat vóór het station al ophoudt telt alleen als het niet anders kan: anders zou de lijn een stuk verspringen
        kort = min((v[3] for v in best.values()), default=0) + 20
        n = 0
        for w, (d, k, q, ver) in best.items():
            N = self.weg[w][0]
            if (q == self.P[N[0]] or q == self.P[N[-1]]) and len(best) > 1 and any(v is not best[w] and math.dist(v[2], q) < 1 and v[0] <= d for v in best.values()):
                continue
            self.extra.append((w, k, f'{code}|{n}', q))
            if ver < kort:
                self.goed.add(f'{code}|{n}')
            n += 1
        return n

    def bouw(self, S, r=150):
        self.extra, self.goed = [], set()
        for c, (n, x, y) in S.items():
            if not any(self.zetStation(c, x, y, a) for a in (r, 320)):
                print('station zonder spoor:', c, n)
        per = collections.defaultdict(list)
        for w, k, i, q in self.extra:
            self.P[i] = q
            per[w].append((k, i, q))
        for w, L in per.items():
            N = self.weg[w][0]
            for k, i, q in sorted(L, key=lambda a: (a[0], math.dist(self.P[N[a[0]]], a[2])), reverse=True):
                N.insert(k + 1, i)
        buur = collections.defaultdict(set)
        for N, _ in self.weg:
            for a, b in zip(N, N[1:]):
                buur[a].add(b)
                buur[b].add(a)
        knoop = {i for i, b in buur.items() if len(b) != 2 or isinstance(i, str)}
        self.stuk = []
        self.van = collections.defaultdict(list)
        for w, (N, t) in enumerate(self.weg):
            a = 0
            for j in range(1, len(N)):
                if N[j] in knoop or j == len(N) - 1:
                    self.voeg(N[a:j + 1], t)
                    a = j
        # wegen die in elkaars verlengde liggen hebben een gedeeld eindpunt: elk uiteinde telt gewoon als knoop

    def voeg(self, N, t):
        if len(N) < 2:
            return
        P = [self.P[i] for i in N]
        L = sum(math.dist(a, b) for a, b in zip(P, P[1:]))
        if L < .01:
            L = .01
        try:
            v = float(str(t.get('maxspeed', '80')).split(';')[0].split()[0])
        except ValueError:
            v = 80
        v = max(20, min(v, 200))
        s = t.get('service')
        f = 3 if s == 'crossover' else 5 if s else 1.6 if t.get('usage') in ('industrial', 'military', 'test', 'tourism') else 1
        m = len(P) // 2
        links, rechts = self.naast(P[m - 1], P[m])
        k = len(self.stuk)
        self.stuk.append((N, P, L, v, t, s))
        kost = L / v * f
        self.van[N[0]].append((k, 1, N[-1], kost * (1.35 if rechts > links else 1)))
        self.van[N[-1]].append((k, -1, N[0], kost * (1.35 if links > rechts else 1)))

    def naast(self, a, b):
        """hoeveel evenwijdige sporen liggen er links en rechts, tot 16 meter"""
        L = math.dist(a, b) or 1
        t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        x, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        W = set()
        for d, w, k, q, r in self.bij(x, y, 16):
            z = (q[0] - x) * -t[1] + (q[1] - y) * t[0]
            if d < 2.8 or abs(r[0] * t[0] + r[1] * t[1]) < .98 or abs(abs(z) - d) > .5 or self.weg[w][1].get('service'):
                continue
            W.add(round(z / 1.5))
        V = sorted(W)
        V = [v for i, v in enumerate(V) if not i or v - V[i - 1] > 1]
        return sum(v > 0 for v in V), sum(v < 0 for v in V)

    def route(self, A, B):
        """snelste weg van station A naar B zonder te keren: [(stuk, richting)]"""
        return self.zoek(self.goede(A), self.goede(B)) or self.zoek(self.st[A], self.st[B])

    def keerroute(self, A, B, code, lang=230):
        """als het zonder keren niet gaat: één keer keren op een lang genoeg stuk; `code` wordt de plek waar de trein omdraait"""
        L = self.zoek(self.goede(A), self.goede(B), lang)
        i = next((i for i in range(1, len(L or ())) if L[i][0] == L[i - 1][0]), None)
        if i is None:
            return None
        # niet helemaal tot het eind van dat stuk: zover voorbij de wissel dat de hele trein erachter past
        k, r = L[i]
        N, P, _, v, t, s = self.stuk[k]
        N, P = (N, P) if r < 0 else (N[::-1], P[::-1])
        n, d = 1, math.dist(P[0], P[1])
        while d < lang:
            d += math.dist(P[n], P[n + 1])
            n += 1
        knoop, m = f'{code}|0', len(self.stuk)
        self.stuk.append((N[:n] + [knoop], P[:n + 1], d, v, t, s))
        self.P[knoop] = P[n]
        self.goed.add(knoop)
        return L[:i - 1] + [(m, 1), (m, -1)] + L[i + 1:]

    def goede(self, s):
        return [i for i in self.st[s] if i in self.goed]

    def zoek(self, A, B, keer=0):
        """keer: op een stuk van minstens zoveel meter mag de trein omdraaien, dat telt als tien minuten extra"""
        H, best, uit = [], {}, {}
        self.kost = {}
        for i in A:
            for k, r, j, c in self.van[i]:
                heapq.heappush(H, (c, k, r, j))
                uit[k, r] = None
        einde = set(B)
        while H:
            c, k, r, j = heapq.heappop(H)
            if (k, r) in best:
                continue
            best[k, r] = c
            if j in einde:
                L = [(k, r)]
                while uit[L[-1]] is not None:
                    L.append(uit[L[-1]])
                return L[::-1]
            P = self.stuk[k][1]
            a, b = (P[-2], P[-1]) if r > 0 else (P[1], P[0])
            if keer and self.stuk[k][2] >= keer and (k, -r) not in best and c + 1000 < self.kost.get((k, -r), 9e9):
                self.kost[k, -r] = c + 1000
                uit[k, -r] = (k, r)
                heapq.heappush(H, (c + 1000, k, -r, self.stuk[k][0][0 if r > 0 else -1]))
            for k2, r2, j2, c2 in self.van[j]:
                if (k2, r2) in best or k2 == k:
                    continue
                Q = self.stuk[k2][1]
                p, q = (Q[0], Q[1]) if r2 > 0 else (Q[-1], Q[-2])
                l1, l2 = math.dist(a, b), math.dist(p, q)
                if l1 and l2 and ((b[0] - a[0]) * (q[0] - p[0]) + (b[1] - a[1]) * (q[1] - p[1])) / l1 / l2 < .8:
                    continue
                n = c + c2
                o = (k2, r2)
                if o not in uit or n < self.kost.get(o, 9e9):
                    self.kost[o] = n
                    uit[o] = (k, r)
                    heapq.heappush(H, (n, k2, r2, j2))
        return None


def bouw(map_, zip_, dag):
    ophalen(map_)
    D = dienst(zip_, dag, map_)
    E = json.load(open(f'{map_}/spoor_osm.json', encoding='utf-8'))['elements']
    print(len(D['ritten']), 'treinen op', dag)
    # stations: naam en plek uit OpenStreetMap, gekoppeld op de afkorting; anders de plek uit de dienstregeling
    O = {}
    for e in E:
        if e['type'] == 'node' and e['tags'].get('railway') in ('station', 'halt') and e['tags'].get('railway:ref'):
            c = e['tags']['railway:ref'].lower()
            if e['tags'].get('train') == 'yes' or c not in O:
                O[c] = (e['tags'].get('name', ''), *rd(e['lat'], e['lon']))
    S, tel = {}, collections.Counter()
    net = Net(E)
    for _, h in D['ritten']:
        for c, *_ in h:
            tel[c] += 1
    for c, (n, la, lo) in D['st'].items():
        x, y = rd(la, lo)
        if not any(True for _ in net.bij(x, y, 400)):
            continue   # over de grens
        o = O.get(c)
        S[c] = (n, *(o[1:] if o and math.hypot(o[1] - x, o[2] - y) < 600 else (x, y)))
    net.bouw(S)
    net.st = collections.defaultdict(list)
    for i in net.van:
        if isinstance(i, str):
            net.st[i.split('|')[0]].append(i)
    print(len(S), 'stations,', len(net.stuk), 'stukken spoor')
    # ---- elk paar opeenvolgende haltes over het spoor leggen, en in stukken van station tot station delen
    paren = collections.Counter()
    for _, h in D['ritten']:
        c = [q[0] for q in h if q[0] in S]
        for a, b in zip(c, c[1:]):
            if a != b:
                paren[a, b] += 1
    lijn, langs, mis = {}, {}, []
    afst = lambda q: math.dist(S[q[0]][1:], S[q[1]][1:])
    for a, b in sorted(paren, key=afst):
        R = net.route(a, b)
        L = sum(net.stuk[k][2] for k, _ in R or ())
        if (not R or L > afst((a, b)) * 2.5 + 3000) and (a, b) in KEREN:
            c, n = KEREN[a, b]
            if (b, a) in langs:   # terug over precies hetzelfde spoor
                langs[a, b] = langs[b, a][::-1]
                continue
            R = net.keerroute(a, b, c)
            if R:
                x, y = net.P[f'{c}|0']
                S[c] = (n, x, y)
                L = sum(net.stuk[k][2] for k, _ in R)
        if not R:
            mis.append((a, b, paren[a, b]))
            continue
        if L > afst((a, b)) * 2.5 + 3000:
            mis.append((a, b, paren[a, b], round(L), round(afst((a, b)))))
            continue
        rij, nu, via = [], [], [a]
        eind = [net.stuk[k][0][-1 if r > 0 else 0] for k, r in R]
        goed = {j.split('|')[0] for j in eind if j in net.goed}
        for q, ((k, r), j) in enumerate(zip(R, eind)):
            nu.append((k, r))
            c = j.split('|')[0] if isinstance(j, str) else None
            if c == b and q < len(R) - 1:
                continue
            if c and c not in via and (j in net.goed or c not in goed):
                via.append(j.split('|')[0])
                rij.append(nu)
                nu = []
        langs[a, b] = via
        for p, q, stukken in zip(via, via[1:], rij):
            if (q, p) not in lijn and (p, q) not in lijn:
                lijn[p, q] = stukken
    print('niet te leggen:', mis)
    # ---- schrijven
    over = {}
    for e in E:
        if e['type'] == 'node' and e['tags'].get('railway') == 'level_crossing':
            over[e['id']] = 1
    codes = sorted(S, key=lambda c: S[c][0])
    nr = {c: i for i, c in enumerate(codes)}
    uit_l, totaal, punten = [], 0, 0
    for (p, q), R in sorted(lijn.items(), key=lambda i: (nr[i[0][0]], nr[i[0][1]])):
        P, V, B, X, Z, s, kaal = [], [], [], [], [], 0., 0.
        for k, r in R:
            N, G, L, v, t, _ = net.stuk[k]
            N, G = (N, G) if r > 0 else (N[::-1], G[::-1])
            kaal += L if t.get('electrified') == 'no' else 0
            if not V or V[-1][1] != v:
                V.append([round(s), v])
            for soort, bron in ((1, t.get('bridge')), (2, t.get('tunnel') if t.get('tunnel') != 'building_passage' else None)):
                if bron and bron != 'no':
                    if B and B[-1][2] == soort and s - B[-1][1] < 6:
                        B[-1][1] = round(s + L)
                    else:
                        B.append([round(s), round(s + L), soort])
            for i, g in zip(N, G):
                if P and math.dist(g, P[-1]) < .05:
                    continue
                s += math.dist(P[-1], g) if P else 0
                P.append(g)
                if i in over and (not X or s - X[-1] > 8):
                    X.append(round(s))
        # hoeveel sporen er naast liggen, elke 120 meter bekeken
        w, j = 0., 0
        cum = [0.]
        for a, b in zip(P, P[1:]):
            cum.append(cum[-1] + math.dist(a, b))
        w = 60.
        while w < cum[-1]:
            while cum[j + 1] < w:
                j += 1
            n = list(net.naast(P[j], P[j + 1]))
            if not Z or Z[-1][1:] != n:
                Z.append([round(w - 60), *n])
            w += 120
        # een enkel afwijkend meetpunt telt niet
        Z = [z for i, z in enumerate(Z) if i in (0, len(Z) - 1) or not (Z[i + 1][0] - z[0] <= 120 and Z[i - 1][1:] == Z[i + 1][1:])]
        Z = [z for i, z in enumerate(Z) if not i or z[1:] != Z[i - 1][1:]]
        G = dun(P, 1.)
        totaal += s
        punten += len(G)
        uit_l.append({'a': nr[p], 'b': nr[q], 'l': round(s), 'p': delta(G), 'v': V, **({'k': B} if B else {}), **({'o': X} if X else {}), **({'d': 1} if kaal > s / 2 else {}), 'n': Z})
    # perrons en sporen op het station zelf
    PE = [e for e in json.load(open(f'{map_}/perron_osm.json', encoding='utf-8'))['elements']]
    perron = collections.defaultdict(list)
    for e in PE:
        t = e['tags']
        if t.get('train') == 'no' or (t.get('subway') == 'yes' or t.get('tram') == 'yes' or t.get('light_rail') == 'yes') and t.get('train') != 'yes':
            continue
        G = [e['geometry']] if e['type'] == 'way' else [m['geometry'] for m in e['members'] if m.get('geometry') and m.get('role') != 'inner'][:1]
        for g in G:
            P = [rd(a['lat'], a['lon']) for a in g if a]
            if len(P) < 2:
                continue
            c = (sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P))
            b = min(((math.dist(c, S[s][1:]), s) for s in S))
            if b[0] > 450 or not any(True for _ in net.bij(*c, 25)):
                continue
            vlak = P[0] == P[-1] and len(P) > 3
            perron[b[1]].append(((t.get('ref') or t.get('local_ref') or '')[:9], vlak, dun(P[:-1] if vlak else P, .6)))
    uit_s = []
    for c in codes:
        n, x, y = S[c]
        sp = []
        for N, G, L, v, t, s in net.stuk:
            if abs(G[0][0] - x) > 900 and abs(G[-1][0] - x) > 900:
                continue
            K, R = [], []
            for a, b in zip(G, G[1:]):
                m = max(1, int(math.dist(a, b) // 40))
                K += [(a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m) for i in range(m)]
            K.append(G[-1])
            for p in K + [None]:
                if p and math.hypot(p[0] - x, p[1] - y) < 420:
                    R.append(p)
                else:
                    if len(R) > 1:
                        sp.append(delta(dun(R, .5)))
                    R = []
        uit_s.append({'c': c, 'n': n, 'x': round(x), 'y': round(y), 't': tel[c], 'p': [[r, int(v), delta(g)] for r, v, g in perron[c]], 's': sp, **({'k': 1} if c in {v[0] for v in KEREN.values()} else {})})
    # ---- dienstregeling: zelfde soort en zelfde haltes samen, met alle vertrektijden van die dag
    L = collections.defaultdict(list)
    for soort, h in D['ritten']:
        h = [q for q in h if q[0] in S]
        if len(h) < 2 or any((a[0], b[0]) not in langs for a, b in zip(h, h[1:]) if a[0] != b[0]):
            continue
        L[soort, tuple(nr[q[0]] for q in h)].append(h)
    uit_d = []
    for (soort, H), R in sorted(L.items(), key=lambda i: -len(i[1])):
        R.sort(key=lambda h: h[0][2])
        med = lambda v: sorted(v)[len(v) // 2]
        T = [round(med([h[i][k] - h[0][2] for h in R])) for i in range(len(H)) for k in (1, 2)]
        st = [round(h[0][2]) for h in R]
        uit_d.append([soort, list(H), T[1:-1], [b - a for a, b in zip([0] + st, st)]])
    over_ = {}
    for (a, b), via in langs.items():
        if len(via) > 2:
            over_[f'{nr[a]},{nr[b]}'] = [nr[c] for c in via[1:-1]]
    o = {'bron': 'Spoor, stations en perrons: © OpenStreetMap-bijdragers, ODbL. Dienstregeling: OVapi, CC0.', 'dag': dag, 'stations': uit_s, 'lijnen': uit_l, 'via': over_, 'dienst': uit_d}
    p = os.path.join(HIER, '..', 'game', 'data', 'spoor.json')
    b = json.dumps(o, ensure_ascii=False, separators=(',', ':')).encode()
    open(p, 'wb').write(b)
    import gzip
    print(f'{len(uit_s)} stations, {len(uit_l)} lijnstukken, {totaal / 1000:.0f} km, {punten} punten, {len(uit_d)} diensten, {sum(len(d[3]) for d in uit_d)} ritten; {len(b) / 1024:.0f} KB, samengeperst {len(gzip.compress(b, 9)) / 1024:.0f} KB')
    for k, v in o.items():
        print('  ', k, round(len(gzip.compress(json.dumps(v, separators=(",", ":")).encode())) / 1024), 'KB')


if __name__ == '__main__':
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    bouw(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else '20270112')
