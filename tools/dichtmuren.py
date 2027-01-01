"""Stap 7b: gaten in gevels dichtzetten, op de kant-en-klare tegels (na tegels.py).

buildings.py laat een muur weg zodra het buurpand érgens hoger is, en maakt hem anders blind. Waar dat buurpand ter plekke juist
lager is, blijft er dan een gat (zwevend dak, toren zonder zijwand) of een kale muur zonder ramen hoog boven de buren.
Dit zoekt in de tegels zelf: 1. langs elke dakrand, om de kwart meter en over de volle hoogte, waar de muur eronder ontbreekt, en zet daar een
   muur tot op het lagere dak of de grond (met een botsingslijn als hij op straat staat). Ook in de verre panden (ver_*.bin);
2. elke blinde muur die vrij boven de buren uitsteekt, en geeft die ramen.
3. elke hoge gevel die niet op de grond begint (vlag 8, bovenbouw): die bleef kaal omdat de shader bovenbouw boven 9 m geen ramen geeft.
   In het echt zijn dat meestal woningen of kantoren boven een winkelplint. Ze krijgen bit 64 en hun echte hoogte; de shader tekent dan ramen vanaf de tweede verdieping.
Plekken die het spel zelf opent (winkelpuien, de gangen en de koepel van het winkelcentrum) blijven open.
Mag vaker draaien: wat dicht is blijft zoals het is.

tools/test/gevels.mjs kijkt daarna met stralen of er nergens meer een pand open staat.

   python3 tools/dichtmuren.py [stad] [--droog] [--lijst uit.json] [--tegels ix0,iy0,ix1,iy1]"""
import numpy as np, gzip, json, os, sys, math
from multiprocessing import get_context
HIER = os.path.dirname(os.path.abspath(__file__)); A_ = sys.argv[1:]; DROOG = '--droog' in A_; LIJST = A_[A_.index('--lijst') + 1] if '--lijst' in A_ else None
ALLEEN = [int(q) for q in A_[A_.index('--tegels') + 1].split(',')] if '--tegels' in A_ else None
stad = next((a for i, a in enumerate(A_) if not a.startswith('-') and (i == 0 or A_[i - 1] not in ('--lijst', '--tegels'))), os.environ.get('STAD', 'nieuwegein'))
OUT = os.path.join(HIER, '..', 'game', 'steden', stad, 'data'); CH = 250
PA = np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('u', '<u2', 4), ('s', 'u1', 4)])
KOEPEL = (-184.6, -103.5, 25. + 4.4) if stad == 'nieuwegein' else None   # middelpunt (x, z) en straal van de koepelhal, zie knip.py

# ---- in- en uitpakken, het spiegelbeeld van tegels.py ----
def in16(a):
    a = np.asarray(a)
    if a.size == 0: return b''
    a = a.reshape(len(a), -1).astype('<i2').view('<u2'); d = np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), '<u2')).astype('<u2'); z = ((d << 1) ^ np.where(d & 0x8000, 0xffff, 0).astype('<u2')).astype('<u2'); return b''.join((z[:, i] & 255).astype('u1').tobytes() + (z[:, i] >> 8).astype('u1').tobytes() for i in range(a.shape[1]))
def in8(a):
    a = np.asarray(a)
    if a.size == 0: return b''
    a = a.reshape(len(a), -1).astype('u1'); d = np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), 'u1')).astype('u1'); return b''.join(d[:, i].tobytes() for i in range(a.shape[1]))
def inrij(ix):
    if len(ix) == 0: return b''
    ix = ix.astype(np.int64); h = np.maximum.accumulate(np.r_[-1, ix[:-1]]) + 1; c = h - ix; assert c.min() >= 0; return b''.join(((c >> s) & 255).astype('u1').tobytes() for s in (0, 8, 16))
def uit16(b, n, k): a = np.frombuffer(b, 'u1', n * 2 * k).reshape(k, 2, n).astype(np.uint32); z = a[:, 0] | (a[:, 1] << 8); d = (z >> 1) ^ np.where(z & 1, 0xffff, 0).astype(np.uint32); return (np.cumsum(d, axis=1, dtype=np.uint32) & 0xffff).astype('<u2').T.copy()
def uit8(b, n, k): return np.cumsum(np.frombuffer(b, 'u1', n * k).reshape(k, n), axis=1, dtype=np.uint8).T.copy()
def uitrij(b, n): a = np.frombuffer(b, 'u1', n * 3).reshape(3, n).astype(np.int64); c = a[0] | (a[1] << 8) | (a[2] << 16); z = (c == 0).astype(np.int64); return (np.cumsum(z) - z - c).astype('<u4')
def leespand(q, nv, ni):
    v = np.zeros(nv, PA); v['p'] = uit16(q, nv, 4).view('<i2'); v['u'] = uit16(q[nv * 8:], nv, 4); v['n'] = uit8(q[nv * 16:], nv, 4).view('i1'); v['s'] = uit8(q[nv * 20:], nv, 4); i = uitrij(q[nv * 24:], ni); assert len(q) == nv * 24 + ni * 3 and pakpand(v, i) == q, 'uitpakken klopt niet'; return v, i
