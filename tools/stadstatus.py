#!/usr/bin/env python3
"""Waar staat een stad in het draaiboek docs/STAD-UITWERKEN.md? Per fase: wat er is, wat ontbreekt en wat de volgende stap is.
  python3 tools/stadstatus.py <id> [--json] [--fase <naam>]
Aftekenen en vragen aan de maker (bewaard in tools/uitwerking/<id>.json, buiten het spel):
  python3 tools/stadstatus.py <id> --af <fase> --door agent|mens --notitie "…" [--toch]
  python3 tools/stadstatus.py <id> --open <fase>
  python3 tools/stadstatus.py <id> --vraag <fase> "…"
  python3 tools/stadstatus.py <id> --antwoord <nummer> "…"
Staat er een specificatie van de opdrachtgever in tools/uitwerking/<id>.specificatie.json (docs/STAD-SPECIFICATIE.md), dan komen zijn wensen als punten bij de fasen.
Leest alleen; alleen de vier laatste opdrachten schrijven, en alleen het eigen verslagbestand. Geen pakketten nodig."""
import argparse
import datetime
import json
import math
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
STEDEN = os.path.join(ROOT, 'game', 'steden')

# id, titel, wie mag aftekenen
FASEN = (
    ('nulmeting', 'Nulmeting', 'agent'),
    ('grond', 'Grond, hoogte en rand van de kaart', 'agent'),
    ('gebouwen', 'Gebouwen en daken', 'agent'),
    ('plekken', 'Herkenbare plekken', 'mens'),
    ('winkels', 'Winkels en gevels', 'agent'),
    ('ov', 'Openbaar vervoer', 'agent'),
    ('water', 'Water, bruggen en tunnels', 'agent'),
    ('groen', 'Groen, straatmeubilair en verkeer', 'agent'),
    ('namen', 'Wijken, namen en grenzen', 'agent'),
    ('spelplekken', 'Spelplekken per spel', 'agent'),
    ('sfeer', 'Geluid en sfeer', 'agent'),
    ('nalopen', 'Nalopen in het spel', 'mens'),
    ('openbaar', 'Openbaar maken', 'mens'),
)
NAMEN = [f[0] for f in FASEN]


