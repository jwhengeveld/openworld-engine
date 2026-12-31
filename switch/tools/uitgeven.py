"""Zet de losse bestanden voor het bijwerken in de release switch-latest: alleen wat veranderd is, en overzicht.json als laatste.
python3 switch/tools/uitgeven.py <map met web-*> <map met openworld.nro en overzicht.json> [--droog]
Kijkt aan het eind na of alles er staat zoals het hoort; anders stopt het met een fout."""
import hashlib
import json
import os
import subprocess
import sys
import time

RELEASE = 'switch-latest'
WACHT = 60, 120, 240   # seconden na een weigering van GitHub


def som(pad):
    with open(pad, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def gh(*a):
    return subprocess.run(['gh', *a], capture_output=True, text=True)


def staat_er():
    """naam -> controlegetal van wat er nu in de release staat"""
    r = gh('api', 'repos/{owner}/{repo}/releases/tags/' + RELEASE, '--jq', '.id')
    r = gh('api', '--paginate', f'repos/{{owner}}/{{repo}}/releases/{r.stdout.strip()}/assets?per_page=100',
           '--jq', '.[] | select(.state == "uploaded") | [.name, .digest // ""] | @tsv')
    if r.returncode:
        raise SystemExit('de release is niet te lezen: ' + r.stderr.strip())
    return {n: d.removeprefix('sha256:') for n, d in (q.split('\t') for q in r.stdout.splitlines())}


def verschil(hoort, er):
    return sorted(p for n, p in hoort.items() if er.get(n) != som(p))


def zet(paden):
    """stuurt bestanden in groepjes; na een weigering even wachten en het opnieuw proberen"""
    for i in range(0, len(paden), 10):
        for wacht in (*WACHT, None):
            r = gh('release', 'upload', RELEASE, '--clobber', *paden[i:i + 10])
            if not r.returncode:
                break
            print(r.stderr.strip()[:300], flush=True)
            if wacht is None:
                raise SystemExit('uploaden lukt niet')
            time.sleep(wacht)
        time.sleep(2)


def main():
    droog = '--droog' in sys.argv
    web, programma = [a for a in sys.argv[1:] if a != '--droog']
    los = {n: os.path.join(web, n) for n in os.listdir(web) if not n.startswith('.')}
    lijst = json.load(open(os.path.join(web, 'web-lijst.json'), encoding='utf-8'))
    mist = [b['los'] for b in lijst['bestanden'] if b.get('los') and b['los'] not in los]
    if mist:
        raise SystemExit(f'niet gebouwd: {mist}')
    overzicht, nro = (os.path.join(programma, n) for n in ('overzicht.json', 'openworld.nro'))
    o = json.load(open(overzicht, encoding='utf-8'))
    if som(nro) != o['programma']['sha256'] or som(los['web-lijst.json']) != o['web']['sha256']:
        raise SystemExit('overzicht.json hoort niet bij deze bestanden')
    los['openworld.nro'] = nro
    nieuw = verschil(los, staat_er())
    print(len(los), 'bestanden,', len(nieuw), 'veranderd of nieuw', flush=True)
    if droog:
        return
    zet(nieuw)
    zet([overzicht])
    over = verschil({**los, 'overzicht.json': overzicht}, staat_er())
    if over:
        raise SystemExit(f'staat er niet goed: {over}')
    print('de release is compleet:', o['programma']['versie'])


if __name__ == '__main__':
    main()
