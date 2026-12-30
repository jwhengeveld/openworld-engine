"""Maakt de zip voor de SD-kaart: het startscherm, het spel met zijn pakketten, en Brewser (ongewijzigd, met licentie).

  python3 switch/tools/sdkaart.py --web <map van webversie.mjs --met nieuwegein,land-nl> --nro switch/openworld.nro --brewser <brewser.nro> --uit <zip>

De inhoud is dezelfde als het startscherm zelf neerzet, dus daarna werkt het bijwerken gewoon door.
"""
import argparse
import hashlib
import json
import os
import zipfile

SWITCH = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
APP = 'switch/brewser/apps/com.jwh.openworld'


def lees(p):
    with open(p, 'rb') as f:
        return f.read()


def main():
    a = argparse.ArgumentParser()
    for n in ('web', 'nro', 'brewser', 'uit'):
        a.add_argument('--' + n, required=True)
    k = a.parse_args()
    v = json.loads(lees(os.path.join(SWITCH, 'brewser', 'versie.json')))
    brewser = lees(k.brewser)
    if len(brewser) != v['grootte'] or hashlib.sha256(brewser).hexdigest() != v['sha256']:
        raise SystemExit('dit is niet de brewser.nro uit switch/brewser/versie.json')
    if not os.path.isfile(os.path.join(k.web, APP, 'web-lijst.json')):
        raise SystemExit(f'in {k.web} staat het spel niet')
    with zipfile.ZipFile(k.uit, 'w', zipfile.ZIP_DEFLATED) as z:
        def erin(pad, data):
            z.writestr(zipfile.ZipInfo(pad, (2026, 1, 1, 0, 0, 0)), data, zipfile.ZIP_DEFLATED)
        erin('LEESMIJ.txt', lees(os.path.join(SWITCH, 'brewser', 'LEESMIJ.txt')))
        erin('brewser-LICENSE.txt', lees(os.path.join(SWITCH, 'brewser', 'LICENSE')))
        erin('switch/brewser.nro', brewser)
        erin('switch/openworld/openworld.nro', lees(k.nro))
        aantal = 0
        for m, mappen, namen in os.walk(k.web):
            mappen.sort()
            for n in sorted(namen):
                p = os.path.join(m, n)
                pad = os.path.relpath(p, k.web).replace(os.sep, '/')
                if n.startswith('._') or n in ('.DS_Store', 'start.json', 'wens.json') or not pad.startswith('switch/'):
                    continue
                erin(pad, lees(p))
                aantal += 1
    print(f'{k.uit}: {aantal} bestanden van het spel, {os.path.getsize(k.uit) / 1e6:.0f} MB')


main()
