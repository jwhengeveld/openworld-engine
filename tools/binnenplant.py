"""Bladeren voor de planten binnen: tekent varens, palmblad, strelitzia, gatenplant, ficus, klimop en spar op een vel.
Uit: game/tex/plant.webp (kleur + doorzichtig) en game/tex/plant_n.webp (normaal in RG, ruwheid in B)."""
import os, sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
SS = 2; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game', 'tex'); R = np.random.default_rng(7)
def ruis(h, w, cel, zaad=0):
    r = np.random.default_rng(zaad); a = 0; k = 1.0; t = 0
    for o in range(4):
        n = r.random((int(h / cel) + 3, int(w / cel) + 3)); y = np.linspace(0, n.shape[0] - 2.001, h); x = np.linspace(0, n.shape[1] - 2.001, w); i = y.astype(int); j = x.astype(int); fy = (y - i)[:, None]; fx = (x - j)[None]; fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx)
        q = lambda di, dj: n[np.ix_(i + di, j + dj)]
        a = a + k * ((q(0, 0) * (1 - fx) + q(0, 1) * fx) * (1 - fy) + (q(1, 0) * (1 - fx) + q(1, 1) * fx) * fy); t += k; k *= .5; cel = max(2, cel / 2)
    return a / t
class Vak:
    """tekenvak van w x h pixels; meters: breedte B en hoogte 1 (voet onderaan in het midden, punt boven)"""
    def __init__(s, w, h, B):
        s.w, s.h, s.B = w * SS, h * SS, B; s.c = np.zeros((s.h, s.w, 3)); s.a = np.zeros((s.h, s.w)); s.z = np.zeros((s.h, s.w)); s.g = np.full((s.h, s.w), .5); s.n1 = ruis(s.h, s.w, 90 * SS, w + h); s.n2 = ruis(s.h, s.w, 9 * SS, w * 3 + h)
    def blad(s, x, y, hoek, L, W, vorm, stijl, krom=0., schaduw=.72, hoog=1.):
        """hoek = richting (0 = omhoog, + = rechtsom); vorm(t) = halve breedte 0..1; stijl(t, s, v) -> kleur, hoogte, ruwheid, masker"""
        px = lambda X: (X / s.B + .5) * s.w; py = lambda Y: (1 - Y) * s.h; ux, uy = np.sin(hoek), np.cos(hoek); r = max(L, W) * 1.15 + abs(krom) * L
        x0, x1 = int(max(0, px(x - r))), int(min(s.w, px(x + r) + 1)); y0, y1 = int(max(0, py(y + r))), int(min(s.h, py(y - r) + 1))
        if x1 <= x0 or y1 <= y0: return
        X = ((np.arange(x0, x1) + .5) / s.w - .5) * s.B; Y = 1 - (np.arange(y0, y1) + .5) / s.h; X, Y = np.meshgrid(X, Y); dx, dy = X - x, Y - y; u = dx * ux + dy * uy; v = dx * uy - dy * ux; t = u / L; v = v - krom * L * t * t; tt = np.clip(t, 0, 1); w = np.maximum(W * vorm(tt), 1e-6); q = v / w; bin_ = (t >= 0) & (t <= 1)
        k, z, g, m = stijl(tt, q, s, (slice(y0, y1), slice(x0, x1))); M = bin_ & (np.abs(q) <= 1) & m; S = (slice(y0, y1), slice(x0, x1))
        if schaduw < 1:
            rand = bin_ & (np.abs(q) > 1) & (np.abs(v) < w + .012 * (1 if s.B > .5 else .6)) & ~M; s.c[S][rand] *= schaduw
        s.c[S][M] = np.broadcast_to(k, X.shape + (3,))[M]; s.a[S][M] = 1; s.z[S][M] = (z * hoog)[M] if np.ndim(z) else z; s.g[S][M] = np.broadcast_to(g, X.shape)[M]
    def steel(s, P, r0, r1, kleur, ruw=.6):
        for i in range(len(P) - 1):
            (ax, ay), (bx, by) = P[i], P[i + 1]; L = np.hypot(bx - ax, by - ay); t0 = i / (len(P) - 1); w = r0 + (r1 - r0) * t0
            s.blad(ax, ay, np.arctan2(bx - ax, by - ay), L * 1.06, w, lambda t: np.ones_like(t), lambda t, q, v, S: (np.array(kleur)[None, None] * (1.12 - .45 * q * q)[..., None], .5 * np.sqrt(np.maximum(0, 1 - q * q)), ruw, True), schaduw=1)
