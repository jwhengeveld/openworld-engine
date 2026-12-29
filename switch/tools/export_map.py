"""Exports city roads, water quads, buildings (with Street View RGB colors when available),
and trees from game/steden/<id>/ into compact NGW1 binary format:
  - switch/romfs/cities/<id>/world.bin  (multi-city RomFS & SD-card city pack)
  - switch/romfs/cities/<id>/stad.json  (naam, regio, versie en controlegetal voor het startscherm)
With --uit <map> only world.bin is written there (tools/uitgeven.mjs, for a city package).
"""
import argparse
import gzip
import hashlib
import json
import math
import os
import struct
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def parse_args():
    p = argparse.ArgumentParser(description='Exporteer stad naar Switch NGW1 world.bin')
    p.add_argument('--stad', default='nieuwegein', help='Stad-id onder game/steden/')
    p.add_argument('--uit', help='zet alleen world.bin in deze map (voor een stadspakket); romfs blijft zoals het is')
    return p.parse_args()


ARGS = parse_args()
STAD_ID = ARGS.stad.strip().lower()
STAD_DIR = os.path.join(ROOT, 'game', 'steden', STAD_ID)
STAD_JSON = json.load(open(os.path.join(STAD_DIR, 'stad.json'), encoding='utf-8'))
DATA_DIR = os.path.normpath(os.path.join(ROOT, 'game', STAD_JSON['data'])) if STAD_JSON.get('data') else os.path.join(STAD_DIR, 'data')

OUT_BIN = os.path.join(ARGS.uit or os.path.join(ROOT, 'switch', 'romfs', 'cities', STAD_ID), 'world.bin')
os.makedirs(os.path.dirname(OUT_BIN), exist_ok=True)

# World bounds from stad.json venster
V = STAD_JSON.get('venster', {'x': -2500.0, 'z': -4000.0, 'w': 6000.0, 'h': 7750.0})
GEB_X, GEB_Z, GEB_W, GEB_H = float(V['x']), float(V['z']), float(V['w']), float(V['h'])


def load_pak(path):
    raw = open(path, 'rb').read()
    if raw[:2] == b'\x1f\x8b':
        raw = gzip.decompress(raw)
    hl = struct.unpack_from('<I', raw, 0)[0]
    h = json.loads(raw[4:4 + hl])
    return h, raw, 4 + hl


def vlak8(buf, o, n, kol):
    out = np.zeros((n, kol), dtype=np.uint8)
    for c in range(kol):
        col = np.frombuffer(buf, dtype=np.uint8, count=n, offset=o)
        out[:, c] = (np.cumsum(col, dtype=np.uint32) & 255).astype(np.uint8)
        o += n
    return out, o


def vlak16(buf, o, n, kol):
    out = np.zeros((n, kol), dtype=np.int16)
    for c in range(kol):
        lo = np.frombuffer(buf, dtype=np.uint8, count=n, offset=o).astype(np.uint16)
        hi = np.frombuffer(buf, dtype=np.uint8, count=n, offset=o + n).astype(np.uint16)
        z = lo | (hi << 8)
        d = ((z >> 1) ^ (-(z & 1))).astype(np.int32)
        out[:, c] = np.cumsum(d, dtype=np.int32).astype(np.int16)
        o += 2 * n
    return out, o


def vlak24(buf, o, n, kol, scale=1.0):
    out = np.zeros((n, kol), dtype=np.float32)
    for c in range(kol):
        b0 = np.frombuffer(buf, dtype=np.uint8, count=n, offset=o).astype(np.int32)
        b1 = np.frombuffer(buf, dtype=np.uint8, count=n, offset=o + n).astype(np.int32)
        b2 = np.frombuffer(buf, dtype=np.uint8, count=n, offset=o + 2 * n).astype(np.int32)
        z = b0 | (b1 << 8) | (b2 << 16)
        d = (z >> 1) ^ (-(z & 1))
        out[:, c] = np.cumsum(d, dtype=np.int64).astype(np.float32) * scale
        o += 3 * n
    return out, o


# Load optional Street View color maps (600x775 RGBA)
def load_optional_rgba(path):
    if os.path.exists(path):
        return np.array(Image.open(path).convert('RGBA'))
    return None


sv_road = load_optional_rgba(os.path.join(DATA_DIR, 'straatkleur.png'))
sv_fac = load_optional_rgba(os.path.join(DATA_DIR, 'gevelkleur.png'))


