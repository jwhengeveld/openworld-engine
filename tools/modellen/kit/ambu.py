"""Ambulance: van de gewone bestelbus (game/data/w_sprinter.bin) naar game/data/w_ambu.bin.

De bus wordt een lange uitvoering met hoog dak (6,9 x 2,8 m), het merkteken gaat eraf en de lading eruit. Daarna komen erop en
erin: dakkappen met zwaailichten, flitsers, markeringslampen, een opstap, een zorgruimte met brancard, en achterdeuren die open
kunnen. De kleurstelling zit niet in het model maar in game/engine/leven/ambulak.js. Draaien vanuit deze map: python3 ambu.py
(nodig: numpy, node, en meshoptimizer in ../npm).

Klasse 9 = lichten van de hulpdienst; de functie zegt wanneer ze branden: 1-8 blauw (de plek in het knipperpatroon),
12 markering, 13 lamp binnen, 14 werklicht bij de deuren, 15 derde remlicht. Delen: 1-4 wielen, 22/23 achterdeur links/rechts,
24 brancard (weg als hij buiten staat).
"""
import gzip, json, os, struct, sys, types
import numpy as np

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
try:
    import embreex  # noqa: F401  (kit gebruikt het voor zichtbaarheid; hier niet nodig)
except ImportError:
    for n in ('embreex', 'embreex.rtcore_scene', 'embreex.mesh_construction'):
        sys.modules[n] = types.ModuleType(n)
    sys.modules['embreex'].rtcore_scene = sys.modules['embreex.rtcore_scene']
    sys.modules['embreex.mesh_construction'].TriangleMesh = None
import kit

GAME = os.environ.get('UIT', HIER + '/../../../game')
SCHUIF = 0.48  # daarna ligt het midden van de wagen weer op nul


# ---------------------------------------------------------------- lezen
def dec(u, o, n, k, bits):
    w = bits // 8
    A = np.zeros((n, k), np.int64)
    for c in range(k):
        p = o + c * n * w
        z = u[p : p + n].astype(np.int64)
        if w == 2:
            z |= u[p + n : p + 2 * n].astype(np.int64) << 8
        A[:, c] = np.cumsum((z >> 1) ^ -(z & 1)) & ((1 << bits) - 1)
    return A


def lees(f):
    """een NGM-bestand: kop en per naam (P, N, UV, C, K, T)"""
    b = gzip.decompress(open(f, 'rb').read())
    u = np.frombuffer(b, np.uint8)
    jl = struct.unpack('<I', b[4:8])[0]
    h = json.loads(b[8 : 8 + jl])
    D = 8 + jl
    R = {}
    for q in h['m']:
        n, m = q['v'], q['i']
        P = np.array(q['lo']) + dec(u, D + q['p'], n, 3, 16) * q['s'] / 65535
        a = D + q['ix'][0]
        c = sum(u[a + j * m : a + (j + 1) * m].astype(np.int64) << (8 * j) for j in range(q['ix'][1]))
        T = np.zeros(m, np.int64)
        hi = 0
        for i in range(m):
            T[i] = hi - c[i]
            hi += c[i] == 0
        A = {k: dec(u, D + o, n, kk, bi) for k, (o, kk, bi) in q['a'].items()}
        N = ((A['n'] + 128) % 256 - 128) / 127.0
        R[q['n']] = dict(P=P, N=N, U=A['u'], C=A['c'], K=A['k'], T=T.reshape(-1, 3))
    return h, R


def stukken(P, T):
    """nummer van het samenhangende stuk, per driehoek"""
    key = np.unique(np.round(P * 2000).astype(int), axis=0, return_inverse=True)[1].ravel()
    t = key[T]
    L = np.arange(key.max() + 1)
    while True:
        O = L.copy()
        m = L[t].min(1)
        for j in range(3):
            np.minimum.at(L, t[:, j], m)
        L = L[L]
        if (O == L).all():
            return L[t[:, 0]]


# ---------------------------------------------------------------- de bus oprekken
XS, XD = [-9, -2.6, -2.25, -1.32, -0.98, 9], [-9 - 0.96, -2.6 - 0.96, -2.25 - 0.66, -1.32 - 0.66, -0.98, 9]
YS, YD = [-1, 2.13, 2.5, 9], [-1, 2.13, 2.74, 9.24]


def rek(m):
    """langere wielbasis en achterkant, hoger dak; de wielen blijven rond"""
    P, N, d = m['P'], m['N'], m['K'][:, 1]
    los = (d >= 1) & (d <= 8)
    x, y = P[:, 0].copy(), P[:, 1].copy()
    e = 1e-3
    sx = (np.interp(x + e, XS, XD) - np.interp(x - e, XS, XD)) / (2 * e)
    sy = (np.interp(y + e, YS, YD) - np.interp(y - e, YS, YD)) / (2 * e)
    P[:, 0] = np.where(los, x - np.where(x < 0, 0.66, 0), np.interp(x, XS, XD)) + SCHUIF
    P[:, 1] = np.where(los, y, np.interp(y, YS, YD))
    N[~los, 0] /= sx[~los]
    N[~los, 1] /= sy[~los]
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)


