#!/usr/bin/env python3
"""Universele CLI om steden aan te maken, te bouwen, te verpakken en te controleren voor de Openworld Engine.

Gebruik:
  python3 tools/maak_stad.py init <id> --naam "Utrecht" --plek 52.0907,5.1214 [--bron nl|osm] [--rijdt rechts|links]
  python3 tools/maak_stad.py build <id>
  python3 tools/maak_stad.py pack <id>
  python3 tools/maak_stad.py check <id>
"""
import argparse
import hashlib
import json
import os
import sys
import subprocess

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
STEDEN_DIR = os.path.join(ROOT, 'game', 'steden')
STEDEN_INDEX = os.path.join(STEDEN_DIR, 'steden.json')


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()[:16]


def wgs_to_rd(lat, lon):
    """Benadering WGS84 -> RD New (goed voor stadsmidden)."""
    try:
        from pyproj import Transformer
        t = Transformer.from_crs(4326, 28992, always_xy=True)
        x, y = t.transform(lon, lat)
        return [round(x, 1), round(y, 1)]
    except Exception:
        return [136000.0, 455000.0]


def cmd_init(args):
    sid = args.id.lower().strip()
    if not sid or not all(c.isalnum() or c == '-' for c in sid):
        sys.exit('Fout: stad-id mag alleen kleine letters, cijfers en streepjes bevatten.')
    sdir = os.path.join(STEDEN_DIR, sid)
    if os.path.exists(sdir) and not args.force:
        sys.exit(f'Fout: {sdir} bestaat al (gebruik --force om te overschrijven).')
    os.makedirs(os.path.join(sdir, 'data'), exist_ok=True)
    lat, lon = [float(x) for x in args.plek.split(',')]
    rd = wgs_to_rd(lat, lon) if args.bron == 'nl' else [0, 0]

    stad = {
        'id': sid,
        'naam': args.naam,
        'regio': args.regio or '',
        'bron': args.bron,
        'versie': '1.0.0',
        'engineMin': '2.0.0',
        'rijdt': args.rijdt,
        'dichtheid': args.dichtheid,
        'plek': [lat, lon],
        'rd': rd,
        'tegel': 250,
        'venster': {'x': -1000, 'z': -1000, 'w': 2000, 'h': 2000},
        'start': [0, 0],
        'startWeg': [0, 0],
        'wijken': [],
        'plekken': [],
        'depots': [],
        'fietsrondes': [],
        'races': [],
        'kartbanen': [],
        'boeven': [],
        'ringen': [],
        'fotoplekken': [],
        'ov': [],
    }
    stad_path = os.path.join(sdir, 'stad.json')
    with open(stad_path, 'w', encoding='utf-8') as f:
        json.dump(stad, f, indent=2, ensure_ascii=False)
        f.write('\n')

    # Optioneel gemeentegrens ophalen voor NL-steden
    if args.bron == 'nl' and args.grens:
        from bronnen.gemeente import haal_gemeentegrens, schrijf_grens_json
        feat = haal_gemeentegrens(args.naam)
        if feat:
            schrijf_grens_json(feat, rd[0], rd[1], os.path.join(sdir, 'grens.json'))
            print(f'Gemeentegrens opgeslagen: {sdir}/grens.json')

    # Voeg toe aan steden.json
    idx = {'standaard': 'nieuwegein', 'steden': []}
    if os.path.exists(STEDEN_INDEX):
        idx = json.load(open(STEDEN_INDEX, encoding='utf-8'))
    if not any(s.get('id') == sid for s in idx.get('steden', [])):
        idx.setdefault('steden', []).append({
            'id': sid,
            'naam': args.naam,
            'regio': args.regio or '',
            'bron': args.bron,
            'versie': '1.0.0',
            'beschrijving': f'Eigen stad: {args.naam}',
        })
        with open(STEDEN_INDEX, 'w', encoding='utf-8') as f:
            json.dump(idx, f, indent=2, ensure_ascii=False)
            f.write('\n')

    print(f'Stad "{sid}" aangemaakt in {sdir}')


STAPPEN = ('fetch_raster.py', 'fetch_bgt.py', 'fetch_overture.py', 'fetch_3dtiles.py', 'decode_3dtiles.mjs', 'terrain.py', 'ground.py', 'buildings.py', 'objects.py', 'tegels.py', 'dichtmuren.py', 'hemel.py', 'spelplekken.py')


