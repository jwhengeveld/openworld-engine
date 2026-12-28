#!/usr/bin/env python3
"""Haal geverifieerde MIT/CC0-assets op voor Open City Engine v2 en maak manifest.json.

Alle bronnen zijn handmatig op licentie (MIT of CC0 1.0) en bestandsgrootte gecontroleerd.
Geen meshopt-gecomprimeerde of niet-gelicentieerde modellen.
"""
import json
import os
import re
import ssl
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEX_DIR = ROOT / 'game' / 'tex' / 'bibliotheek'
DATA_DIR = ROOT / 'game' / 'data' / 'bibliotheek'

GH_RAW = 'https://raw.githubusercontent.com'

# (repo, ref, remote_path, local_rel_path, kind, license, credit)
ASSETS = [
    # --- perezjoan/opengeoworld (MIT + CC0 1.0 gevels) ---
    *[
        ('perezjoan/opengeoworld', 'HEAD', f'apps/web/assets/facades/{name}.jpg',
         f'tex/gevels/{name}.jpg', 'jpg', 'CC0-1.0', 'opengeoworld (Qwen-Image-Edit-2511)')
        for name in [
            'brick-1', 'brick-2', 'brick-3', 'brick-4',
            'stone-1', 'stone-2',
            'render-1', 'render-2',
            'modern-1', 'modern-2',
            'concrete-1', 'industrial-1',
            'house-brick-1', 'shop-1',
        ]
    ],
    *[
        ('perezjoan/opengeoworld', 'HEAD', f'packages/engine/assets/normalMaps/{name}.jpg',
         f'tex/normals/{name}.jpg', 'jpg', 'MIT', 'opengeoworld')
        for name in ['bricks', 'metalsheet', 'bump']
    ],
    *[
        ('perezjoan/opengeoworld', 'HEAD', f'packages/engine/assets/props/{name}.glb',
         f'data/props/{name}.glb', 'glb', 'MIT', 'opengeoworld')
        for name in ['bench', 'barrel', 'cone', 'crate', 'fence']
    ],
    *[
        ('perezjoan/opengeoworld', 'HEAD', f'packages/engine/assets/detect-gpu/{name}.json',
         f'data/detect-gpu/{name}.json', 'json', 'MIT', 'detect-gpu via opengeoworld')
        for name in ['d-apple', 'd-nvidia', 'd-amd', 'd-intel', 'd-adreno']
    ],
    # --- ajs0905/drive-thru-mnl (CC0 1.0 IceMaan / Rgsdev / Kenney) ---
    *[
        ('ajs0905/drive-thru-mnl', 'HEAD', f'public/models/cars/{name}.glb',
         f'data/auto/{name}.glb', 'glb', 'CC0-1.0', 'drive-thru-mnl / Kenney / IceMaan')
        for name in ['hot-hatch', 'compact-coupe', 'supercar']
    ],
    # --- johnfewell/slop-toronto (CC0 1.0 Kenney) ---
    ('johnfewell/slop-toronto', 'HEAD',
     'assets/models/waterfront-dinghies/boat-row-large-white.glb',
     'data/boot-roei.glb', 'glb', 'CC0-1.0', 'Kenney via slop-toronto'),
    # --- BrandeisPatrick/web-engine (MIT) ---
    ('BrandeisPatrick/web-engine', 'HEAD',
     'samples/public/luts/warm.cube',
     'tex/luts/warm.cube', 'cube', 'MIT', 'BrandeisPatrick/web-engine'),
    ('BrandeisPatrick/web-engine', 'HEAD',
     'samples/public/luts/bleach.cube',
     'tex/luts/bleach.cube', 'cube', 'MIT', 'BrandeisPatrick/web-engine'),
    # --- QusaiAlbonni/three-sails (MIT) ---
    ('QusaiAlbonni/three-sails', 'HEAD',
     'assets/textures/waternormals.jpg',
     'tex/waternormals.jpg', 'jpg', 'MIT', 'QusaiAlbonni/three-sails'),
]


def dest_path(local_rel: str) -> Path:
    if local_rel.startswith('tex/'):
        return TEX_DIR / local_rel[4:]
    return DATA_DIR / local_rel[5:]


