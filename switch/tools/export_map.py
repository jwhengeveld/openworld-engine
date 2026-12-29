"""Exports city roads, water quads, buildings (with Street View RGB colors when available),
and trees from game/steden/<id>/ into compact NGW1 binary format:
  - switch/romfs/cities/<id>/world.bin  (multi-city RomFS & SD-card city pack)
  - switch/romfs/cities/<id>/stad.json  (naam, regio, versie en controlegetal voor het startscherm)
  - switch/romfs/nieuwegein_world.bin   (legacy path when --stad nieuwegein)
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
    return p.parse_args()


ARGS = parse_args()
STAD_ID = ARGS.stad.strip().lower()
STAD_DIR = os.path.join(ROOT, 'game', 'steden', STAD_ID)
STAD_JSON = json.load(open(os.path.join(STAD_DIR, 'stad.json'), encoding='utf-8'))
DATA_DIR = os.path.normpath(os.path.join(ROOT, 'game', STAD_JSON['data'])) if STAD_JSON.get('data') else os.path.join(STAD_DIR, 'data')

OUT_BIN = os.path.join(ROOT, 'switch', 'romfs', 'cities', STAD_ID, 'world.bin')
os.makedirs(os.path.dirname(OUT_BIN), exist_ok=True)
LEGACY_BIN = os.path.join(ROOT, 'switch', 'romfs', 'nieuwegein_world.bin') if STAD_ID == 'nieuwegein' else None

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

roads = []
ptr = 0
for i in range(n_edges):
    cnt = int(a_e[i, 3]) & 0xFFFF
    k = int(k_e[i, 0])
    pts_e = P[ptr:ptr + cnt]
    ptr += cnt
    if k > 5 or cnt < 2:
        continue
    x0, z0 = float(pts_e[0, 0]), float(pts_e[0, 1])
    if abs(x0) > 1250 or abs(z0) > 1450:
        continue
    w = 9.6 if k == 0 else 7.8 if k == 1 else 6.4 if k == 2 else 5.0
    step = 2 if (k >= 2 and cnt > 4) else 1
    idxs = list(range(0, cnt, step))
    if idxs[-1] != cnt - 1:
        idxs.append(cnt - 1)
    for j in range(len(idxs) - 1):
        pa, pb = pts_e[idxs[j]], pts_e[idxs[j + 1]]
        dx, dz = float(pb[0] - pa[0]), float(pb[1] - pa[1])
        if dx * dx + dz * dz < 16.0:
            continue
        mx, mz = 0.5 * (float(pa[0]) + float(pb[0])), 0.5 * (float(pa[1]) + float(pb[1]))
        cr, cg, cb = sample_sv(sv_road, mx, mz, (0.28, 0.28, 0.30))
        # Clamp road darkness for crisp visibility on Switch LCD/TV
        cr = max(0.18, min(0.62, cr))
        cg = max(0.18, min(0.62, cg))
        cb = max(0.19, min(0.65, cb))
        roads.append((float(pa[0]), float(pa[1]), float(pb[0]), float(pb[1]), w, cr, cg, cb, k))

roads.sort(key=lambda s: (s[8], abs(s[0]) + abs(s[1])))
roads = roads[:2800]

# 2. Decode kaart grid (2m/px) from basis.bin!
bh, bb, bo = load_pak(os.path.join(DATA_DIR, 'basis.bin'))
k_off, k_len, k_w = bh['s']['kaart']
k_h = k_len // k_w
kaart = np.frombuffer(bb, dtype=np.uint8, count=k_len, offset=bo + k_off).reshape((k_h, k_w))

# Slice city core [-1150..1150, -1350..1350]
cx0 = max(0, int((-1150.0 - GEB_X) / 2.0))
cx1 = min(k_w, int((1150.0 - GEB_X) / 2.0))
cz0 = max(0, int((-1350.0 - GEB_Z) / 2.0))
cz1 = min(k_h, int((1350.0 - GEB_Z) / 2.0))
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
waters = waters[:500]

# 2b. Extract real BUILDING footprints (CLS.building == 18) via 12x12 block (24m) clustering
BLOCK_B = 12
bh_b, bw_b = sub.shape[0] // BLOCK_B, sub.shape[1] // BLOCK_B
b_frac = (sub[:bh_b * BLOCK_B, :bw_b * BLOCK_B] == 18).reshape(bh_b, BLOCK_B, bw_b, BLOCK_B).mean(axis=(1, 3))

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
buildings = list(LANDMARKS)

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
        cands.append((dist, bx, bz, f))

# Prioritize closest real Nieuwegein buildings around Cityplaza/Noordstedeweg/Vreeswijk/Galecop
cands.sort(key=lambda t: t[0])
for dist, bx, bz, f in cands[:1600 - len(LANDMARKS)]:
    bw = float(min(23.0, max(10.0, 12.0 + f * 12.0)))
    bd = float(min(23.0, max(10.0, 12.0 + f * 11.0)))
    bh_m = float(rng.uniform(13.0, 32.0) if dist < 290.0 else rng.uniform(7.5, 16.5))
    cr, cg, cb = sample_sv(sv_fac, bx, bz, (0.58, 0.42, 0.34))
    buildings.append((bx, bz, bw, bd, bh_m, cr, cg, cb))

# 2c. Extract real TREES from basis.bin (up to 600)
t_off, t_len, t_cnt = bh['s']['boom']
trees_raw, _ = vlak16(bb, bo + t_off, min(t_cnt, 36000), 2)
trees = []
stride = max(1, len(trees_raw) // 1800)
for i in range(0, len(trees_raw), stride):
    tx = float(trees_raw[i, 0]) * 0.1
    tz = -float(trees_raw[i, 1]) * 0.1
    if abs(tx) < 1100.0 and abs(tz) < 1300.0:
        trees.append((tx, tz))
    if len(trees) >= 600:
        break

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
if LEGACY_BIN:
    with open(LEGACY_BIN, 'wb') as f:
        f.write(buf)

print(f'Wrote {OUT_BIN} ({STAD_ID}): {len(buf)/1024:.1f} KB | roads={len(roads)} bldgs={len(buildings)} waters={len(waters)} trees={len(trees)}')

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