K = lambda *c: np.array(c) / 255.
def nerf(basis, nerfk, rand, n, schuin, ruw=.5, glans=0., bol=.6, hoofd=.045, tand=0., vlek=.16, bont=None):
    """bladstijl met hoofdnerf en zijnerven"""
    def f(t, q, v, S):
        a = np.abs(q); p = t * n - a * schuin; fr = p - np.floor(p); d = np.minimum(fr, 1 - fr); zn = np.exp(-(d / .075) ** 2) * (1 - .75 * a); hn = np.exp(-(a / hoofd) ** 2); n1 = v.n1[S]; n2 = v.n2[S]
        k = basis[None, None] * (1 + vlek * 2 * (n1 - .5) + vlek * (n2 - .5))[..., None]; k = k * (1.05 - .16 * t + .10 * (1 - a))[..., None]
        if bont is not None: b = np.clip((v.n2[S] + .5 * v.n1[S] - .93) * 9, 0, 1)[..., None] * .8; k = k * (1 - b) + bont[None, None] * b
        k = k * (1 - .5 * zn[..., None]) + nerfk[None, None] * .5 * zn[..., None]; k = k * (1 - .8 * hn[..., None]) + nerfk[None, None] * .8 * hn[..., None]; e = np.clip((a - .86) / .14, 0, 1)[..., None]; k = k * (1 - .6 * e) + rand[None, None] * .6 * e
        z = bol * (1 - a * a) * .5 + .16 * np.sin(np.pi * fr) * (1 - a * .4) - .30 * hn; m = True
        if tand: m = a < 1 - tand * (1 - np.abs(2 * ((t * n * 2) % 1) - 1))
        return k, z, ruw + .08 * (n2 - .5), m
    return f
