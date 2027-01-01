"""Stap 7d: niets door het spoor, op de kant-en-klare tegels (na tegels.py en ov.py).

Een spoorviaduct staat in de bron soms als pand. Het dak daarvan ligt dan net boven de rails en snijdt dwars door trein en tram.
Zo'n dakvlak zakt hier tot vlak onder de rails, en een muurtje of hek dat er dwars overheen staat valt weg; de andere muren vormen de rand van het viaduct.
Rails die een paar centimeter onder gras of straat liggen komen omhoog, met de rijlijnen van tram en trein mee.
Een kap boven een perron of een stationshal ligt hoger en blijft zoals hij is. Mag vaker draaien.

   python3 tools/spoordak.py [stad of map van een stadspakket] [--droog]"""
import json
import math
import os
import sys

import numpy as np

ARG = [a for a in sys.argv[1:] if not a.startswith('-')]
STAD = ARG[0] if ARG else os.environ.get('STAD', 'nieuwegein')
DROOG = '--droog' in sys.argv
sys.argv = [sys.argv[0], '_']   # dichtmuren leest zijn eigen argumenten en meteen een hele stad; hier geen
from dichtmuren import CH, HIER, Tegel, in16, uit8, uit16, uitrij   # noqa: E402

DATA = os.path.join(STAD if os.path.isdir(STAD) else os.path.join(HIER, '..', 'game', 'steden', STAD), 'data')
ONDER, BOVEN = -.2, 2.2    # zo ver mag een dak onder of boven de rails liggen om erbij te horen
DIEP = .3                 # zover komt het onder de rails
RAND = -.6                # het spel legt nog een dakrand op een muur, dus ook een muur die net onder de rails eindigt steekt erdoor
DIEPST = .6               # dieper onder de grond is een tunnel
GATEN = (26, .5), (80, 1.7)   # een gat in het spoor is korter dan het eerste en dieper dan het tweede getal; een echte helling is dat nooit
STRAATRAIL = .06          # zoveel ligt een rail onder het wegdek (maak/ov.js), de kop komt er dan net bovenuit
OPZIJ = 26.               # verder van het spoor blijft een dak liggen


def spoorpunten():
    """alle rails om de meter: x, noord, hoogte"""
    uit = []
    for r in json.load(open(os.path.join(DATA, 'world.json'), encoding='utf-8'))['rails']:
        P = np.array(r, float).reshape(-1, 3)
        for a, b in zip(P, P[1:]):
            n = max(1, math.ceil(math.hypot(*(b - a)[:2])))
            uit.append(a + (b - a) * (np.arange(n) / n)[:, None])
    return np.concatenate(uit) if uit else np.zeros((0, 3))


def groepen(ix, n):
    """nummer per punt: punten die via driehoeken aan elkaar zitten krijgen hetzelfde nummer"""
    g = np.arange(n)
    while True:
        m = g[ix].min(1)
        h = g.copy()
        for k in range(3):
            np.minimum.at(h, ix[:, k], m)
        if (h == g).all():
            return g
        g = h


def binnen(D, S):
    """welke driehoeken hebben een spoorpunt op ongeveer hun eigen hoogte in zich"""
    raak = np.zeros(len(D), bool)
    for i, (a, b, c) in enumerate(D):
        lo, hi = D[i, :, :2].min(0), D[i, :, :2].max(0)
        p = S[((S[:, :2] >= lo) & (S[:, :2] <= hi)).all(1)]
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if not len(p) or abs(d) < 1e-6:
            continue
        u = ((b[1] - c[1]) * (p[:, 0] - c[0]) + (c[0] - b[0]) * (p[:, 1] - c[1])) / d
        v = ((c[1] - a[1]) * (p[:, 0] - c[0]) + (a[0] - c[0]) * (p[:, 1] - c[1])) / d
        z = u * a[2] + v * b[2] + (1 - u - v) * c[2] - p[:, 2]
        raak[i] = ((u >= 0) & (v >= 0) & (u + v <= 1) & (z > ONDER) & (z < BOVEN)).any()
    return raak