class Straal:
    """waar raakt een rechte lijn de bus?"""

    def __init__(s, P, T):
        s.a = P[T[:, 0]]
        s.u = P[T[:, 1]] - s.a
        s.v = P[T[:, 2]] - s.a

    def __call__(s, o, d):
        o, d = np.array(o, float), np.array(d, float)
        h = np.cross(d, s.v)
        det = (s.u * h).sum(1)
        ok = np.abs(det) > 1e-12
        f = np.where(ok, 1 / np.where(ok, det, 1), 0)
        q = o - s.a
        a = f * (q * h).sum(1)
        r = np.cross(q, s.u)
        b = f * (r @ d)
        t = f * (s.v * r).sum(1)
        z = ok & (a >= -1e-6) & (b >= -1e-6) & (a + b <= 1 + 1e-6) & (t > 0)
        return float(t[z].min()) if z.any() else None

    def dak(s, x, z):
        t = s([x, 5, z], [0, -1, 0])
        return 5 - t if t else None

    def zij(s, x, y, k):
        t = s([x, y, k * 5], [0, 0, -k])
        return k * (5 - t) if t else None

    def voor(s, y, z):
        t = s([9, y, z], [-1, 0, 0])
        return 9 - t if t else None

    def achter(s, y, z):
        t = s([-9, y, z], [1, 0, 0])
        return t - 9 if t else None


# ---------------------------------------------------------------- nieuwe onderdelen
class Bouw:
    """verzamelt vormen met kleur, klasse, functie, deel en de detailniveaus waarin ze meedoen"""

    def __init__(s):
        s.L = []
        s.st = dict(k=0, fn=0, col=(0.5, 0.5, 0.5), ruw=0.5, met=0.0, ao=0.95, deel=0, lod='0')

    def stel(s, **k):
        s.st.update(k)
        return s

    def zet(s, P, T, hoek=38, **k):
        """driehoeken toevoegen; zachte overgang onder de opgegeven hoek"""
        q = {**s.st, **k}
        P, T = np.asarray(P, float), np.asarray(T, int)
        n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        a = np.linalg.norm(n, axis=1)
        ok = a > 1e-10
        T, n, a = T[ok], n[ok], a[ok]
        u = n / a[:, None]
        key = np.unique(np.round(P * 1e4).astype(int), axis=0, return_inverse=True)[1].ravel()
        c = key[T].ravel()
        fi = np.repeat(np.arange(len(T)), 3)
        o = np.argsort(c, kind='stable')
        N = np.zeros((len(c), 3))
        for g in np.split(o, np.flatnonzero(np.diff(c[o])) + 1):
            f = fi[g]
            w = (u[f] @ u[f].T > np.cos(np.radians(hoek))) * a[f][None, :]
            N[g] = w @ u[f]
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        s.L.append((P[T].reshape(-1, 3), N, q))
        return s

    def doos(s, c, d, r=0.0, **k):
        """blok met midden c en maten d; r = schuine rand"""
        c, h = np.array(c, float), np.array(d, float) / 2
        if r <= 0:
            V = c + h * np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)])
            F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
            return s.zet(V, [t for f in F for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))], 1, **k)
        r = min(r, *(h * 0.95))
        V, ix = [], {}
        for g in np.ndindex(2, 2, 2):
            t = np.array(g) * 2 - 1
            for a in range(3):
                e = h - r
                e[a] = h[a]
                ix[g, a] = len(V)
                V.append(c + t * e)
        F = []
        for a in range(3):
            b, d_ = (a + 1) % 3, (a + 2) % 3
            for w in (0, 1):
                p = []
                for x, y in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    g = [0, 0, 0]
                    g[a], g[b], g[d_] = w, x, y
                    p.append(ix[tuple(g), a])
                F.append(p if w else p[::-1])
            for x in (0, 1):
                for y in (0, 1):
                    g, i = [0, 0, 0], [0, 0, 0]
                    g[b], g[d_] = x, y
                    i[a], i[b], i[d_] = 1, x, y
                    p = [ix[tuple(g), b], ix[tuple(i), b], ix[tuple(i), d_], ix[tuple(g), d_]]
                    F.append(p if x != y else p[::-1])
        T = [t for f in F for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]
        for g in np.ndindex(2, 2, 2):
            p = [ix[g, 0], ix[g, 1], ix[g, 2]]
            T.append(p if sum(g) % 2 else p[::-1])
        return s.zet(V, T, 50, **k)

    def buis(s, a, b, r, n=10, r2=None, **k):
        a, b = np.array(a, float), np.array(b, float)
        d = (b - a) / np.linalg.norm(b - a)
        x = np.cross(d, [0, 1, 0] if abs(d[1]) < 0.9 else [1, 0, 0])
        x /= np.linalg.norm(x)
        y = np.cross(d, x)
        w = np.arange(n) * 2 * np.pi / n
        ring = np.outer(np.cos(w), x) + np.outer(np.sin(w), y)
        V = np.r_[a + ring * r, b + ring * (r if r2 is None else r2), [a], [b]]
        T = []
        for i in range(n):
            j = (i + 1) % n
            T += [(i, j, n + j), (i, n + j, n + i), (2 * n, j, i), (2 * n + 1, n + i, n + j)]
        return s.zet(V, T, 40, **k)

    def naad(s, R, dicht=True, **k):
        """huid over gelijke doorsneden (lijst van gesloten lijnen); dicht = kopvlakken erbij"""
        n = len(R[0])
        V = np.concatenate([np.asarray(r, float) for r in R])
        T = []
        for i in range(len(R) - 1):
            for j in range(n):
                a, b, c, d = i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j
                T += [(a, b, c), (a, c, d)]
        if dicht:
            m = (len(R) - 1) * n
            for j in range(1, n - 1):
                T += [(0, j + 1, j), (m, m + j, m + j + 1)]
        T = np.array(T)
        # naar buiten laten wijzen
        c = V.mean(0)
        nn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        if ((V[T].mean(1) - c) * nn).sum() < 0:
            T = T[:, ::-1]
        return s.zet(V, T, k.pop('hoek', 40), **k)

    def vlak(s, p, naar, **k):
        """vierhoek die naar het punt `naar` kijkt"""
        p = np.array(p, float)
        n = np.cross(p[1] - p[0], p[2] - p[0])
        T = [(0, 1, 2), (0, 2, 3)] if n @ (np.array(naar, float) - p.mean(0)) > 0 else [(0, 2, 1), (0, 3, 2)]
        return s.zet(p, T, 1, **k)

    def uit(s, lod):
        P, N, C, K = [], [], [], []
        for p, n, q in s.L:
            if lod not in q['lod']:
                continue
            P.append(p)
            N.append(n)
            c = np.round(255 * np.r_[np.sqrt(np.clip(q['col'], 0, 1)), q['ruw']]).astype(int)
            C.append(np.tile(c, (len(p), 1)))
            K.append(np.tile([q['k'] * 16 + q['fn'], q['deel'], round(q['met'] * 255), round(q['ao'] * 255)], (len(p), 1)))
        P, N, C, K = map(np.concatenate, (P, N, C, K))
        return dict(P=P, N=N, U=np.zeros((len(P), 2), int), C=C, K=K, T=np.arange(len(P)).reshape(-1, 3))


