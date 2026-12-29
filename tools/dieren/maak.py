"""Dieren als vloeiende modellen: afstandsfuncties (spieren, snuit, vleugels) -> netwerk -> game/data/dier.bin
gebruik: python (met bpy en numpy) maak.py <uit.bin> [map voor controlebeelden]
De maten sluiten aan op de beweging in game/engine/leven/bouwpakket.js: delen 1..4 poten (draaien om x=+-.19, y=.30), 5/6 vleugels, 7 kop, 8 staart."""
import bpy, numpy as np, sys, json, struct, gzip
V = lambda *a: np.array(a, float)
# ---- afstandsfuncties: p is (n,3), x vooruit, y omhoog, z opzij
def buis(a, b, r1, r2=None):
    a, b = V(*a), V(*b); r2 = r1 if r2 is None else r2; d = b - a; L = d @ d
    def f(p): t = np.clip((p - a) @ d / L, 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1) - (r1 + (r2 - r1) * t)
    return f
def bol(c, r, rx=0, ry=0, rz=0):
    c, r = V(*c), V(*r); X, Y, Z = [np.array(m) for m in ([[1, 0, 0], [0, np.cos(rx), -np.sin(rx)], [0, np.sin(rx), np.cos(rx)]], [[np.cos(ry), 0, np.sin(ry)], [0, 1, 0], [-np.sin(ry), 0, np.cos(ry)]], [[np.cos(rz), -np.sin(rz), 0], [np.sin(rz), np.cos(rz), 0], [0, 0, 1]])]; M = Z @ Y @ X
    def f(p): q = (p - c) @ M; k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1); return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -min(r))
    return f
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
class Deel:
    """stukken: (functie, zachtheid, kleur, ruwheid); kleur loopt mee met het dichtstbijzijnde stuk"""
    def __init__(s, nr, st, h=.008, n=1400, extra=None, los=False, vouw=None): s.nr, s.st, s.h, s.n, s.extra, s.los, s.vouw = nr, st, h, n, extra, los, vouw
    def d(s, p):
        r = None
        for f, k, *_ in s.st: v = f(p); r = v if r is None else smin(r, v, k)
        return r
    def kleur(s, p):
        W = np.stack([np.exp(-np.maximum(f(p), -.004) / q[2 if len(q) > 2 else 0]) if len(q) > 2 else np.exp(-np.maximum(f(p), -.004) / .006) for f, k, *q in s.st]); W /= W.sum(0) + 1e-30; C = np.array([q[0] for f, k, *q in s.st]); R = np.array([q[1] for f, k, *q in s.st]); return W.T @ C, W.T @ R
def grad(f, p, e=1e-3): return np.stack([f(p + V(e, 0, 0)) - f(p - V(e, 0, 0)), f(p + V(0, e, 0)) - f(p - V(0, e, 0)), f(p + V(0, 0, e)) - f(p - V(0, 0, e))], 1) / (2 * e)
def netwerk(f, lo, hi, h):
    """naive surface nets: een punt per cel waar het teken wisselt, een vierkant per ribbe"""
    g = [np.arange(lo[i] - 2 * h, hi[i] + 3 * h, h) for i in range(3)]; N = [len(a) for a in g]; P = np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3); D = np.concatenate([f(P[i:i + 200000]) for i in range(0, len(P), 200000)]).reshape(N); S = D < 0
    c = np.zeros([n - 1 for n in N], int); hoek = [(a, b, d) for a in (0, 1) for b in (0, 1) for d in (0, 1)]
    for a, b, d in hoek: c += S[a:N[0] - 1 + a, b:N[1] - 1 + b, d:N[2] - 1 + d]
    I = np.argwhere((c > 0) & (c < 8)); nr = -np.ones(c.shape, int); nr[tuple(I.T)] = np.arange(len(I)); som = np.zeros((len(I), 3)); tel = np.zeros(len(I))
    for i, A in enumerate(hoek):
        for B in hoek[i + 1:]:
            if sum(abs(np.subtract(A, B))) != 1: continue
            da, db = D[tuple((I + A).T)], D[tuple((I + B).T)]; m = (da < 0) != (db < 0); t = np.where(m, da / np.where(m, da - db, 1), 0); som += m[:, None] * (V(*A) + t[:, None] * (V(*B) - V(*A))); tel += m
    X = V(*[a[0] for a in g]) + (I + som / tel[:, None]) * h; F = []
    for ax in range(3):
        u, w = (ax + 1) % 3, (ax + 2) % 3; e = [0, 0, 0]; e[ax] = 1; K = S[:N[0] - e[0], :N[1] - e[1], :N[2] - e[2]] != S[e[0]:, e[1]:, e[2]:]; E = np.argwhere(K); E = E[(E[:, u] > 0) & (E[:, w] > 0) & (E[:, u] < N[u] - 1) & (E[:, w] < N[w] - 1)]; q = []
        for du, dw in ((0, 0), (-1, 0), (-1, -1), (0, -1)): J = E.copy(); J[:, u] += du; J[:, w] += dw; q.append(nr[tuple(J.T)])
        q = np.stack(q, 1); om = S[tuple(E.T)]; q[~om] = q[~om][:, ::-1]; F.append(q)
    F = np.concatenate(F); return X, F[(F >= 0).all(1)]