lans = lambda p=.42, m=.75: (lambda t: np.maximum(0, np.sin(np.pi * t ** p)) ** m)
def klaar(v):
    """verkleinen, randkleur uitsmeren, normaal uit de hoogte"""
    f = lambda a: a.reshape(v.h // SS, SS, v.w // SS, SS, -1).mean((1, 3)); a = f(v.a)[..., 0]; w = v.a[..., None]; c = f(v.c * w) / np.maximum(f(w), 1e-4); z = f((v.z * v.a))[..., 0]; g = f(v.g)[..., 0]; gat = a < .02; i = distance_transform_edt(gat, return_distances=False, return_indices=True); c = c[i[0], i[1]]; z = gaussian_filter(z, .7); gy, gx = np.gradient(z); sch = 9.; nx, ny = -gx * sch, gy * sch; l = np.sqrt(nx * nx + ny * ny + 1); return np.dstack([c, a]), np.dstack([nx / l * .5 + .5, ny / l * .5 + .5, g])
VEL = np.zeros((2048, 2048, 4)); NRM = np.zeros((2048, 2048, 3)); PLEK = {}
def zet(naam, x, y, v): c, n = klaar(v); h, w = c.shape[:2]; VEL[y:y + h, x:x + w] = c; NRM[y:y + h, x:x + w] = n; PLEK[naam] = [x, y, w, h, v.B]
# 1. strelitzia: een groot blad met inscheuringen langs de nerven
def strelitzia():
    v = Vak(512, 1024, .44); st0 = nerf(K(104, 148, 58), K(176, 200, 112), K(150, 178, 84), 34, 5.5, ruw=.42, bol=.8, hoofd=.05, vlek=.14); sch = R.random((2, 80)); scheur = {(0, 9): .55, (0, 21): .8, (1, 14): .7, (1, 25): .45, (0, 27): .5}
    def st(t, q, w, S):
        k, z, g, _ = st0(t, q, w, S); a = np.abs(q); p = t * 34 - a * 5.5; i = np.floor(p + .5).astype(int); d = np.abs(p + .5 - i - .5); m = np.ones_like(t, bool)
        for (z_, n), diep in scheur.items(): m &= ~((i == n) & ((q > 0) == bool(z_)) & (d < .30 * np.clip((a - (1 - diep)) / diep, 0, 1) ** 1.3))
        return k, z, g, m
    v.steel([(0, 0), (0, .07)], .016, .012, K(150, 170, 90)); v.blad(0, .05, 0, .94, .205, lambda t: np.maximum(0, np.sin(np.pi * t ** .80)) ** .55 * (1 - .10 * t), st); return v
# 2. varenveer
def varen(n=46, B=.30, kleur=K(74, 118, 42), licht=K(128, 160, 72), breed=.135, tand=.18, zaad=3):
    v = Vak(512, 1024, B); r = np.random.default_rng(zaad); prof = lambda t: np.clip(t / .16, .35, 1) * np.clip((1 - t) / .55, 0, 1) ** .72; v.steel([(0, 0), (0, .97)], .0042, .0012, K(96, 104, 48)); st = nerf(kleur, licht, licht * .95, 11, 1.8, ruw=.55, bol=.7, tand=tand, hoofd=.09)
    for i in range(n):
        t = .03 + .955 * (i + .5) / n; L = breed * prof(t) + .004
        for e in (-1, 1): v.blad(0, t + (.004 if e > 0 else 0), e * (1.42 - .55 * t + r.normal(0, .05)), L * r.uniform(.93, 1.05), .0098 * (1 - .45 * t) * r.uniform(.9, 1.1) + .0015, lans(.36, .62), st, krom=-e * .10, schaduw=.68)
    return v
# 3. palmblad: lange smalle slippen
def palm():
    v = Vak(512, 1024, .72); r = np.random.default_rng(5); n = 34; st = [nerf(K(86, 124, 50) * f, K(140, 164, 92), K(112, 142, 66), 2, .2, ruw=.46, bol=.9, hoofd=.10, vlek=.12) for f in (.86, 1, 1.12)]; bruin = nerf(K(150, 128, 78), K(170, 150, 100), K(130, 104, 60), 2, .2, ruw=.7)
    for i in range(n):
        t = .06 + .90 * (i + .5) / n; L = .37 * np.clip(t / .16, .55, 1) * (1 - .62 * t ** 2.2) * r.uniform(.92, 1.06)
        for e in (-1, 1): v.blad(0, t, e * (1.08 - .62 * t + r.normal(0, .045)), L, .0125 * (1 - .35 * t), lambda q: np.minimum(1, q / .06 + .35) * np.maximum(0, 1 - q ** 1.7) ** .8, st[r.integers(3)] if r.random() > .025 else bruin, krom=e * r.uniform(.10, .22), schaduw=.62)
    v.steel([(0, 0), (0, .5), (0, .985)], .0085, .002, K(142, 156, 84)); return v
# 4. gatenplant
def monstera():
    v = Vak(512, 512, 1.0); n = 8.; st0 = nerf(K(44, 86, 38), K(122, 152, 84), K(70, 112, 52), n, 1.55, ruw=.30, bol=1.1, hoofd=.030, vlek=.18)
    def st(t, q, w, S):
        k, z, g, _ = st0(t, q, w, S); a = np.abs(q); p = t * n - a * 1.55; fr = p - np.floor(p); d = np.abs(fr - .5); i = np.floor(p); diep = .40 + .14 * np.sin(i * 2.1 + (q > 0) * 1.3); m = ~((d < .19 * np.clip((a - diep) / .22, 0, 1) ** .6) & (t > .16) & (t < .93)); gat = ((a - .20) / .055) ** 2 + (d / .17) ** 2 < 1; m &= ~(gat & (t > .28) & (t < .84) & ((i + (q > 0)) % 2 < 1.5)); return k, z, g, m
    v.steel([(0, 0), (0, .20)], .014, .012, K(98, 128, 62)); v.blad(0, .04, 0, .94, .47, lambda t: np.maximum(0, np.sin(np.pi * np.clip(t * .97 + .03, 0, 1) ** .62)) ** .62, st)
    for e in (-1, 1): v.blad(e * .13, .20, e * 2.65, .17, .15, lambda t: np.sqrt(np.maximum(0, 1 - t * t)), nerf(K(42, 82, 36), K(110, 140, 78), K(66, 104, 50), 2, 1, ruw=.30, bol=.8, hoofd=.01), schaduw=1)
    return v
# 5. diep gelobd blad (plantenbollen)
def lob():
    v = Vak(512, 512, .86); n = 9.; st0 = nerf(K(72, 112, 40), K(140, 170, 84), K(104, 140, 58), n, 2.1, ruw=.40, bol=1., hoofd=.045, vlek=.2)
    def st(t, q, w, S): k, z, g, _ = st0(t, q, w, S); a = np.abs(q); p = t * n - a * 2.1; fr = p - np.floor(p); d = np.abs(fr - .5); return k, z, g, ~((d < .36 * np.clip((a - .20) / .8, 0, 1) ** .75) & (t < .95))
    v.steel([(0, 0), (0, .16)], .013, .011, K(110, 130, 60)); v.blad(0, .08, 0, .90, .40, lambda t: np.maximum(0, np.sin(np.pi * t ** .70)) ** .55, st); return v
# 6. takje ficus
def ficus():
    v = Vak(512, 512, 1.); r = np.random.default_rng(11); P = [(0, 0), (.02, .2), (-.01, .42), (.03, .64), (0, .84)]; st = [nerf(k, l, l * .9, 13, 1.6, ruw=.24, bol=1.1, hoofd=.05, vlek=.14) for k, l in ((K(40, 74, 30), K(96, 126, 62)), (K(50, 88, 34), K(108, 138, 68)), (K(74, 116, 44), K(134, 164, 84)))]; tak = []
    for e, y, h, L in ((-1, .22, 1.0, .40), (1, .34, .9, .42), (-1, .50, .85, .36), (1, .62, .8, .32)): x0 = np.interp(y, [p[1] for p in P], [p[0] for p in P]); tak.append([(x0, y), (x0 + e * L * .5 * np.sin(h), y + L * .5 * np.cos(h)), (x0 + e * L * np.sin(h * 1.12), y + L * np.cos(h * 1.12))])
    B = []
    for T in [P] + tak:
        v.steel(T, .009 if T is P else .006, .004, K(104, 88, 62)); m = 13 if T is P else 8
        for i in range(m): t = (i + .7) / m; j = min(len(T) - 2, int(t * (len(T) - 1))); f = t * (len(T) - 1) - j; a, b = T[j], T[j + 1]; ri = np.arctan2(b[0] - a[0], b[1] - a[1]); B.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, ri + (1 if i % 2 else -1) * r.uniform(.5, 1.05) * (1 - .5 * t), r.uniform(.150, .195), t))
    r.shuffle(B)
    for x, y, h, L, t in B: v.blad(x, y, h, L, L * .235, lambda q: np.maximum(0, np.sin(np.pi * q ** .78)) ** .8 * (1 - .25 * q ** 6), st[2 if r.random() < .10 else r.integers(2)], krom=r.uniform(-.12, .12), schaduw=.55)
    return v