BLAUW = dict(k=9, col=(0.02, 0.10, 0.62), ruw=0.12, met=0)
ZWART = dict(k=0, col=(0.016, 0.017, 0.019), ruw=0.55, met=0)
GRIJS = dict(k=0, col=(0.42, 0.44, 0.46), ruw=0.4, met=0)
STAAL = dict(k=0, col=(0.62, 0.64, 0.66), ruw=0.28, met=1)
LAK = dict(k=2, col=(0.8, 0.8, 0.8), ruw=0.3, met=0)
WIT = dict(k=0, col=(0.74, 0.76, 0.77), ruw=0.45, met=0)
LAMP = dict(k=9, fn=14, col=(0.80, 0.83, 0.86), ruw=0.15, met=0)
MARK = dict(k=9, fn=12, col=(0.75, 0.24, 0.01), ruw=0.2, met=0)


def buiten(b, S):
    """kappen, zwaailichten, flitsers en opstap"""
    # voorste dakkap: loopt vloeiend op vanaf het dak, met een steile voorkant waar de lampen in zitten
    zs = [-0.76, -0.70, -0.45, -0.2, 0, 0.2, 0.45, 0.70, 0.76]

    def kap(z, k):
        f = 1.52 - 0.20 * abs(z) ** 2.2
        y = 2.915 - 0.05 * abs(z) ** 2 - (0.10 if k else 0)
        vx = [f + 0.012, f - 0.03, f - 0.12, f - 0.45, f - 0.80]
        top = [y - 0.05, y - 0.012, y, y - 0.035, 2.812]
        onder = [(x, (S.dak(x, z * 0.96) or 2.6) - 0.03) for x in (f - 0.80, f - 0.45, f - 0.12, f + 0.012)]
        return [(x, h, z) for x, h in zip(vx, top)] + [(x, h, z) for x, h in onder]

    b.naad([kap(z, i in (0, len(zs) - 1)) for i, z in enumerate(zs)], **LAK, lod='01', hoek=35)
    b.doos((1.12, 2.86, 0), (0.75, 0.12, 1.35), **LAK, lod='2')
    for k in (-1, 1):
        for j, (z, br) in enumerate(((0.585, 0.21), (0.35, 0.21))):
            f = 1.52 - 0.20 * z**2.2
            b.doos((f - 0.02, 2.795, k * z), (0.10, 0.115, br), 0.022, **BLAUW, fn=1 + j + (4 if k > 0 else 0), lod='01')
            b.doos((f - 0.028, 2.795, k * z), (0.10, 0.135, br + 0.02), 0.01, **ZWART)
        b.doos((1.47, 2.80, k * 0.47), (0.08, 0.11, 0.42), **BLAUW, fn=1 + (4 if k > 0 else 0), lod='2')
    # achterste dakkap boven de deuren
    def kapA(z, k):
        r = -3.17 + 0.10 * abs(z) ** 2.2
        y = 2.925 - 0.05 * abs(z) ** 2 - (0.09 if k else 0)
        return [(r, 2.74, z), (r - 0.008, 2.80, z), (r, y - 0.03, z), (r + 0.05, y, z), (r + 0.28, y - 0.02, z), (r + 0.62, 2.81, z), (r + 0.62, 2.74, z)]

    b.naad([kapA(z, i in (0, len(zs) - 1)) for i, z in enumerate(zs)], **LAK, lod='01', hoek=35)
    b.doos((-2.95, 2.86, 0), (0.42, 0.12, 1.35), **LAK, lod='2')
    for k in (-1, 1):
        r = -3.17 + 0.10 * 0.52**2.2
        b.doos((r + 0.02, 2.835, k * 0.52), (0.10, 0.10, 0.26), 0.022, **BLAUW, fn=3 + (4 if k > 0 else 0), lod='012')
        b.doos((r + 0.03, 2.835, k * 0.52), (0.10, 0.12, 0.28), 0.01, **ZWART)
        b.doos((r + 0.02, 2.835, k * 0.27), (0.07, 0.07, 0.14), 0.015, **LAMP, lod='01')
    b.doos((-3.165, 2.845, 0), (0.05, 0.035, 0.30), 0.01, k=9, fn=15, col=(0.30, 0.006, 0.005), ruw=0.15, met=0, lod='01')
    # dakluik, ventilator en antennes
    y = S.dak(-0.9, 0)
    b.doos((-0.9, y + 0.045, 0), (0.72, 0.10, 0.72), 0.04, **WIT, lod='01')
    b.doos((-2.0, S.dak(-2.0, 0) + 0.03, 0.1), (0.42, 0.07, 0.42), 0.03, **ZWART)
    for x, z in ((0.25, -0.3), (0.25, 0.32), (-1.6, -0.35)):
        y = S.dak(x, z)
        b.buis((x, y - 0.01, z), (x, y + 0.03, z), 0.03, 8, 0.018, **ZWART)
        b.buis((x, y + 0.02, z), (x - 0.10, y + 0.36, z), 0.006, 5, 0.003, **ZWART)
    for k in (-1, 1):
        # hoog op de zijkant: flitser en omgevingslicht
        for x, f in ((-2.55, 4), (0.55, 2)):
            z = S.zij(x, 2.60, k)
            b.doos((x, 2.60, z), (0.20, 0.055, 0.045), 0.014, **BLAUW, fn=f + (4 if k > 0 else 0), lod='01')
            b.doos((x, 2.60, z - k * 0.006), (0.225, 0.08, 0.04), 0.01, **ZWART)
            z = S.zij(x - 0.26, 2.60, k)
            b.doos((x - 0.26, 2.60, z), (0.16, 0.06, 0.045), 0.012, **LAMP)
        # flitsers: grille, voorscherm en spiegel
        b.doos((S.voor(0.80, k * 0.30) + 0.005, 0.80, k * 0.30), (0.05, 0.05, 0.17), 0.012, **BLAUW, fn=2 + (4 if k > 0 else 0), lod='01')
        z = S.zij(2.93, 0.86, k)
        b.doos((2.93, 0.86, z), (0.15, 0.045, 0.035), 0.012, **BLAUW, fn=1 + (4 if k > 0 else 0), lod='01')
        x = S.voor(1.60, k * 1.05)
        b.doos((x, 1.60, k * 1.05), (0.03, 0.035, 0.11), 0.01, **BLAUW, fn=1 + (4 if k > 0 else 0), lod='0')
        # oranje markering langs de onderrand
        for x in (-2.95, -0.75, 0.35):
            z = S.zij(x, 0.50, k)
            if z:
                b.doos((x, 0.50, z + k * 0.004), (0.10, 0.032, 0.02), 0.006, **MARK, lod='01')
    # opstap met geel-zwarte rand
    b.doos((-3.50, 0.37, 0), (0.24, 0.045, 1.50), 0.015, **ZWART, lod='01')
    for i in range(10):
        b.doos((-3.622, 0.37, -0.675 + i * 0.15), (0.008, 0.04, 0.15), k=0, col=(0.80, 0.52, 0.01) if i % 2 else (0.02, 0.02, 0.02), ruw=0.4, met=0)
    for z in (-0.55, 0.55):
        b.doos((-3.42, 0.33, z), (0.22, 0.05, 0.06), **ZWART)