def uitdunnen(X, F, n):
    me = bpy.data.meshes.new('x'); me.from_pydata(X.tolist(), [], F.tolist()); o = bpy.data.objects.new('x', me); bpy.context.scene.collection.objects.link(o); t = o.modifiers.new('t', 'TRIANGULATE'); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, n / (2 * len(F))); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); P = np.array([v.co[:] for v in e.vertices]); T = np.array([t.vertices[:] for t in e.loop_triangles]); bpy.data.objects.remove(o); return P, T
def bouw(delen, detail=1.):
    """alle delen los, met normalen en omgevingsschaduw uit het hele dier zodat de naden wegvallen"""
    vast = [d for d in delen if not d.los]; alles = lambda p: np.min(np.stack([d.d(p) for d in vast]), 0); uit = []
    def zacht(p):
        r = None
        for d in vast: v = d.d(p); r = v if r is None else smin(r, v, .035 * d.h / .008)
        return r
    for d in delen:
        lo, hi = V(9, 9, 9), V(-9, -9, -9); g = np.stack(np.meshgrid(*[np.arange(-1., 1.01, .02)] * 3, indexing='ij'), -1).reshape(-1, 3); m = g[d.d(g) < .021]; lo, hi = m.min(0) - .02, m.max(0) + .02
        X, F = netwerk(d.d, lo, hi, d.h); P, T = uitdunnen(X, F, int(d.n * detail))
        for _ in range(3): G = grad(d.d, P); P = P - (d.d(P) / np.maximum((G * G).sum(1), .2))[:, None] * G
        n1 = grad(d.d, P); n2 = grad(zacht, P); n1 /= np.linalg.norm(n1, axis=1)[:, None] + 1e-9; n2 /= np.linalg.norm(n2, axis=1)[:, None] + 1e-9; w = np.clip((np.min(np.stack([q.d(P) for q in vast if q is not d] or [np.ones(len(P))]), 0)) / .05, 0, 1)[:, None]; N = n1 if d.los else n2 * (1 - w) + n1 * w; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
        ao = np.ones(len(P));
        for r, k in () if d.los else ((.02, .35), (.05, .3), (.10, .25)): ao -= k * np.clip(1 - alles(P + N * r) / r, 0, 1)
        C, R = d.kleur(P); C = d.extra(P, N, C) if d.extra else C; uit.append((d.nr, P, N, np.clip(C * np.clip(ao, .25, 1)[:, None], 0, 1), R, T, d.vouw(P) if d.vouw else np.zeros((len(P), 2)))); print('  deel', d.nr, len(P), len(T))
    return uit