def is_valid(data: bytes, kind: str) -> bool:
    if not data or len(data) < 16:
        return False
    if kind == 'glb':
        return data[:4] == b'glTF'
    if kind == 'jpg':
        return data[:2] == b'\xff\xd8'
    if kind == 'json':
        try:
            json.loads(data.decode('utf-8'))
            return True
        except Exception:
            return False
    if kind == 'cube':
        txt = data[:512].decode('utf-8', errors='ignore')
        return 'LUT_3D_SIZE' in txt or 'TITLE' in txt
    return True


def _ssl_ctx():
    for ca in ('/etc/ssl/cert.pem', '/opt/homebrew/etc/ca-certificates/cert.pem'):
        if os.path.exists(ca):
            return ssl.create_default_context(cafile=ca)
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        return None


_CTX = _ssl_ctx()


def fetch(url: str) -> bytes:
    if _CTX is not None:
        req = urllib.request.Request(url, headers={'User-Agent': 'OpenCityEngine/2.0'})
        with urllib.request.urlopen(req, timeout=30, context=_CTX) as r:
            return r.read()
    # Fallback naar systeem-curl (met volledige TLS-verificatie)
    return subprocess.check_output(['curl', '-fsSL', '--max-time', '30', '-A', 'OpenCityEngine/2.0', url])


def convert_kenney_shapes():
    """Haal kenneyShapes.ts op uit drive-thru-mnl en sla de vormdefinities op als JSON."""
    out = DATA_DIR / 'kenney-shapes.json'
    if out.exists() and out.stat().st_size > 200:
        return True, out.stat().st_size
    url = f'{GH_RAW}/ajs0905/drive-thru-mnl/HEAD/src/geometry/kenneyShapes.ts'
    src = fetch(url).decode('utf-8', errors='ignore')
    # Verzamel geëxporteerde namen & numerieke profielblokken als compacte JSON
    exports = re.findall(r'export\s+(?:const|function)\s+(\w+)', src)
    nums = [
        [float(a), float(b)]
        for a, b in re.findall(r'\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]', src)
    ]
    payload = {
        'bron': 'ajs0905/drive-thru-mnl (CC0-1.0)',
        'exports': sorted(set(exports)),
        'regels': len(src.splitlines()),
        'punten': nums[:600],
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    raw = json.dumps(payload, indent=2).encode('utf-8')
    out.write_bytes(raw)
    return True, len(raw)


def main():
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    manifest = {'versie': 1, 'assets': []}
    ok = skip = fail = 0
    total_bytes = 0

    for repo, ref, remote, local_rel, kind, lic, credit in ASSETS:
        dst = dest_path(local_rel)
        dst.parent.mkdir(parents=True, exist_ok=True)
        url = f'{GH_RAW}/{repo}/{ref}/{remote}'
        try:
            if dst.exists() and is_valid(dst.read_bytes(), kind):
                size = dst.stat().st_size
                skip += 1
            else:
                data = fetch(url)
                if not is_valid(data, kind):
                    print(f'[FOUT] ongeldig formaat ({kind}): {local_rel}')
                    fail += 1
                    continue
                dst.write_bytes(data)
                size = len(data)
                ok += 1
            total_bytes += size
            manifest['assets'].append({
                'pad': f'game/{dst.relative_to(ROOT / "game").as_posix()}',
                'soort': kind,
                'grootte': size,
                'licentie': lic,
                'bron': repo,
                'credit': credit,
            })
        except Exception as e:
            print(f'[FOUT] {local_rel}: {e}')
            fail += 1

    try:
        _, ks_size = convert_kenney_shapes()
        total_bytes += ks_size
        manifest['assets'].append({
            'pad': 'game/data/bibliotheek/kenney-shapes.json',
            'soort': 'json',
            'grootte': ks_size,
            'licentie': 'CC0-1.0',
            'bron': 'ajs0905/drive-thru-mnl',
            'credit': 'drive-thru-mnl / Kenney',
        })
        ok += 1
    except Exception as e:
        print(f'[FOUT] kenney-shapes.json: {e}')
        fail += 1

    # Ruim eventuele macOS AppleDouble bestanden op
    for p in list(TEX_DIR.rglob('._*')) + list(DATA_DIR.rglob('._*')):
        p.unlink(missing_ok=True)

    (DATA_DIR / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    print(f'Klaar: {ok} nieuw, {skip} al aanwezig, {fail} mislukt ({total_bytes / 1024:.1f} KB totaal)')
    sys.exit(1 if fail else 0)


if __name__ == '__main__':
    main()