def pakpand(v, i): return in16(v['p']) + in16(v['u'].view('<i2')) + in8(v['n'].view('u1')) + in8(v['s']) + inrij(i)
def leespak(fn): b = gzip.decompress(open(fn, 'rb').read()); n = int(np.frombuffer(b, '<u4', 1)[0]); h = json.loads(b[4:4 + n]); r = b[4 + n:]; return h, {k: r[v[0]:v[0] + v[1]] for k, v in h['s'].items()}
def schrijfpak(fn, h, d):
    o = 0
    for k, b in d.items(): m = h['s'][k]; m[0] = o; m[1] = len(b); o += len(b)
    j = json.dumps(h, separators=(',', ':')).encode(); open(fn, 'wb').write(gzip.compress(np.uint32(len(j)).tobytes() + j + b''.join(d.values()), 9, mtime=0))
class Vak:
    """de panden van één tegel; hoogte: grondhoogte, muur: botsingslijnen (alleen dichtbij)"""
    def __init__(s, ix, iy, pand=None): s.ix, s.iy = ix, iy; s.v, s.i = leespand(*pand) if pand else (np.zeros(0, PA), np.zeros(0, '<u4')); s.nieuw = False; s.muur = None
    def punten(s): p = s.v['p'].astype(np.float64); return np.stack([p[:, 0] / 100 + (s.ix + .5) * CH, p[:, 1] / 100 + (s.iy + .5) * CH, p[:, 2] / 100], 1)   # x, noord, hoogte

class Tegel(Vak):
    def __init__(s, fn):
        s.fn = fn; s.h, s.d = leespak(fn); q = s.d.get('pand'); super().__init__(s.h['ix'], s.h['iy'], (q, *s.h['s']['pand'][2:4]) if q else None); q = s.d.get('muur'); s.muur = uit16(q, s.h['s']['muur'][2], 6).view('<i2') if q else None
        q = s.d.get('hoogte'); s.hg = uit16(q, len(q) // 2, 1).view('<i2').reshape(CH // 2 + 2, CH // 2 + 2) / 100. if q else None
    def schrijf(s):
        if len(s.v) == 0:
            s.d.pop('pand', None); s.h['s'].pop('pand', None)
        else:
            s.d['pand'] = pakpand(s.v, s.i)
            s.h['s'].setdefault('pand', [0, 0, 0, 0])[2:4] = [len(s.v), len(s.i)]
        if s.muur is not None:
            if len(s.muur) == 0: s.d.pop('muur', None); s.h['s'].pop('muur', None)
            else: s.d['muur'] = in16(s.muur); s.h['s'].setdefault('muur', [0, 0, 0])[2] = len(s.muur)
        schrijfpak(s.fn, s.h, s.d)

# ---- zoeken: welke driehoeken liggen bij een punt ----
class Rooster:
    def __init__(s, lo, hi, cel=4.):
        s.c = cel; s.o = lo.min(0) if len(lo) else np.zeros(2); i0 = np.floor((lo - s.o) / cel).astype(np.int64); i1 = np.floor((hi - s.o) / cel).astype(np.int64); s.nx = int(i1[:, 0].max()) + 1 if len(lo) else 1; w = i1 - i0 + 1; n = w[:, 0] * w[:, 1]; t = np.repeat(np.arange(len(n)), n); k = np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n); ww = np.repeat(w[:, 0], n); c = (np.repeat(i0[:, 1], n) + k // ww) * s.nx + np.repeat(i0[:, 0], n) + k % ww; o = np.argsort(c, kind='stable'); s.cel = c[o]; s.tri = t[o]
    def paren(s, x, y):
        """(nummer van het punt, nummer van de driehoek) voor alles in dezelfde cel"""
        cx = np.floor((x - s.o[0]) / s.c).astype(np.int64); cy = np.floor((y - s.o[1]) / s.c).astype(np.int64); c = np.where((cx >= 0) & (cx < s.nx) & (cy >= 0), cy * s.nx + cx, -1); a = np.searchsorted(s.cel, c, 'left'); n = np.searchsorted(s.cel, c, 'right') - a; return np.repeat(np.arange(len(x)), n), s.tri[np.repeat(a, n) + np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n)]
def dakhoogte(R, D, x, y):
    """hoogste dak boven elk punt, of -1e9"""
    r = np.full(len(x), -1e9)
    if not len(D): return r
    q, t = R.paren(x, y); a, b, c = D[t, 0], D[t, 1], D[t, 2]; px, py = x[q], y[q]; d = (b[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 1] - c[:, 1]); d = np.where(np.abs(d) < 1e-9, 1e-9, d)
    l0 = ((b[:, 1] - c[:, 1]) * (px - c[:, 0]) + (c[:, 0] - b[:, 0]) * (py - c[:, 1])) / d; l1 = ((c[:, 1] - a[:, 1]) * (px - c[:, 0]) + (a[:, 0] - c[:, 0]) * (py - c[:, 1])) / d; l2 = 1 - l0 - l1; m = (l0 >= -1e-4) & (l1 >= -1e-4) & (l2 >= -1e-4)
    np.maximum.at(r, q[m], (l0 * a[:, 2] + l1 * b[:, 2] + l2 * c[:, 2])[m]); return r