def overdwars(T, P, ix, S):
    """de punten van muren die dwars over het spoor staan en er net bovenuit steken"""
    muur = ix[T.v['n'][ix[:, 0], 3] <= 0]
    g = groepen(muur, len(P))
    uit = [np.zeros(0, int)]
    for k in np.unique(g[muur[:, 0]]):
        w = np.unique(muur[g[muur[:, 0]] == k])
        top = P[w, 2].max()
        a, b = P[w[P[w, :2].sum(1).argmin()], :2], P[w[P[w, :2].sum(1).argmax()], :2]
        if abs((b - a).sum()) < .5:   # loopt schuin tegen de richting van de som in: dan op x zoeken
            a, b = P[w[P[w, 0].argmin()], :2], P[w[P[w, 0].argmax()], :2]
        L = math.hypot(*(b - a))
        if L < .3:
            continue
        d = (b - a) / L
        u = (S[:, :2] - a) @ d
        v = np.abs((S[:, :2] - a) @ np.array([-d[1], d[0]]))
        h = top - S[:, 2]
        # een spoorpunt vlak bij de muur, en het spoor gaat er ook doorheen: aan beide kanten ligt een punt
        bij = (u > 0) & (u < L) & (v < .6) & (h > RAND) & (h < BOVEN)
        if not bij.any():
            continue
        zij = (S[:, :2] - a) @ np.array([-d[1], d[0]])
        for q in S[bij]:
            om = np.hypot(S[:, 0] - q[0], S[:, 1] - q[1]) < 4
            if (zij[om] > 1.5).any() and (zij[om] < -1.5).any():
                uit.append(w)
                break
    return np.concatenate(uit)


def hekken(T, S):
    """hekken en muurtjes die over de rails staan vallen weg"""
    if 'hek' not in T.d:
        return 0
    m = T.h['s']['hek']
    a = uit16(T.d['hek'], m[2], 8)
    f = a.view('<i2') / 100.
    mid = np.array([(T.ix + .5) * CH, (T.iy + .5) * CH])
    houd = np.ones(len(a), bool)
    for i, q in enumerate(f):
        A, B = q[:2] + mid, q[3:5] + mid
        L = math.hypot(*(B - A))
        if L < .05:
            continue
        d = (B - A) / L
        u, zij = (S[:, :2] - A) @ d, (S[:, :2] - A) @ np.array([-d[1], d[0]])
        laag = min(q[2], q[5])
        k = (u > 0) & (u < L) & (np.abs(zij) < .6) & (laag < S[:, 2] + 3) & (laag + q[6] > S[:, 2] + .1)
        for p in S[k][:1]:
            om = np.hypot(S[:, 0] - p[0], S[:, 1] - p[1]) < 4
            houd[i] = not ((zij[om] > 1.5).any() and (zij[om] < -1.5).any())
    T.d['hek'] = in16(a[houd])
    m[2] = int(houd.sum())
    return int((~houd).sum())


def grondmuren(T, S):
    """een muurtje uit de grondkaart (klasse 27) dat over de rails ligt zakt daar tot eronder; de rest van de muur blijft"""
    if 'grond' not in T.d:
        return 0
    b, (nv, ni) = T.d['grond'], T.h['s']['grond'][2:4]
    v, k, ix = uit16(b, nv, 3).view('<i2').copy(), uit8(b[nv * 6:], nv, 8), uitrij(b[nv * 14:], ni).reshape(-1, 3).astype(np.int64)
    p = v / 100. + np.array([(T.ix + .5) * CH, (T.iy + .5) * CH, 0])
    muur = ix[k[ix[:, 0], 7] == 27]
    raak = np.unique(muur[binnen(p[muur], S)])
    if not len(raak):
        return 0
    # de geraakte punten, wat er recht onder of boven zit, en wat er vlak naast de rails nog bovenuit steekt
    plek = np.round(p[:, :2] * 10).astype(np.int64) @ np.array([100003, 1])
    n = 0
    for i in np.unique(muur):
        d = np.hypot(S[:, 0] - p[i, 0], S[:, 1] - p[i, 1])
        q = d.argmin()
        doel = round((S[q, 2] - DIEP) * 100)
        if doel < v[i, 2] < doel + (BOVEN + DIEP) * 100 and (plek[i] in plek[raak] or (d[q] < 2.9 and np.hypot(*(p[raak, :2] - p[i, :2]).T).min() < 6)):
            v[i, 2] = doel
            n += 1
    T.d['grond'] = in16(v) + b[nv * 6:]
    return n


