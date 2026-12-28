"""Verkeersborden van het NDW (CC0): elk bord met zijn RVV-code, plek en richting -> data/borden.json.
STAD=<id> python3 tools/bronnen/borden_ndw.py [--uit <bestand>]

Het bestand: {"soorten": ["B6", "A1:30:Z", "OB:uitz-fiets", ...], "borden": [[x, z, richting, soort, richting, soort, ...], ...]}.
x en z zijn spelmaten (z = zuid). Een regel is een paal; richting is de rijrichting waarvoor het bord geldt, in graden
rechtsom vanaf het noorden (het bord kijkt dus de andere kant op). engine/wereld/signs.js tekent ze."""
import collections
import json
import os
import re
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from stad import WSEN, CX, CY, OUT   # noqa: E402
from common import SPEEL, shapely   # noqa: E402  (buiten het speelgebied staan geen tegels)
from bronnen.ophalen import haal, bewaar, stop, Bronfout   # noqa: E402

URL = 'https://data.ndw.nu/api/rest/static-road-data/traffic-signs/v5/current-state'
RD = 'http://www.opengis.net/def/crs/EPSG/9.9.1/28992'
# soorten waarbij de zwarte opdruk bij het bord hoort (snelheid, maat, kant, plaatsnaam)
MET_WAARDE = {'A1', 'A2', 'A4', 'C4', 'C17', 'C18', 'C19', 'C20', 'C21', 'D2', 'D4', 'D5', 'D6', 'H1', 'H2'}
ZONE = {'A1', 'A2', 'E1', 'E2', 'E3', 'E10'}   # hiervan bestaat een rechthoekig zonebord


def haal_borden():
    """Alle geplaatste borden in het venster. De dienst weigert een groot vak, dus in stukken."""
    w, s, o, n = WSEN
    xs = np.linspace(w, o, int(np.ceil((o - w) / .035)) + 1)
    ys = np.linspace(s, n, int(np.ceil((n - s) / .025)) + 1)
    uit = {}
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            r = haal(URL, 'Het verkeersbordenbestand van het NDW', params={'bbox': f'{xs[i]:.6f},{ys[j]:.6f},{xs[i + 1]:.6f},{ys[j + 1]:.6f}', 'crs': RD})
            for f in r.json()['features']:
                uit[f['id']] = f
    return list(uit.values())


def soort(p):
    """De code met wat er voor het tekenen bij hoort, bijvoorbeeld 'A1:30:Z' (begin van een zone van 30)."""
    c = p['rvvCode']
    k = c
    if c in MET_WAARDE and p.get('blackCode'):
        k += ':' + p['blackCode'].strip()
    if c in ZONE:
        z = p.get('zoneCode')
        if z == 'END':
            k += ':E'
        elif z in ('BEGIN', 'REPEAT') and c != 'A2':
            k += ':Z'
    return k


def onderborden(p):
    """Alleen onderborden waarvan de tekst vaststaat. Het bestand zegt bij "uitgezonderd" niet voor wie; bij eenrichtingsverkeer is dat de fiets."""
    for s in sorted(p.get('supplementarySigns') or [], key=lambda s: s.get('index', 0)):
        t = ' '.join((s.get('text') or '').split()).lower()
        if t == 'uitgezonderd':
            yield 'OB:uitz-fiets' if p['rvvCode'] in ('C2', 'C3', 'C4') else 'OB:uitz'
        elif re.fullmatch(r'\d{1,4} ?m', t):
            yield 'OB:' + t.replace(' ', '')[:-1] + ' m'
        elif t.startswith('alleen opladen elektrisch'):
            yield 'OB:laden'


def palen(borden):
    """Borden die op dezelfde plek staan horen aan een paal (binnen 1,2 m)."""
    groepen, raster = [], collections.defaultdict(list)
    for f in sorted(borden, key=lambda f: (f['properties']['rvvCode'], f['id'])):
        p = f['properties']
        if p['rvvCode'] == 'onbekend' or p.get('placement') == 'ABOVE':   # zonder code of boven de weg: niet te tonen
            continue
        e, n = f['geometry']['coordinates'][:2]
        x, z = e - CX, CY - n
        if not SPEEL.contains(shapely.Point(x, -z)):
            continue
        k = (int(x // 3), int(z // 3))
        g = next((g for i in (-1, 0, 1) for j in (-1, 0, 1) for g in raster[(k[0] + i, k[1] + j)] if abs(g[0] - x) < 1.2 and abs(g[1] - z) < 1.2), None)
        if g is None:
            g = [x, z, []]
            raster[k].append(g)
            groepen.append(g)
        r = int(p.get('bearing') or 0) % 360
        for k_ in [soort(p), *onderborden(p)]:
            if (r, k_) not in g[2]:
                g[2].append((r, k_))
    return groepen


def bouw(ruw):
    soorten, nr, regels, telling = [], {}, [], collections.Counter()
    for x, z, platen in palen(ruw):
        regel = [round(float(x), 1), round(float(z), 1)]
        for r, k in platen:
            if k not in nr:
                nr[k] = len(soorten)
                soorten.append(k)
            regel += [r, nr[k]]
            telling[k.split(':')[0]] += 1
        regels.append(regel)
    datum = max((f['properties'].get('lastModifiedOn') or '' for f in ruw), default='')
    return {'bron': 'NDW Verkeersborden (CC0)', 'datum': datum, 'soorten': soorten, 'borden': regels}, telling


if __name__ == '__main__':
    uit = sys.argv[sys.argv.index('--uit') + 1] if '--uit' in sys.argv else os.path.join(OUT, 'borden.json')
    try:
        ruw = haal_borden()
    except Bronfout as e:
        stop(e)
    d, telling = bouw(ruw)
    if not d['borden']:
        sys.exit('borden: geen enkel bord in het speelgebied, niets geschreven (buiten Nederland?)')
    inhoud = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()
    bewaar(os.path.abspath(uit), inhoud)
    print(f'borden: {len(ruw)} opgehaald, {sum(telling.values())} plaatjes op {len(d["borden"])} palen, {len(inhoud) / 1e3:.0f} kB -> {uit}')
    print('  ', ' '.join(f'{k}:{v}' for k, v in telling.most_common()))
