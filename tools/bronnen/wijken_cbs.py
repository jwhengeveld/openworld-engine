"""Namen van buurten uit de CBS-indeling (CC BY 4.0, via PDOK) -> de regel "wijken" voor stad.json.
STAD=<id> python3 tools/bronnen/wijken_cbs.py [--cel 125] [--naam "Oude naam=Nieuwe naam"]...

Het spel wil rechthoeken [x0, z0, x1, z1, naam] en neemt de eerste waar je in staat. Dit script legt een rooster over het venster,
kijkt per vakje welke buurt er ligt en voegt vakjes samen. De namen zijn die van het CBS: kijk ze na en vervang wat niemand zo noemt."""
import collections
import datetime
import json
import os
import sys

import numpy as np
import shapely
from shapely.geometry import shape

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from stad import CX, CY, V   # noqa: E402
from bronnen.ophalen import haal, stop, Bronfout   # noqa: E402

URL = 'https://service.pdok.nl/cbs/wijkenbuurten/{}/wfs/v1_0'


def buurten():
    bbox = f"{CX + V['x']},{CY - V['z'] - V['h']},{CX + V['x'] + V['w']},{CY - V['z']},EPSG:28992"
    fout = None
    for jaar in range(datetime.date.today().year, 2019, -1):
        try:
            f = haal(URL.format(jaar), 'De buurten van het CBS (via PDOK)', params=dict(service='WFS', version='2.0.0', request='GetFeature', typeName='buurten', outputFormat='application/json', srsName='EPSG:28992', bbox=bbox, count=1000), keer=2).json()['features']
            if f:
                return [(b['properties'].get('buurtnaam') or b['properties'].get('naam') or '', shape(b['geometry'])) for b in f]
        except Bronfout as e:
            fout = e
    raise fout or Bronfout('Het CBS gaf geen buurten voor dit gebied.')


def vakken(B, cel):
    nx, nz = -(-V['w'] // cel), -(-V['h'] // cel)
    x = V['x'] + (np.arange(nx) + .5) * cel
    z = V['z'] + (np.arange(nz) + .5) * cel
    X, Z = np.meshgrid(x, z)
    W = np.full((nz, nx), -1)
    for i, (_, g) in enumerate(B):
        W[shapely.contains_xy(g, CX + X, CY - Z)] = i
    uit = []
    vrij = W >= 0
    while vrij.any():   # telkens de grootste rechthoek van een buurt, tot alles op is
        beste = (0,)
        for i in np.unique(W[vrij]):
            m = vrij & (W == i)
            hoog = np.zeros(nx, int)
            for r in range(nz):
                hoog = np.where(m[r], hoog + 1, 0)
                for a in range(nx):
                    h = hoog[a]
                    for b in range(a, nx):
                        h = min(h, hoog[b])
                        if not h:
                            break
                        if h * (b - a + 1) > beste[0]:
                            beste = (h * (b - a + 1), r - h + 1, r + 1, a, b + 1, i)
        n, r0, r1, a, b, i = beste
        vrij[r0:r1, a:b] = False
        if n > 1:
            uit.append([int(q) for q in (V['x'] + a * cel, V['z'] + r0 * cel, V['x'] + b * cel, V['z'] + r1 * cel)] + [B[i][0]])
    return uit


if __name__ == '__main__':
    arg = sys.argv[1:]
    cel = int(arg[arg.index('--cel') + 1]) if '--cel' in arg else 125
    anders = dict(arg[i + 1].split('=', 1) for i, a in enumerate(arg) if a == '--naam')
    try:
        B = [(anders.get(n, n), g) for n, g in buurten()]
    except Bronfout as e:
        stop(e)
    L = vakken(B, cel)
    print('buurten:', ', '.join(sorted({q[4] for q in L})), file=sys.stderr)
    for n, a in collections.Counter(q[4] for q in L).most_common():
        c = next(g for m, g in B if m == n).centroid
        print(f'  {n}: {a} vakken, midden {c.x - CX:.0f}, {CY - c.y:.0f}', file=sys.stderr)
    print('"wijken": ' + json.dumps(L, ensure_ascii=False))