def sample_sv(img, wx, wz, fallback):
    if img is None:
        return fallback
    ih, iw = img.shape[:2]
    px = int((wx - GEB_X) / GEB_W * iw)
    pz = int((wz - GEB_Z) / GEB_H * ih)
    if 0 <= px < iw and 0 <= pz < ih:
        r, g, b, a = img[pz, px]
        if a >= 30:
            return float(r) / 255.0, float(g) / 255.0, float(b) / 255.0
    return fallback


# 1. Decode road network (net.bin)
nh, nb, no = load_pak(os.path.join(DATA_DIR, 'net.bin'))
wo, _, n_edges = nh['s']['weg']
a_e, o = vlak16(nb, no + wo, n_edges, 4)
k_e, _ = vlak8(nb, o, n_edges, 2)
po, _, n_pts = nh['s']['punt']
P, _ = vlak24(nb, no + po, n_pts, 2, 0.01)
P[:, 1] = -P[:, 1]

MAX_WEGEN = 7800   # het programma neemt er 8000 aan
RAND_X, RAND_Z = 1500.0, 2400.0   # dezelfde grens als NET_RAND in source/verkeersnet.h


def vereenvoudig(pts, marge):
    """punten weglaten die minder dan marge meter van de rechte lijn liggen; begin en eind blijven, dus wegen blijven aan elkaar"""
    houd = [False] * len(pts)
    houd[0] = houd[-1] = True
    werk = [(0, len(pts) - 1)]
    while werk:
        i, j = werk.pop()
        if j - i < 2:
            continue
        (ax, az), (bx, bz) = pts[i], pts[j]
        dx, dz = bx - ax, bz - az
        ll = dx * dx + dz * dz
        ver, plek = -1.0, i
        for m in range(i + 1, j):
            px, pz = pts[m][0] - ax, pts[m][1] - az
            t = max(0.0, min(1.0, (px * dx + pz * dz) / ll)) if ll > 0 else 0.0
            d = math.hypot(px - t * dx, pz - t * dz)
            if d > ver:
                ver, plek = d, m
        if ver > marge:
            houd[plek] = True
            werk += [(i, plek), (plek, j)]
    return [q for q, h in zip(pts, houd) if h]


# Alleen wegen die samen een geheel vormen: het spel zoekt er zijn route over, en een los stukje straat is niet te bereiken
randen = []
ptr = 0
for i in range(n_edges):
    cnt = int(a_e[i, 3]) & 0xFFFF
    k = int(k_e[i, 0])
    pts_e = P[ptr:ptr + cnt]
    ptr += cnt
    if k > 5 or cnt < 2:
        continue
    if np.any(np.abs(pts_e[:, 0]) > RAND_X) or np.any(np.abs(pts_e[:, 1]) > RAND_Z):
        continue
    randen.append((k, int(a_e[i, 0]) & 0xFFFF, int(a_e[i, 1]) & 0xFFFF, [(float(x), float(z)) for x, z in pts_e]))
baas = {}


def kop(n):
    while baas.setdefault(n, n) != n:
        baas[n] = baas[baas[n]]
        n = baas[n]
    return n


def grootste(rr):
    baas.clear()
    for _, van, naar, _p in rr:
        baas[kop(van)] = kop(naar)
    lengte = {}
    for _, van, _n, p in rr:
        lengte[kop(van)] = lengte.get(kop(van), 0.0) + sum(math.dist(p[j], p[j + 1]) for j in range(len(p) - 1))
    beste = max(lengte, key=lengte.get)
    return [r for r in rr if kop(r[1]) == beste]


randen = grootste(randen)
for marge in (0.35, 0.6, 1.0, 1.6):
    lijnen = [(r, vereenvoudig(r[3], marge)) for r in randen]
    if sum(len(q) - 1 for _, q in lijnen) <= MAX_WEGEN:
        break
else:
    # nog te veel: de kleinste straten het verst van het midden vallen af
    lijnen.sort(key=lambda t: (t[0][0], min(abs(x) + abs(z) for x, z in t[1])))
    while sum(len(q) - 1 for _, q in lijnen) > MAX_WEGEN:
        lijnen.pop()
    houd = {id(r) for r in grootste([r for r, _ in lijnen])}
    lijnen = [t for t in lijnen if id(t[0]) in houd]

