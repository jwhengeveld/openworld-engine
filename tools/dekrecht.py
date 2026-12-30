"""Stap 7c: brede viaducten rechttrekken, op de kant-en-klare tegels (na tegels.py).

De hoogte van een breed dek wordt in terrain.py gladgestreken, en langs de rand telt daarbij de grond ernaast mee: het dek golft en hangt aan de zijkant omlaag.
In het midden klopt de hoogte wel. Vanuit het vlakke midden is dus te zeggen hoe hoog de rand moet liggen.
Het wegdek, de zijkanten, de onderkant, de leuningen en het hoogteraster van het dek schuiven samen op. Mag vaker draaien: wat recht ligt blijft liggen.

   python3 tools/dekrecht.py [stad] [--droog]"""
import glob
import os
import sys

import numpy as np

from dichtmuren import CH, OUT, in16, leespak, schrijfpak, uit16

LEEG, RUIM = -32768, 40
STEIL = 9.   # centimeter per meter
BUREN = [(y, x) for y in (-1, 0, 1) for x in (-1, 0, 1) if x or y]
ASFALT = (1, 26)


def schuif(a, dy, dx, leeg):
    b = np.full_like(a, leeg)
    h, w = a.shape
    b[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = a[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
    return b


def krimp(m):
    return np.logical_and.reduce([schuif(m, y, x, False) for y in (-1, 0, 1) for x in (-1, 0, 1)])


def groei(m):
    return np.logical_or.reduce([schuif(m, y, x, False) for y in (-1, 0, 1) for x in (-1, 0, 1)])


def wazig(a, sg):
    k = np.exp(-.5 * (np.arange(-int(3 * sg), int(3 * sg) + 1) / sg) ** 2)
    for as_ in (0, 1):
        a = np.apply_along_axis(np.convolve, as_, a, k / k.sum(), 'same')
    return a


def vlakjes(h, m, sg):
    """gladstrijken met overal een scheef vlakje door de buurt: een helling blijft een helling, ook aan het eind van het dek"""
    y, x = (q * 1. for q in np.indices(h.shape))
    w = m * 1.
    S, Sx, Sy, Sxx, Sxy, Syy, H, Hx, Hy = (wazig(w * q, sg) for q in (1., x, y, x * x, x * y, y * y, h, h * x, h * y))
    S = np.maximum(S, 1e-6)
    mx, my, mh = Sx / S, Sy / S, H / S
    a, b, c = Sxx / S - mx * mx + .3, Sxy / S - mx * my, Syy / S - my * my + .3
    p, q = Hx / S - mx * mh, Hy / S - my * mh
    d = a * c - b * b
    return np.where(m, mh + (c * p - b * q) / d * (x - mx) + (a * q - b * p) / d * (y - my), h)


def recht(D, asfalt):
    """D = dekhoogte in centimeters per meter (LEEG = geen dek) -> hoeveel elk punt omhoog of omlaag moet"""
    m = D > LEEG
    kern, diep = m, m.astype(int)
    for _ in range(3):
        kern = krimp(kern)
        diep += kern
    breed = krimp(kern) & asfalt
    if breed.sum() < 40:
        return np.zeros(D.shape)
    # alleen in de buurt van een breed stuk weg, met een zachte overgang naar de rest
    w, bij = np.zeros(D.shape), breed
    for i in range(20):
        w += bij
        bij = groei(bij) & m
    w = np.clip(w / 8, 0, 1) * m
    # houvast is alleen wat vlak ligt: een boomkroon of een boog boven het dek is steil
    zij = [np.where(schuif(m, y, x, False), np.abs(D - schuif(D, y, x, LEEG)), 0) / 2 for y, x in ((0, 2), (0, -2), (2, 0), (-2, 0))]
    vlak = krimp(np.maximum.reduce(zij) < STEIL)
    vol = krimp(vlak) & (diep >= 3)
    h, over = np.where(vol, D * 1., 0), D - 0.
    # de rest krijgt de hoogte van het dichtstbijzijnde goede stuk: stap voor stap naar buiten, het gemiddelde van wat er al is
    for _ in range(18):
        n = sum(schuif(vol * 1., y, x, 0) for y, x in BUREN)
        nieuw = m & ~vol & (n > 0)
        if not nieuw.any():
            break
        som = sum(schuif(np.where(vol, h, 0), y, x, 0) for y, x in BUREN)
        h = np.where(nieuw, som / np.maximum(n, 1), h)
        vol = vol | nieuw
    h = np.where(vol, h, over)
    g = vlakjes(h, m, 1.5)
    g = np.where(np.abs(g - h) < 25, g, h)   # niet uitsmeren tussen twee dekken op verschillende hoogte
    return np.where(m, (g - D) * w, 0)


def bij_punt(A, m, x, y, x0, y1):
    """waarde van het dichtstbijzijnde dekpunt binnen anderhalve meter; NaN als daar geen dek is"""
    c, r = (x - x0 - .5), (y1 - y - .5)
    uit, ver = np.full(len(x), np.nan), np.full(len(x), 1.6)
    for dy in (-1, 0, 1, 2):
        for dx in (-1, 0, 1, 2):
            j, i = np.floor(r).astype(int) + dy, np.floor(c).astype(int) + dx
            d = np.hypot(j - r, i - c)
            ok = (j >= 0) & (i >= 0) & (j < A.shape[0]) & (i < A.shape[1]) & (d < ver)
            ok[ok] = m[j[ok], i[ok]]
            uit[ok], ver[ok] = A[j[ok], i[ok]], d[ok]
    return uit


def main():
    droog = '--droog' in sys.argv
    T = {}
    for f in glob.glob(os.path.join(OUT, 't', '*.bin')):
        if not os.path.basename(f).startswith('._'):
            h, d = leespak(f)
            T[h['ix'], h['iy']] = (f, h, d)
    X, Y = [k[0] for k in T], [k[1] for k in T]
    x0, y1 = min(X) * CH - RUIM, (max(Y) + 1) * CH + RUIM
    vorm = ((max(Y) - min(Y) + 1) * CH + 2 * RUIM, (max(X) - min(X) + 1) * CH + 2 * RUIM)
    D, asfalt = np.full(vorm, LEEG, np.int32), np.zeros(vorm, bool)
    plek = lambda ix, iy: (round(y1 - (iy + 1) * CH), round(ix * CH - x0))
    for (ix, iy), (f, h, d) in T.items():
        r, c = plek(ix, iy)
        if 'dek' in d:
            D[r:r + CH, c:c + CH] = uit16(d['dek'], 252 * 252, 1).view('<i2').reshape(252, 252)[1:-1, 1:-1]
            if 'top' in d:
                asfalt[r:r + CH, c:c + CH] = np.isin(np.frombuffer(d['top'], 'u1').reshape(500, 500)[::2, ::2], ASFALT)
    m, V = D > LEEG, np.zeros(vorm)
    for (ix, iy), (f, h, d) in T.items():   # per tegel, met een ruime rand van de buren
        if 'dek' in d:
            r, c = plek(ix, iy)
            s = np.s_[r - RUIM:r + CH + RUIM, c - RUIM:c + CH + RUIM]
            V[r:r + CH, c:c + CH] = recht(D[s], asfalt[s])[RUIM:-RUIM, RUIM:-RUIM]
    n = 0
    for (ix, iy), (f, h, d) in sorted(T.items()):
        r, c = plek(ix, iy)
        s = np.s_[r - 1:r + CH + 1, c - 1:c + CH + 1]
        if np.abs(V[s]).max() < 15:
            continue
        n += 1
        print(f'  tegel {ix},{iy}: {V[s].min() / 100:+.1f} .. {V[s].max() / 100:+.1f} m')
        ox, oy = (ix + .5) * CH, (iy + .5) * CH

        def zet(P, onder, boven):
            """P = [x, noord, hoogte] in centimeters vanaf het midden van de tegel"""
            x, y = P[:, 0] / 100 + ox, P[:, 1] / 100 + oy
            oud, bij = bij_punt(D, m, x, y, x0, y1), bij_punt(V, m, x, y, x0, y1)
            ok = np.isfinite(oud) & (P[:, 2] > oud - onder) & (P[:, 2] < oud + boven)
            P[ok, 2] += np.round(bij[ok]).astype(P.dtype)

        if 'grond' in d:
            q, k = d['grond'], h['s']['grond'][2]
            P = uit16(q, k, 3).view('<i2').copy()
            zet(P, 150, 60)
            d['grond'] = in16(P) + q[k * 6:]
        if 'hek' in d:
            k = h['s']['hek'][2]
            P = uit16(d['hek'], k, 8).view('<i2').copy()
            for o in (0, 3):
                q = P[:, o:o + 3].copy()
                zet(q, 60, 60)
                P[:, o:o + 3] = q
            d['hek'] = in16(P)
        if 'dek' in d:
            d['dek'] = in16(np.where(m[s], D[s] + np.round(V[s]), LEEG).astype('<i2').reshape(-1, 1))
        if not droog:
            schrijfpak(f, h, d)
    print('dekken recht in', n, 'tegels')


if __name__ == '__main__':
    main()
