"""Inwoners per hectare uit de CBS-vierkantstatistieken van 100 m (CC BY 4.0) -> data/drukte.png, voor de drukte op straat.
STAD=<id> python3 tools/bronnen/drukte_cbs.py [--uit <bestand>]

Grijswaarden, een punt per 100 bij 100 meter over het hele venster, noorden boven: punt (i, j) ligt om
x = venster.x + 100*i + 50, z = venster.z + 100*j + 50. De waarde maal 2 is het aantal inwoners van dat hectare."""
import datetime
import io
import math
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from stad import CX, CY, X0, X1, Y0, Y1, OUT   # noqa: E402
from bronnen.ophalen import haal, bewaar, stop, Bronfout   # noqa: E402

URL = 'https://service.pdok.nl/cbs/vierkantstatistieken100m/{}/wfs/v1_0'
BRON = 'De vierkantstatistieken van het CBS (via PDOK)'


def vraag(jaar, start):
    bbox = f'{CX + X0},{CY + Y0},{CX + X1},{CY + Y1},EPSG:28992'
    return haal(URL.format(jaar), BRON, params=dict(service='WFS', version='2.0.0', request='GetFeature', typeName='vierkant_100m',
                outputFormat='application/json', srsName='EPSG:28992', bbox=bbox, count=1000, startIndex=start), keer=4).json()['features']


def nieuwste():
    """Het laatste jaar dat PDOK heeft, met de eerste duizend vierkanten."""
    fout = None
    for jaar in range(datetime.date.today().year, 2019, -1):
        try:
            return jaar, vraag(jaar, 0)
        except Bronfout as e:
            fout = e
    raise fout


def haal_vierkanten():
    jaar, deel = nieuwste()
    alle = list(deel)
    while len(deel) == 1000:
        deel = vraag(jaar, len(alle))
        alle += deel
    return jaar, alle


def raster(vierkanten):
    w, h = math.ceil((X1 - X0) / 100), math.ceil((Y1 - Y0) / 100)
    cel = {}
    for f in vierkanten:
        p = f['properties']
        c = p['crs28992res100m']   # E1339N4492: linksonder, in honderden meters
        e, n = c[1:].split('N')
        a = p.get('aantalInwoners')
        if a is None or a == -99995:
            continue
        cel[int(e), int(n)] = a if a >= 0 else 2   # geheim: minder dan vijf
    a = np.zeros((h, w), np.int32)
    for j in range(h):
        for i in range(w):
            x, y = CX + X0 + 100 * i + 50, CY + Y1 - 100 * j - 50
            a[j, i] = cel.get((int(x // 100), int(y // 100)), 0)
    return a


if __name__ == '__main__':
    uit = sys.argv[sys.argv.index('--uit') + 1] if '--uit' in sys.argv else os.path.join(OUT, 'drukte.png')
    try:
        jaar, v = haal_vierkanten()
    except Bronfout as e:
        stop(e)
    a = raster(v)
    if not a.any():
        sys.exit('drukte: geen inwoners in het venster, niets geschreven (buiten Nederland?)')
    b = io.BytesIO()
    Image.fromarray(np.minimum(255, (a + 1) // 2).astype(np.uint8), 'L').save(b, 'PNG', optimize=True)
    bewaar(os.path.abspath(uit), b.getvalue())
    bewoond = a[a > 0]
    print(f'drukte: CBS {jaar}, {len(v)} vierkanten, {a.sum()} inwoners, {a.shape[1]}x{a.shape[0]} punten, per bewoond hectare mediaan {int(np.median(bewoond))} (hoogste {int(a.max())}), '
          f'{len(b.getvalue()) / 1e3:.1f} kB -> {uit}')