def lees(pad, anders=None):
    try:
        with open(pad, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return anders


class Stad:
    def __init__(self, sid):
        self.id, self.map = sid, os.path.join(STEDEN, sid)
        self.j = lees(os.path.join(self.map, 'stad.json'))
        if self.j is None:
            sys.exit(f'{self.map}/stad.json ontbreekt of is geen geldige JSON. Begin met: python3 tools/maak_stad.py direct {sid} --naam "…" --plek <breedte>,<lengte>')
        self.pijp = lees(os.path.join(self.map, 'pijplijn.json'), {})
        # een stad kan de kaart van een andere lenen ("data" in stad.json)
        self.data = os.path.join(ROOT, 'game', self.j['data']) if self.j.get('data') else os.path.join(self.map, 'data')
        self.wereld = lees(os.path.join(self.data, 'world.json'), {})
        self.winkels = lees(os.path.join(self.data, 'winkels.json'), {})
        self.verslag_pad = os.path.join(ROOT, 'tools', 'uitwerking', sid + '.json')
        self.verslag = lees(self.verslag_pad, {}) or {}
        self.spec = self.lees_spec(os.path.join(ROOT, 'tools', 'uitwerking', sid + '.specificatie.json'))
        self.verslag.setdefault('fasen', {})
        self.verslag.setdefault('vragen', [])

    def lees_spec(self, pad):
        if not os.path.exists(pad):
            return {}
        spec = lees(pad)
        if not isinstance(spec, dict) or spec.get('id') != self.id:
            sys.exit(f'{pad} is geen geldige specificatie voor {self.id} (zie docs/STAD-SPECIFICATIE.md).')
        vreemd = [f for f in spec.get('punten') or {} if f not in NAMEN]
        if vreemd:
            sys.exit(f'{pad}: onbekende fase bij "punten": {", ".join(vreemd)}. Kies uit: {", ".join(NAMEN)}')
        return spec

    def bestand(self, naam):
        return os.path.exists(os.path.join(self.data, naam))

    def aantal_tegels(self):
        try:
            return sum(1 for f in os.listdir(os.path.join(self.data, 't')) if f.endswith('.bin') and not f.startswith('.'))
        except OSError:
            return 0

    def in_venster(self, x, z):
        v = self.j.get('venster')
        return bool(v) and v['x'] <= x <= v['x'] + v['w'] and v['z'] <= z <= v['z'] + v['h']

    def spoor(self):
        """aantal stukken rails in de kaart"""
        return len(self.wereld.get('rails') or [])

    def rijdende_lijnen(self):
        return len(self.wereld.get('lijnen') or [])

    def bewaar(self):
        os.makedirs(os.path.dirname(self.verslag_pad), exist_ok=True)
        with open(self.verslag_pad, 'w', encoding='utf-8') as f:
            json.dump(self.verslag, f, indent=2, ensure_ascii=False)
            f.write('\n')


# Een punt is (stand, tekst, stap). stand: 'ok' in orde; 'mist' moet er komen; 'kan' mag, niet verplicht; 'let' kijk hier zelf naar; 'nvt' speelt hier niet
def punt(goed, tekst, stap='', verplicht=True):
    return ('ok' if goed else 'mist' if verplicht else 'kan', tekst, '' if goed else stap)


def let(tekst, stap=''):
    return ('let', tekst, stap)


def nvt(tekst):
    return ('nvt', tekst, '')


def f_nulmeting(s):
    j, bouw = s.j, f'python3 tools/maak_stad.py direct {s.id}'
    index = (lees(os.path.join(STEDEN, 'steden.json'), {}) or {}).get('steden', [])
    regel = next((r for r in index if r.get('id') == s.id), None)
    mis = [k for k in ('naam', 'plek', 'rd', 'venster', 'tegel', 'versie') if k not in j]
    yield punt(not mis, 'stad.json heeft de basisvelden' + (f' (ontbreekt: {", ".join(mis)})' if mis else ''), f'vul aan of draai: {bouw}')
    for f in ('basis.bin', 'net.bin', 'world.json', 'winkels.json', 'ortho.jpg'):
        yield punt(s.bestand(f), f'data/{f}', bouw)
    yield punt(regel is not None, 'regel in game/steden/steden.json', bouw)
    if regel and regel.get('versie') != j.get('versie'):
        yield punt(False, f'versie in steden.json ({regel.get("versie")}) is die van stad.json ({j.get("versie")})', f'zet ze gelijk en draai: node tools/compileer.mjs pack {s.id}')
    yield let('rooktest en beelden van het begin', f'node tools/test/rook.mjs {s.id} ; node tools/nakijken.mjs {s.id}')


def f_grond(s):
    v, t = s.j.get('venster'), s.j.get('tegel', 250)
    n, vol = s.aantal_tegels(), (v['w'] // t) * (v['h'] // t) if v else 0
    yield punt(n > 0, f'{n} tegels in data/t (het venster telt er {vol}; buiten de grens is leeg gewoon)', f'python3 tools/maak_stad.py direct {s.id} --opnieuw terrein')
    yield punt(s.bestand('water.bin'), 'data/water.bin (waterpeil)', f'python3 tools/maak_stad.py direct {s.id} --opnieuw terrein')
    yield punt(os.path.exists(os.path.join(s.map, 'grens.json')), 'grens.json (gemeentegrens als rand van het speelgebied)', 'alleen als de rand de gemeente moet zijn', False)
    yield let('loop de bovenaanzichten na: gaten, trappen in het maaiveld, water dat ontbreekt', f'node tools/nakijken.mjs {s.id} --boven')


def sleutels(s, namen, wat, wanneer):
    """regel over sleutels in pijplijn.json die een bekend gebrek oplossen (tabel in docs/STAD-UITWERKEN.md)"""
    heeft = [k for k in namen if s.pijp.get(k)]
    return punt(bool(heeft), f'{wat} (pijplijn.json: {", ".join(namen)})' + (f'; aan: {", ".join(heeft)}' if heeft else ''), wanneer, False)


def krapste_bocht(p):
    """kleinste straal in een kartbaan, met de plek: [straal, x, z]"""
    q, best = [[float(v) / 10 for v in t.split(',')[:2]] for t in p.split()], [1e9, 0, 0]
    for i in range(len(q)):
        a, b, c = q[i - 2], q[i], q[(i + 2) % len(q)]
        ab, bc, ca = math.dist(a, b), math.dist(b, c), math.dist(c, a)
        opp = abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2
        best = min(best, [ab * bc * ca / (4 * opp + 1e-6), round(b[0]), round(b[1])])
    return best


def f_gebouwen(s):
    ver = [f for f in (os.listdir(s.data) if os.path.isdir(s.data) else []) if f.startswith('ver_')]
    yield punt(bool(ver), f'verre gebouwen (ver_*.bin: {len(ver)})', f'python3 tools/maak_stad.py direct {s.id} --opnieuw panden')
    yield punt(s.bestand('hemel.webp') and s.bestand('hoog.webp'), 'licht en schaduw (hemel.webp, hoog.webp)', f'python3 tools/maak_stad.py direct {s.id} --opnieuw hemel')
    yield punt(s.bestand('gevelkleur.png'), 'kleur en materiaal per buurt (data/gevelkleur.png e.a.), alleen uit eigen of vrije beelden', 'tools/straat_analyse.py; overslaan mag', False)
    yield punt(bool(s.j.get('raadgevels')), 'gevelsoort rond de pleinen (stad.json: raadgevels)', 'alleen als een plein er vreemd uitziet', False)
    yield punt(bool(s.pijp.get('eigenpand') or (s.j.get('gaten') or {}).get('eigen')), 'panden die plaats maken voor een nagebouwd gebouw (eigenpand, gaten.eigen)', 'zie fase plekken', False)
    yield sleutels(s, ('erfVerhard', 'dakNaarFoto', 'baksteenmuur', 'soort', 'eigendeel'), 'grond, daken en muren naar de luchtfoto', 'als je geruit maaiveld, bonte daken of betonnen muren in een oude stad ziet')
    yield let('per plek en per wijk: kloppen daken en hoogtes, zwevende delen, dichte gevels?', f'node tools/nakijken.mjs {s.id}')


def f_plekken(s):
    P = s.j.get('plekken') or []
    goed = [p for p in P if isinstance(p, list) and len(p) >= 6 and isinstance(p[2], (int, float))]
    yield punt(len(goed) >= 10, f'{len(goed)} herkenbare plekken in stad.json "plekken" [id, naam, x, z, straal, tekst] (minstens 10)', 'leg de maker een lijst voor (data/kunst.json en de luchtfoto als begin) en vul "plekken"')
    if P and len(goed) != len(P):
        yield punt(False, f'{len(P) - len(goed)} plekken hebben niet de vorm [id, naam, x, z, straal, tekst]', 'maak de vorm kloppend')
    if goed:
        buiten = [p[0] for p in goed if not s.in_venster(p[2], p[3])]
        yield punt(not buiten, 'alle plekken liggen in het venster' + (f' (niet: {", ".join(buiten)})' if buiten else ''), 'verbeter de coördinaten (z = zuid)')
        kaal = [p[0] for p in goed if len(str(p[5])) < 40]
        yield punt(not kaal, 'elke plek heeft een tekst van een paar zinnen' + (f' (te kort: {", ".join(kaal[:6])})' if kaal else ''), 'schrijf de teksten en laat ze nalezen')
        dubbel = len(goed) - len({p[0] for p in goed})
        yield punt(not dubbel, 'geen dubbele id\'s', 'maak de id\'s uniek')
    k = lees(os.path.join(s.data, 'kunst.json'), {}) or {}
    if k.get('punten'):
        yield let(f'data/kunst.json noemt {len(k["punten"])} beelden en monumenten die je kunt voorstellen')
    yield punt(bool(s.j.get('code')), 'nagebouwde gebouwen (stad.js)', 'alleen als de maker een plek niet herkent in de gewone kaart', False)
    yield punt(bool(s.j.get('titelbeelden')), 'titelbeelden langs de mooiste plekken', 'zie fase sfeer', False)


def f_winkels(s):
    puien = s.winkels.get('puien') or []
    yield punt(bool(puien), f'{len(puien)} zaken aan de gevels (data/winkels.json)', f'python3 tools/maak_stad.py direct {s.id} --opnieuw winkels')
    lijst = s.pijp.get('winkellijst')
    if lijst:
        yield punt(os.path.exists(os.path.join(ROOT, 'tools', 'winkels', lijst)), f'nagelopen winkellijst tools/winkels/{lijst}', 'maak het bestand of haal de sleutel weg')
    else:
        yield punt(False, 'nagelopen winkellijst (pijplijn.json: winkellijst)', f'maak tools/winkels/{s.id}.txt van de winkelstraten en zet "winkellijst" in pijplijn.json', False)
    yield punt(bool(s.pijp.get('winkelcentrum')), 'winkelcentrum vanbinnen (winkelcentrum, winkelcentrumVak)', 'alleen als er een overdekt centrum is dat iedereen kent', False)
    yield let('loop alle namen na: bestaat de zaak nog, staat ze op de goede gevel, hoort ze in een spel voor kinderen?')


def f_ov(s):
    n, lijnen = s.spoor(), s.rijdende_lijnen()
    ovj = lees(os.path.join(s.data, 'ov.json'))
    if ovj:
        yield punt(True, f'data/ov.json: {len(ovj.get("lijnen") or [])} lijnen, {len(ovj.get("haltes") or [])} haltes (dienstregeling)')
    else:
        yield punt(False, 'data/ov.json (dienstregeling uit GTFS)', f'python3 tools/maak_stad.py direct {s.id} --opnieuw ov --praat; rijdt er niets, teken af met die reden')
    yield punt(bool(s.j.get('ov')), '"ov": true in stad.json (Tram en bus in het menu)', 'zet het aan zodra het spel in deze stad rijdt', bool(ovj))
    if n:
        yield punt(lijnen > 0, f'rails in de kaart ({n} stukken); rijdende tramlijnen: {lijnen}', f'python3 tools/maak_stad.py direct {s.id} --opnieuw spoor --praat', False)
        yield punt(bool(s.j.get('tram')), 'tramnamen (stad.json: tram.eindpunt, tram.kort)', 'vul in als er een tram rijdt', False)
        yield sleutels(s, ('hoogteVrij',), 'wegen over een tramovergang blijven open voor auto\'s', 'als een route op de kaart ver omrijdt bij het spoor')
        yield punt(bool((s.j.get('gaten') or {}).get('perron')), 'perronranden (stad.json: gaten.perron)', 'als haltes niet op instaphoogte liggen', False)
    else:
        yield nvt('geen rails in de kaart')
    yield punt(bool(s.j.get('bussen')), 'bestemmingen op de bussen (stad.json: bussen)', 'een lijstje "nummer  eindpunt"', False)
    yield let('rijd in Tram en bus elke lijn van begin tot eind', f'http://localhost:8080/?stad={s.id}')


def f_water(s):
    vaar = s.wereld.get('vaar') or []
    yield punt(bool(vaar), f'{len(vaar)} vaarroutes', 'alleen als er vaarwater is (pijplijn.json: vaarwegen)', False)
    sleutels = [k for k in ('hefdeur', 'hefdeurBalken', 'waterHoogte', 'metselkade', 'plof', 'vrijeDeur', 'windmolen', 'hoogmast', 'hoogExtra') if k in s.pijp]
    yield punt(bool(sleutels), 'uitzonderingen voor sluizen, bruggen, kades en masten in pijplijn.json' + (f': {", ".join(sleutels)}' if sleutels else ''), 'alleen wat bij het nalopen niet klopt', False)
    yield punt(bool(s.j.get('schepen')), 'liggende schepen (stad.json: schepen)', 'optioneel', False)
    yield let('elke brug, tunnel, onderdoorgang en sluis over en onder door; de kades; varen en zwemmen', f'node tools/nakijken.mjs {s.id} --punt x,z,naam')


def f_groen(s):
    lagen = s.j.get('lagen') or []
    yield punt(s.bestand('parked.bin'), 'geparkeerde auto\'s (parked.bin)', f'python3 tools/maak_stad.py direct {s.id} --opnieuw dingen')
    yield punt('borden' in lagen, 'echte verkeersborden (data/borden.json, "borden" in lagen)', f'python3 tools/maak_stad.py direct {s.id}', False)
    yield punt('drukte' in lagen, 'drukte per buurt (data/drukte.png)', f'python3 tools/maak_stad.py direct {s.id}', False)
    yield punt('dichtheid' in s.j, 'dichtheid (inwoners per km2)', 'stad.json: dichtheid', False)
    yield sleutels(s, ('hoogExtra', 'fruitrijen'), 'geen reuzenbomen naast torens, boomgaarden in rijen', 'als je die in beeld ziet')
    if s.pijp.get('aanvullen', True) is not False:
        yield let('straatmeubilair wordt waar de BGT niets heeft geschat; klopt dat? Is de BGT volledig, zet "aanvullen": false in pijplijn.json')
    yield let('bomen op de weg, ontbrekende parken, lantaarns, banken, hekken dwars over een pad', f'node tools/nakijken.mjs {s.id} --boven')


def f_namen(s):
    j = s.j
    for k, wat in (('wijken', 'wijknamen op het scherm [x0, z0, x1, z1, naam]'), ('rand', 'eigen zin aan de rand van de stad [x0, z0, x1, z1, tekst]'), ('wijzers', 'wegwijzers [naam, x, z]'), ('inwoner', 'hoe een inwoner heet')):
        yield punt(bool(j.get(k)), f'{k}: {wat}', f'vul stad.json "{k}"')
    for k, wat in (('firmas', 'firmanamen op vrachtwagens (verzonnen)'), ('schepenNamen', 'scheepsnamen'), ('lampen', 'soort lantaarn per buurt'), ('bakken', 'rode containers per buurt'), ('drift', 'straten voor driften')):
        yield punt(bool(j.get(k)), f'{k}: {wat}', 'optioneel', False)


def f_spelplekken(s):
    j, kies = s.j, f'STAD={s.id} python3 tools/spelplekken.py'
    # sleutel, spel, minimum
    for k, spel, n in (('races', 'Straatrace', 3), ('kartbanen', 'Karten', 3), ('ringen', 'Vliegen', 12), ('boeven', 'Politie', 3), ('sterren', 'sterren zoeken', 10), ('depots', 'pakketten', 1), ('brandkranen', 'Brandweer', 8), ('fotoplekken', 'Fotodrone', 8), ('missies', 'telefoonmissies', 1), ('fietsrondes', 'fietsrit op tijd', 1), ('vaten', 'vaten zoeken', 1), ('derbyvaten', 'Slopen', 1)):
        heeft = len(j.get(k) or [])
        auto = k in ('races', 'kartbanen', 'ringen', 'boeven', 'sterren', 'depots')
        yield punt(heeft >= n, f'{k} ({spel}): {heeft}, gewenst {n} of meer', kies if auto else f'vul stad.json "{k}"', k not in ('missies', 'fietsrondes', 'vaten', 'derbyvaten'))
    z = j.get('ziekenhuis')
    yield punt(bool(z) and z.get('naam') != 'het ziekenhuis', 'ziekenhuis (Ambulance): ' + (f'{z.get("naam")} bij {z.get("adres")}' if z else 'niets') + ('' if z and z.get('naam') != 'het ziekenhuis' else ' (gekozen gebouw, geen echt ziekenhuis)'), 'vraag de maker waar spoedgevallen heen gaan; vul x, z (deur), dx, dz (waar de wagen stopt), naam en adres')
    for k in ('vleugelpak', 'vliegstart', 'start'):
        yield punt(bool(j.get(k)), k, f'vul stad.json "{k}"', k != 'vleugelpak')
    ids = {p[0] for p in j.get('plekken') or [] if isinstance(p, list) and p}
    wees = [f for f in j.get('fotoplekken') or [] if f not in ids]
    if wees:
        yield punt(False, f'fotoplekken zonder plek in "plekken": {", ".join(wees[:6])}', 'gebruik id\'s uit "plekken"')
    buiten = [k for k in ('sterren', 'brandkranen', 'vaten', 'derbyvaten') for q in j.get(k) or [] if not s.in_venster(q[0], q[1])]
    buiten += [f'depots {q[0]}' for q in j.get('depots') or [] if not s.in_venster(q[1], q[2])]
    yield punt(not buiten, 'spelplekken liggen in het venster' + (f' (niet: {", ".join(sorted(set(buiten)))})' if buiten else ''), 'verbeter de coördinaten')
    for b in j.get('kartbanen') or []:
        straal, x, z = krapste_bocht(b.get('p') or '') if b.get('p') else (99, 0, 0)
        if straal < 8:
            yield punt(False, f'kartbaan {b.get("id")}: bocht met een straal van {straal:.0f} m bij x {x}, z {z} (8 m of meer)', 'verleg de lijn; computerkarts vallen hier bijna stil', False)
    yield let('rijd elke race en kartbaan helemaal uit; geen muur, paal of boom in de lijn')


def f_sfeer(s):
    j = s.j
    yield punt(len(j.get('titelbeelden') or []) >= 3, f'titelbeelden: {len(j.get("titelbeelden") or [])} (3 of meer, niet in een muur)', 'vul stad.json "titelbeelden" {d, u, f, a, b, k, l}')
    for k, wat in (('markt', 'weekmarkt'), ('stallingen', 'fietsenstallingen'), ('fontein', 'fontein'), ('vuurwerk', 'plek voor vuurwerk'), ('regenboog', 'regenboogpad'), ('spuiterij', 'spuiterij'), ('dinos', 'verborgen beesten')):
        yield punt(bool(j.get(k)), f'{k}: {wat}', 'alleen als het echt zo is of de maker het wil', False)
    yield punt(bool(j.get('code')), 'eigen geluid, omroep of grappen (stad.js)', 'optioneel', False)


def f_nalopen(s):
    idx = os.path.join(ROOT, 'work', 'nakijken', s.id, 'verslag.json')
    v = lees(idx)
    if not v:
        yield punt(False, 'beelden om na te kijken (work/nakijken)', f'node tools/nakijken.mjs {s.id}')
    else:
        oud = v.get('versie') != s.j.get('versie')
        yield punt(not oud, f'beelden van {v.get("datum", "?")}, versie {v.get("versie")}', f'de stad is veranderd; draai opnieuw: node tools/nakijken.mjs {s.id}')
        if v.get('gemist'):
            yield punt(False, f'niet in beeld gekregen: {", ".join(v["gemist"][:5])}', f'node tools/nakijken.mjs {s.id}')
        if v.get('fouten'):
            yield punt(False, f'{len(v["fouten"])} fouten in de browser tijdens het nakijken', 'zie work/nakijken/%s/verslag.json' % s.id)
    yield let('rooktest op WebGPU, WebGL en tablet', f'node tools/test/rook.mjs {s.id} ; node tools/test/rook.mjs {s.id} --gl ; node tools/test/rook.mjs {s.id} --tablet')
    yield let('de mens speelt elk spel en loopt door zijn eigen straat')
    open_ = [q for q in s.verslag['vragen'] if not q.get('antwoord')]
    yield punt(not open_, f'{len(open_)} vragen aan de maker nog open', f'python3 tools/stadstatus.py {s.id} --antwoord <nummer> "…"')


def f_openbaar(s):
    index = (lees(os.path.join(STEDEN, 'steden.json'), {}) or {}).get('steden', [])
    r = next((r for r in index if r.get('id') == s.id), {})
    yield punt(bool(r) and not r.get('proef'), 'in de keuzelijst (steden.json zonder "proef")', 'haal "proef" weg als de maker dat wil')
    yield punt('automatisch gebouwd' not in r.get('beschrijving', 'automatisch gebouwd'), 'eigen beschrijving in steden.json', 'schrijf een zin over de stad')
    pak = lees(os.path.join(s.map, 'pack.json'))
    if s.j.get('data'):
        yield nvt('leent de kaart van een andere stad, geen eigen pakket')
    else:
        klopt = bool(pak) and pak.get('versie') == s.j.get('versie') and all(os.path.isfile(os.path.join(s.map, b['pad'])) and os.path.getsize(os.path.join(s.map, b['pad'])) == b['grootte'] for b in pak.get('bestanden', []))
        yield punt(klopt, 'pack.json past bij de bestanden (versie en groottes)', f'hoog "versie" op in stad.json en steden.json, dan: node tools/compileer.mjs pack {s.id}')
    yield let('elke bron staat in game/licenties.txt; geen beelden van Google, geen foto\'s van anderen, geen logo\'s zonder toestemming')


def f_spec(s, fase):
    """de wensen uit de specificatie die bij deze fase horen"""
    S, j = s.spec, s.j
    W, eis = (lambda t: 'specificatie: ' + t), S.get('oplevering') or {}

    def genoeg(sleutel, veld, wat):
        n = eis.get(sleutel)
        if n:
            heeft = len(j.get(veld) or [])
            yield punt(heeft >= n, W(f'{wat}: {heeft}, gewenst {n} of meer'), f'vul stad.json "{veld}" aan')

    if fase == 'grond' and (S.get('gebied') or {}).get('rand') == 'gemeente':
        yield punt(os.path.exists(os.path.join(s.map, 'grens.json')), W('de gemeentegrens is de rand (grens.json)'), 'zie docs/NIEUWE-STAD.md')
    if fase == 'gebouwen':
        for w in S.get('wijken') or []:
            yield let(W(f'{w["naam"]}, detailniveau {w["niveau"]}' + (f': {w["let"]}' if w.get('let') else '')))
    if fase == 'plekken':
        er = {str(q).lower() for p in j.get('plekken') or [] if isinstance(p, list) for q in p[:2]}
        yield from genoeg('plekken', 'plekken', 'herkenbare plekken')
        for p in S.get('plekken') or []:
            wat = p['naam'] + (f' ({p["uitwerking"]})' if p.get('uitwerking') else '')
            yield punt(str(p.get('id') or p['naam']).lower() in er, W(f'plek {wat}'), 'zet hem met deze naam in stad.json "plekken"')
            if p.get('herkenbaar'):
                yield let(W(f'{p["naam"]} is te herkennen aan: {p["herkenbaar"]}'))
        if eis.get('nagebouwd') or any(p.get('uitwerking') in ('nagebouwd', 'binnen') for p in S.get('plekken') or []):
            yield punt(bool(j.get('code')), W('nagebouwde gebouwen (code in stad.json)'), 'zie docs/NIEUWE-STAD.md, stad.js')
    if fase == 'winkels':
        w = S.get('winkels') or {}
        for t in w.get('straten') or []:
            yield let(W(f'de zaken in {t} kloppen'))
        namen = json.dumps(s.winkels, ensure_ascii=False).lower()
        for t in w.get('weg') or []:
            yield punt(t.lower() not in namen, W(f'"{t}" staat niet in de winkels'), 'haal hem uit de winkellijst')
    if fase == 'ov':
        o = S.get('ov') or {}
        for t in o.get('lijnen') or []:
            yield let(W(f'{t} rijdt van begin tot eind'))
        if o.get('let'):
            yield let(W(o['let']))
    if fase == 'spelplekken':
        for k, wat in (('races', 'straatraces'), ('kartbanen', 'kartbanen'), ('sterren', 'sterren')):
            yield from genoeg(k, k, wat)
        for t in (S.get('spellen') or {}).get('vast') or []:
            yield let(W(f'het spel "{t}" staat in het menu en werkt'))
        eigen = {q.get(k, '').lower() for q in j.get('spellen') or [] for k in ('id', 'naam')}
        for q in (S.get('spellen') or {}).get('eigen') or []:
            yield punt((q.get('id') or q['naam']).lower() in eigen, W(f'eigen spel {q["naam"]}: {q["idee"]}'), 'docs/SPELLEN.md; het mag ook pas in het pakket komen, teken dan af met --toch')
    if fase == 'sfeer':
        yield from genoeg('titelbeelden', 'titelbeelden', 'titelbeelden')
        for t in (S.get('toon') or {}).get('grappen') or []:
            yield let(W(f'grap: {t}'))
    if fase == 'nalopen':
        if eis.get('beeldenPerSeconde'):
            yield let(W(f'{eis["beeldenPerSeconde"]} beelden per seconde op {eis.get("apparaat") or "het afgesproken apparaat"}, op de drukste plek (F3)'))
        for t in S.get('niet') or []:
            yield let(W(f'mag niet: {t}'))
    if fase == 'openbaar':
        for t in (S.get('bronnen') or {}).get('magNiet') or []:
            yield let(W(f'niet gebruikt: {t}'))
        if eis.get('megabytes') and not j.get('data'):
            mb = sum(os.path.getsize(os.path.join(m, f)) for m, _, F in os.walk(s.map) for f in F if not f.startswith('.')) / 1e6
            yield punt(mb <= eis['megabytes'], W(f'{mb:.0f} MB, hooguit {eis["megabytes"]}'), 'maak het venster of de beelden kleiner')
    for t in (S.get('punten') or {}).get(fase) or []:
        yield let(W(t))


KIJK = {n: globals()['f_' + n] for n in NAMEN}


def onderzoek(s):
    uit = []
    for i, (naam, titel, wie) in enumerate(FASEN):
        punten = [dict(stand=a, tekst=b, stap=c) for a, b, c in [*KIJK[naam](s), *f_spec(s, naam)]]
        mist = [p for p in punten if p['stand'] == 'mist']
        af = s.verslag['fasen'].get(naam)
        if af:
            stand = 'af met uitzondering' if mist else 'af'
            if af.get('versie') != s.j.get('versie'):
                stand += ', oudere versie'
        elif mist:
            stand = 'open' if not any(p['stand'] == 'ok' for p in punten) else 'deels'
        else:
            stand = 'te bekijken'   # de gegevens zijn er, niemand heeft nog gekeken
        uit.append(dict(nr=i, fase=naam, titel=titel, tekenen=wie, stand=stand, afgetekend=af, punten=punten))
    return uit


def volgende(s, F):
    """de eerste fase die niet afgetekend is, en wat daar als eerste moet"""
    for f in F:
        if f['afgetekend']:
            continue
        mist = next((p for p in f['punten'] if p['stand'] == 'mist'), None)
        if mist:
            stap = mist['stap'] or mist['tekst']
        else:
            stap = f'Kijk het na volgens het draaiboek en teken af: python3 tools/stadstatus.py {s.id} --af {f["fase"]} --door {f["tekenen"]} --notitie "…"'
            if f['tekenen'] == 'mens':
                stap = 'Leg voor aan de maker. ' + stap
        return dict(fase=f['fase'], nr=f['nr'], titel=f['titel'], stap=stap)
    return None


def toon(s, F, alleen):
    print(f'{s.j.get("naam", s.id)} ({s.id}), versie {s.j.get("versie", "?")}' + (', leent de kaart van een andere stad' if s.j.get('data') else ''))
    teken = dict(ok='  ok  ', mist='  MIST', kan='  kan ', let='  kijk', nvt='  nvt ')
    for f in F:
        if alleen and f['fase'] != alleen:
            continue
        P = f['punten']
        tel = f'{sum(p["stand"] == "ok" for p in P)} ok, {sum(p["stand"] == "mist" for p in P)} mist, {sum(p["stand"] == "kan" for p in P)} kan'
        af = f['afgetekend']
        print(f'\n{f["nr"]:2}. {f["titel"]} [{f["fase"]}]  {f["stand"].upper()}  ({tel})' + (f'\n    afgetekend {af["datum"]} door {af["door"]}: {af.get("notitie", "")}' if af else ''))
        for p in P:
            print(f'{teken[p["stand"]]}  {p["tekst"]}' + (f'\n            -> {p["stap"]}' if p['stap'] and p['stand'] in ('mist', 'let') else ''))
    open_ = [(i, q) for i, q in enumerate(s.verslag['vragen'], 1) if not q.get('antwoord')]
    if open_:
        print('\nOpen vragen aan de maker:')
        for i, q in open_:
            print(f'  {i}. [{q["fase"]}] {q["vraag"]}')
    n = volgende(s, F)
    print('\nVolgende: ' + (f'fase {n["nr"]} {n["titel"]}. {n["stap"]}' if n else 'alle fasen zijn afgetekend.'))


def main():
    p = argparse.ArgumentParser(description='Stand van een stad volgens docs/STAD-UITWERKEN.md')
    p.add_argument('id')
    p.add_argument('--json', action='store_true')
    p.add_argument('--fase', choices=NAMEN)
    g = p.add_mutually_exclusive_group()
    g.add_argument('--af', choices=NAMEN, metavar='FASE')
    g.add_argument('--open', choices=NAMEN, metavar='FASE')
    g.add_argument('--vraag', nargs=2, metavar=('FASE', 'VRAAG'))
    g.add_argument('--antwoord', nargs=2, metavar=('NR', 'ANTWOORD'))
    p.add_argument('--door', choices=['agent', 'mens'])
    p.add_argument('--notitie', default='')
    p.add_argument('--toch', action='store_true', help='aftekenen terwijl er iets ontbreekt; de notitie zegt waarom')
    a = p.parse_args()
    if not a.id or not all(c in 'abcdefghijklmnopqrstuvwxyz0123456789-' for c in a.id):
        sys.exit('Het id mag alleen kleine letters, cijfers en streepjes bevatten.')
    s = Stad(a.id)
    nu = datetime.date.today().isoformat()
    if a.af:
        if not a.door or not a.notitie.strip():
            sys.exit('Aftekenen vraagt --door agent|mens en --notitie "wat je gezien hebt".')
        wie = next(f[2] for f in FASEN if f[0] == a.af)
        if wie == 'mens' and a.door != 'mens':
            sys.exit(f'Fase {a.af} tekent alleen de maker af. Leg voor wat je hebt (--vraag {a.af} "…") en wacht op antwoord.')
        mist = [p for p in next(f for f in onderzoek(s) if f['fase'] == a.af)['punten'] if p['stand'] == 'mist']
        if mist and not a.toch:
            sys.exit('Nog niet af, dit ontbreekt:\n  ' + '\n  '.join(p['tekst'] for p in mist) + '\nMag het zo blijven, geef dan --toch met de reden in --notitie.')
        s.verslag['fasen'][a.af] = dict(datum=nu, door=a.door, versie=s.j.get('versie'), notitie=a.notitie.strip())
        s.bewaar()
    elif a.open:
        s.verslag['fasen'].pop(a.open, None)
        s.bewaar()
    elif a.vraag:
        if a.vraag[0] not in NAMEN:
            sys.exit('Onbekende fase. Kies uit: ' + ', '.join(NAMEN))
        s.verslag['vragen'].append(dict(fase=a.vraag[0], datum=nu, vraag=a.vraag[1]))
        s.bewaar()
    elif a.antwoord:
        try:
            nr = int(a.antwoord[0])
            assert nr > 0
            s.verslag['vragen'][nr - 1].update(antwoord=a.antwoord[1], beantwoord=nu)
        except (ValueError, IndexError, AssertionError):
            sys.exit('Die vraag bestaat niet.')
        s.bewaar()
    F = onderzoek(s)
    if a.json:
        print(json.dumps(dict(id=s.id, naam=s.j.get('naam'), versie=s.j.get('versie'), fasen=[f for f in F if not a.fase or f['fase'] == a.fase], vragen=s.verslag['vragen'], volgende=volgende(s, F)), ensure_ascii=False, indent=1))
    else:
        toon(s, F, a.fase)


if __name__ == '__main__':
    main()
