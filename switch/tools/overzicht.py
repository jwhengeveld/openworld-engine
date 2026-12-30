"""Maakt overzicht.json: het ene bestand waarin een Switch leest of er een nieuwer programma of spel is. De versies van steden en extra's staan in hun eigen repository.

  python3 switch/tools/overzicht.py <openworld.nro> --vast <commit> --uit <bestand> [--web <web-lijst.json>]
  python3 switch/tools/overzicht.py --controle [--vorige <overzicht.json van de vorige release>]

De controle kijkt of alles past, en met --vorige ook of een verandering een hogere versie heeft gekregen. Zonder hogere
versie haalt geen enkel toestel hem op. Alleen de standaardbibliotheek van Python is nodig.
"""
import argparse
import hashlib
import json
import os
import re
import struct
import sys

SWITCH = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
NRO_MAX = 32 * 1024 * 1024   # zoals in source/starter.h


def lees(*pad):
    with open(os.path.join(SWITCH, *pad), 'rb') as f:
        return f.read()


def som(data):
    return hashlib.sha256(data).hexdigest()


def getallen(versie):
    if not re.fullmatch(r'\d{1,4}(\.\d{1,4}){2}', versie):
        raise SystemExit(f'versie {versie!r} moet er zo uitzien: 2.0.0')
    return tuple(map(int, versie.split('.')))


def programma_versie():
    v = lees('VERSIE').decode().strip()
    getallen(v)
    return v


def bron():
    """controlegetal over alles waar het programma uit gemaakt wordt"""
    s = hashlib.sha256()
    for map_ in ('source',):
        for naam in sorted(os.listdir(os.path.join(SWITCH, map_))):
            if naam.endswith(('.c', '.h')):
                s.update(naam.encode() + b'\0' + lees(map_, naam) + b'\0')
    s.update(lees('Makefile') + lees('romfs', 'foto.565'))
    return s.hexdigest()


def nro_versie(data):
    """de versie die in de NACP van een .nro staat; dezelfde regels als nro_versie in source/starter.c"""
    if data[0x10:0x14] != b'NRO0':
        raise SystemExit('dit is geen .nro')
    begin = struct.unpack_from('<I', data, 0x18)[0]
    if data[begin:begin + 4] != b'ASET':
        raise SystemExit('deze .nro heeft geen naam en versie')
    plek, maat = struct.unpack_from('<QQ', data, begin + 0x18)
    if maat != 0x4000:
        raise SystemExit('de NACP in deze .nro is niet heel')
    v = data[begin + plek + 0x3060:begin + plek + 0x3070]
    return v.split(b'\0')[0].decode()


def web_deel(pad):
    """het spel: de lijst van tools/switch/webversie.mjs --lijst. Die heeft de versie van dit programma, zodat elke uitgave hem kan bijwerken"""
    data = lees(os.path.abspath(pad))
    v = json.loads(data)['versie']
    if v != programma_versie():
        raise SystemExit(f'web-lijst.json is versie {v}, maar in switch/VERSIE staat {programma_versie()}')
    return {'versie': v, 'grootte': len(data), 'sha256': som(data), 'pad': os.path.basename(pad)}


def maak(nro, vast, web=None):
    with open(nro, 'rb') as f:
        data = f.read()
    v = programma_versie()
    if nro_versie(data) != v:
        raise SystemExit(f'de .nro is versie {nro_versie(data)}, maar in switch/VERSIE staat {v}')
    if len(data) > NRO_MAX:
        raise SystemExit('de .nro is te groot')
    if not re.fullmatch(r'[0-9a-f]{40}', vast):
        raise SystemExit('--vast is de volledige commit, 40 tekens')
    return {
        'formaat': 1,
        'programma': {'versie': v, 'grootte': len(data), 'sha256': som(data), 'pad': os.path.basename(nro), 'bron': bron()},
        'vast': vast,
        **({'web': web_deel(web), 'brewser': json.loads(lees('brewser', 'versie.json'))} if web else {}),
        'sphaira': json.loads(lees('sphaira', 'versie.json')),
        'steden': [],   # versies tot en met 2.6 weigeren een overzicht zonder deze regel
    }


def controle(vorige):
    v = programma_versie()
    print(f'programma {v}')
    if not vorige:
        return
    with open(vorige, encoding='utf-8') as f:
        oud = json.load(f)
    p = oud.get('programma', {})
    if not p.get('bron'):
        return
    if getallen(v) < getallen(p['versie']):
        raise SystemExit(f"het programma gaat terug van {p['versie']} naar {v}")
    if v == p['versie'] and p['bron'] != bron():
        raise SystemExit(f'het programma is veranderd maar heet nog steeds {v}: geen toestel haalt dat op. Verhoog switch/VERSIE')
    print('wat veranderd is heeft een hogere versie')


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('nro', nargs='?')
    a.add_argument('--vast', default='')
    a.add_argument('--uit', default='overzicht.json')
    a.add_argument('--web')
    a.add_argument('--controle', action='store_true')
    a.add_argument('--vorige')
    k = a.parse_args()
    if k.controle:
        controle(k.vorige)
    elif k.nro:
        o = maak(k.nro, k.vast, k.web)
        with open(k.uit, 'w', encoding='utf-8') as f:
            f.write(json.dumps(o, ensure_ascii=False, indent=2) + '\n')
        print(f"{k.uit}: programma {o['programma']['versie']}")
    else:
        a.print_help()
        sys.exit(2)
