#!/usr/bin/env python3
"""Universele CLI om steden aan te maken, te bouwen, te verpakken en te controleren voor de Openworld Engine.

In één keer een speelbare stad uit open data (Nederland):
  python3 tools/maak_stad.py direct <id> --naam "IJsselstein" --plek 52.0200,5.0428 [--km 2]
  python3 tools/maak_stad.py direct <id> --naam "IJsselstein"            (zoekt het centrum zelf op)

Losse stappen:
  python3 tools/maak_stad.py init <id> --naam "Utrecht" --plek 52.0907,5.1214 [--bron nl|osm] [--rijdt rechts|links]
  python3 tools/maak_stad.py build <id>
  python3 tools/maak_stad.py pack <id>
  python3 tools/maak_stad.py check <id>
"""
import argparse
import hashlib
import json
import math
import os
import shutil
import sys
import subprocess
import time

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

    in_lijst(stad)
    print(f'Stad "{sid}" aangemaakt in {sdir}')


def in_lijst(stad):
    """Zet de stad in steden.json, of werk haar regel bij (een eigen beschrijving blijft staan)."""
    idx = {'versie': 1, 'steden': []}
    if os.path.exists(STEDEN_INDEX):
        idx = json.load(open(STEDEN_INDEX, encoding='utf-8'))
    regel = next((s for s in idx['steden'] if s.get('id') == stad['id']), None)
    if regel is None:
        regel = {'id': stad['id'], 'beschrijving': f"{stad['naam']}, automatisch gebouwd uit open data."}
        idx['steden'].append(regel)
    regel.update(naam=stad['naam'], regio=stad.get('regio', ''), bron=stad.get('bron', 'nl'), versie=stad['versie'])
    schrijf_json(STEDEN_INDEX, idx)


def lees_stad(sdir):
    """Leest stad.json en voegt eventuele modulaire deelbestanden onder inhoud/ samen."""
    j = json.load(open(os.path.join(sdir, 'stad.json'), encoding='utf-8'))
    for rel in (j.get('inhoud') or []):
        if not isinstance(rel, str) or not rel.startswith('inhoud/') or '..' in rel:
            continue
        p = os.path.join(sdir, rel)
        if not os.path.exists(p):
            sys.exit(f'Fout: inhoudsbestand ontbreekt: {p}')
        d = json.load(open(p, encoding='utf-8'))
        for k, v in d.items():
            if k == '$schema':
                continue
            if k == 'gaten' and isinstance(v, dict):
                j['gaten'] = {**(j.get('gaten') or {}), **v}
            else:
                j[k] = v
    return j


def schrijf_json(pad, j):
    with open(pad, 'w', encoding='utf-8') as f:
        json.dump(j, f, indent=2, ensure_ascii=False)
        f.write('\n')