# 7. takje met samengesteld blad (boom in het eetplein)
def geveerd():
    v = Vak(512, 512, 1.); r = np.random.default_rng(21); st = [nerf(k, l, l * .95, 9, 1.4, ruw=.42, bol=.9, hoofd=.07, vlek=.14) for k, l in ((K(66, 98, 38), K(118, 146, 72)), (K(84, 118, 46), K(134, 160, 82)), (K(104, 136, 56), K(150, 176, 96)))]; v.steel([(0, 0), (.02, .3), (0, .6)], .009, .004, K(96, 82, 58))
    for x, y, h, L in ((0, .55, .05, .42), (.01, .42, .85, .46), (0, .40, -.9, .46), (.015, .22, 1.25, .46), (.0, .20, -1.25, .45), (0, .56, -.55, .42), (0, .55, .62, .42), (0, .08, .7, .36), (0, .08, -.75, .34)):
        n = 8; k = r.uniform(-.12, .12); q = lambda t: (x + L * (t * np.sin(h) + k * t * t * np.cos(h)), y + L * (t * np.cos(h) - k * t * t * np.sin(h))); v.steel([q(t) for t in np.linspace(0, 1, 6)], .0045, .002, K(110, 116, 62))
        for i in range(n):
            for e in (-1, 1): t = .16 + .80 * i / (n - 1); a = q(t); v.blad(a[0], a[1], h + 2 * k * t + e * (1.05 - .35 * t) + r.normal(0, .07), L * .245 * (1 - .28 * t), L * .062, lans(.6, .8), st[r.integers(3)], krom=r.uniform(-.1, .1), schaduw=.62)
        a = q(1.); v.blad(a[0], a[1], h, L * .22, L * .062, lans(.6, .8), st[2], schaduw=.62)
    return v