def opmuur(R, M, P, N, wie=False):
    """ligt elk punt (x, noord, hoogte) op een bestaande muur? Hooguit 25 cm ervoor en 12 cm ernaast, en hij kijkt ongeveer dezelfde kant op (N). wie=True: het nummer van die muur, of -1"""
    r = np.full(len(P), -1)
    if not len(M) or not len(P): return r if wie else r >= 0
    for i in range(0, len(P), 40000):
        S = P[i:i + 40000]; q, t = R.paren(S[:, 0], S[:, 1]); a, b, c = M[t, 0], M[t, 1], M[t, 2]; w = S[q]; k = (w[:, 2] > M[t, :, 2].min(1) - .12) & (w[:, 2] < M[t, :, 2].max(1) + .12); q, t, a, b, c, w = q[k], t[k], a[k], b[k], c[k], w[k]
        n = np.cross(b - a, c - a); l = np.linalg.norm(n, axis=1); n = n / np.maximum(l, 1e-9)[:, None]; d = ((w - a) * n).sum(1); k = (l > 1e-6) & (np.abs(d) < .25) & (np.abs((n[:, :2] * N[i:i + 40000][q]).sum(1)) > .6); q, t, a, b, c, w, n = q[k], t[k], a[k], b[k], c[k], w[k], n[k]; raak = np.ones(len(q), bool)
        for e, f in ((a, b), (b, c), (c, a)): g = f - e; raak &= (np.cross(g, w - e) * n).sum(1) > -.12 * np.linalg.norm(g, axis=1)
        r[i + q[raak]] = t[raak]
    return r if wie else r >= 0

# ---- wat open hoort te blijven (spelassen: z = -noord) ----
W_ = json.load(open(os.path.join(OUT, 'winkels.json'))) if os.path.exists(os.path.join(OUT, 'winkels.json')) else {}
HOOG = dict(gang=4.25, eten=4.25, ah=3.9, noord=4.25, boven=4.2, onder=0, markt=6.0, straat=6.0, west=4.0, raad=4.1, zuid=4.0, plein=4.1)   # zoals TOP in knip.py
PUI = np.array([[r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], r[16], HOOG.get(r[2], 3.9), 4.6 if r[2] in ('markt', 'straat') else 3.95] for r in W_.get('puien', [])], float).reshape(-1, 12); GANG = [(np.array(p, float), h, f) for p, h, f in W_.get('gangen', {}).values()]
if stad == 'nieuwegein': GANG.append((np.array([(-195.4, -102.2), (-190.2, -99), (-187.4, -92.3), (-179.8, -92.3), (-178.3, -99.4), (-173, -102.4)]), 8.4, W_.get('vloer', 2.75)))
def bijveelhoek(p, x, z, r):
    """binnen de veelhoek of minder dan r van de rand"""
    a = p; b = np.roll(p, -1, 0); binnen = np.zeros(len(x), bool); dicht = np.zeros(len(x), bool)
    for (x0, z0), (x1, z1) in zip(a, b):
        if z0 != z1: binnen ^= ((z0 > z) != (z1 > z)) & (x < (x1 - x0) * (z - z0) / (z1 - z0) + x0)
        ex, ez = x1 - x0, z1 - z0; t = np.clip(((x - x0) * ex + (z - z0) * ez) / max(ex * ex + ez * ez, 1e-9), 0, 1); dicht |= np.hypot(x - x0 - ex * t, z - z0 - ez * t) < r
    return binnen | dicht
def open_(x, y, h, grond, marge=1.5):
    """(blijft open, ondergrens voor een muur) op (x, noord) ter hoogte h; marge = zo ver rond een gang blijft het ook open"""
    z = -y; weg = np.zeros(len(x), bool); onder = np.full(len(x), -1e9)
    for p, hh, f in GANG:
        if np.abs(x - p[:, 0].mean()).min(initial=1e9) > 400: continue
        weg |= bijveelhoek(p, x, z, marge) & (h < (grond if f is None else f) + hh + 1.5)
    if KOEPEL: weg |= (np.hypot(x - KOEPEL[0], z - KOEPEL[1]) < KOEPEL[2] + 1.5) & (z < -106.8) & (h < W_.get('vloer', 2.75) + 31.5)
    for ax, az, bx, bz, nx, nz, d, Wd, o, vl, tp, tz in PUI:
        if not ((abs(x - ax) < 60) & (abs(z - az) < 60)).any(): continue
        w = math.hypot(bx - ax, bz - az); ux, uz = (bx - ax) / max(w, 1e-6), (bz - az) / max(w, 1e-6)
        for br, di, sch, top in ((w, 1.6, 0., tp), (Wd, d, o, tz)):   # de pui zelf en de zaak erachter
            if not di or not br: continue
            mx, mz = (ax + bx) / 2 + ux * sch, (az + bz) / 2 + uz * sch; a = (x - mx) * ux + (z - mz) * uz; b = -((x - mx) * nx + (z - mz) * nz); m = (np.abs(a) < br / 2 + .05) & (b > -.9) & (b < di + .1); weg |= m & (h < vl + top + .1); onder = np.where(m, np.maximum(onder, vl + top), onder)
    return weg, onder