ruis = lambda p, s: .5 + .5 * np.sin(p[:, 0] * s * 1.0 + 3 * np.sin(p[:, 2] * s * .7 + 1) + 2 * np.sin(p[:, 1] * s * .9)) * np.sin(p[:, 2] * s * 1.3 + 2 * np.sin(p[:, 0] * s * .5 + 2) + p[:, 1] * s)
L = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
# ---- hond: labrador; wit = vacht, krijgt in het spel de kleur van de hond
def hond():
    W, D = (1, 1, 1), (.012, .010, .010); S = (1, -1)
    def vacht(p, n, c): d = c.min(1) > .5; k = (.86 + .14 * np.clip(-n[:, 1], 0, 1) + .10 * np.clip(p[:, 0] - .1, 0, .3) / .3) * (.93 + .12 * ruis(p, 55)); return np.where(d[:, None], c * k[:, None], c)
    romp = [(bol((.14, .465, 0), (.20, .150, .112), rz=-.12), .05, W, .9), (buis((.10, .455, 0), (-.20, .490, 0), .122, .098), .06, W, .9), (bol((-.235, .490, 0), (.135, .122, .098), rz=.15), .06, W, .9), (buis((.24, .52, 0), (.425, .685, 0), .105, .066), .06, W, .9)]
    romp += [(bol((.19, .43, .072 * s), (.075, .115, .05)), .05, W, .9) for s in S] + [(bol((-.235, .43, .070 * s), (.095, .115, .052), rz=.2), .05, W, .9) for s in S]
    romp += [(bol((.462, .722, 0), (.086, .068, .066), rz=-.15), .035, W, .9), (buis((.505, .705, 0), (.592, .684, 0), .045, .034), .022, W, .85), (buis((.50, .672, 0), (.585, .657, 0), .030, .021), .010, W, .85)]
    romp += [(bol((.515, .742, .036 * s), (.026, .013, .014)), .014, W, .85) for s in S]
    def lap(p, n, c): return c * (.80 - .22 * np.clip((.70 - p[:, 1]) / .06, 0, 1))[:, None]
    oor = lambda s: Deel(0, [(bol((.424, .748, .060 * s), (.032, .026, .013), rx=.55 * s), .02, W, .9), (bol((.413, .688, .084 * s), (.041, .064, .0088), rx=.20 * s, rz=.22), .022, W, .9)], .0045, 420, lap, los=True)
    los = [Deel(0, [(bol((.529, .741, .0405 * s), (.0125, .0125, .0095)), .003, (.020, .011, .006), .06)], .0025, 140, los=True) for s in S] + [Deel(0, [(bol((.622, .693, 0), (.017, .0135, .020)), .006, D, .28), (bol((.607, .684, 0), (.014, .012, .010)), .006, D, .3)], .003, 200, los=True)] + [Deel(0, [(buis((.500, .6735, 0), (.596, .6665, 0), .0325, .0235), .004, (.10, .07, .055), .8)], .005, 220, los=True)]
    A = V(.62, .785, 0); A /= np.linalg.norm(A); C0 = V(.338, .592, 0)
    def ring(p): q = p - C0; h = q @ A; e = q - h[:, None] * A; r = np.linalg.norm(e * V(1, 1, 1.04), axis=1); return np.maximum(np.abs(r - .0915) - .0045, np.abs(h) - .011)
    los += [oor(1), oor(-1), Deel(0, [(ring, .004, (.55, .030, .025), .5)], .0045, 420, los=True), Deel(0, [(bol((.388, .520, 0), (.010, .012, .004)), .003, (.70, .56, .22), .25)], .0025, 80, los=True)]
    P = lambda nr, st: Deel(nr, st, .0055, 760, vacht)
    voor = lambda s: [(buis((.185, .45, .080 * s), (.180, .275, .086 * s), .060, .035), .03, W, .9), (buis((.180, .275, .086 * s), (.192, .065, .086 * s), .032, .023), .02, W, .9), (bol((.206, .026, .086 * s), (.044, .027, .031)), .02, W, .9)]
    acht = lambda s: [(buis((-.225, .45, .078 * s), (-.165, .305, .088 * s), .082, .046), .03, W, .9), (buis((-.165, .305, .088 * s), (-.268, .170, .088 * s), .041, .025), .02, W, .9), (buis((-.268, .170, .088 * s), (-.255, .045, .088 * s), .025, .021), .015, W, .9), (bol((-.236, .026, .088 * s), (.044, .026, .030)), .018, W, .9)]
    staart = [(buis((-.33, .545, 0), (-.44, .545, 0), .034, .030), .03, W, .9), (buis((-.44, .545, 0), (-.565, .625, 0), .030, .013), .03, W, .9)]
    return [Deel(0, romp, .0062, 5200, vacht), P(1, voor(1)), P(2, voor(-1)), P(3, acht(1)), P(4, acht(-1)), Deel(8, staart, .006, 300, vacht)] + los