# 8. klimmer met hartvormig blad
def klim():
    v = Vak(512, 512, 1.); r = np.random.default_rng(31); st = [nerf(K(66, 112, 40) * f, K(142, 172, 92), K(98, 138, 58), 7, 1.9, ruw=.34, bol=1.1, hoofd=.035, vlek=.2, bont=b) for f, b in ((.74, None), (.9, None), (1.06, None), (1.04, K(182, 192, 108)))]
    for P in ([(0, 1), (.05, .7), (-.04, .4), (.03, .06)], [(-.30, .95), (-.24, .6), (-.33, .25)], [(.32, .96), (.26, .62), (.34, .22)]): v.steel(P, .006, .004, K(112, 128, 66))
    for i in range(30): L = r.uniform(.20, .32); x = r.uniform(-.40, .40); y = 1.02 - .92 * (i + .5) / 30; h = np.pi + r.normal(0, .55); x = np.clip(x, -.44 + L * .4, .44 - L * .4); y = max(y, L * 1.02 + .01); v.blad(x, min(.985, y + .02), h, L, L * .44, lambda t: np.maximum(0, np.sin(np.pi * np.clip(t * .94 + .06, 0, 1) ** .56)) ** .62, st[r.integers(4)], krom=r.uniform(-.1, .1), schaduw=.52)
    return v
# 9. sparrentak
def spar():
    v = Vak(512, 512, .9); r = np.random.default_rng(41); st = [nerf(k, k * 1.5, k * 1.25, 1, 0, ruw=.5, bol=1., hoofd=.2, vlek=.1) for k in (K(38, 66, 40), K(48, 80, 46), K(64, 98, 54))]; T = [[(0, 0), (0, .96)]] + [[(0, y), (e * L * np.sin(h), y + L * np.cos(h))] for y, L in ((.10, .40), (.24, .42), (.38, .38), (.52, .32), (.66, .24), (.78, .16)) for e, h in ((-1, .95), (1, .95))]
    for A, B in T: v.steel([A, B], .007, .003, K(104, 78, 52))
    for A, B in T[::-1]:
        L = np.hypot(B[0] - A[0], B[1] - A[1]); h = np.arctan2(B[0] - A[0], B[1] - A[1])
        for i in range(int(L * 190)): t = r.random(); e = r.choice([-1, 1]); v.blad(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, h + e * r.uniform(.45, 1.05) * (1 - .35 * t), r.uniform(.050, .072), .0032, lambda q: np.minimum(1, (1 - q) * 5), st[r.integers(3)], schaduw=1)
    return v
