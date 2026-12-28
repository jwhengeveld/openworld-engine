"""Stap 7b: gaten in gevels dichtzetten, op de kant-en-klare tegels (na tegels.py).

buildings.py laat een muur weg zodra het buurpand érgens hoger is, en maakt hem anders blind. Waar dat buurpand ter plekke juist
lager is, blijft er dan een gat (zwevend dak, toren zonder zijwand) of een kale muur zonder ramen hoog boven de buren.
Dit zoekt in de tegels zelf: 1. elke dakrand zonder muur eronder, en zet daar een muur tot op het lagere dak of de grond;
2. elke blinde muur die vrij boven de buren uitsteekt, en geeft die ramen.
3. elke hoge gevel die niet op de grond begint (vlag 8, bovenbouw): die bleef kaal omdat de shader bovenbouw boven 9 m geen ramen geeft.
   In het echt zijn dat meestal woningen of kantoren boven een winkelplint. Ze krijgen bit 64 en hun echte hoogte; de shader tekent dan ramen vanaf de tweede verdieping.
Plekken die het spel zelf opent (winkelpuien, de gangen en de koepel van het winkelcentrum) blijven open.
Mag vaker draaien: wat dicht is blijft zoals het is.

   python3 tools/dichtmuren.py [stad] [--droog] [--lijst uit.json]"""
import numpy as np, gzip, json, os, sys, math
HIER = os.path.dirname(os.path.abspath(__file__)); A_ = sys.argv[1:]; DROOG = '--droog' in A_; LIJST = A_[A_.index('--lijst') + 1] if '--lijst' in A_ else None
stad = next((a for i, a in enumerate(A_) if not a.startswith('-') and (i == 0 or A_[i - 1] != '--lijst')), os.environ.get('STAD', 'nieuwegein'))
OUT = os.path.join(HIER, '..', 'game', 'steden', stad, 'data'); CH = 250
PA = np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('u', '<u2', 4), ('s', 'u1', 4)])
KOEPEL = (-184.6, -103.5, 25. + 4.4) if stad == 'nieuwegein' else None   # middelpunt (x, z) en straal van de koepelhal, zie knip.py