# ---- vogels: romp half zo lang als .155, het spel schaalt ze
def vogel(k):
    S = (1, -1); z = {'duif': dict(b=(.135, .070, .066), y=.118, nek=(.105, .150, .148, .215, .040, .026), kop=(.034, .029, .027), sn=(.030, .0065, .0055, .003), st=(.10, .010, .038)), 'eend': dict(b=(.170, .072, .082), y=.092, nek=(.115, .125, .150, .215, .046, .030), kop=(.047, .036, .032), sn=(.052, .011, .017, 0), st=(.055, .014, .040)), 'meeuw': dict(b=(.150, .058, .058), y=.118, nek=(.105, .145, .142, .190, .042, .029), kop=(.038, .030, .028), sn=(.040, .0085, .0065, .004), st=(.085, .009, .036)), 'gans': dict(b=(.160, .082, .082), y=.148, nek=(.125, .185, .165, .385, .044, .023), kop=(.034, .024, .021), sn=(.034, .013, .012, 0), st=(.045, .016, .042))}; z['eendin'] = z['eend']; q = z[k]; b, y, n = q['b'], q['y'], q['nek']; K = {'duif': ((.27, .30, .35), (.10, .20, .17), (.19, .22, .28), (.10, .09, .09)), 'eend': ((.52, .50, .47), (.10, .045, .025), (.010, .085, .040), (.66, .52, .06)), 'eendin': ((.30, .205, .115), (.28, .19, .11), (.27, .185, .11), (.42, .20, .05)), 'meeuw': ((.88, .88, .87), (.88, .88, .87), (.90, .90, .89), (.80, .52, .04)), 'gans': ((.84, .83, .80), (.86, .85, .82), (.87, .86, .84), (.86, .33, .03))}[k]
    def veer(p, n, c):
        r = ruis(p, 90); r2 = ruis(p, 34)
        if k == 'eendin': c = c * (.55 + .85 * r)[:, None]
        elif k == 'eend': m = p[:, 0] < -.085; c = np.where(m[:, None], V(.02, .02, .022), c * (.92 + .12 * r)[:, None]); m2 = p[:, 0] < -.155; c = np.where(m2[:, None], V(.75, .74, .72), c)
        elif k == 'duif': m = p[:, 0] < -.195; c = np.where(m[:, None], V(.05, .055, .065), c * (.9 + .16 * r2)[:, None])
        else: c = c * (.95 + .07 * r2)[:, None]
        return c
    def hals(p, n, c):
        if k == 'eend': t = (p[:, 1] - n0[1]) / (n0[3] - n0[1]); c = np.where((t < .22)[:, None], V(.16, .07, .04), np.where(((t > .22) & (t < .36))[:, None], V(.80, .80, .78), c))
        if k == 'duif': t = np.clip((p[:, 1] - .15) / .05, 0, 1); g = .5 + .5 * np.sin(p[:, 2] * 70 + p[:, 1] * 60); m = (p[:, 0] < q0 + .02); c = np.where(((p[:, 1] < .205) & m)[:, None], L(V(.06, .17, .10)[None], V(.20, .09, .20)[None], g), c)
        if k in ('eendin',): c = c * (.7 + .5 * ruis(p, 110))[:, None]
        return c
    n0 = n; q0 = n[2]; romp = [(bol((0, y, 0), b, rz=.10), .02, K[0], .75), (bol((.055, y + .006, 0), (b[0] * .62, b[1] * .98, b[2] * .97)), .03, K[1] if k == 'eend' else K[0], .75), (bol((-b[0] - q['st'][0] * .45, y + .012, 0), q['st'], rz=-.12), .03, K[0], .75)]
    pt = (.42, .13, .06) if k == 'duif' else (.70, .28, .03) if k != 'meeuw' else (.72, .45, .20); r = .0062 if k != 'gans' else .0085
    if k != 'gans' or 1: romp += [(buis((-.012, y - b[1] * .6, .030 * s), (.0, .010, .030 * s), r, r * .8), .006, pt, .55, .002) for s in S] + [(bol((.018, .006, .030 * s), (.034, .0055, .012 if k == 'duif' else .022)), .006, pt, .55, .002) for s in S]
    kc = (n[2] + .010, n[3] + .012, 0); sn = q['sn']; kop = [(buis((n[0] - .025, n[1] - .012, 0), (n[2], n[3], 0), n[4], n[5]), .02, K[2] if k != 'duif' else K[1], .45 if k == 'eend' else .7), (bol(kc, q['kop'], rz=-.1), .018, K[2], .4 if k == 'eend' else .7)]
    kop += [(bol((kc[0] + q['kop'][0] + sn[0] * .35, kc[1] - .007, 0), (sn[0] * .75, sn[1], sn[2]), rz=-.16), .006, K[3], .4, .002)]
    vk = {'duif': (.36, .38, .42), 'eend': (.34, .31, .28), 'eendin': (.27, .185, .11), 'meeuw': (.50, .53, .57), 'gans': (.80, .79, .77)}[k]; w = {'duif': 1., 'eend': 1.05, 'eendin': 1.05, 'meeuw': 1.25, 'gans': 1.}[k]
    def vleugel(p, n, c):
        a = np.abs(p[:, 2]); m = (p[:, 0] < -.055) & (a > .10)
        if k == 'duif': bar = (np.abs(p[:, 0] + .035) < .010) | (np.abs(p[:, 0] + .068) < .010); c = np.where((bar & (a < .26))[:, None], V(.05, .055, .07), c); c = np.where((a > .33)[:, None], V(.09, .10, .12), c)
        if k in ('eend', 'eendin'): c = np.where(((p[:, 0] < -.03) & (a > .11) & (a < .24))[:, None], V(.03, .07, .32), c)
        if k == 'meeuw': c = np.where((a > .40)[:, None], V(.04, .04, .045), c)
        return c * (.86 + .22 * (.5 + .5 * np.sin(p[:, 2] * 210)) * m + .06)[:, None]
    def vouw(p): u = (np.abs(p[:, 2]) - .04) / .42; x = .055 - .235 * u + p[:, 0] * .45; Y = y + b[1] * (.36 - .12 * u) - (p[:, 0] + .01) * .50; m = np.sqrt(np.maximum(.035, 1 - (x / (b[0] * 1.12)) ** 2 - ((Y - y) / (b[1] * 1.06)) ** 2)); return np.stack([Y, b[2] * m + .004 + np.clip(p[:, 1] - y - .034, -.01, .01) * .6], 1)
    vl = lambda s: Deel(5 if s > 0 else 6, [(bol((-.004, y + .034, .16 * s), (.082, .0095, .125)), .02, vk, .7), (bol((-.030, y + .034, .30 * w * s), (.060, .0072, .125), ry=.22 * s), .03, vk, .7)], .0055, 620, vleugel, los=True, vouw=vouw)
    oog = [Deel(7, [(bol((kc[0] + q['kop'][0] * .40, kc[1] + .008, q['kop'][2] * .90 * s), (.0062, .0062, .0042)), .002, (.010, .008, .008) if k != 'duif' else (.42, .10, .015), .06)], .0014, 90, los=True) for s in S] + ([Deel(7, [(bol((kc[0] + q['kop'][0] * .40, kc[1] + .008, (q['kop'][2] * .90 + .0032) * s), (.0030, .0030, .0020)), .002, (.004, .004, .004), .06)], .0008, 60, los=True) for s in S] if k == 'duif' else [])
    return [Deel(0, romp, .0045, 1700, veer), Deel(7, kop, .0036, 1300, hals), vl(1), vl(-1)] + oog
