"""Werkt de banen in switch/romfs/spel.json bij uit de kartbanen van de steden (game/steden/<id>/stad.json).

  python3 switch/tools/spel.py             schrijft spel.json opnieuw
  python3 switch/tools/spel.py --controle  kijkt alleen of het bestand klopt

Spellen, teksten, hoe de karts rijden en de algemene banen (stad "*") verander je met de hand in spel.json; dit programma
laat ze staan. Verhoog bij elke verandering de versie in spel.json, anders haalt niemand hem op.
"""
import json
import math
import os
import sys

SWITCH = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SPEL = os.path.join(SWITCH, 'romfs', 'spel.json')
STEDEN = os.path.join(SWITCH, '..', 'game', 'steden')
RAND_X, RAND_Z, PUNTEN = 1440.0, 2340.0, 40

# deze lopen over een plein of door een park; over de straten is er geen rondje van te maken (zie test/rijden.c)
OVERSLAAN = {('nieuwegein', 'Rondje Cityplaza'), ('nieuwegein', 'Park Oudegein')}


def lees(pad):
    with open(pad, encoding='utf-8') as f:
        return json.load(f)


def banen(stad):
    pad = os.path.join(STEDEN, stad, 'stad.json')
    for b in lees(pad).get('kartbanen', []) if os.path.exists(pad) else []:
        p = [tuple(float(v) / 10 for v in q.split(',')[:2]) for q in b['p'].split()]
        lengte = sum(math.dist(a, c) for a, c in zip(p, p[1:] + p[:1]))
        if (stad, b['naam']) in OVERSLAAN or lengte < 600 or any(abs(x) > RAND_X or abs(z) > RAND_Z for x, z in p):
            continue
        stap = max(1, math.ceil(len(p) / PUNTEN))
        uur = float(b.get('uur', 12))
        thema = 'nacht' if uur >= 21 or uur < 6 else 'schemer' if uur >= 18 else 'dag'
        yield {'stad': stad, 'naam': b['naam'][:39], 'thema': thema, 'punten': [[round(x), round(z)] for x, z in p[::stap]]}


def kijk_na(s):
    """dezelfde regels als spelgegevens_lees in source/spelgegevens.c"""
    assert s['formaat'] == 1 and all(d.isdigit() for d in s['versie'].split('.'))
    assert 1 <= len(s['spellen']) <= 6 and len(s['banen']) <= 64
    for x in s['spellen']:
        assert x['soort'] in ('race', 'vrij', 'jacht') and len(x['id']) < 16, x['id']
        assert len(x['naam'].encode()) < 32 and len(x.get('kort', '').encode()) < 56 and len(x.get('lang', '').encode()) < 256, x['id']
    for b in s['banen']:
        assert 3 <= len(b['punten']) <= PUNTEN and len(b['naam'].encode()) < 40, b['naam']
    assert any(b['stad'] == '*' for b in s['banen']), 'er moet minstens één algemene baan zijn'


def schrijf(s):
    kop = json.dumps({k: v for k, v in s.items() if k != 'banen'}, ensure_ascii=False, indent=2)
    lijst = ',\n'.join('    ' + json.dumps(b, ensure_ascii=False) for b in s['banen'])
    with open(SPEL, 'w', encoding='utf-8') as f:
        f.write(kop[:-2] + ',\n  "banen": [\n' + lijst + '\n  ]\n}\n')


if __name__ == '__main__':
    spel = lees(SPEL)
    if '--controle' not in sys.argv[1:]:
        steden = [s['id'] for s in lees(os.path.join(STEDEN, 'steden.json'))['steden'] if not s.get('proef')]
        spel['banen'] = [b for b in spel['banen'] if b['stad'] not in steden] + [b for s in steden for b in banen(s)]
        kijk_na(spel)
        schrijf(spel)
    kijk_na(lees(SPEL))
    print(f"spel.json {spel['versie']}: {len(spel['spellen'])} spellen, {len(spel['banen'])} banen")