# naam, script, wat het doet, soort: True = ophalen, 'extra' = ophalen mag mislukken (de stad werkt ook zonder), False = rekenen, 'mag' = rekenen dat mag mislukken. De volgorde telt: grond heeft de daken nodig, knip de winkels, objecten de muren en de grond.
STAPPEN = (
    ('raster', 'fetch_raster.py', 'luchtfoto en hoogtekaart ophalen', True),
    ('bgt', 'fetch_bgt.py', 'grond, water, panden en straatmeubilair ophalen', True),
    ('borden', 'bronnen/borden_ndw.py', 'verkeersborden ophalen', 'extra'),
    ('snelweg', 'bronnen/snelweg_rws.py', 'strepen, vangrails en portalen van de snelweg ophalen', 'extra'),
    ('drukte', 'bronnen/drukte_cbs.py', 'inwoners per hectare ophalen', 'extra'),
    ('automix', 'bronnen/automix_rdw.py', 'soorten en kleuren auto\'s ophalen', 'extra'),
    ('kunst', 'bronnen/kunst_wikidata.py', 'beelden en monumenten ophalen', 'extra'),
    ('ov', 'bronnen/ov_ophalen.py', 'tram-, bus- en treinlijnen ophalen', 'extra'),
    ('overture', 'fetch_overture.py', 'wegen, adressen en zaken ophalen', True),
    ('gebouwen', 'fetch_3dtiles.py', 'gebouwmodellen ophalen', True),
    ('uitpakken', 'decode_3dtiles.mjs', 'gebouwmodellen uitpakken', True),
    ('terrein', 'terrain.py', 'maaiveld, waterpeil, bruggen en tunnels', False),
    ('panden', 'buildings.py', 'gevels en daken', False),
    ('winkels', 'shops.py', 'zaken aan de gevels', False),
    ('grond', 'ground.py', 'straten, stoepen, groen en belijning', False),
    ('openen', 'knip.py', 'winkels openknippen', False),
    ('dingen', 'objects.py', 'bomen, meubilair, hekken, wegennet en vaarroutes', False),
    ('spoor', 'bronnen/ov_spoor.py', 'trams en treinen op hun spoor, perrons en overwegen', 'mag'),
    ('regeling', 'ov.py', 'dienstregeling, en de buslijnen over de weg', 'mag'),
    ('tegels', 'tegels.py', 'alles in tegels van 250 m', False),
    ('muren', 'dichtmuren.py', 'open gevels dichtzetten', False),
    ('dekken', 'dekrecht.py', 'brede viaducten rechttrekken', False),
    ('spoordak', 'spoordak.py', 'daken onder de rails, rails boven de straat en geen gaten in het spoor', False),
    ('hemel', 'hemel.py', 'licht en schaduw', False),
    ('plekken', 'spelplekken.py', 'speelplekken kiezen', False),
)
BIJ = {'regeling': ('bronnen/ov_wegen.py', 'bronnen/ov_ophalen.py')}   # scripts die een stap invoert en die niet voor alle stappen tellen
NODIG = ('numpy', 'scipy', 'shapely', 'pyproj', 'rasterio', 'pyarrow', 'requests', 'PIL')


def cmd_build(args):
    sid = args.id.lower().strip()
    sdir = os.path.join(STEDEN_DIR, sid)
    if not os.path.exists(os.path.join(sdir, 'stad.json')):
        sys.exit(f'Fout: {sdir}/stad.json bestaat niet.')
    stad = lees_stad(sdir)
    if stad.get('bron') == 'osm':
        sys.exit('Een stad buiten Nederland kan nog niet gebouwd worden: tools/bronnen/osm.py haalt de kaart op, maar er is nog geen stap die daar tegels van maakt.')
    if args.draai:
        if stad.get('data'):
            sys.exit(f'{sid} leent de kaart van een andere stad ("data" in stad.json) en kan niet gebouwd worden.')
        return bouw(sid, args)
    print('Deze stappen maken de tegels, in deze volgorde (uitvoeren met --draai):')
    for naam, script, wat, _ in STAPPEN:
        print(f"  STAD={sid} {'node' if script.endswith('.mjs') else 'python3'} tools/{script:26} # {wat}")


def datamap(sid):
    """Brondata en tussenbestanden, gelijk aan DATA in stad.py."""
    return os.path.abspath(os.environ.get('NG_DATA') or os.path.join(ROOT, 'work', 'data' if sid == 'nieuwegein' else 'data-' + sid))


def controleer_omgeving(data, km2):
    """Alles wat ontbreekt in een keer melden, voor er iets wordt opgehaald."""
    import importlib.util
    mis = [m for m in NODIG if importlib.util.find_spec(m) is None]
    if mis:
        sys.exit('Er ontbreken Python-pakketten: ' + ', '.join(mis) + '\n  Installeren: python3 -m pip install -r tools/requirements.txt')
    if not shutil.which('node'):
        sys.exit('Node ontbreekt (nodig om de gebouwmodellen uit te pakken): https://nodejs.org')
    os.makedirs(data, exist_ok=True)
    vrij, nodig = shutil.disk_usage(data).free / 1e9, max(.5, 1 + GB_PER_KM2 * km2 - grootte(data) / 1e9)
    if vrij < nodig:
        sys.exit(f'Te weinig schijfruimte: er is ongeveer {nodig:.1f} GB nodig in {data} en er is {vrij:.1f} GB vrij. Kies met NG_DATA een map op een andere schijf.')