# ---- in- en uitpakken, het spiegelbeeld van tegels.py ----
def in16(a): a = np.asarray(a); a = a.reshape(len(a), -1).astype('<i2').view('<u2'); d = np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), '<u2')).astype('<u2'); z = ((d << 1) ^ np.where(d & 0x8000, 0xffff, 0).astype('<u2')).astype('<u2'); return b''.join((z[:, i] & 255).astype('u1').tobytes() + (z[:, i] >> 8).astype('u1').tobytes() for i in range(a.shape[1]))
def in8(a): a = np.asarray(a); a = a.reshape(len(a), -1).astype('u1'); d = np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), 'u1')).astype('u1'); return b''.join(d[:, i].tobytes() for i in range(a.shape[1]))
def inrij(ix): ix = ix.astype(np.int64); h = np.maximum.accumulate(np.r_[-1, ix[:-1]]) + 1; c = h - ix; assert c.min() >= 0; return b''.join(((c >> s) & 255).astype('u1').tobytes() for s in (0, 8, 16))
def uit16(b, n, k): a = np.frombuffer(b, 'u1', n * 2 * k).reshape(k, 2, n).astype(np.uint32); z = a[:, 0] | (a[:, 1] << 8); d = (z >> 1) ^ np.where(z & 1, 0xffff, 0).astype(np.uint32); return (np.cumsum(d, axis=1, dtype=np.uint32) & 0xffff).astype('<u2').T.copy()
def uit8(b, n, k): return np.cumsum(np.frombuffer(b, 'u1', n * k).reshape(k, n), axis=1, dtype=np.uint8).T.copy()
def uitrij(b, n): a = np.frombuffer(b, 'u1', n * 3).reshape(3, n).astype(np.int64); c = a[0] | (a[1] << 8) | (a[2] << 16); z = (c == 0).astype(np.int64); return (np.cumsum(z) - z - c).astype('<u4')
class Tegel:
    def __init__(s, fn):
        s.fn = fn; b = gzip.decompress(open(fn, 'rb').read()); n = int(np.frombuffer(b, '<u4', 1)[0]); s.h = json.loads(b[4:4 + n]); r = b[4 + n:]; s.ix, s.iy = s.h['ix'], s.h['iy']; s.d = {k: r[v[0]:v[0] + v[1]] for k, v in s.h['s'].items()}; s.v = np.zeros(0, PA); s.i = np.zeros(0, '<u4'); s.nieuw = False
        if 'pand' in s.d:
            q = s.d['pand']; nv, ni = s.h['s']['pand'][2:4]; assert len(q) == nv * 24 + ni * 3, fn; v = np.zeros(nv, PA); v['p'] = uit16(q, nv, 4).view('<i2'); v['u'] = uit16(q[nv * 8:], nv, 4); v['n'] = uit8(q[nv * 16:], nv, 4).view('i1'); v['s'] = uit8(q[nv * 20:], nv, 4); s.v = v; s.i = uitrij(q[nv * 24:], ni); assert s.pak() == q, 'uitpakken klopt niet: ' + fn
        q = s.d.get('hoogte'); s.hg = uit16(q, len(q) // 2, 1).view('<i2').reshape(CH // 2 + 2, CH // 2 + 2) / 100. if q else None
    def pak(s): v = s.v; return in16(v['p']) + in16(v['u'].view('<i2')) + in8(v['n'].view('u1')) + in8(v['s']) + inrij(s.i)
    def schrijf(s):
        s.d['pand'] = s.pak(); o = 0
        for k, b in s.d.items(): m = s.h['s'][k]; m[0] = o; m[1] = len(b); o += len(b)
        s.h['s']['pand'][2:4] = [len(s.v), len(s.i)]; j = json.dumps(s.h, separators=(',', ':')).encode(); open(s.fn, 'wb').write(gzip.compress(np.uint32(len(j)).tobytes() + j + b''.join(s.d.values()), 9, mtime=0))
    def punten(s): p = s.v['p'].astype(np.float64); return np.stack([p[:, 0] / 100 + (s.ix + .5) * CH, p[:, 1] / 100 + (s.iy + .5) * CH, p[:, 2] / 100], 1)   # x, noord, hoogte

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
def opmuur(R, M, P):
    """ligt elk punt (x, noord, hoogte) op een bestaande muur?"""
    r = np.zeros(len(P), bool)
    if not len(M): return r
    q, t = R.paren(P[:, 0], P[:, 1]); a = M[t, 0]; e0 = M[t, 1] - a; e1 = M[t, 2] - a; n = np.cross(e0, e1); l = np.linalg.norm(n, axis=1); ok = l > 1e-6; n = n / np.where(ok, l, 1)[:, None]; w = P[q] - a; d = (w * n).sum(1); w = w - n * d[:, None]
    d00 = (e0 * e0).sum(1); d01 = (e0 * e1).sum(1); d11 = (e1 * e1).sum(1); d20 = (w * e0).sum(1); d21 = (w * e1).sum(1); dn = d00 * d11 - d01 * d01; dn = np.where(np.abs(dn) < 1e-12, 1e-12, dn); b1 = (d11 * d20 - d01 * d21) / dn; b2 = (d00 * d21 - d01 * d20) / dn
    r[q[ok & (np.abs(d) < .25) & (b1 > -.04) & (b2 > -.04) & (b1 + b2 < 1.04)]] = True; return r

# ---- wat open hoort te blijven (spelassen: z = -noord) ----
W_ = json.load(open(os.path.join(OUT, 'winkels.json'))) if os.path.exists(os.path.join(OUT, 'winkels.json')) else {}
PUI = np.array([[r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], r[16]] for r in W_.get('puien', [])], float).reshape(-1, 10); GANG = [(np.array(p, float), h, f) for p, h, f in W_.get('gangen', {}).values()]
if stad == 'nieuwegein': GANG.append((np.array([(-195.4, -102.2), (-190.2, -99), (-187.4, -92.3), (-179.8, -92.3), (-178.3, -99.4), (-173, -102.4)]), 8.4, W_.get('vloer', 2.75)))
def bijveelhoek(p, x, z, r):
    """binnen de veelhoek of minder dan r van de rand"""
    a = p; b = np.roll(p, -1, 0); binnen = np.zeros(len(x), bool); dicht = np.zeros(len(x), bool)
    for (x0, z0), (x1, z1) in zip(a, b):
        if z0 != z1: binnen ^= ((z0 > z) != (z1 > z)) & (x < (x1 - x0) * (z - z0) / (z1 - z0) + x0)
        ex, ez = x1 - x0, z1 - z0; t = np.clip(((x - x0) * ex + (z - z0) * ez) / max(ex * ex + ez * ez, 1e-9), 0, 1); dicht |= np.hypot(x - x0 - ex * t, z - z0 - ez * t) < r
    return binnen | dicht
