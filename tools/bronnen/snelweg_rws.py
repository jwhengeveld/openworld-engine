"""De snelweg zoals Rijkswaterstaat hem heeft ingemeten (Kerngis droog, open data): strepen, puntstukken, pijlen, vangrails, portalen, lichtmasten,
geluidsschermen en hectometerbordjes -> data/snelweg.json.
STAD=<id> python3 tools/bronnen/snelweg_rws.py [--bron <map met eerder opgehaalde json>] [--uit <bestand>]

Alle plekken zijn hele centimeters in spelmaten (x = oost, z = zuid). Een lijn is [soort, niveau, x, z, dx, dz, dx, dz, ...]: het eerste punt en daarna steeds de stap.
niveau 1 = bovenop een viaduct of brug, 0 = op de grond. engine/wereld/weg/gemeten.js leest het."""
import json
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from stad import CX, CY, OUT, X0, X1, Y0, Y1   # noqa: E402

DIENST = 'https://geo.rijkswaterstaat.nl/services/ogc/gdr/kerngis_droog/ows'
LAGEN = ['wegmarkering_lijnen', 'wegmarkering_vlakken', 'wegmarkering_punten', 'geleiderail', 'wegmeubilair_lijnen', 'wegmeubilair_punten',
         'openbare_verlichting_punten', 'kunstwerken_lijnen', 'hectometerborden']
# strepen: 0 doorgetrokken 20 cm, 1 doorgetrokken 10 cm, 2 deelstreep 3-9, 3 blokstreep, 4 deelstreep 0,3-2,7, 5 stopstreep, 6 haaientanden
SOORT = {'21': 0, '136': 0, '11': 1, '1': 1, '6': 2, '14': 2, '16': 2, '17': 2, '135': 2, '132': 3, '131': 3, '116': 3, '2': 4}
# pijlen: som van 1 rechtdoor, 2 rechtsaf, 4 linksaf
PIJL = {'203': 1, '207': 2, '212': 4, '217': 3, '222': 5, '253': 6, '263': 7}


def haal_laag(laag):
    from bronnen.ophalen import haal
    uit, stap = [], 5000
    while True:
        r = haal(DIENST, 'Rijkswaterstaat (wegmetingen)', timeout=120, params=dict(
            service='WFS', version='2.0.0', request='GetFeature', typeNames='kerngis_droog:' + laag, srsName='EPSG:28992',
            bbox=f'{CX + X0},{CY + Y0},{CX + X1},{CY + Y1},EPSG:28992', outputFormat='application/json', count=stap, startIndex=len(uit)))
        f = r.json()['features']
        uit += f
        if len(f) < stap:
            return uit


def punt(c):
    return round((c[0] - CX) * 100), round(-(c[1] - CY) * 100)


def dunner(L, marge):
    """Douglas-Peucker: laat punten weg die minder dan marge (cm) van de rechte lijn liggen."""
    if len(L) < 3:
        return L
    houd, werk = {0, len(L) - 1}, [(0, len(L) - 1)]
    while werk:
        a, b = werk.pop()
        (ax, az), (bx, bz) = L[a], L[b]
        l2 = (bx - ax) ** 2 + (bz - az) ** 2
        ver, i = marge, -1
        for k in range(a + 1, b):
            x, z = L[k]
            t = max(0, min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)) if l2 else 0
            d = math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az))
            if d > ver:
                ver, i = d, k
        if i > 0:
            houd.add(i)
            werk += [(a, i), (i, b)]
    return [L[i] for i in sorted(houd)]


def stappen(kop, L):
    uit, (px, pz) = [*kop, *L[0]], L[0]
    for x, z in L[1:]:
        uit += [x - px, z - pz]
        px, pz = x, z
    return uit


def lijnen(f, marge=4):
    g = f['geometry']
    if not g:
        return
    for l in [g['coordinates']] if g['type'] == 'LineString' else g['coordinates'] if g['type'] == 'MultiLineString' else []:
        L = [punt(c) for c in l]
        L = [p for i, p in enumerate(L) if not i or p != L[i - 1]]
        if len(L) > 1:
            yield dunner(L, marge)


def ringen(f):
    g = f['geometry']
    if g:
        for r in [g['coordinates'][0]] if g['type'] == 'Polygon' else [q[0] for q in g['coordinates']]:
            L = dunner([punt(c) for c in r], 3)[:-1]
            if len(L) > 2:
                yield L


def getal(v, anders=0):
    try:
        v = float(str(v).replace(',', '.'))
        return v if v >= 0 else anders
    except ValueError:
        return anders