GB_PER_KM2 = .3


def uitpakker():
    """Map waarin meshoptimizer staat. Staat het nergens, dan komt het in work/npm (buiten het spel en buiten git)."""
    for m in (os.environ.get('NG_NPM'), os.path.join(ROOT, 'work', 'npm'), ROOT):
        if m and os.path.isdir(os.path.join(m, 'node_modules', 'meshoptimizer')):
            return m
    m = os.path.join(ROOT, 'work', 'npm')
    os.makedirs(m, exist_ok=True)
    print('  meshoptimizer (MIT) wordt eenmalig opgehaald in work/npm')
    r = subprocess.run(['npm', 'install', '--prefix', m, '--no-bin-links', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock', 'meshoptimizer@1'], capture_output=True, text=True)
    if r.returncode:
        sys.exit('meshoptimizer kon niet worden opgehaald.\n  Doe het zelf in een lege map (npm i meshoptimizer) en zet NG_NPM op die map.\n  ' + r.stderr.strip()[-400:])
    return m


def hash_van(*delen):
    h = hashlib.sha256()
    for d in delen:
        h.update(open(d, 'rb').read() if os.path.exists(d) else str(d).encode())
    return h.hexdigest()[:16]


def grootte(pad):
    return sum(os.path.getsize(os.path.join(m, f)) for m, _, fs in os.walk(pad) for f in fs if not f.startswith('._')) if os.path.isdir(pad) else 0


def duur(s):
    return f'{s:.0f} s' if s < 90 else f'{int(s // 60)} min {int(s % 60):02d} s'


def bouw(sid, args):
    """Alle stappen na elkaar. Wat al klaar is en waaraan niets veranderde wordt overgeslagen; wijzigt een stap, dan gaan de stappen erna mee."""
    sdir = os.path.join(STEDEN_DIR, sid)
    stad = lees_stad(sdir)
    data, v = datamap(sid), stad['venster']
    controleer_omgeving(data, v['w'] * v['h'] / 1e6)
    pad = os.path.join(data, 'stand.json')
    stand = json.load(open(pad)) if os.path.exists(pad) else {}
    if not stand and sid != 'nieuwegein' and any(not f.startswith('._') for f in os.listdir(data)):
        sys.exit(f'{data} is niet leeg en hoort niet aantoonbaar bij {sid}. Kies met NG_DATA een lege map.')
    if stand and stand['stad'] != sid:
        sys.exit(f"{data} bevat de gegevens van {stand['stad']}. Kies met NG_DATA een andere map voor {sid}.")
    plek = [stad['rd'], v, stad['tegel']]
    if stand and stand['plek'] != plek:   # ander gebied: alleen de losse luchtfoto- en hoogtetegels blijven bruikbaar, en alleen als de oorsprong gelijk bleef
        print('Het gebied is veranderd: de gegevens worden opnieuw opgehaald.')
        for f in os.listdir(data):
            if f in ('ortho', 'ras') and stand['plek'][0] == stad['rd']:
                continue
            q = os.path.join(data, f)
            shutil.rmtree(q, ignore_errors=True) if os.path.isdir(q) else os.remove(q)
        stand = {}
    stand = stand or dict(stad=sid, plek=plek, stappen={})
    env = dict(os.environ, STAD=sid, NG_DATA=data, PYTHONDONTWRITEBYTECODE='1', PYTHONUNBUFFERED='1')
    log = os.path.join(data, 'logboek')
    os.makedirs(log, exist_ok=True)
    T = os.path.join(ROOT, 'tools')
    deel = hash_van(*(os.path.join(T, f) for f in ('stad.py', 'common.py', 'rasters.py', 'nieuw.py', 'knip.py', 'dekken.py', 'bouwsels.py', 'vrij.py', 'ground_uniek.py', 'aanvullen.py')), os.path.join(sdir, 'pijplijn.json'), os.path.join(sdir, 'grens.json'))
    opnieuw = getattr(args, 'opnieuw', None)
    namen = [s[0] for s in STAPPEN]
    if opnieuw and opnieuw not in namen:
        sys.exit(f"Onbekende stap '{opnieuw}'. Kies uit: {', '.join(namen)}")
    t0, vorig, gedaan, n, gemist = time.time(), '', 0, len(STAPPEN), []
    print(f"{stad['naam']}: {v['w'] / 1000:g} x {v['h'] / 1000:g} km, brongegevens in {data}")
    for i, (naam, script, wat, haalt) in enumerate(STAPPEN, 1):
        # een ophaalstap hangt alleen van het gebied af; een rekenstap ook van de scripts en van alles ervoor
        rekent = haalt in (False, 'mag')
        sleutel = hash_van(vorig, deel, os.path.join(T, script), *(os.path.join(T, b) for b in BIJ.get(naam, ()))) if rekent else 'opgehaald'
        if rekent:
            vorig = sleutel
        if opnieuw and namen.index(naam) >= namen.index(opnieuw):
            sleutel_oud = None
        else:
            sleutel_oud = stand['stappen'].get(naam, {}).get('sleutel')
        kop = f'[{i:2}/{n}] {naam:10} {wat}'
        if sleutel_oud == sleutel:
            print(f'{kop}: al klaar', flush=True)
            continue
        print(f'{kop} ...', flush=True)
        if script.endswith('.mjs'):
            env['NG_NPM'] = uitpakker()
        t1, lp = time.time(), os.path.join(log, naam + '.txt')
        with open(lp, 'w', buffering=1) as f:
            p = subprocess.Popen([shutil.which('node') if script.endswith('.mjs') else sys.executable, os.path.join(T, script)], env=env, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace')
            for regel in p.stdout:
                f.write(regel)
                if getattr(args, 'praat', False):
                    print('      ' + regel.rstrip()[:240], flush=True)
        if p.wait():
            staart = open(lp).read().rstrip()
            if haalt in ('extra', 'mag'):
                gemist.append(naam)
                print('        overgeslagen, de stad werkt ook zonder: ' + (staart.replace('GESTOPT: ', '').strip().splitlines() or ['geen melding'])[0], flush=True)
                continue
            j = staart.rfind('GESTOPT:')   # een nette melding van de stap zelf gaat voor
            staart = staart[j:] if j >= 0 else '\n'.join(staart.splitlines()[-12:])
            schrijf_json(pad, stand)
            sys.exit(f'\nStap {naam} is mislukt na {duur(time.time() - t1)}.\n{staart}\n\nHet hele verslag: {lp}\nHetzelfde commando gaat straks verder bij deze stap.')
        s = time.time() - t1
        stand['stappen'][naam] = dict(sleutel=sleutel, duur=round(s, 1))
        schrijf_json(pad, stand)
        gedaan += haalt is not True   # ook een extra bron verandert de stad
        print(f'        klaar in {duur(s)}', flush=True)
    stad = json.load(open(os.path.join(sdir, 'stad.json'), encoding='utf-8'))
    # extra bestanden die een stad mag hebben: het spel haalt alleen op wat hier staat, dus een stad zonder geeft geen fout in de browser
    lagen = [n for n, f in (('borden', 'borden.json'), ('snelweg', 'snelweg.json'), ('drukte', 'drukte.png'), ('kleurkaarten', 'gevelkleur.png')) if os.path.exists(os.path.join(sdir, 'data', f))]
    try:   # beelden en gedenktekens alleen als er echt iets gevonden is: een leeg bestand kost anders bij elke start een verzoek
        with open(os.path.join(sdir, 'data', 'kunst.json'), encoding='utf-8') as f:
            if json.load(f).get('punten'):
                lagen.append('kunst')
    except (OSError, ValueError, AttributeError):
        pass
    # lagen die met de hand zijn toegevoegd (wegdek, spelfoto's) blijven staan: dit script beheert alleen zijn eigen vier
    lagen += [n for n in stad.get('lagen', []) if n not in ('borden', 'snelweg', 'drukte', 'kleurkaarten', 'kunst') and n not in lagen]
    if stad.get('lagen', []) != lagen:
        stad['lagen'] = lagen
        schrijf_stad(os.path.join(sdir, 'stad.json'), stad)
        gedaan += 1
    ov = os.path.exists(os.path.join(sdir, 'data', 'ov.json'))   # met een dienstregeling rijden de echte lijnen en komt het spel Tram en bus in het menu
    if bool(stad.get('ov')) != ov:
        stad.pop('ov', None)
        if ov:
            stad['ov'] = True
        schrijf_stad(os.path.join(sdir, 'stad.json'), stad)
        gedaan += 1
    if gedaan:   # de browser bewaart tegels per versie: zonder een nieuwe versie zie je de oude stad
        a = stad['versie'].split('.')
        if a[-1].isdigit():
            # minuten sinds 2026: ook wie een stad weggooit en opnieuw maakt krijgt zo nooit een versie die de browser al kent
            stad['versie'] = '.'.join([*a[:-1], str(max(int(a[-1]) + 1, int(time.time() // 60) - 29453760))])
            schrijf_stad(os.path.join(sdir, 'stad.json'), stad)
    for m, _, fs in os.walk(sdir):   # schaduwbestanden die macOS op sommige schijven maakt
        for f in fs:
            if f.startswith('._'):
                os.remove(os.path.join(m, f))
    in_lijst(stad)
    args.id = sid
    cmd_pack(args)
    cmd_check(args)
    print(f"\nKlaar in {duur(time.time() - t0)}. De stad is {grootte(sdir) / 1e6:.0f} MB, de brongegevens {grootte(data) / 1e9:.1f} GB (die mag je weggooien als je niets meer wijzigt: {data}).")
    if gemist:
        print('Niet gelukt: ' + ', '.join(gemist) + '. Hetzelfde commando probeert die opnieuw.')
    print(f'Spelen:\n  node tools/serve.mjs\n  http://localhost:8080/?stad={sid}')


def schrijf_stad(pad, stad):
    """stad.json met een regel per sleutel: leesbaar, en klein bij lange lijsten"""
    with open(pad, 'w', encoding='utf-8') as f:
        f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(w, ensure_ascii=False)}' for k, w in stad.items()) + '\n}\n')


def zoek_plek(vraag):
    """Plaatsnaam of adres -> (x, y in Rijksdriehoek, provincie) via de PDOK Locatieserver. Bij een plaats zoeken we het oude hart: een Markt, Plein of Kerkstraat ligt daar vrijwel altijd."""
    from bronnen.ophalen import haal
    def vraagop(q, *fq, n=1):
        r = haal('https://api.pdok.nl/bzk/locatieserver/search/v3_1/free', 'De Locatieserver (Kadaster, via PDOK)', params=[('q', q), ('rows', n), ('fl', 'weergavenaam,type,straatnaam,woonplaatsnaam,provincienaam,centroide_rd'), *(('fq', f) for f in fq)])
        return r.json()['response']['docs']
    punt = lambda d: [float(a) for a in d['centroide_rd'][6:-1].split()]
    d = vraagop(vraag, 'type:(woonplaats OR weg OR adres OR wijk OR buurt)')
    if not d:
        sys.exit(f"De Locatieserver kent '{vraag}' niet. Geef de plek als breedte,lengte: --plek 52.0200,5.0428")
    d = d[0]
    if d['type'] == 'woonplaats':
        for st in ('Grote Markt', 'Markt', 'Marktplein', 'Plein', 'Dorpsplein', 'Raadhuisplein', 'Kerkplein', 'Kerkstraat', 'Dorpsstraat', 'Hoofdstraat', 'Stationsplein'):
            q = [e for e in vraagop(st, 'type:weg', f"woonplaatsnaam:\"{d['woonplaatsnaam']}\"", f"provincienaam:\"{d['provincienaam']}\"", n=5) if e.get('straatnaam', '').lower() == st.lower()]
            if q:
                d = q[0]
                break
        else:   # het midden van een woonplaats ligt vaak in het weiland of de duinen: neem de straat die het dichtst bij het midden van alle straten ligt
            q = vraagop('*', 'type:weg', f"woonplaatsnaam:\"{d['woonplaatsnaam']}\"", f"provincienaam:\"{d['provincienaam']}\"", n=100)
            if q:
                P = [punt(e) for e in q]
                mx, my = (sorted(p[k] for p in P)[len(P) // 2] for k in (0, 1))
                d = min(zip(P, q), key=lambda a: (a[0][0] - mx) ** 2 + (a[0][1] - my) ** 2)[1]
    print(f"Gevonden: {d['weergavenaam']}")
    return *punt(d), d.get('provincienaam', '')


def buurplaatsen(lat, lon, rd, eigen):
    """Provincie en de namen op de wegwijzers: [naam, x, z]. Lukt dit niet, dan blijven de borden gewoon leeg."""
    from bronnen.ophalen import haal, Bronfout
    try:
        r = haal('https://api.pdok.nl/bzk/locatieserver/search/v3_1/reverse', 'De Locatieserver', params=dict(lat=lat, lon=lon, type='woonplaats', distance=20000, rows=14, fl='woonplaatsnaam,provincienaam,centroide_rd'), keer=3)
        d = r.json()['response']['docs']
    except Bronfout:
        return '', []
    uit = []
    for q in d:
        x, y = [float(a) for a in q['centroide_rd'][6:-1].split()]
        if q['woonplaatsnaam'] != eigen and not any(u[0] == q['woonplaatsnaam'] for u in uit):
            uit.append([q['woonplaatsnaam'], round(x - rd[0]), round(rd[1] - y)])
    return (d[0].get('provincienaam', '') if d else ''), uit[:10]


def cmd_direct(args):
    """Eén commando van niets naar een speelbare stad."""
    import importlib.util
    if importlib.util.find_spec('requests') is None or importlib.util.find_spec('pyproj') is None:
        controleer_omgeving(os.path.join(ROOT, 'work'), 0)
    from bronnen.ophalen import Bronfout
    sid = args.id.lower().strip()
    if not sid or not all(c in 'abcdefghijklmnopqrstuvwxyz0123456789-' for c in sid):
        sys.exit('Fout: het id mag alleen kleine letters, cijfers en streepjes bevatten.')
    if sid == 'nieuwegein':
        sys.exit('Nieuwegein is met de hand afgewerkt; dit commando zou dat werk overschrijven.')
    sdir = os.path.join(STEDEN_DIR, sid)
    pad = os.path.join(sdir, 'stad.json')
    stad = json.load(open(pad, encoding='utf-8')) if os.path.exists(pad) else None
    if stad and stad.get('data'):
        sys.exit(f'{sid} leent de kaart van een andere stad ("data" in stad.json) en kan niet gebouwd worden.')
    try:
        if args.venster:   # een eigen rechthoek: de oorsprong hoeft niet in het midden te liggen
            v = [int(a) for a in args.venster.split(',')]
            if len(v) != 4 or any(a % 250 for a in v) or min(v[2:]) < 500 or max(v[2:]) > 10000:
                sys.exit('--venster is x,z,breedte,hoogte in meters vanaf de oorsprong (z = zuid), in stappen van 250; breedte en hoogte tussen 500 en 10000.')
        if stad is None or args.plek or args.km:
            km = args.km or (stad['venster']['w'] / 1000 if stad else 2)
            h = round(km * 500 / 250) * 250   # halve zijde op hele tegels
            if h < 500 or h > 5000:
                sys.exit('--km moet tussen 1 en 10 liggen, in stappen van een halve kilometer.')
            if stad and not args.plek:
                rd, regio = stad['rd'], stad.get('regio', '')
            else:
                deel = (args.plek or '').split(',')
                try:
                    lat, lon = float(deel[0]), float(deel[1])
                    rd, regio = wgs_to_rd(lat, lon), ''
                except (ValueError, IndexError):
                    x, y, regio = zoek_plek(args.plek or args.naam or sid)
                    rd = [x, y]
                rd = [round(rd[0]), round(rd[1])]
            if not (0 < rd[0] < 300000 and 300000 < rd[1] < 625000):
                sys.exit('Deze plek ligt buiten Nederland. De open data waar deze route op bouwt (BGT, AHN, 3D Basisvoorziening) bestaat alleen voor Nederland.')
            from pyproj import Transformer
            lon, lat = Transformer.from_crs(28992, 4326, always_xy=True).transform(*rd)
            nieuw = stad is None
            stad = stad or {'id': sid, 'naam': args.naam or sid.replace('-', ' ').title(), 'regio': '', 'bron': 'nl', 'versie': '1.0.0', 'engineMin': '2.0.0', 'rijdt': 'rechts', 'taal': 'nl'}
            if nieuw or stad['rd'] != rd:
                prov, wijzers = buurplaatsen(lat, lon, rd, stad['naam'])
                stad.update(regio=(regio or prov) + ', NL' if regio or prov else '', wijzers=wijzers)
            stad.update(plek=[round(lat, 5), round(lon, 5)], rd=rd, tegel=250, venster={'x': -h, 'z': -h, 'w': 2 * h, 'h': 2 * h})
        if args.venster:
            stad['venster'] = dict(zip('xzwh', v))
        if args.naam:
            stad['naam'] = args.naam
    except Bronfout as e:
        sys.exit(f'\nGESTOPT: {e}')
    os.makedirs(os.path.join(sdir, 'data'), exist_ok=True)
    schrijf_stad(pad, stad)
    bouw(sid, args)


def cmd_apart(args):
    """Een bestaande stad opnieuw rekenen zonder dat zij intussen stuk is: de stappen draaien in een kopie en data/ wordt aan het eind in een keer verwisseld.
    stad.json blijft van de maker; alleen versie, lagen en ov komen mee."""
    sid = args.id.lower().strip()
    sdir = os.path.join(STEDEN_DIR, sid)
    if not os.path.isdir(os.path.join(sdir, 'data')):
        sys.exit(f'{sid} heeft nog geen data; gebruik direct.')
    data = datamap(sid)
    if not os.path.exists(os.path.join(data, 'stand.json')):
        sys.exit(f'De brongegevens van {sid} staan niet in {data}. Zet NG_DATA op de map waarmee de stad gebouwd is.')
    m = os.path.abspath(args.map or os.path.join(ROOT, 'work', 'apart-' + sid))
    kopie = os.path.join(m, 'game', 'steden', sid)
    if not args.wissel_alleen:
        shutil.rmtree(m, ignore_errors=True)
        weg = shutil.ignore_patterns('._*', '__pycache__', 'node_modules')
        shutil.copytree(os.path.join(ROOT, 'tools'), os.path.join(m, 'tools'), ignore=weg)
        shutil.copytree(sdir, kopie, ignore=weg)
        shutil.copy(STEDEN_INDEX, os.path.join(m, 'game', 'steden'))
        env = dict(os.environ, NG_DATA=data)
        if 'NG_NPM' not in env and os.path.isdir(os.path.join(ROOT, 'work', 'npm')):
            env['NG_NPM'] = os.path.join(ROOT, 'work', 'npm')
        c = [sys.executable, os.path.join(m, 'tools', 'maak_stad.py'), 'build', sid, '--draai'] + (['--opnieuw', args.opnieuw] if args.opnieuw else []) + (['--praat'] if args.praat else [])
        if subprocess.call(c, env=env, cwd=m):
            sys.exit('De stad zelf is niet aangeraakt.')
        if args.kijk:
            print(f'Nog niet verwisseld. Bekijk het verschil in {kopie}/data en draai daarna: apart {sid} --wissel-alleen')
            return
    nieuw, hier, oud = os.path.join(kopie, 'data'), os.path.join(sdir, 'data'), os.path.join(m, 'data-oud')
    if not os.path.exists(os.path.join(nieuw, 'world.json')):
        sys.exit(f'{nieuw} is niet compleet; er is niets verwisseld.')
    klaar = hier + '-nieuw'   # eerst naast de oude op dezelfde schijf, dan twee keer hernoemen: de stad mist haar data maar een ogenblik
    shutil.rmtree(klaar, ignore_errors=True)
    shutil.copytree(nieuw, klaar, ignore=shutil.ignore_patterns('._*'))
    shutil.rmtree(oud, ignore_errors=True)
    os.rename(hier, hier + '-oud')
    os.rename(klaar, hier)
    shutil.move(hier + '-oud', oud)
    stad = json.load(open(os.path.join(sdir, 'stad.json'), encoding='utf-8'))
    ander = json.load(open(os.path.join(kopie, 'stad.json'), encoding='utf-8'))
    for k in ('versie', 'lagen', 'ov'):
        if k in ander:
            stad[k] = ander[k]
        else:
            stad.pop(k, None)
    schrijf_stad(os.path.join(sdir, 'stad.json'), stad)
    in_lijst(stad)
    cmd_pack(args)
    print(f'Verwisseld. De vorige gegevens staan nog in {oud}.')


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
    stad = lees_stad(sdir)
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

    pd = sub.add_parser('direct', help='Bouw in één keer een speelbare stad uit open data (Nederland)')
    pd.add_argument('id', help='korte naam voor de map en het adres, bijvoorbeeld ijsselstein')
    pd.add_argument('--naam', default='', help='naam zoals spelers hem zien')
    pd.add_argument('--plek', default='', help='breedte,lengte van het midden, of een plaatsnaam of adres; zonder --plek telt de naam')
    pd.add_argument('--km', type=float, default=0, help='zijde van het vierkant in kilometers (standaard 2)')
    pd.add_argument('--venster', default='', help='eigen rechthoek in plaats van een vierkant: x,z,breedte,hoogte in meters vanaf de oorsprong (z = zuid), in stappen van 250; begint x of z met een min, schrijf dan --venster=-2000,…')
    pd.set_defaults(func=cmd_direct)

    pb = sub.add_parser('build', help='Toon of draai de stappen die de tegels maken')
    pb.add_argument('id')
    pb.add_argument('--draai', action='store_true', help='voer de stappen echt uit')
    pb.set_defaults(func=cmd_build)
    for q in (pd, pb):
        q.add_argument('--opnieuw', metavar='STAP', help='doe deze stap en alles erna opnieuw')
        q.add_argument('--praat', action='store_true', help='toon alles wat de stappen melden')

    pa = sub.add_parser('apart', help='Reken een bestaande stad opnieuw in een kopie en verwissel aan het eind; de stad blijft al die tijd speelbaar')
    pa.add_argument('id')
    pa.add_argument('--map', default='', help='waar de kopie komt (standaard work/apart-<id>)')
    pa.add_argument('--opnieuw', metavar='STAP', help='doe deze stap en alles erna opnieuw')
    pa.add_argument('--praat', action='store_true')
    pa.add_argument('--kijk', action='store_true', help='wel rekenen, nog niet verwisselen')
    pa.add_argument('--wissel-alleen', action='store_true', help='alleen verwisselen wat al gerekend is')
    pa.set_defaults(func=cmd_apart)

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