# 10. nestvaren: lang riemvormig blad met golfrand; 11. croton: geel en rood
def nest():
    v = Vak(256, 1024, .20); st = nerf(K(86, 134, 46), K(72, 92, 44), K(118, 158, 66), 60, 3, ruw=.30, bol=.7, hoofd=.06, vlek=.10); v.blad(0, 0, 0, .99, .088, lambda t: np.minimum(1, .30 + t * 2.2) * np.maximum(0, 1 - np.clip((t - .72) / .28, 0, 1) ** 2.2) ** .6 * (1 + .07 * np.sin(t * 46)), st, schaduw=1); return v
def croton():
    v = Vak(256, 512, .42); st = nerf(K(62, 74, 34), K(206, 158, 48), K(158, 54, 40), 12, 2., ruw=.26, bol=1., hoofd=.085, vlek=.3, bont=K(196, 82, 40)); v.steel([(0, 0), (0, .1)], .01, .008, K(130, 100, 50)); v.blad(0, .05, 0, .93, .165, lans(.72, .72), st, schaduw=1); return v
if __name__ == '__main__':
    zet('strelitzia', 0, 0, strelitzia()); zet('varen', 512, 0, varen()); zet('palm', 1024, 0, palm()); zet('monstera', 1536, 0, monstera()); zet('lob', 1536, 512, lob()); zet('ficus', 0, 1024, ficus()); zet('geveerd', 512, 1024, geveerd()); zet('klim', 1024, 1024, klim()); zet('spar', 1536, 1024, spar()); zet('varen2', 0, 1536 - 0, varen(30, .46, K(64, 108, 44), K(116, 150, 70), .20, .30, 9)) if False else None; zet('nest', 0, 1536 - 512 + 512, _snij(nest())) if False else None
    n = nest(); c, q = klaar(n); im = lambda a, m='RGB': Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), m)
    zet('croton', 512, 1536, croton()); VEL[1536:2048, 768:896] = np.asarray(im(c, 'RGBA').resize((128, 512), Image.LANCZOS)) / 255.; NRM[1536:2048, 768:896] = np.asarray(im(q).resize((128, 512), Image.LANCZOS)) / 255.; PLEK['nest'] = [768, 1536, 128, 512, .20]
    v2 = varen(26, .52, K(60, 104, 44), K(112, 148, 70), .235, .34, 9); c, q = klaar(v2); VEL[1536:2048, 0:512] = np.asarray(im(c, 'RGBA').resize((512, 512), Image.LANCZOS)) / 255.; NRM[1536:2048, 0:512] = np.asarray(im(q).resize((512, 512), Image.LANCZOS)) / 255.; PLEK['varen2'] = [0, 1536, 512, 512, .52]
    im(VEL, 'RGBA').save(os.path.join(ROOT, 'plant.webp'), quality=86, method=6, exact=True); im(NRM).resize((1024, 1024), Image.LANCZOS).save(os.path.join(ROOT, 'plant_n.webp'), quality=88, method=6)
    print({k: [round(q, 4) for q in v] for k, v in PLEK.items()}); print(os.path.getsize(os.path.join(ROOT, 'plant.webp')) // 1024, os.path.getsize(os.path.join(ROOT, 'plant_n.webp')) // 1024, 'kB')
    if len(sys.argv) > 1: b = Image.new('RGB', (2048, 2048), (150, 150, 165)); a = im(VEL, 'RGBA'); b.paste(a, (0, 0), a); b.resize((1400, 1400), Image.LANCZOS).save(sys.argv[1])