def open_(x, y, h, grond):
    """(blijft open, ondergrens voor een muur) op (x, noord) ter hoogte h"""
    z = -y; weg = np.zeros(len(x), bool); onder = np.full(len(x), -1e9)
    for p, hh, f in GANG:
        if np.abs(x - p[:, 0].mean()).min(initial=1e9) > 400: continue
        weg |= bijveelhoek(p, x, z, 1.5) & (h < (grond if f is None else f) + hh + 1.5)
    if KOEPEL: weg |= (np.hypot(x - KOEPEL[0], z - KOEPEL[1]) < KOEPEL[2] + 1.5) & (z < -106.8) & (h < W_.get('vloer', 2.75) + 31.5)
    for ax, az, bx, bz, nx, nz, d, Wd, o, vl in PUI:
        if not ((abs(x - ax) < 60) & (abs(z - az) < 60)).any(): continue
        w = math.hypot(bx - ax, bz - az); ux, uz = (bx - ax) / max(w, 1e-6), (bz - az) / max(w, 1e-6); mx, mz = (ax + bx) / 2 + ux * (o if d else 0), (az + bz) / 2 + uz * (o if d else 0); a = (x - mx) * ux + (z - mz) * uz; b = -((x - mx) * nx + (z - mz) * nz); m = (np.abs(a) < (Wd if d else w) / 2 + 1.2) & (b > -2.) & (b < (d if d else 1.6) + 1.2)
        weg |= m & (h < vl + 5.4); onder = np.where(m, np.maximum(onder, vl + 4.6), onder)
    return weg, onder