def riem(a, b, r=.0055, zak=.16, n=9):
    """hondenriem: een dun koord dat iets doorhangt"""
    a, b = V(*a), V(*b); P, N, T = [], [], []
    for i in range(n + 1):
        t = i / n; c = a + (b - a) * t - V(0, zak * 4 * t * (1 - t), 0)
        for k in range(4): e = V(0, np.cos(k * np.pi / 2), np.sin(k * np.pi / 2)); P.append(c + e * r); N.append(e)
        if i: o = i * 4; T += [q for k in range(4) for q in ([o - 4 + k, o + k, o + (k + 1) % 4], [o - 4 + k, o + (k + 1) % 4, o - 4 + (k + 1) % 4])]
    P = np.array(P); return (0, P, np.array(N), np.tile(V(.10, .10, .11), (len(P), 1)), np.full(len(P), .45), np.array(T), np.zeros((len(P), 2)))
def pak(uit, D):
    H = {}; B = bytearray()
    for naam, L_ in D.items():
        vs, ts, o = [], [], 0
        for nr, P, N, C, R, T, W in L_:
            a = np.zeros((len(P), 18), np.uint8); a[:, 14:18] = np.frombuffer(np.round(W * 20000).astype('<i2').tobytes(), np.uint8).reshape(-1, 4); a[:, 0:6] = np.frombuffer(np.round(P * 20000).astype('<i2').tobytes(), np.uint8).reshape(-1, 6); a[:, 6:9] = np.round(np.sqrt(C) * 255); a[:, 9] = np.round(R * 255); a[:, 10:13] = np.round(N * 127).astype(np.int8).view(np.uint8); a[:, 13] = nr; vs.append(a); ts.append(T + o); o += len(P)
        v, t = np.concatenate(vs).tobytes(), np.concatenate(ts).astype('<u2').tobytes(); H[naam] = [o, len(t) // 2, len(B), len(B) + len(v)]; B += v + t; B += bytes(-len(B) % 4)
    h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-(4 + len(h)) % 4); d = gzip.compress(struct.pack('<I', len(h)) + h + bytes(B), 9); open(uit, 'wb').write(d); print('totaal', len(d) // 1024, 'KB')
def beeld(naam, L_, map_):
    import math; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    for nr, P, N, C, R, T, W in L_:
        if naam != 'hond' and nr in (5, 6): u = (np.abs(P[:, 2]) - .04) / .42; P = np.stack([.055 - .235 * u + P[:, 0] * .45, W[:, 0], np.sign(P[:, 2]) * W[:, 1]], 1); N = np.tile(V(-.15, .45, 1) / 1.1, (len(P), 1)) * np.stack([np.ones(len(P)), np.ones(len(P)), np.sign(P[:, 2])], 1)
        me = bpy.data.meshes.new('m'); me.from_pydata([(p[0], -p[2], p[1]) for p in P], [], T.tolist()); a = me.color_attributes.new('K', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.hstack([C * (V(.35, .22, .10) if naam == 'hond' else 1), np.ones((len(C), 1))]).ravel()); me.normals_split_custom_set_from_vertices([(n[0], -n[2], n[1]) for n in N]); m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; k = t.nodes.new('ShaderNodeVertexColor'); k.layer_name = 'K'; b = t.nodes['Principled BSDF']; t.links.new(k.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .7; me.materials.append(m); sc.collection.objects.link(bpy.data.objects.new('m', me))
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .6, .7, 1); sc.world = w; l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 3; l.rotation_euler = (.7, .3, .5); sc.collection.objects.link(l); c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; r = 1.5 if naam == 'hond' else .85; h = .38 if naam == 'hond' else .14; from mathutils import Vector; c.location = (r * .75, -r, h + r * .28); c.rotation_euler = (Vector((0, 0, h)) - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = 50; sc.render.engine = 'CYCLES'; sc.cycles.samples = 12; sc.render.resolution_x = 480; sc.render.resolution_y = 360; sc.render.filepath = f'{map_}/dier_{naam}.png'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    D = {}
    for n in ['hond', 'duif', 'eend', 'eendin', 'meeuw', 'gans']: print(n); D[n] = bouw(hond() if n == 'hond' else vogel(n))
    D['hond'].append(riem((.30, .66, .0), (-.60, 1.05, -.50)))
    pak(sys.argv[1], D)
    if len(sys.argv) > 2:
        for n, L_ in D.items(): beeld(n, L_, sys.argv[2])