def opvolgorde(ix, *kol):
    """het bestand wil de punten op volgorde van gebruik, zonder gaten"""
    n = len(kol[0])
    eerst, plek = np.unique(ix.ravel(), return_index=True)
    orde = eerst[plek.argsort()]
    nieuw = np.full(n, -1)
    nieuw[orde] = np.arange(len(orde))
    return *(q[orde] for q in kol), nieuw[ix.ravel()]


def zak(T, S):
    x0, y0 = T.ix * CH, T.iy * CH
    S = S[(S[:, 0] > x0 - 40) & (S[:, 0] < x0 + CH + 40) & (S[:, 1] > y0 - 40) & (S[:, 1] < y0 + CH + 40)]
    if not len(S):
        return 0
    n = hekken(T, S) + grondmuren(T, S)
    if not len(T.v):
        return n
    P, ix = T.punten(), T.i.reshape(-1, 3).astype(np.int64)
    dak = ix[(T.v['n'][ix[:, 0], 3] > 0) & (np.abs(T.v['n'][ix[:, 0], 2]) > 110)]
    raak = binnen(P[dak], S)
    g = groepen(dak, len(P))
    wie = np.unique(dak[np.isin(g[dak[:, 0]], g[dak[raak, 0]])])
    weg = np.isin(ix, overdwars(T, P, ix, S)).any(1)
    if weg.any():
        zakt = np.zeros(len(T.v), bool)
        zakt[wie] = True
        T.v, P, zakt, i = opvolgorde(ix[~weg], T.v, P, zakt)
        T.i, wie = i.astype(T.i.dtype), np.nonzero(zakt)[0]
    n += int(weg.sum())
    for i in wie:
        d = np.hypot(S[:, 0] - P[i, 0], S[:, 1] - P[i, 1])
        k = d.argmin()
        doel = round((S[k, 2] - DIEP) * 100)
        if d[k] < OPZIJ and T.v['p'][i, 2] > doel:
            T.v['p'][i, 2] = doel
            n += 1
    return n


