"""Maakt overzicht.json: het ene bestand waarin een Switch leest of er een nieuwer programma, spel of stad is.

  python3 switch/tools/overzicht.py <nieuwegein.nro> --vast <commit> --uit <bestand> [--web <web-lijst.json>]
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
NRO_MAX, SPEL_MAX = 32 * 1024 * 1024, 256 * 1024 - 1   # zoals in source/starter.h en source/spelgegevens.h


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
    """controlegetal over alles waar het programma uit gemaakt wordt; steden en spelgegevens hebben hun eigen versie"""
    s = hashlib.sha256()
    for map_ in ('source',):
        for naam in sorted(os.listdir(os.path.join(SWITCH, map_))):
            if naam.endswith(('.c', '.h')):
                s.update(naam.encode() + b'\0' + lees(map_, naam) + b'\0')
    s.update(lees('Makefile'))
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


def spel_deel():
    data = lees('romfs', 'spel.json')
    v = json.loads(data)['versie']
    getallen(v)
    if len(data) > SPEL_MAX:
        raise SystemExit('spel.json is te groot')
    return {'versie': v, 'grootte': len(data), 'sha256': som(data), 'pad': 'romfs/spel.json'}


def web_deel(pad):
    """het echte spel: de lijst van tools/switch/webversie.mjs --lijst. Die heeft de versie van dit programma, zodat elke uitgave hem kan bijwerken"""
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
        'spel': spel_deel(),
        **({'web': web_deel(web), 'brewser': json.loads(lees('brewser', 'versie.json'))} if web else {}),
        'steden': json.loads(lees('cities.json'))['steden'],
    }


def controle(vorige):
    v, spel = programma_versie(), spel_deel()
    print(f"programma {v}, spelgegevens {spel['versie']}")
    if not vorige:
        return
    with open(vorige, encoding='utf-8') as f:
        oud = json.load(f)
    mis = []

    def vergelijk(naam, was, nu, veranderd, hoe):
        if getallen(nu) < getallen(was):
            mis.append(f'{naam} gaat terug van {was} naar {nu}')
        elif nu == was and veranderd:
            mis.append(f'{naam} is veranderd maar heet nog steeds {nu}; {hoe}')

    p = oud.get('programma', {})
    if p.get('bron'):
        vergelijk('het programma', p['versie'], v, p['bron'] != bron(), 'verhoog switch/VERSIE')
    if oud.get('spel'):
        vergelijk('spel.json', oud['spel']['versie'], spel['versie'], oud['spel']['sha256'] != spel['sha256'], 'verhoog de versie in switch/romfs/spel.json')
    er = {s['id']: s for s in oud.get('steden', [])}
    for s in json.loads(lees('cities.json'))['steden']:
        if s['id'] in er:
            # een stad met een ander controlegetal haalt het toestel ook bij dezelfde versie op
            vergelijk(s['naam'], er[s['id']]['versie'], s['versie'], False, '')
    if mis:
        raise SystemExit('Toestellen zouden dit niet ophalen:\n- ' + '\n- '.join(mis))
    print('alles wat veranderd is heeft een hogere versie')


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
        print(f"{k.uit}: programma {o['programma']['versie']}, spel {o['spel']['versie']}, {len(o['steden'])} steden")
    else:
        a.print_help()
        sys.exit(2)
