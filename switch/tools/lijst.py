"""Maakt switch/cities.json: de lijst waaruit de Switch-versie steden ophaalt.

  python3 switch/tools/lijst.py             schrijft de lijst opnieuw
  python3 switch/tools/lijst.py --controle  kijkt alleen of de lijst nog bij de bestanden past

Elke stad uit game/steden/steden.json met een geëxporteerde kaart (tools/export_map.py) komt erin, behalve proefsteden.
Alleen de standaardbibliotheek van Python is nodig.
"""
import hashlib
import json
import os
import struct
import sys

SWITCH = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
LIJST = os.path.join(SWITCH, 'cities.json')
STEDEN = os.path.join(SWITCH, '..', 'game', 'steden', 'steden.json')


def lees(pad):
    with open(pad, encoding='utf-8') as f:
        return json.load(f)


def kijk_na(pad, data):
    """dezelfde regels als wereld_lees in source/wereld.c"""
    magic, versie, *n = struct.unpack_from('<4s5I', data, 0)
    maat = 24 + n[0] * 32 + n[1] * 32 + n[2] * 16 + n[3] * 8
    if magic != b'NGW1' or versie != 1 or maat != len(data):
        raise SystemExit(f'{pad} is geen goed NGW1-bestand')
    if any(a > b for a, b in zip(n, (8000, 4000, 2000, 2000))):
        raise SystemExit(f'{pad} heeft meer onderdelen dan het spel aankan')


def maak():
    steden = []
    for s in lees(STEDEN)['steden']:
        rel = f"romfs/cities/{s['id']}/world.bin"
        pad = os.path.join(SWITCH, rel)
        if s.get('proef') or not os.path.exists(pad):
            continue
        with open(pad, 'rb') as f:
            data = f.read()
        kijk_na(rel, data)
        regel = {
            'id': s['id'],
            'naam': s['naam'],
            'regio': s.get('regio', ''),
            'versie': s['versie'],
            'grootte': len(data),
            'sha256': hashlib.sha256(data).hexdigest(),
            'pad': rel,
        }
        info = lees(os.path.join(os.path.dirname(pad), 'stad.json'))
        if any(info.get(k) != regel[k] for k in ('id', 'naam', 'regio', 'versie', 'grootte', 'sha256')):
            raise SystemExit(f"{s['id']}: stad.json past niet meer bij de stad; draai export_map.py --stad {s['id']}")
        steden.append(regel)
    return json.dumps({'formaat': 1, 'steden': steden}, ensure_ascii=False, indent=2) + '\n'


def controle():
    """fout als iemand een stad niet meer kan ophalen; alleen een opmerking als een stad intussen een nieuwere versie heeft"""
    versies = {s['id']: s['versie'] for s in lees(STEDEN)['steden']}
    for s in lees(LIJST)['steden']:
        with open(os.path.join(SWITCH, s['pad']), 'rb') as f:
            data = f.read()
        kijk_na(s['pad'], data)
        if (len(data), hashlib.sha256(data).hexdigest()) != (s['grootte'], s['sha256']):
            raise SystemExit(f"{s['id']}: cities.json past niet bij {s['pad']}; draai python3 switch/tools/lijst.py")
        if versies.get(s['id']) != s['versie']:
            print(f"let op: {s['id']} staat als {s['versie']} in de lijst en is nu {versies.get(s['id'])}; draai export_map.py en lijst.py")
    print('switch/cities.json past bij de bestanden')


if __name__ == '__main__':
    if '--controle' in sys.argv[1:]:
        controle()
    else:
        tekst = maak()
        with open(LIJST, 'w', encoding='utf-8') as f:
            f.write(tekst)
        print(f"{LIJST}: {len(json.loads(tekst)['steden'])} steden")