def grille(b, S):
    """twee gladde lijsten door de grille, waar het merkteken zat"""
    for y in (0.815, 0.895):
        x = S.voor(y, 0.16) or 3.38
        b.doos((x - 0.004, y, 0), (0.03, 0.022, 0.36), 0.008, **STAAL, lod='01')


def naven(b, W):
    for i, w in enumerate(W):
        k = 1 if w['c'][2] > 0 else -1
        x, y, _ = w['c']
        z = k * 0.955
        b.buis((x, y, z - k * 0.05), (x, y, z), 0.088, 14, 0.080, k=0, col=(0.20, 0.205, 0.21), ruw=0.35, met=0.8, deel=i + 1, ao=0.8)
        b.buis((x, y, z), (x, y, z + k * 0.018), 0.080, 14, 0.045, k=0, col=(0.20, 0.205, 0.21), ruw=0.35, met=0.8, deel=i + 1, ao=0.9)


def cabine(b):
    """hemel en zonnekleppen, navigatiescherm, bediening van sirene en zwaailicht, portofoon"""
    b.stel(lod='0', deel=0)
    DON = dict(k=0, col=(0.018, 0.019, 0.021), ruw=0.75, met=0)
    HEMEL = dict(k=0, col=(0.30, 0.30, 0.29), ruw=0.9, met=0)
    b.doos((1.31, 2.10, 0), (0.62, 0.02, 1.50), 0.006, **HEMEL)
    zs = (-0.80, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.80)
    for p, q in zip(zs, zs[1:]):  # aansluiting op de voorruit; alleen van binnen te zien
        b.vlak([(1.60, 2.095, p), (1.60, 2.095, q), (1.872 - 0.17 * q * q, 2.055, q), (1.872 - 0.17 * p * p, 2.055, p)], (1.5, 0, 0), **HEMEL)
    for k in (-1, 1):
        b.doos((1.71, 2.045, k * 0.40), (0.16, 0.022, 0.46), 0.008, **HEMEL)
    # scherm op een voet midden op het dashboard, iets naar de bestuurder gedraaid (een schuin blok = twee schijven)
    def scherm(x, y, z, br, ho, dik, dz, **q):
        r = 0.42
        c, s = np.cos(r), np.sin(r)
        def pt(a, h, d):  # a = opzij, h = omhoog, d = naar de bestuurder toe
            return (x - d * c + (a + dz) * s, y + h + d * 0.18, z - d * s + (a + dz) * c)
        R = [[pt(a, h, d) for a, h in ((-br / 2, -ho / 2), (br / 2, -ho / 2), (br / 2, ho / 2), (-br / 2, ho / 2))] for d in (-dik / 2, dik / 2)]
        m = (x, y, z)
        for v in R:
            b.vlak(v, tuple(2 * np.mean(v, 0) - np.array(m)) , **q)
        for i in range(4):
            j = (i + 1) % 4
            v = [R[0][i], R[0][j], R[1][j], R[1][i]]
            b.vlak(v, tuple(2 * np.mean(v, 0) - np.array(m)), **q)

    LICHT = lambda *c: dict(k=9, fn=12, col=c, ruw=0.3, met=0)
    b.buis((1.99, 1.48, -0.06), (1.95, 1.60, -0.06), 0.018, 6, **DON)
    scherm(1.95, 1.655, -0.06, 0.29, 0.19, 0.022, 0, **ZWART)
    e = 0.013
    c, s_ = np.cos(0.42), np.sin(0.42)

    def plak_(a, h, br, ho, q, d=e):
        x, y, z = 1.95 - d * c + a * s_, 1.655 + h + d * 0.18, -0.06 - d * s_ + a * c
        v = [(x + i * br / 2 * s_, y + j * ho / 2, z + i * br / 2 * c) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        b.vlak(v, (x - c, y, z - s_), **q)

    plak_(0, 0, 0.262, 0.162, LICHT(0.05, 0.12, 0.10))
    for a, h, br, ho in ((-0.05, 0, 0.018, 0.162), (0, 0.03, 0.262, 0.016), (0.07, -0.03, 0.014, 0.10)):
        plak_(a, h, br, ho, LICHT(0.28, 0.32, 0.33), e + 0.001)
    for a, h, br, ho in ((-0.05, -0.03, 0.009, 0.10), (0.01, 0.03, 0.125, 0.008), (0.07, 0.045, 0.009, 0.035)):
        plak_(a, h, br, ho, LICHT(0.02, 0.20, 0.62), e + 0.002)
    plak_(-0.05, -0.05, 0.02, 0.02, LICHT(0.75, 0.30, 0.02), e + 0.003)
    # paneel voor sirene en zwaailicht: blauwe, rode en witte toetsen
    b.doos((1.90, 1.44, -0.06), (0.10, 0.05, 0.25), 0.01, **DON)
    for i, q in enumerate(((0.02, 0.09, 0.70), (0.02, 0.09, 0.70), (0.55, 0.03, 0.02), (0.30, 0.31, 0.30), (0.45, 0.28, 0.02))):
        b.doos((1.848, 1.443, -0.15 + i * 0.045), (0.008, 0.026, 0.034), **LICHT(*q))
    # portofoon aan een krulsnoer
    b.doos((1.86, 1.40, 0.13), (0.045, 0.11, 0.06), 0.012, **ZWART)
    b.buis((1.86, 1.45, 0.13), (1.87, 1.52, 0.145), 0.006, 5, **ZWART)


def zorgruimte(b):
    """vloer, wanden, kasten, stoel, brancard; de achterkant is open"""
    x0, x1, yv, yp = -3.24, 0.98, 0.735, 2.66
    zb, zt = 0.80, 0.66

    def w(y):
        return zb if y <= 2.0 else zb + (zt - zb) * (y - 2.0) / (yp - 2.0)

    b.stel(lod='0', ao=0.72, deel=0)
    m = (-1, 1.6, 0)
    b.vlak([(x0, yv, -zb), (x1, yv, -zb), (x1, yv, zb), (x0, yv, zb)], (0, 9, 0), k=0, col=(0.10, 0.14, 0.18), ruw=0.6, met=0)
    b.vlak([(x0, yp, -zt), (x1, yp, -zt), (x1, yp, zt), (x0, yp, zt)], m, **WIT)
    b.vlak([(x1, yv, -zb), (x1, yv, zb), (x1, yp, zt), (x1, yp, -zt)], m, **WIT)
    for k in (-1, 1):
        # wand met een opening voor het raam in de schuifdeur (rechts)
        P = [(x0, yv), (x1, yv), (x1, 2.0), (x0, 2.0)]
        if k > 0:
            for q in ([(x0, yv), (x1, yv), (x1, 1.28), (x0, 1.28)], [(x0, 1.28), (-0.52, 1.28), (-0.52, 2.0), (x0, 2.0)], [(0.92, 1.28), (x1, 1.28), (x1, 2.0), (0.92, 2.0)]):
                b.vlak([(x, y, k * zb) for x, y in q], m, **WIT)
        else:
            b.vlak([(x, y, k * zb) for x, y in P], m, **WIT)
        b.vlak([(x0, 2.0, k * zb), (x1, 2.0, k * zb), (x1, yp, k * zt), (x0, yp, k * zt)], m, **WIT)
        # de rand van de opening achter: zijstijlen, drempel en bovenbalk
        b.vlak([(x0, yv, k * zb), (x0, yv, k * 0.93), (x0, 2.0, k * 0.90), (x0, 2.0, k * zb)], (-9, 1.6, 0), **LAK)
        b.vlak([(x0, 2.0, k * zb), (x0, 2.0, k * 0.90), (x0, 2.74, k * 0.72), (x0, yp, k * zt)], (-9, 1.6, 0), **LAK)
    b.vlak([(x0, yp, -zt), (x0, yp, zt), (x0, 2.76, zt), (x0, 2.76, -zt)], (-9, 1.6, 0), **LAK)
    b.vlak([(x0, yv, -0.9), (x0, yv, 0.9), (x0, 0.56, 0.9), (x0, 0.56, -0.9)], (-9, 0.6, 0), **LAK)
    b.vlak([(x0, 0.56, -0.9), (x0, 0.56, 0.9), (x0, 0.42, 0.9), (x0, 0.42, -0.9)], (-9, 0.6, 0), **ZWART)
    b.doos((x0 + 0.02, yv + 0.004, 0), (0.10, 0.012, 1.5), **STAAL)
    # verlichting aan het plafond
    for z in (-0.38, 0.38):
        b.doos((-1.2, yp - 0.012, z), (3.4, 0.02, 0.10), k=9, fn=13, col=(0.80, 0.84, 0.88), ruw=0.3, met=0)
    b.buis((-2.9, yp - 0.09, 0.02), (0.6, yp - 0.09, 0.02), 0.016, 8, k=0, col=(0.80, 0.50, 0.01), ruw=0.4, met=0)
    # linkerwand: onderkast, werkblad, bovenkasten met lichtblauwe deurtjes
    KAST = dict(k=0, col=(0.60, 0.63, 0.65), ruw=0.4, met=0)
    DEUR = dict(k=0, col=(0.20, 0.38, 0.52), ruw=0.35, met=0)
    b.doos((-1.05, 1.08, -0.65), (3.0, 0.69, 0.30), 0.01, **KAST)
    b.doos((-1.05, 1.435, -0.64), (3.04, 0.03, 0.34), 0.008, k=0, col=(0.07, 0.09, 0.11), ruw=0.35, met=0)
    b.doos((-1.05, 2.26, -0.60), (3.0, 0.46, 0.26), 0.01, **KAST)
    for i in range(5):
        x = -2.25 + i * 0.6
        b.doos((x, 2.26, -0.466), (0.55, 0.40, 0.012), 0.004, **DEUR)
        b.doos((x, 2.10, -0.455), (0.16, 0.02, 0.015), **ZWART)
        for j in range(3):
            b.doos((x, 0.87 + j * 0.21, -0.496), (0.55, 0.185, 0.012), 0.004, k=0, col=((0.55, 0.05, 0.03), (0.74, 0.5, 0.02), (0.05, 0.28, 0.12), (0.05, 0.16, 0.45), (0.68, 0.69, 0.70))[(i + j) % 5], ruw=0.4, met=0)
            b.doos((x, 0.93 + j * 0.21, -0.486), (0.14, 0.016, 0.014), **ZWART)
    # bewakingsscherm en kleine spullen op het werkblad
    b.doos((-1.4, 1.62, -0.63), (0.34, 0.26, 0.16), 0.02, k=0, col=(0.09, 0.10, 0.11), ruw=0.5, met=0)
    b.doos((-1.4, 1.63, -0.545), (0.27, 0.18, 0.01), k=9, fn=13, col=(0.02, 0.24, 0.12), ruw=0.2, met=0)
    b.doos((-0.7, 1.53, -0.66), (0.30, 0.16, 0.18), 0.03, k=0, col=(0.62, 0.05, 0.03), ruw=0.6, met=0)
    b.doos((-2.2, 1.52, -0.66), (0.26, 0.14, 0.2), 0.03, k=0, col=(0.03, 0.18, 0.40), ruw=0.6, met=0)
    # rechts achterin: zuurstof en een smalle kast
    b.doos((-2.75, 1.45, 0.67), (0.60, 1.35, 0.24), 0.012, **KAST)
    for i in range(3):
        b.doos((-2.75, 1.03 + i * 0.44, 0.545), (0.52, 0.38, 0.012), 0.004, **DEUR)
    # stoel van de verpleegkundige, naast het hoofdeinde
    ST = dict(k=0, col=(0.035, 0.07, 0.15), ruw=0.7, met=0)
    b.doos((0.10, 1.12, 0.50), (0.46, 0.13, 0.46), 0.04, **ST)
    b.doos((0.36, 1.47, 0.50), (0.13, 0.66, 0.44), 0.05, **ST)
    b.doos((0.385, 1.90, 0.50), (0.10, 0.20, 0.26), 0.04, **ST)
    b.doos((0.12, 0.90, 0.50), (0.18, 0.33, 0.18), 0.02, **GRIJS)
    # vastzetplaat en de brancard zelf
    b.doos((-1.95, 0.78, 0.10), (2.25, 0.09, 0.50), 0.015, **GRIJS)
    brancard(b, -1.95, 0.42, 0.10, 24, laag=True)


def brancard(b, x, y, z, deel, laag=False):
    """brancard met het hoofdeinde naar voren; laag = ingeklapt in de wagen"""
    q = dict(deel=deel)
    GEEL = dict(k=0, col=(0.80, 0.50, 0.01), ruw=0.4, met=0)
    KUS = dict(k=0, col=(0.04, 0.10, 0.22), ruw=0.65, met=0)
    b.doos((x, y + 0.60, z), (1.96, 0.05, 0.56), 0.015, **GEEL, **q)
    b.doos((x - 0.30, y + 0.67, z), (1.28, 0.09, 0.52), 0.03, **KUS, **q)
    # het hoofdeinde staat iets omhoog
    r = [(x + 0.32, y + 0.62), (x + 0.97, y + 0.80), (x + 0.945, y + 0.89), (x + 0.32, y + 0.72)]
    b.naad([[(a, h, z + k * 0.26) for a, h in r] for k in (-1, 1)], hoek=20, **KUS, **q)
    b.doos((x + 0.80, y + 0.90, z), (0.30, 0.08, 0.40), 0.035, **WIT, **q)
    b.doos((x - 0.42, y + 0.725, z), (0.95, 0.03, 0.54), 0.012, k=0, col=(0.72, 0.74, 0.75), ruw=0.8, met=0, **q)
    for a in (-0.62, -0.10):
        b.doos((x + a, y + 0.745, z), (0.06, 0.012, 0.55), **ZWART, **q)
    for k in (-1, 1):
        b.buis((x - 0.55, y + 0.84, z + k * 0.29), (x + 0.30, y + 0.84, z + k * 0.29), 0.013, 6, **STAAL, **q)
        for a in (-0.55, -0.12, 0.30):
            b.buis((x + a, y + 0.61, z + k * 0.29), (x + a, y + 0.84, z + k * 0.29), 0.010, 5, **STAAL, **q)
        b.buis((x - 0.95, y + 0.62, z + k * 0.25), (x - 1.09, y + 0.66, z + k * 0.22), 0.013, 6, **GEEL, **q)
    b.buis((x - 1.09, y + 0.66, z - 0.22), (x - 1.09, y + 0.66, z + 0.22), 0.014, 6, **ZWART, **q)


def deuren(b, S):
    """de binnenkant van de achterdeuren, met rand en ruitopening"""
    ys = np.array([0.56, 0.75, 1.0, 1.28, 1.37, 1.6, 1.85, 2.02, 2.12, 2.4, 2.62])
    for k, deel in ((-1, 22), (1, 23)):
        zs = k * np.array([0.012, 0.06, 0.25, 0.45, 0.66, 0.735, 0.80])
        G = np.zeros((len(ys), len(zs), 3))
        for i, y in enumerate(ys):
            for j, z in enumerate(zs):
                zz = z * (1 if y < 2.0 else 1 - 0.13 * (y - 2.0) / 0.62)
                # langs de naad kan een straal naar binnen schieten: dan telt de plek er vlak naast
                x = min(S.achter(y, zz + k * e * (-1 if j > 4 else 1)) or 0 for e in (0, 0.02, 0.04, 0.07))
                G[i, j] = (x + 0.012, y, zz)
        B = G + np.array([0.045, 0, 0])
        for i in range(len(ys) - 1):
            for j in range(len(zs) - 1):
                if 4 <= i < 7 and 1 <= j < 5:
                    continue
                p = [B[i, j], B[i, j + 1], B[i + 1, j + 1], B[i + 1, j]]
                b.vlak(p, p[0] + [5, 0, 0], **(WIT if i > 2 else GRIJS), deel=deel, lod='0', ao=0.85)
        rand = lambda i, j: (G[i, j], B[i, j])
        lijn = [(i, 0) for i in range(len(ys))] + [(len(ys) - 1, j) for j in range(1, len(zs))] + [(i, len(zs) - 1) for i in range(len(ys) - 2, -1, -1)] + [(0, j) for j in range(len(zs) - 2, -1, -1)]
        m = G.reshape(-1, 3).mean(0)
        for q, r in zip(lijn, lijn[1:]):
            (a, c), (d, e) = rand(*q), rand(*r)
            mid = (a + c + d + e) / 4
            b.vlak([a, d, e, c], mid + (mid - m) * [0, 1, 1], **LAK, deel=deel, lod='0')
        # raamrand
        gat = [(4, j) for j in range(1, 6)] + [(i, 5) for i in range(5, 8)] + [(7, j) for j in range(4, 0, -1)] + [(i, 1) for i in range(6, 3, -1)]
        c0 = (G[4, 1] + G[7, 5]) / 2
        for q, r in zip(gat, gat[1:]):
            (a, c), (d, e) = rand(*q), rand(*r)
            b.vlak([a, d, e, c], c0, **ZWART, deel=deel, lod='0')
        b.doos(tuple(B[2, 2] + [0.012, 0, 0]), (0.03, 0.05, 0.22), 0.01, **ZWART, deel=deel, lod='0')
        b.doos(tuple(B[1, 3] + [0.01, 0, 0]), (0.012, 0.05, 0.42), k=9, fn=12, col=(0.55, 0.02, 0.01), ruw=0.3, met=0, deel=deel, lod='0')


# ---------------------------------------------------------------- samenvoegen
def plak(*M):
    n = 0
    T = []
    for m in M:
        T.append(m['T'] + n)
        n += len(m['P'])
    return dict(T=np.concatenate(T), **{k: np.concatenate([m[k] for m in M]) for k in 'PNUCK'})


def dun(m, doel, fout, **k):
    """minder driehoeken, met behoud van textuur, kleur en onderdelen"""
    A = np.c_[m['N'], m['U'] / 65535 * 3, m['C'][:, :3] / 255, (m['K'][:, 0] >> 4) * 0.5]
    cp = m['K'][:, 0] * 32 + m['K'][:, 1]
    pk = np.unique(np.round(m['P'] * 2000).astype(int), axis=0, return_inverse=True)[1].ravel()
    lo, hi = np.full(pk.max() + 1, 1e9), np.full(pk.max() + 1, -1.0)
    np.minimum.at(lo, pk, cp)
    np.maximum.at(hi, pk, cp)
    w = [0.35] * 3 + [1.0] * 2 + [0.4] * 3 + [1.0]
    T, zeg = kit.lods(m['P'], A, w, m['T'], [doel], [fout], [['Prune', 'Permissive']], lock=np.where(hi[pk] > lo[pk], 2, 0))
    return {**m, 'T': T[0]}, zeg


def las(m):
    """gelijke hoekpunten samenvoegen"""
    T, ok, (P, N, U, C, K) = kit.weld(m['T'], m['P'], m['N'], m['U'], m['C'], m['K'], tol=[4000, 60, 1, 1, 1])
    return dict(P=P, N=N, U=U, C=C, K=K, T=T[ok])


def main():
    h, R = lees(GAME + '/data/w_sprinter.bin')
    W = h['wiel']
    for n in '0g12':
        m = R[n]
        T, P, K = m['T'], m['P'], m['K']
        s = stukken(P, T)
        k, d = K[T[:, 0], 0] >> 4, K[T[:, 0], 1]
        num = s.max() + 1
        lo, hi = np.full((num, 3), 1e9), np.full((num, 3), -1e9)
        for j in range(3):
            np.minimum.at(lo, s, P[T[:, j]])
            np.maximum.at(hi, s, P[T[:, j]])
        lo, hi, c = lo[s], hi[s], P[T].mean(1)
        weg = (lo[:, 0] > 2.8) & (lo[:, 1] > 0.7) & (hi[:, 1] < 1.0) & (np.abs(lo[:, 2]) < 0.16) & (np.abs(hi[:, 2]) < 0.16)  # merkteken
        weg |= (d >= 1) & (d <= 4) & (hi[:, 1] < 0.50) & (lo[:, 1] > 0.24)  # naafdoppen met merkteken
        weg |= (lo[:, 0] > -2.9) & (hi[:, 0] < -2.75) & (lo[:, 1] > 2.2) & (hi[:, 1] < 2.35)  # oude lampjes boven de achterdeuren
        # lading, en de diepe raamnissen die achter de deuren doorlopen
        X, Y, Z = P[T][:, :, 0], P[T][:, :, 1], np.abs(P[T][:, :, 2]).max(1)
        nis = (Y.min(1) > 1.25) & (Y.max(1) < 2.2) & (X.min(1) < -2.3)
        diep = (k == 1) & (Z < 0.87) | (k == 3) & nis & (Z < 0.815)
        weg |= (X.max(1) > -2.80) & (X.max(1) < 0.585) & (X.min(1) < 0.5) & (c[:, 1] > 0.60) & (c[:, 1] < 2.45) & (d == 0) & diep
        weg |= (k == 1) & (d == 0) & (X.min(1) > -2.92) & (X.max(1) < -2.55) & (Z < 0.83) & (Y.min(1) > 0.7) & (Y.max(1) < 1.33)  # oud binnenpaneel van de deuren
        weg |= (k == 1) & (d == 0) & (X.min(1) > -2.92) & (X.max(1) < -1.5) & (Z < 0.885) & (np.abs(P[T][:, :, 2]).min(1) < 0.8) & (Y.min(1) > 0.7) & (Y.max(1) < 1.4)
        deur = (lo[:, 0] < -2.75) & (hi[:, 1] - lo[:, 1] < 2.1) & (np.abs(c[:, 2]) < 0.85) & (c[:, 0] < -2.70) & (c[:, 1] > 0.515) & (hi[:, 1] > 0.6) & (np.maximum(np.abs(lo[:, 2]), np.abs(hi[:, 2])) < 0.852) & (d == 0)
        print(n, len(T), 'weg', weg.sum(), 'deur', deur.sum())
        T, deur, c = T[~weg], deur[~weg], c[~weg]
        if n in '0g':
            # de deuren krijgen eigen hoekpunten met hun deelnummer
            for kant, nr in ((c[:, 2] < 0, 22), (c[:, 2] >= 0, 23)):
                q = deur & kant
                t = T[q]
                o = len(m['P'])
                for a in 'PNUCK':
                    m[a] = np.concatenate([m[a], m[a][t.ravel()]])
                m['K'][o:, 1] = nr
                T[q] = o + np.arange(t.size).reshape(-1, 3)
        m['T'] = T
        rek(m)
    for w in W:
        w['c'][0] = round(w['c'][0] + SCHUIF - (0.66 if w['c'][0] < 0 else 0), 4)
    alles = plak(R['0'], R['g'])
    S = Straal(alles['P'], alles['T'])
    b = Bouw()
    buiten(b, S)
    grille(b, S)
    naven(b, W)
    zorgruimte(b)
    b.stel(ao=0.95)
    cabine(b)
    deuren(b, S)
    G = kit.NGM(naam='ambu', wiel=W, deur=[-3.27, 0.845], lo=[-3.45, 0, -1.16], hi=[3.43, 2.80, 1.16], tex=h['tex'])
    # wat uit het model steekt voor botsen en schaduw: de bus zelf, zonder antennes
    for n, doel, fout in (('0', 14500, 0.012), ('g', 1600, 0.01), ('1', 6000, 0.02), ('2', 1700, 0.05)):
        m, zeg = dun(R[n], doel, fout)
        if n != 'g':
            e = las(b.uit(n))
            zeg += f' + {len(e["T"])} eigen'
            m = plak(m, e)
        T, o = kit.order(m['T'], len(m['P']))
        P, N, U, C, K = (m[a][o] for a in 'PNUCK')
        N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        G.mesh(n, P, T, dict(n=(np.round(N * 127), 8), u=(U, 16), c=(C, 8), k=(K, 8)))
        print(n, len(T), 'driehoeken', len(P), 'punten;', zeg, P.min(0).round(2), P.max(0).round(2))
    print('%d KB, ingepakt %d KB' % tuple(x / 1024 for x in G.save(GAME + '/data/w_ambu.bin')))


if __name__ == '__main__':
    main()
