"""Vaarroutes door het midden van de twee kanalen; voegt 'vaar' toe aan world.json. Grove punten met de hand, daarna naar het midden van het water geschoven."""
import gzip, json, os
import numpy as np
from scipy import ndimage as nd
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game', 'data')
c = np.frombuffer(gzip.open(R + '/classes.bin').read(), np.uint8)[:4800 * 4800].reshape(4800, 4800)
D = nd.distance_transform_edt(c[::2, ::2] == 17)  # meters
G = [[(985, 8), (900, 175), (828, 330), (880, 440), (1010, 608), (1078, 690), (1088, 800), (1060, 920), (1055, 1060), (1055, 1190)],
     [(985, 8), (900, 175), (826, 320), (795, 352), (700, 560), (620, 712), (520, 870), (455, 985), (400, 1080), (328, 1192)]]
out = []
for g in G:
    p = [(x * 2 - 1200, y * 2 - 1200) for x, y in g]; q = []
    for a, b in zip(p, p[1:]):
        n = max(1, int(np.hypot(b[0] - a[0], b[1] - a[1]) / 12)); q += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    q.append(p[-1]); q = np.array(q); r = []
    for i, (x, z) in enumerate(q):
        t = q[min(i + 1, len(q) - 1)] - q[max(i - 1, 0)]; t = t / np.hypot(*t); nx, nz = -t[1], t[0]; best = (-1, 0)
        for k in range(-34, 35):
            u, v = int(x + nx * k + 1200), int(z + nz * k + 1200)
            if 0 <= u < 2400 and 0 <= v < 2400: best = max(best, (D[v, u] - abs(k) * .05, k))
        r.append((x + nx * best[1], z + nz * best[1]) if best[0] > 3 else (np.nan, np.nan))
    r = np.array(r); ok = ~np.isnan(r[:, 0]); i = np.arange(len(r)); r = np.stack([np.interp(i, i[ok], r[ok, k]) for k in (0, 1)], 1)
    for _ in range(12): r[1:-1] = (r[:-2] + 2 * r[1:-1] + r[2:]) / 4
    w = [float(D[int(np.clip(z + 1200, 0, 2399)), int(np.clip(x + 1200, 0, 2399))]) for x, z in r]
    print(len(r), 'punten, smalste', sorted(round(v, 1) for v in w)[:8]); out.append([round(float(v), 1) for q in r for v in q])
f = R + '/world.json'; W = json.load(open(f)); W['vaar'] = out; json.dump(W, open(f, 'w'), separators=(',', ':'), ensure_ascii=False)