# ---- het werk per tegel, met de acht buren erbij ----
import glob
T = {}
for fn in sorted(glob.glob(os.path.join(OUT, 't', '*.bin'))): t = Tegel(fn); T[(t.ix, t.iy)] = t
V = {}; VER = {fn: leespak(fn) for fn in sorted(glob.glob(os.path.join(OUT, 'ver_*.bin')))}   # verre panden: per blok meerdere tegels
for h, d in VER.values():
    for k in h['b']: n = f'{k[0]}_{k[1]}'; V[tuple(k)] = Vak(*k, (d[n], *h['s'][n][2:4]))
print('tegels', len(T), 'punten', sum(len(t.v) for t in T.values()), 'driehoeken', sum(len(t.i) for t in T.values()) // 3, 'ver', len(V), flush=True)
def grondhoogte(x, y):
    r = np.zeros(len(x)); ix = np.floor(x / CH).astype(int); iy = np.floor(y / CH).astype(int)
    for k in set(zip(ix.tolist(), iy.tolist())):
        t = T.get(k); m = (ix == k[0]) & (iy == k[1])
        if t is not None and t.hg is not None: r[m] = t.hg[np.clip(np.floor(((k[1] + 1) * CH - y[m]) / 2).astype(int) + 1, 0, CH // 2 + 1), np.clip(np.floor((x[m] - k[0] * CH) / 2).astype(int) + 1, 0, CH // 2 + 1)]
    return r
def onderdoor(x, y):
    """ligt hier volgens de grondkaart een straat, pad, spoor of water (en geen pandvloer of erf)? Dan loopt de weg onder het gebouw door"""
    r = np.zeros(len(x), bool); ix = np.floor(x / CH).astype(int); iy = np.floor(y / CH).astype(int)
    for k in set(zip(ix.tolist(), iy.tolist())):
        t = T.get(k); m = (ix == k[0]) & (iy == k[1])
        if t is not None and 'klas' in t.d: g = np.frombuffer(t.d['klas'], 'u1').reshape(CH * 2, CH * 2) & 63; r[m] = ~np.isin(g[np.clip(np.floor(((k[1] + 1) * CH - y[m]) * 2).astype(int), 0, CH * 2 - 1), np.clip(np.floor((x[m] - k[0] * CH) * 2).astype(int), 0, CH * 2 - 1)], (0, 10, 13, 14, 18))
    return r
GEENRAAM = (8, 9, 12, 13, 14)   # industrie, schuur, kerk, blinde baksteen en theater blijven dicht
def werk(taak):
    """één tegel; ver=True: de verre panden, alleen grote gaten"""
    ver, ix, iy = taak; A = V if ver else T; t = A[(ix, iy)]; LOG = []; tot = dict(door=0, muren=0, m2=0., ramen=0, hoog=0, hoogm2=0.); SEG = []
    if not len(t.v): return taak, None, LOG, tot
    B = [A[(ix + a, iy + b)] for a in (0, -1, 1) for b in (0, -1, 1) if (ix + a, iy + b) in A and len(A[(ix + a, iy + b)].v)]; P = np.concatenate([b.punten() for b in B]); o = np.cumsum([0] + [len(b.v) for b in B]); I = np.concatenate([b.i.astype(np.int64).reshape(-1, 3) + o[k] for k, b in enumerate(B)]); eigen = I[:, 0] < len(t.v); AV = np.concatenate([b.v for b in B]); soort = AV['n'][I[:, 0], 3]
    dak = I[soort > 0]; muur = I[soort == 0]; D = P[dak]; M = P[muur]; RD = Rooster(D[:, :, :2].min(1), D[:, :, :2].max(1)) if len(D) else None; RM = Rooster(M[:, :, :2].min(1) - .3, M[:, :, :2].max(1) + .3) if len(M) else None
    v = t.v; pt = P[:len(v)]; nv0 = len(v); NV = []; NI = []
    sgn = 1.
    if len(M): k = muur[eigen[soort == 0]][:4000]; sgn = 1. if len(k) == 0 or np.median((np.cross(P[k[:, 1]] - P[k[:, 0]], P[k[:, 2]] - P[k[:, 0]])[:, :2] * v['n'][k[:, 0], :2]).sum(1)) >= 0 else -1.
    wm = np.where(v['n'][:, 3] == 0)[0]; wz0 = pt[wm, 2] - (v['u'][wm, 1].astype(float) - 100) / 100; wst = v['s'][wm][:, [0, 2, 3]].astype(np.int64) @ [65536, 256, 1]
    def huis(st, x, y):
        """(grondhoogte van het pand, bouwjaar) van de dichtstbijzijnde muur met dezelfde stijl"""
        m = wst == int(st[0]) * 65536 + int(st[2]) * 256 + int(st[3])
        if not m.any(): return float(grondhoogte(np.array([x]), np.array([y]))[0]), 1980
        k = np.argmin(np.hypot(pt[wm[m], 0] - x, pt[wm[m], 1] - y)); return float(wz0[m][k]), int(v['p'][wm[m][k], 3])
    def zet(a, b, o0, o1, st, fl, uit, rand, buur):
        """muur tussen a en b (x, noord, bovenkant) tot op o0 bij a en o1 bij b; rand = goothoogte erboven, buur = muur in hetzelfde vlak om ramen en maten van over te nemen"""
        if sgn * (uit[0] * -(b[1] - a[1]) + uit[1] * (b[0] - a[0])) < 0: a, b, o0, o1 = b, a, o1, o0
        L = math.hypot(b[0] - a[0], b[1] - a[1]); H4 = [(a, 0, a[2]), (b, L, b[2]), (b, L, o1), (a, 0, o0)]; q = np.zeros(4, PA); k = nv0 + sum(len(x) for x in NV); uv = None
        if buur >= 0:
            w = muur[buur]; p3 = P[w]; r = (p3[1] - p3[0]) if np.hypot(*(p3[1] - p3[0])[:2]) > np.hypot(*(p3[2] - p3[0])[:2]) else (p3[2] - p3[0]); r = r[:2] / max(np.hypot(*r[:2]), 1e-9); X = np.column_stack([p3[:, :2] @ r, p3[:, 2], np.ones(3)])
            if abs(np.linalg.det(X)) > .02:
                C = np.linalg.solve(X, AV['u'][w][:, :2].astype(float)); uv = np.array([[p[0] * r[0] + p[1] * r[1], z, 1.] for p, _, z in H4]) @ C
                if uv[:, 0].min() < -30 or uv.max() > 65000 or uv[:, 0].max() > AV['u'][w[0], 2] + 30 or uv[:, 1].min() < 0: uv = None
        if uv is not None: uv = np.column_stack([np.clip(uv, 0, 65535), np.tile(AV['u'][w[0], 2:4].astype(float), (4, 1))]); st = AV['s'][w[0]]; fl = int(st[1]) & ~8; yr = int(AV['p'][w[0], 3])
        else: z0, yr = huis(st, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); H = max(rand - z0, .5); uv = np.array([[s_ * 100, (z - z0) * 100 + 100, L * 100, H * 100] for _, s_, z in H4])
        for j, (p, s_, z) in enumerate(H4): q[j]['p'] = (np.clip(round((p[0] - (ix + .5) * CH) * 100), -32767, 32767), np.clip(round((p[1] - (iy + .5) * CH) * 100), -32767, 32767), round(z * 100), np.int16(np.uint16(yr & 65535))); q[j]['n'] = (round(uit[0] * 127), round(uit[1] * 127), 0, 0); q[j]['u'] = np.clip(np.round(uv[j]), 0, 65535); q[j]['s'] = (st[0], fl, st[2], st[3])
        NV.append(q); NI.append(np.array([k, k + 1, k + 2, k, k + 2, k + 3], '<u4')); tot['muren'] += 1; tot['m2'] += L * ((a[2] + b[2]) - o0 - o1) / 2
    # 1. dakranden waar de muur eronder ontbreekt, helemaal of voor een deel
    if len(D):
        # alle dakranden, ook die van twee driehoeken: een dubbelgevouwen dakstrookje deelt zijn rand ook. Randen midden in een dak vallen hieronder af
        ed = dak[eigen[soort > 0]]; E = np.concatenate([np.stack([ed[:, k], ed[:, (k + 1) % 3], ed[:, (k + 2) % 3]], 1) for k in range(3)])
        a, b, c = P[E[:, 0]], P[E[:, 1]], P[E[:, 2]]; e = b[:, :2] - a[:, :2]; L = np.hypot(e[:, 0], e[:, 1]); m = L > .1; E, a, b, c, e, L = E[m], a[m], b[m], c[m], e[m], L[m]; uit = np.stack([e[:, 1], -e[:, 0]], 1) / L[:, None]; dc = (uit * (c[:, :2] - a[:, :2])).sum(1); uit[dc > 0] *= -1; m = np.abs(dc) > .01; E, a, b, e, L, uit = E[m], a[m], b[m], e[m], L[m], uit[m]
        # stukken van een kwart meter (ver: een halve), en per stuk punten van het lagere dak (of de grond) tot de rand
        nk = np.ceil(L / (.5 if ver else .25)).astype(int); si = np.repeat(np.arange(len(E)), nk); kk = np.arange(len(si)) - np.repeat(np.cumsum(nk) - nk, nk); t0, t1 = kk / nk[si], (kk + 1) / nk[si]; p = a[si] + (b - a)[si] * ((t0 + t1) / 2)[:, None]; U_ = uit[si]
        hb = [dakhoogte(RD, D, p[:, 0] + U_[:, 0] * w, p[:, 1] + U_[:, 1] * w) for w in (.12, .3)]; h1 = np.maximum(*hb); gr = grondhoogte(p[:, 0] + U_[:, 0] * .3, p[:, 1] + U_[:, 1] * .3); opstraat = h1 < -1e8; zo = np.where(opstraat, gr - .1, h1); _, og = open_(p[:, 0], p[:, 1], p[:, 2], gr); weg_ = opstraat & onderdoor(p[:, 0] - U_[:, 0], p[:, 1] - U_[:, 1]) & onderdoor(p[:, 0] - U_[:, 0] * 2., p[:, 1] - U_[:, 1] * 2.); og = np.where(weg_, np.maximum(og, gr + 4.6), og); pui = og > zo; zo = np.maximum(zo, og); gat = p[:, 2] - zo; goed = np.where((h1 < p[:, 2] - .3) & (gat >= (2.4 if ver else .45)))[0]
        tot['door'] = int(weg_.sum()); smal = 1.5 if ver else .1; bijgang = open_(p[:, 0], p[:, 1], np.minimum(p[:, 2], gr + 4.), gr)[0] & ~open_(p[:, 0], p[:, 1], np.minimum(p[:, 2], gr + 4.), gr, smal)[0]   # vlak naast een gang: daar alleen spleten dicht, smaller dan een doorgang
        def mist(j, K):
            """per stuk j: K[j] punten in de hoogte, True waar de muur ontbreekt -> (stuk, hoogte onder, hoogte boven) per aaneengesloten gat"""
            r = np.repeat(np.arange(len(j)), K); q = np.arange(len(r)) - np.repeat(np.cumsum(K) - K, K); h = zo[j][r] + gat[j][r] * (q + .5) / K[r]; X = np.column_stack([p[j][r][:, :2], h]); weg, _ = open_(X[:, 0], X[:, 1], h, gr[j][r], smal); leeg = ~weg; leeg[leeg] = ~opmuur(RM, M, X[leeg], U_[j][r][leeg]); return r, q, leeg
        r, q, leeg = mist(goed, np.full(len(goed), 4)); kies = np.zeros(len(goed), bool); kies[r[leeg]] = True
        if not ver:   # ook vlak boven de grond en vlak onder de rand: een kier aan de voet of de top valt anders tussen de vier prikken door
            for h in (zo[goed] + .2, p[goed, 2] - .2): X = np.column_stack([p[goed, :2], h]); kies |= ~opmuur(RM, M, X, U_[goed]) & ~open_(X[:, 0], X[:, 1], h, gr[goed], smal)[0]
        goed = goed[kies]; GAT = []
        if len(goed):
            K = np.clip(np.ceil(gat[goed] / .2), 3, 260).astype(int); r, q, leeg = mist(goed, K); vo = leeg & ~np.r_[False, leeg[:-1] & (r[1:] == r[:-1])]; na = leeg & ~np.r_[leeg[1:] & (r[1:] == r[:-1]), False]
            for i0, i1 in zip(np.where(vo)[0], np.where(na)[0]):
                j = goed[r[i0]]; kn = K[r[i0]]; lo = zo[j] + gat[j] * q[i0] / kn; hi = zo[j] + gat[j] * (q[i1] + 1) / kn; top = q[i1] == kn - 1; bod = q[i0] == 0
                if hi - lo < (2. if ver else .35) and not (top and bod): continue
                GAT.append((j, lo, hi, top, bod))
        groep = {}; GEZET = []
        for j, lo, hi, top, bod in GAT:
            i = si[j]; st = v['s'][E[i, 0]]; A0 = a[i] + (b[i] - a[i]) * t0[j]; B0 = a[i] + (b[i] - a[i]) * t1[j]; plat = abs(a[i, 2] - b[i, 2]) < .05; rr = np.array([-uit[i, 1], uit[i, 0]])
            g = (round(math.atan2(uit[i, 1], uit[i, 0]) * 100), round(float(uit[i] @ a[i, :2]) * 10), round(a[i, 2] * 10), top, bod, bool(pui[j]), bool(bijgang[j]), *st[[0, 2, 3]].tolist()) if plat else ('schuin', i, top, bod, bool(pui[j]), bool(bijgang[j]))
            if (B0 - A0)[:2] @ rr < 0: A0, B0 = B0, A0
            groep.setdefault(g, []).append([float(A0[:2] @ rr), float(B0[:2] @ rr), A0, B0, lo, hi, st, uit[i], bool(opstraat[j]), j])
        for g, S in groep.items():
            top, bod, bui, spleet = g[3:7] if g[0] != 'schuin' else g[2:6]; S.sort(key=lambda x: x[0]); cur = S[0]
            for x in S[1:] + [None]:
                if x is not None and x[0] <= cur[1] + .06 and (top or abs(x[5] - cur[5]) < .5) and abs(x[4] - cur[4]) < (3. if bod and not bui else .5) and x[8] == cur[8]:
                    if x[1] > cur[1]: cur[1], cur[3] = x[1], x[3]
                    cur[4] = min(cur[4], x[4]); cur[5] = max(cur[5], x[5]); continue
                br = cur[1] - cur[0]; A0, B0 = cur[2].copy(), cur[3].copy(); rand = min(A0[2], B0[2]); lo, hi = cur[4], cur[5]
                if not top: A0[2] = min(A0[2], hi + .05); B0[2] = min(B0[2], hi + .05)
                hoog = (A0[2] + B0[2]) / 2 - lo
                m3 = [*(A0 + B0)[:2] / 2, lo, A0[2], br]; dubbel = any(max(abs(x_ - y_) for x_, y_ in zip(m3, m_)) < .15 for m_ in GEZET)   # daken op elkaar geven dezelfde wand vaker
                if not dubbel and not (spleet and br > 1.3) and br >= (3. if ver else .1) and br * hoog >= (15. if ver else .25):
                    GEZET.append(m3)
                    mid = (A0 + B0) / 2; bu = -1
                    if not top and len(M): bu = int(opmuur(RM, M, np.array([[mid[0], mid[1], hi + .3]]), cur[7][None], True)[0])
                    af = dakhoogte(RD, D, np.array([mid[0] + cur[7][0] * w for w in (.9, 1.6)]), np.array([mid[1] + cur[7][1] * w for w in (.9, 1.6)])).max(); on = lo - (0. if bui else .3 if bod else .05)
                    zet(A0, B0, min(on, A0[2] - .02), min(on, B0[2] - .02), cur[6], 2 if hoog >= 3 and br >= 3 and af < mid[2] - 2.5 else 0, cur[7], rand, bu)
                    if not ver and bod and cur[8] and not bui: SEG.append([A0[0] - (ix + .5) * CH, A0[1] - (iy + .5) * CH, B0[0] - (ix + .5) * CH, B0[1] - (iy + .5) * CH, lo, max(A0[2], B0[2])])
                    LOG.append([round(mid[0], 1), round(-mid[1], 1), round(lo, 1), round(max(A0[2], B0[2]), 1), round(br, 1), 'dak zonder muur' if top and bod else 'onderkant open' if bod else 'bovenkant open' if top else 'gat in de muur', int(cur[8]), int(ver)])
                if x is not None: cur = x
    if ver: return taak, (np.concatenate([v, *NV]), np.concatenate([t.i, *NI]), None) if NV else None, LOG, tot
    # 2. blinde muren die vrij boven de buren uitsteken krijgen ramen
    if len(M) and len(D):
        em = muur[eigen[soort == 0]]; k0 = em[:, 0]; blind = (v['s'][k0, 1] % 4 == 0) & (v['u'][k0, 2] >= 400); em = em[blind]; k0 = k0[blind]
        if len(em):
            c = P[em].mean(1); nn = v['n'][k0, :2].astype(float); nn /= np.maximum(np.hypot(nn[:, 0], nn[:, 1]), 1e-6)[:, None]; ar = np.linalg.norm(np.cross(P[em[:, 1]] - P[em[:, 0]], P[em[:, 2]] - P[em[:, 0]]), axis=1) / 2
            vrij = (dakhoogte(RD, D, c[:, 0] + nn[:, 0] * .5, c[:, 1] + nn[:, 1] * .5) < c[:, 2] - .3) & (dakhoogte(RD, D, c[:, 0] + nn[:, 0] * 1.3, c[:, 1] + nn[:, 1] * 1.3) < c[:, 2] - .3) & (c[:, 2] > grondhoogte(c[:, 0], c[:, 1]) + 1.)
            rec = np.unique(np.concatenate([v['n'][k0].view('u1').astype(np.int64), v['s'][k0].astype(np.int64), v['u'][k0, 2:4].astype(np.int64), np.round((c[:, :2] * nn).sum(1) / .1).astype(np.int64)[:, None]], 1), axis=0, return_inverse=True)[1].ravel(); at = np.bincount(rec, ar); av = np.bincount(rec, ar * vrij); zt = np.full(len(at), -1e9); zb = np.full(len(at), 1e9); np.maximum.at(zt, rec[vrij], P[em[vrij]][:, :, 2].max(1)); np.minimum.at(zb, rec[vrij], P[em[vrij]][:, :, 2].min(1))
            om = (av >= 14) & (av >= at * .4) & (zt - zb >= 5.)
            if om.any(): kk = np.unique(em[om[rec]]); v['s'][kk, 1] = (v['s'][kk, 1] & 252) | 2; tot['ramen'] += int(om.sum()); t.nieuw = True
    # 3. hoge bovenbouw (begint niet op de grond: vlag 8) is in het echt meestal woning of kantoor boven een winkelplint. Bit 64: ook daar ramen
    if len(M):
        em = muur[eigen[soort == 0]]; k0 = em[:, 0]; fl = v['s'][k0, 1].astype(np.int64); kies = ((fl & 8) > 0) & (fl % 4 > 0) & ((fl & 64) == 0) & (v['u'][k0, 2] >= 500) & (v['u'][k0, 3] >= 900) & ~np.isin(v['s'][k0, 0], GEENRAAM); em = em[kies]; k0 = k0[kies]
        if len(em):
            c = P[em].mean(1); nn = v['n'][k0, :2].astype(float); nn /= np.maximum(np.hypot(nn[:, 0], nn[:, 1]), 1e-6)[:, None]; ar = np.linalg.norm(np.cross(P[em[:, 1]] - P[em[:, 0]], P[em[:, 2]] - P[em[:, 0]]), axis=1) / 2
            rec = np.unique(np.concatenate([v['n'][k0].view('u1').astype(np.int64), v['s'][k0].astype(np.int64), v['u'][k0, 2:4].astype(np.int64), np.round((c[:, :2] * nn).sum(1) / .1).astype(np.int64)[:, None]], 1), axis=0, return_inverse=True)[1].ravel(); at = np.bincount(rec, ar); zt = np.full(len(at), -1e9); zb = np.full(len(at), 1e9); np.maximum.at(zt, rec, P[em][:, :, 2].max(1)); np.minimum.at(zb, rec, P[em][:, :, 2].min(1))
            om = (zt - zb >= 3.5) & (at >= 25)
            if om.any():
                # de goothoogte in de tegel is die aan de uiteinden; de wand loopt vaak hoger door. De ramen volgen de goothoogte, dus die gaat naar de echte bovenkant
                z0 = P[k0, 2] - (v['u'][k0, 1].astype(float) - 100) / 100; top = np.zeros(len(at)); np.maximum.at(top, rec, zt[rec] - z0)
                for g in np.where(om)[0]: kk = np.unique(em[rec == g]); v['s'][kk, 1] |= 64; v['u'][kk, 3] = np.maximum(v['u'][kk, 3], min(65535, int(round(top[g] * 100))))
                tot['hoog'] += int(om.sum()); tot['hoogm2'] += float(at[om].sum()); t.nieuw = True
    if not NV and not t.nieuw: return taak, None, LOG, tot
    return taak, (np.concatenate([v, *NV]), np.concatenate([t.i, *NI]), np.concatenate([t.muur, np.clip(np.round(np.array(SEG) * 100), -32767, 32767).astype('<i2')]) if SEG and t.muur is not None else t.muur), LOG, tot
if __name__ == '__main__':
    # buren lezen elkaars oude gegevens: pas na afloop wegschrijven
    with get_context('fork').Pool(min(8, os.cpu_count() or 2)) as pool: UIT = pool.map(werk, [(ver, *k) for ver, A in ((False, T), (True, V)) for k in sorted(A) if not ALLEEN or (ALLEEN[0] <= k[0] <= ALLEEN[2] and ALLEEN[1] <= k[1] <= ALLEEN[3])], chunksize=2)
    LOG = [q for u in UIT for q in u[2]]
    for ver in (False, True):
        U_ = [u for u in UIT if u[0][0] == ver]; s_ = lambda n: sum(u[3][n] for u in U_); r = {}
        for u in U_:
            for q in u[2]: r[q[5]] = r.get(q[5], 0) + 1
        print('ver:' if ver else 'dichtbij:', 'muren erbij', s_('muren'), 'in', sum(u[3]['muren'] > 0 for u in U_), 'tegels,', round(s_('m2')), 'm2', r, '; onderdoorgang', s_('door') / 2, 'm', '; blinde muren met ramen', s_('ramen'), '; hoge bovenbouw met ramen', s_('hoog'), 'wanden,', round(s_('hoogm2')), 'm2', flush=True)
    if LIJST: json.dump(LOG, open(LIJST, 'w'))
    if not DROOG:
        for (ver, *k), w, _, _ in UIT:
            if w: t = (V if ver else T)[tuple(k)]; t.v, t.i, t.muur = w; t.nieuw = True
        for t in T.values():
            if t.nieuw: t.schrijf()
        nb = 0
        for fn, (h, d) in VER.items():
            N = [k for k in h['b'] if V[tuple(k)].nieuw]
            for k in N: n = f'{k[0]}_{k[1]}'; q = V[tuple(k)]; d[n] = pakpand(q.v, q.i); h['s'][n][2:4] = [len(q.v), len(q.i)]
            if N: schrijfpak(fn, h, d); nb += 1
        print('geschreven', sum(t.nieuw for t in T.values()), 'tegels en', nb, 'verre blokken')