roads = []
for (k, _van, _naar, _p), pts_e in lijnen:
    w = 9.6 if k == 0 else 7.8 if k == 1 else 6.4 if k == 2 else 5.0
    for pa, pb in zip(pts_e, pts_e[1:]):
        if pa == pb:
            continue
        mx, mz = 0.5 * (pa[0] + pb[0]), 0.5 * (pa[1] + pb[1])
        cr, cg, cb = sample_sv(sv_road, mx, mz, (0.28, 0.28, 0.30))
        # Clamp road darkness for crisp visibility on Switch LCD/TV
        cr = max(0.18, min(0.62, cr))
        cg = max(0.18, min(0.62, cg))
        cb = max(0.19, min(0.65, cb))
        roads.append((pa[0], pa[1], pb[0], pb[1], w, cr, cg, cb, k))

roads.sort(key=lambda s: (s[8], abs(s[0]) + abs(s[1])))

# 2. Decode kaart grid (2m/px) from basis.bin!
bh, bb, bo = load_pak(os.path.join(DATA_DIR, 'basis.bin'))
k_off, k_len, k_w = bh['s']['kaart']
k_h = k_len // k_w
kaart = np.frombuffer(bb, dtype=np.uint8, count=k_len, offset=bo + k_off).reshape((k_h, k_w))

# Slice city core, net zo groot als het wegennet
cx0 = max(0, int((-RAND_X - GEB_X) / 2.0))
cx1 = min(k_w, int((RAND_X - GEB_X) / 2.0))
cz0 = max(0, int((-RAND_Z - GEB_Z) / 2.0))
cz1 = min(k_h, int((RAND_Z - GEB_Z) / 2.0))
sub = kaart[cz0:cz1, cx0:cx1]

# 2a. Extract real WATER quads (CLS.water == 17) via 8x8 block (16m) horizontal run merging
BLOCK_W = 8
bh_w, bw_w = sub.shape[0] // BLOCK_W, sub.shape[1] // BLOCK_W
water_mask = (sub[:bh_w * BLOCK_W, :bw_w * BLOCK_W] == 17).reshape(bh_w, BLOCK_W, bw_w, BLOCK_W).mean(axis=(1, 3)) > 0.35
waters = []
for rz in range(bh_w):
    c = 0
    while c < bw_w:
        if water_mask[rz, c]:
            c0 = c
            while c < bw_w and water_mask[rz, c]:
                c += 1
            x0 = GEB_X + (cx0 + c0 * BLOCK_W) * 2.0
            x1 = GEB_X + (cx0 + c * BLOCK_W) * 2.0
            z0 = GEB_Z + (cz0 + rz * BLOCK_W) * 2.0
            z1 = z0 + BLOCK_W * 2.0
            waters.append((x0, z0, x1, z1))
        else:
            c += 1
# Keep largest/widest water rectangles (Merwedekanaal, Doorslag, Park Oudegein)
waters.sort(key=lambda q: -((q[2] - q[0]) * (q[3] - q[1])))
waters = waters[:1500]

# Punten om de twee meter over alle wegen, met de halve breedte erbij: daar mag geen gebouw of boom staan
_pt = []
for x0, z0, x1, z1, w, _r, _g, _b, _k in roads:
    n = max(1, int(math.hypot(x1 - x0, z1 - z0) / 2.0))
    t = np.linspace(0.0, 1.0, n + 1)
    _pt.append(np.stack([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, np.full(n + 1, w * 0.5)], axis=1))
WEGPUNT = np.concatenate(_pt)
_vak = {}
for _i, _q in enumerate(map(tuple, np.floor(WEGPUNT[:, :2] / 32.0).astype(int))):
    _vak.setdefault(_q, []).append(_i)