def zet_om(B):
    """B = { laag: features } -> de inhoud van snelweg.json"""
    J = dict(bron='Rijkswaterstaat, Kerngis droog (open data)', strepen=[], vlakken=[], pijlen=[], rails=[], portalen=[], matrix=[], masten=[], schermen=[], hecto=[])

    def loop(laag):
        for f in B.get(laag, []):
            p = f['properties']
            yield f, p, (p.get('objecttekst') or '').lower(), max(0, int(p.get('niveau') or 0))
    for f, p, t, n in loop('wegmarkering_lijnen'):
        s = SOORT.get(str(p.get('code')))
        if 'driehoek' in t or 'haaientand' in t:
            s = 6
        elif 'stopstreep' in t:
            s = 5
        elif s is None:
            s = 3 if 'blok' in t else 2 if 'stippel' in t or 'deel' in t else 1
        J['strepen'] += [stappen([s, n], L) for L in lijnen(f)]
    for f, p, t, n in loop('wegmarkering_vlakken'):
        if 'puntstuk' in t or 'verdrijf' in t:
            J['vlakken'] += [stappen([0 if 'puntstuk' in t else 1, n], L) for L in ringen(f)]
    for f, p, t, n in loop('wegmarkering_punten'):
        s, r = PIJL.get(str(p.get('code'))), getal(p.get('rotatie'), None)
        if s and r is not None and f['geometry']:
            J['pijlen'].append([s, n, *punt(f['geometry']['coordinates']), round(r)])
    for f, p, t, n in loop('geleiderail'):
        s = 1 if 'barrier' in t or p.get('objectcode') == 'R030101' else 0
        J['rails'] += [stappen([s, n], L) for L in lijnen(f)]
    for f, p, t, n in loop('wegmeubilair_lijnen'):
        if t.startswith('portaal') and 'vri' not in t:
            for L in lijnen(f):
                if 800 < math.dist(L[0], L[-1]) < 7000:
                    J['portalen'].append([1 if 'half' in t else 0, n, *L[0], *L[-1]])
    for f, p, t, n in loop('wegmeubilair_punten'):
        if 'matrixsignaal' in t and f['geometry']:
            J['matrix'].append([n, *punt(f['geometry']['coordinates'])])
    for f, p, t, n in loop('openbare_verlichting_punten'):
        h = getal(p.get('lichtpunthoogte'))
        if h >= 8 and f['geometry']:
            J['masten'].append([round(h * 10), min(2, max(1, int(getal(p.get('lampaantal'), 1)))), n, *punt(f['geometry']['coordinates'])])
    for f, p, t, n in loop('kunstwerken_lijnen'):
        if 'geluid' in t:
            a = (p.get('alias') or '').lower()
            h = getal(a.split('h=')[1].split('m')[0], 4) if 'h=' in a else 4
            J['schermen'] += [stappen([2 if 'beton' in a else 1 if 'kunststof' in a else 0, n, round(h * 10)], L) for L in lijnen(f)]
    for f, p, t, n in loop('hectometerborden'):
        if f['geometry'] and str(p.get('fictief')) != '1' and getal(p.get('hectowaarde')):
            l = (p.get('hectoletter') or '').strip()
            J['hecto'].append([(p.get('an1') or 'A') + str(p.get('rijkswegnr') or '').strip(), f"{getal(p['hectowaarde']):.1f}", l, 1 if p.get('wegzijde') == 'Re' else 0,
                               1 if 'geleiderail' in (p.get('bevestiging') or '').lower() else 0, n, *punt(f['geometry']['coordinates'])])
    for k, v in J.items():
        if isinstance(v, list):   # een object dat twee keer in de bron staat, tekenen we een keer
            J[k] = [json.loads(q) for q in dict.fromkeys(json.dumps(r) for r in v)]
    return J


if __name__ == '__main__':
    A = sys.argv
    map_ = A[A.index('--bron') + 1] if '--bron' in A else None
    pad = A[A.index('--uit') + 1] if '--uit' in A else os.path.join(OUT, 'snelweg.json')
    try:
        J = zet_om({l: json.load(open(os.path.join(map_, l + '.json'))) if map_ else haal_laag(l) for l in LAGEN})
    except Exception as e:
        sys.exit(f'\nGESTOPT: {e}')
    if not J['strepen'] and not J['rails']:
        print('geen rijksweg in dit venster: snelweg.json is niet nodig')
        sys.exit(0)
    with open(pad + '.deel', 'w') as f:
        json.dump(J, f, separators=(',', ':'), ensure_ascii=False)
    os.replace(pad + '.deel', pad)
    print({k: len(v) for k, v in J.items() if isinstance(v, list)}, os.path.getsize(pad), 'bytes')