class Grond:
    """hoogte van het hoogste grondvlak vlak bij een punt, uit de tegels zelf"""
    def __init__(s):
        s.t = {}

    def tegel(s, ix, iy):
        if (ix, iy) not in s.t:
            s.t[ix, iy] = None
            f = os.path.join(DATA, 't', f'{ix}_{iy}.bin')
            T = Tegel(f) if os.path.exists(f) else None
            if T and 'grond' in T.d:
                b, (nv, ni) = T.d['grond'], T.h['s']['grond'][2:4]
                p = uit16(b, nv, 3).view('<i2') / 100. + np.array([(ix + .5) * CH, (iy + .5) * CH, 0])
                i = uitrij(b[nv * 14:], ni).reshape(-1, 3).astype(np.int64)
                D = p[i[uit8(b[nv * 6:], nv, 8)[i[:, 0], 7] != 19]]   # het ballastbed laat het spel zelf al onder de rails zakken
                s.t[ix, iy] = D, D[:, :, :2].min(1), D[:, :, :2].max(1)
        return s.t[ix, iy]

    def tekort(s, p):
        """zoveel meter ligt de rail hier te diep, of 0; in de straat hoort hij STRAATRAIL onder het wegdek, dan komt de kop er net bovenuit"""
        g = s.tegel(math.floor(p[0] / CH), math.floor(p[1] / CH))
        if not g:
            return 0
        a, b, c = g[0][((g[1] <= p[:2]) & (g[2] >= p[:2])).all(1)].transpose(1, 0, 2)
        d = (b[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 1] - c[:, 1])
        d = np.where(np.abs(d) < 1e-6, np.nan, d)
        u = ((b[:, 1] - c[:, 1]) * (p[0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (p[1] - c[:, 1])) / d
        w = ((c[:, 1] - a[:, 1]) * (p[0] - c[:, 0]) + (a[:, 0] - c[:, 0]) * (p[1] - c[:, 1])) / d
        h = (u * a[:, 2] + w * b[:, 2] + (1 - u - w) * c[:, 2])[(u >= 0) & (w >= 0) & (u + w <= 1)] - p[2]
        h = h[(h > STRAATRAIL + .02) & (h < DIEPST)]
        return h.max() - STRAATRAIL if len(h) else 0


def omhoog(r, G):
    """rails die net onder gras of straat liggen komen erbovenop; geeft het aantal punten"""
    P = np.array(r, float).reshape(-1, 3)
    t = np.array([G.tekort(p) for p in P])
    for i in range(len(P) - 1):   # halverwege twee punten kan de grond hoger zijn dan bij die punten
        for f in (.25, .5, .75):
            m = G.tekort(P[i] + (P[i + 1] - P[i]) * f)
            t[i:i + 2] = np.maximum(t[i:i + 2], m)
    if not t.any():
        return 0
    P[t > 0, 2] += t[t > 0]
    r[:] = [round(float(q), 2) for q in P.ravel()]
    return int((t > 0).sum())


def gat_dicht(r):
    """een rail die over een paar meter door een dek zakt (of eruit springt) en daarna op de oude hoogte verdergaat, loopt recht door; geeft het aantal punten"""
    P = np.array(r, float).reshape(-1, 3)
    if len(P) < 3:
        return 0
    m, n = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]), 0
    for lengte, diep in GATEN:
        a, b = np.searchsorted(m, m - lengte / 2), np.searchsorted(m, m + lengte / 2, 'right')
        for t in (1, -1):   # eerst wat te laag ligt, dan wat te hoog ligt
            z = t * P[:, 2]
            op = np.array([z[i:j].max() for i, j in zip(a, b)])
            fout = np.array([op[i:j].min() for i, j in zip(a, b)]) - z > diep
            fout[[0, -1]] = False
            P[fout, 2] = np.interp(m[fout], m[~fout], P[~fout, 2])
            n += int(fout.sum())
    if n:
        r[:] = [round(float(q), 2) for q in P.ravel()]
    return n


def rails_omhoog():
    pad = os.path.join(DATA, 'world.json')
    W, G = json.load(open(pad, encoding='utf-8')), Grond()
    rij = [r for l in W.get('lijnen', []) for r in l['r']] + [t['r'] for t in W.get('treinen', [])]
    g = [sum(map(gat_dicht, L)) for L in (W['rails'], rij)]
    H = {(r[i], r[i + 1]): r[i + 2] for r in rij for i in range(0, len(r), 3)}
    for r in W['rails']:   # waar een trein of tram over rijdt ligt de rail op zijn hoogte, ook aan de uiteinden van een stuk
        for i in range(0, len(r), 3):
            h = H.get((r[i], r[i + 1]), r[i + 2])
            if abs(h - r[i + 2]) > GATEN[0][1]:
                r[i + 2] = h
                g[0] += 1
    n = sum(omhoog(r, G) for r in W['rails'])
    for r in rij:
        omhoog(r, G)
    print('gaten in rails en rijlijnen', *g, 'rails uit de grond', n)
    if n + sum(g) and not DROOG:
        json.dump(W, open(pad, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    rails_omhoog()
    S, som = spoorpunten(), 0
    if not len(S):
        print('geen rails, klaar')
        sys.exit(0)
    for f in sorted(os.listdir(os.path.join(DATA, 't'))):
        if f.startswith('.') or not f.endswith('.bin'):
            continue
        T = Tegel(os.path.join(DATA, 't', f))
        n = zak(T, S)
        if n:
            print(f, n, 'aanpassingen')
            som += n
            if not DROOG:
                T.schrijf()
    print('samen', som)