# ---- het werk per tegel, met de acht buren erbij ----
import glob
T = {}
for fn in sorted(glob.glob(os.path.join(OUT, 't', '*.bin'))): t = Tegel(fn); T[(t.ix, t.iy)] = t
print('tegels', len(T), 'punten', sum(len(t.v) for t in T.values()), 'driehoeken', sum(len(t.i) for t in T.values()) // 3, flush=True)
def grondhoogte(x, y):
    r = np.zeros(len(x)); ix = np.floor(x / CH).astype(int); iy = np.floor(y / CH).astype(int)
    for k in set(zip(ix.tolist(), iy.tolist())):
        t = T.get(k); m = (ix == k[0]) & (iy == k[1])
        if t is not None and t.hg is not None: r[m] = t.hg[np.clip(np.floor(((k[1] + 1) * CH - y[m]) / 2).astype(int) + 1, 0, CH // 2 + 1), np.clip(np.floor((x[m] - k[0] * CH) / 2).astype(int) + 1, 0, CH // 2 + 1)]
    return r
LOG = []; tot = dict(muren=0, m2=0., ramen=0, tegels=0, hoog=0, hoogm2=0.); WERK = []; GEENRAAM = (8, 9, 12, 13, 14)   # industrie, schuur, kerk, blinde baksteen en theater blijven dicht
for (ix, iy), t in sorted(T.items()):
    if not len(t.v): continue
    B = [T[(ix + a, iy + b)] for a in (0, -1, 1) for b in (0, -1, 1) if (ix + a, iy + b) in T and len(T[(ix + a, iy + b)].v)]; P = np.concatenate([b.punten() for b in B]); o = np.cumsum([0] + [len(b.v) for b in B]); I = np.concatenate([b.i.astype(np.int64).reshape(-1, 3) + o[k] for k, b in enumerate(B)]); eigen = I[:, 0] < len(t.v); soort = np.concatenate([b.v['n'][:, 3] for b in B])[I[:, 0]]
    dak = I[soort > 0]; muur = I[soort == 0]; D = P[dak]; M = P[muur]; RD = Rooster(D[:, :, :2].min(1), D[:, :, :2].max(1)) if len(D) else None; RM = Rooster(M[:, :, :2].min(1) - .3, M[:, :, :2].max(1) + .3) if len(M) else None
    v = t.v; pt = P[:len(v)]; nv0 = len(v); NV = []; NI = []
    sgn = 1.
    if len(M): k = muur[eigen[soort == 0]][:4000]; sgn = 1. if np.median((np.cross(P[k[:, 1]] - P[k[:, 0]], P[k[:, 2]] - P[k[:, 0]])[:, :2] * v['n'][k[:, 0], :2]).sum(1)) >= 0 else -1.
    wm = np.where(v['n'][:, 3] == 0)[0]; wz0 = pt[wm, 2] - (v['u'][wm, 1].astype(float) - 100) / 100; wst = v['s'][wm][:, [0, 2, 3]].astype(np.int64) @ [65536, 256, 1]
    def huis(st, x, y):
        """(grondhoogte van het pand, bouwjaar) van de dichtstbijzijnde muur met dezelfde stijl"""
        m = wst == int(st[0]) * 65536 + int(st[2]) * 256 + int(st[3])
        if not m.any(): return float(grondhoogte(np.array([x]), np.array([y]))[0]), 1980
        k = np.argmin(np.hypot(pt[wm[m], 0] - x, pt[wm[m], 1] - y)); return float(wz0[m][k]), int(v['p'][wm[m][k], 3])
    def zet(a, b, onder, st, fl, uit):
        """muur van a naar b (x, noord, hoogte aan de bovenkant) tot op 'onder'"""
        if sgn * (uit[0] * -(b[1] - a[1]) + uit[1] * (b[0] - a[0])) < 0: a, b = b, a
        L = math.hypot(b[0] - a[0], b[1] - a[1]); z0, yr = huis(st, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); H = max(min(a[2], b[2]) - z0, .5); q = np.zeros(4, PA); k = nv0 + sum(len(x) for x in NV)
        for j, (p, s_, z) in enumerate([(a, 0, a[2]), (b, L, b[2]), (b, L, onder), (a, 0, onder)]): q[j]['p'] = (np.clip(round((p[0] - (ix + .5) * CH) * 100), -32767, 32767), np.clip(round((p[1] - (iy + .5) * CH) * 100), -32767, 32767), round(z * 100), np.int16(np.uint16(yr))); q[j]['n'] = (round(uit[0] * 127), round(uit[1] * 127), 0, 0); q[j]['u'] = np.clip([s_ * 100, (z - z0) * 100 + 100, L * 100, H * 100], 0, 65535); q[j]['s'] = (st[0], fl, st[2], st[3])
        NV.append(q); NI.append(np.array([k, k + 1, k + 2, k, k + 2, k + 3], '<u4')); tot['muren'] += 1; tot['m2'] += L * ((a[2] + b[2]) / 2 - onder)
        if LIJST: LOG.append([round((a[0] + b[0]) / 2, 1), round(-(a[1] + b[1]) / 2, 1), round(onder, 1), round(max(a[2], b[2]), 1), round(L, 1), fl])
    # 1. dakranden zonder muur
    if len(D):
        ed = dak[eigen[soort > 0]]; key = np.unique(np.round(P * 100).astype(np.int64) @ np.array([1 << 42, 1 << 21, 1]) , return_inverse=True)[1].ravel(); n = int(key.max()) + 1
        alle = np.concatenate([np.minimum(key[dak[:, k]], key[dak[:, (k + 1) % 3]]) * n + np.maximum(key[dak[:, k]], key[dak[:, (k + 1) % 3]]) for k in range(3)]); u, c = np.unique(alle, return_counts=True); los = u[c == 1]
        E = np.concatenate([np.stack([ed[:, k], ed[:, (k + 1) % 3], ed[:, (k + 2) % 3]], 1) for k in range(3)]); ek = np.minimum(key[E[:, 0]], key[E[:, 1]]) * n + np.maximum(key[E[:, 0]], key[E[:, 1]]); E = E[np.isin(ek, los) & (key[E[:, 0]] != key[E[:, 1]])]
        a, b, c = P[E[:, 0]], P[E[:, 1]], P[E[:, 2]]; e = b[:, :2] - a[:, :2]; L = np.hypot(e[:, 0], e[:, 1]); m = L > .3; E, a, b, c, e, L = E[m], a[m], b[m], c[m], e[m], L[m]; uit = np.stack([e[:, 1], -e[:, 0]], 1) / L[:, None]; dc = (uit * (c[:, :2] - a[:, :2])).sum(1); uit[dc > 0] *= -1; m = np.abs(dc) > .01; E, a, b, e, L, uit = E[m], a[m], b[m], e[m], L[m], uit[m]
        nodig = np.zeros(len(E), int); onder = np.full(len(E), 1e9)
        for tt in (.2, .5, .8):
            p = a + (b - a) * tt; q = p[:, :2] + uit * .3; q2 = p[:, :2] + uit * .9; h1 = dakhoogte(RD, D, q[:, 0], q[:, 1]); h2 = dakhoogte(RD, D, q2[:, 0], q2[:, 1]); gr = grondhoogte(q[:, 0], q[:, 1]); zo = np.where(h1 > -1e8, h1, gr); weg, og = open_(p[:, 0], p[:, 1], p[:, 2], gr); zo = np.maximum(zo, og); gat = p[:, 2] - zo
            vrij = (h1 < p[:, 2] - .3) & (h2 < p[:, 2] - .3) & (gat >= 1.) & ~weg; pp = p.copy(); pp[:, 2] -= np.minimum(.5, gat / 2); vrij[vrij] &= ~opmuur(RM, M, pp[vrij]); nodig += vrij; onder = np.where(vrij, np.minimum(onder, zo), onder)
        k = np.where(nodig >= 2)[0]; st = v['s'][E[k, 0]]; groep = {}
        for j, i in enumerate(k):
            plat = abs(a[i, 2] - b[i, 2]) < .05; g = (round(math.atan2(uit[i, 1], uit[i, 0]) * 100), round(float(uit[i] @ a[i, :2]) * 10), round(a[i, 2] * 10), *st[j][[0, 2, 3]].tolist()) if plat else ('schuin', i); r = np.array([-uit[i, 1], uit[i, 0]]); groep.setdefault(g, []).append((float(a[i, :2] @ r), float(b[i, :2] @ r), a[i], b[i], onder[i] - .3, st[j], uit[i]))
        for g in groep.values():
            g = sorted([(min(x[0], x[1]), max(x[0], x[1]), *(x[2:4] if x[0] <= x[1] else x[3:1:-1]), *x[4:]) for x in g], key=lambda x: x[0]); cur = list(g[0])
            for x in g[1:] + [None]:
                if x is not None and x[0] <= cur[1] + .06 and abs(x[4] - cur[4]) < 3.: cur[1] = max(cur[1], x[1]); cur[3] = x[3] if x[1] >= cur[1] else cur[3]; cur[4] = min(cur[4], x[4]); continue
                hoog = (cur[2][2] + cur[3][2]) / 2 - cur[4]; zet(cur[2], cur[3], cur[4], cur[5], 2 if hoog >= 3 and cur[1] - cur[0] >= 3 else 0, cur[6])
                if x is not None: cur = list(x)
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
    if NV: WERK.append((t, np.concatenate(NV), np.concatenate(NI))); tot['tegels'] += 1
for t, nv, ni in WERK: t.v = np.concatenate([t.v, nv]); t.i = np.concatenate([t.i, ni]); t.nieuw = True
print('muren erbij', tot['muren'], 'in', tot['tegels'], 'tegels,', round(tot['m2']), 'm2; blinde muren met ramen', tot['ramen'], '; hoge bovenbouw met ramen', tot['hoog'], 'wanden,', round(tot['hoogm2']), 'm2', flush=True)
if LIJST: json.dump(LOG, open(LIJST, 'w'))
if not DROOG:
    n = 0
    for t in T.values():
        if t.nieuw: t.schrijf(); n += 1
    print('geschreven', n, 'tegels')