def cmd_build(args):
    sid = args.id.lower().strip()
    sdir = os.path.join(STEDEN_DIR, sid)
    if not os.path.exists(os.path.join(sdir, 'stad.json')):
        sys.exit(f'Fout: {sdir}/stad.json bestaat niet.')
    stad = json.load(open(os.path.join(sdir, 'stad.json'), encoding='utf-8'))
    env = dict(os.environ, STAD=sid)
    if stad.get('bron') == 'osm':
        sys.exit('Een stad buiten Nederland kan nog niet gebouwd worden: tools/bronnen/osm.py haalt de kaart op, maar er is nog geen stap die daar tegels van maakt.')
    if not args.draai:
        print('Deze stappen maken de tegels, in deze volgorde (uitvoeren met --draai; dat haalt vele gigabytes op):')
    for script in STAPPEN:
        prog = 'node' if script.endswith('.mjs') else 'python3'
        print(f'  STAD={sid} {prog} tools/{script}')
        if args.draai:
            subprocess.check_call(['node' if prog == 'node' else sys.executable, os.path.join(ROOT, 'tools', script)], env=env)
    if args.draai:
        cmd_check(args)


def cmd_pack(args):
    sid = args.id.lower().strip()
    sdir = os.path.join(STEDEN_DIR, sid)
    stad_path = os.path.join(sdir, 'stad.json')
    if not os.path.exists(stad_path):
        sys.exit(f'Fout: {stad_path} bestaat niet.')
    stad = json.load(open(stad_path, encoding='utf-8'))
    bestanden = []
    totaal = 0
    for root, dirs, files in os.walk(sdir):
        dirs.sort()
        for fn in sorted(files):
            if fn.startswith('._') or fn == 'pack.json' or fn == 'pijplijn.json':
                continue
            full = os.path.join(root, fn)
            rel = os.path.relpath(full, sdir).replace(os.sep, '/')
            sz = os.path.getsize(full)
            totaal += sz
            bestanden.append({'pad': rel, 'grootte': sz, 'hash': sha256_file(full)})

    manifest = {
        'id': sid,
        'naam': stad.get('naam', sid),
        'regio': stad.get('regio', ''),
        'bron': stad.get('bron', 'nl'),
        'versie': stad.get('versie', '1.0.0'),
        'engineMin': stad.get('engineMin', '2.0.0'),
        'aantalBestanden': len(bestanden),
        'totaalBytes': totaal,
        'bestanden': bestanden,
    }
    out = os.path.join(sdir, 'pack.json')
    with open(out, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
        f.write('\n')
    print(f'Verpakt: {out} ({len(bestanden)} bestanden, {totaal / (1024 * 1024):.1f} MB)')


def cmd_check(args):
    sid = args.id.lower().strip()
    sdir = os.path.join(STEDEN_DIR, sid)
    stad_path = os.path.join(sdir, 'stad.json')
    if not os.path.exists(stad_path):
        sys.exit(f'FOUT: {stad_path} ontbreekt')
    stad = json.load(open(stad_path, encoding='utf-8'))
    verplicht = ['id', 'naam', 'plek', 'tegel', 'venster']
    missend = [k for k in verplicht if k not in stad]
    if missend:
        sys.exit(f'FOUT: ontbrekende velden in stad.json: {missend}')
    v = stad['venster']
    t = stad['tegel']
    for k in ('x', 'z', 'w', 'h'):
        if v[k] % t != 0:
            sys.exit(f'FOUT: venster.{k}={v[k]} is geen veelvoud van tegel={t}')
    data_dir = os.path.join(sdir, 'data')
    n_files = 0
    if os.path.isdir(data_dir):
        n_files = sum(1 for _, _, fs in os.walk(data_dir) for fn in fs if not fn.startswith('._'))
    print(f'OK {sid}: {stad["naam"]} v{stad.get("versie", "1.0.0")} | bron={stad.get("bron", "nl")} | rijdt={stad.get("rijdt", "rechts")} | {n_files} data-bestanden')


def main():
    p = argparse.ArgumentParser(description='Openworld Engine: stadspijplijn')
    sub = p.add_subparsers(dest='cmd', required=True)

    pi = sub.add_parser('init', help='Maak een nieuwe stad aan')
    pi.add_argument('id')
    pi.add_argument('--naam', required=True)
    pi.add_argument('--plek', required=True, help='lat,lon')
    pi.add_argument('--regio', default='')
    pi.add_argument('--bron', choices=['nl', 'osm'], default='nl')
    pi.add_argument('--rijdt', choices=['rechts', 'links'], default='rechts')
    pi.add_argument('--dichtheid', type=int, default=2800)
    pi.add_argument('--grens', action='store_true')
    pi.add_argument('--force', action='store_true')
    pi.set_defaults(func=cmd_init)

    pb = sub.add_parser('build', help='Toon of draai de stappen die de tegels maken')
    pb.add_argument('id')
    pb.add_argument('--draai', action='store_true', help='voer de stappen echt uit')
    pb.set_defaults(func=cmd_build)

    pp = sub.add_parser('pack', help='Genereer pack.json manifest met hashes')
    pp.add_argument('id')
    pp.set_defaults(func=cmd_pack)

    pc = sub.add_parser('check', help='Controleer stad.json en data')
    pc.add_argument('id')
    pc.set_defaults(func=cmd_check)

    args = p.parse_args()
    args.func(args)


if __name__ == '__main__':
    main()