def wegpunten_bij(x, z, straal=32.0):
    """de wegpunten in de vakken om (x, z) heen; alle punten zijn er te veel om steeds na te lopen"""
    i = [n for a in range(int((x - straal) // 32), int((x + straal) // 32) + 1)
         for b in range(int((z - straal) // 32), int((z + straal) // 32) + 1) for n in _vak.get((a, b), ())]
    return WEGPUNT[i]


def vrij_van_weg(x0, z0, x1, z1):
    """snijdt van de rechthoek het kleinste stuk af waarmee hij van de weg af is; None als er te weinig overblijft"""
    punten = wegpunten_bij((x0 + x1) / 2, (z0 + z1) / 2, max(x1 - x0, z1 - z0) / 2 + 8.0)
    ruim = punten[:, 2] + 1.2
    raak = (punten[:, 0] > x0 - ruim) & (punten[:, 0] < x1 + ruim) & (punten[:, 1] > z0 - ruim) & (punten[:, 1] < z1 + ruim)
    if raak.any():
        q, r = punten[raak], ruim[raak]
        keus = [(float((q[:, 0] + r).max()), z0, x1, z1), (x0, z0, float((q[:, 0] - r).min()), z1),
                (x0, float((q[:, 1] + r).max()), x1, z1), (x0, z0, x1, float((q[:, 1] - r).min()))]
        x0, z0, x1, z1 = max(keus, key=lambda k: max(0.0, k[2] - k[0]) * max(0.0, k[3] - k[1]))
    return (x0, z0, x1, z1) if x1 - x0 >= 5.0 and z1 - z0 >= 5.0 else None


# 2b. Extract real BUILDING footprints (CLS.building == 18) via blocks of 24m or more
MAX_GEBOUWEN = 3900   # het programma neemt er 4000 aan
# het fijnste raster waarbij de hele stad erin past; anders zou de rand van een grote stad leeg zijn
for BLOCK_B in (12, 14, 16, 18, 20, 24):
    bh_b, bw_b = sub.shape[0] // BLOCK_B, sub.shape[1] // BLOCK_B
    b_frac = (sub[:bh_b * BLOCK_B, :bw_b * BLOCK_B] == 18).reshape(bh_b, BLOCK_B, bw_b, BLOCK_B).mean(axis=(1, 3))
    if int((b_frac >= 0.28).sum()) <= MAX_GEBOUWEN * 1.08:
        break

# Prominent Cityplaza/Stadshuis landmarks (guaranteed exact heights); alleen waar de kaart van Nieuwegein ligt
IS_NIEUWEGEIN = os.path.basename(os.path.dirname(DATA_DIR.rstrip(os.sep))) == 'nieuwegein'
LANDMARKS = [
    (-185.0, -105.0, 86.0, 48.0, 18.0, 0.62, 0.59, 0.54),
    (-112.0, -125.0, 36.0, 32.0, 34.0, 0.56, 0.58, 0.62),
    (-265.0, -90.0,  42.0, 34.0, 24.0, 0.58, 0.42, 0.34),
    (-80.0,  -45.0,  32.0, 26.0, 26.0, 0.68, 0.62, 0.52),
    (-145.0, -200.0, 44.0, 28.0, 20.0, 0.54, 0.38, 0.28),
    (40.0,   -120.0, 34.0, 28.0, 22.0, 0.66, 0.62, 0.58),
] if IS_NIEUWEGEIN else []
buildings = []
for lx, lz, lw, ld, lh, *kleur in LANDMARKS:
    v = vrij_van_weg(lx - lw / 2, lz - ld / 2, lx + lw / 2, lz + ld / 2)
    if v:
        buildings.append(((v[0] + v[2]) / 2, (v[1] + v[3]) / 2, v[2] - v[0], v[3] - v[1], lh, *kleur))

rng = np.random.default_rng(1337)
cands = []
for rz in range(bh_b):
    for rx in range(bw_b):
        f = float(b_frac[rz, rx])
        if f < 0.28:
            continue
        bx = GEB_X + (cx0 + (rx + 0.5) * BLOCK_B) * 2.0
        bz = GEB_Z + (cz0 + (rz + 0.5) * BLOCK_B) * 2.0
        if any(math.hypot(bx - lx, bz - lz) < max(lw, ld) * 0.65 + 14.0 for lx, lz, lw, ld, _, _, _, _ in LANDMARKS):
            continue
        dist = math.hypot(bx + 60.0, bz + 40.0)
        cands.append((dist, bx, bz, f, rz, rx))

# Prioritize closest real Nieuwegein buildings around Cityplaza/Noordstedeweg/Vreeswijk/Galecop
cands.sort(key=lambda t: t[0])
for dist, bx, bz, f, rz, rx in cands:
    if len(buildings) >= MAX_GEBOUWEN:
        break
    # de rechthoek om wat er in dit vak echt gebouwd is
    vak = sub[rz * BLOCK_B:(rz + 1) * BLOCK_B, rx * BLOCK_B:(rx + 1) * BLOCK_B] == 18
    kol, rij = np.flatnonzero(vak.any(axis=0)), np.flatnonzero(vak.any(axis=1))
    hx, hz = GEB_X + (cx0 + rx * BLOCK_B) * 2.0, GEB_Z + (cz0 + rz * BLOCK_B) * 2.0
    v = vrij_van_weg(hx + kol[0] * 2.0, hz + rij[0] * 2.0, hx + (kol[-1] + 1) * 2.0, hz + (rij[-1] + 1) * 2.0)
    if not v:
        continue
    bx, bz, bw, bd = (v[0] + v[2]) / 2, (v[1] + v[3]) / 2, v[2] - v[0], v[3] - v[1]
    bh_m = float(rng.uniform(13.0, 32.0) if dist < 290.0 else rng.uniform(7.5, 16.5))
    cr, cg, cb = sample_sv(sv_fac, bx, bz, (0.58, 0.42, 0.34))
    buildings.append((bx, bz, bw, bd, bh_m, cr, cg, cb))

# 2c. Extract real TREES from basis.bin (up to 600)
t_off, t_len, t_cnt = bh['s']['boom']
trees_raw, _ = vlak16(bb, bo + t_off, t_cnt, 2)
trees = []
MAX_BOMEN = 1900      # het programma neemt er 2000 aan
binnen = np.abs(trees_raw[:, :2].astype(np.float32) * 0.1)
trees_raw = trees_raw[(binnen[:, 0] < RAND_X) & (binnen[:, 1] < RAND_Z)]
stap = max(1.0, len(trees_raw) / (MAX_BOMEN * 1.2))
for i in np.arange(0, len(trees_raw), stap).astype(int):
    tx = float(trees_raw[i, 0]) * 0.1
    tz = -float(trees_raw[i, 1]) * 0.1
    if len(trees) < MAX_BOMEN:
        bij = wegpunten_bij(tx, tz, 8.0)
        if (np.hypot(bij[:, 0] - tx, bij[:, 1] - tz) < bij[:, 2] + 1.0).any():
            continue
        trees.append((tx, tz))

# 3. Pack compact little-endian NGW1 binary for RomFS!
# Header: magic(4s 'NGW1') + version(u32=1) + n_roads + n_bldgs + n_waters + n_trees (6 * 4 = 24 bytes)
buf = bytearray()
buf += struct.pack('<4sIIIII', b'NGW1', 1, len(roads), len(buildings), len(waters), len(trees))
for x0, z0, x1, z1, w, r, g, b, _k in roads:
    buf += struct.pack('<ffffffff', x0, z0, x1, z1, w, r, g, b)
for x, z, w, d, h, r, g, b in buildings:
    buf += struct.pack('<ffffffff', x, z, w, d, h, r, g, b)
for x0, z0, x1, z1 in waters:
    buf += struct.pack('<ffff', x0, z0, x1, z1)
for tx, tz in trees:
    buf += struct.pack('<ff', tx, tz)

with open(OUT_BIN, 'wb') as f:
    f.write(buf)

print(f'kandidaten: {len(cands)}; vakken van {BLOCK_B * 2} m; marge wegen {marge}')
print(f'Wrote {OUT_BIN} ({STAD_ID}): {len(buf)/1024:.1f} KB | roads={len(roads)} bldgs={len(buildings)} waters={len(waters)} trees={len(trees)}')

if ARGS.uit:
    raise SystemExit(0)

# 4. Het briefje bij de stad: het startscherm leest hier de naam en de versie uit
lijst_pad = os.path.join(ROOT, 'game', 'steden', 'steden.json')
lijst = json.load(open(lijst_pad, encoding='utf-8'))['steden'] if os.path.exists(lijst_pad) else []
regel = {**STAD_JSON, **next((s for s in lijst if s['id'] == STAD_ID), {})}
info = {
    'id': STAD_ID,
    'naam': regel.get('naam', STAD_ID),
    'regio': regel.get('regio', ''),
    'versie': regel.get('versie', ''),
    'grootte': len(buf),
    'sha256': hashlib.sha256(buf).hexdigest(),
}
if regel.get('proef'):
    info['proef'] = True
with open(os.path.join(os.path.dirname(OUT_BIN), 'stad.json'), 'w', encoding='utf-8') as f:
    json.dump(info, f, ensure_ascii=False, indent=2)
    f.write('\n')
