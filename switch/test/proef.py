"""Bouwt en draait de proeven van de Switch-versie op een gewone computer (Mac of Linux, met cc en libcurl).

  python3 switch/test/proef.py                    alles
  python3 switch/test/proef.py --beelden <map>    bewaart ook de schermen als PPM
  python3 switch/test/proef.py --meten            meet alleen wat een beeld kost op deze computer

Een los servertje op 127.0.0.1 speelt de bron na, met goede en kapotte bestanden. Er gaat niets naar buiten.
"""
import hashlib
import http.server
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import threading
import time

HIER = os.path.dirname(os.path.abspath(__file__))
SWITCH = os.path.dirname(HIER)
BRON = os.path.join(SWITCH, 'source')
CITIES = os.path.join(SWITCH, 'romfs', 'cities')


def lees(pad):
    with open(pad, 'rb') as f:
        return f.read()


GOED = lees(os.path.join(CITIES, 'ijsselstein', 'world.bin'))
BESTANDEN = {}


def stad(id_, data, naam=None, **anders):
    pad = f'steden/{id_}.bin'
    if data is not None:
        BESTANDEN['/' + pad] = data
    s = {'id': id_, 'naam': naam or id_, 'regio': 'Proef', 'versie': '1.0.0', 'grootte': len(data or b'x' * 100),
         'sha256': hashlib.sha256(data or b'').hexdigest(), 'pad': pad}
    s.update(anders)
    return s


def lijst():
    kapot = bytearray(GOED)
    kapot[24:28] = struct.pack('<f', float('nan'))
    half = GOED[:-400]
    steden = [
        stad('ijsselstein', GOED, 'IJsselstein', versie='1.2.0', regio='Utrecht, NL'),
        stad('omweg', GOED, pad='omweg/omweg.bin'),
        stad('kring', GOED, pad='kring'),
        stad('verkeerd-getal', GOED, sha256='0' * 64),
        stad('te-kort', GOED[:-8], grootte=len(GOED)),
        stad('te-lang', GOED + b'extra', grootte=len(GOED)),
        stad('afgebroken', GOED, pad='afgebroken'),
        stad('geen-wereld', b'<html>' + b'x' * 5000),
        stad('geen-getal', bytes(kapot)),
        stad('halve-wereld', half),
        stad('weg', None),
        stad('traag', GOED, pad='traag'),
        # deze horen niet door de controle te komen
        stad('..', GOED), stad('ontsnapt', GOED, pad='../../geheim'), stad('elders', GOED, pad='https://voorbeeld.nl/x'),
        stad('reus', GOED, grootte=10 ** 9), stad('proefje', GOED, proef=True), {'naam': 'zonder id'}, 5,
    ]
    return json.dumps({'formaat': 1, 'steden': steden}, ensure_ascii=False).encode()


def pakket(id_, data, **anders):
    """een stadsrepository met switch/lijst.json en switch/world.bin"""
    lijstje = {'formaat': 1, 'id': id_, 'versie': '1.0.0', 'grootte': len(data), 'sha256': hashlib.sha256(data).hexdigest()}
    lijstje.update(anders)
    BESTANDEN[f'/pakket/{id_}/switch/lijst.json'] = json.dumps(lijstje).encode()
    BESTANDEN[f'/pakket/{id_}/switch/world.bin'] = data


def aanbod(adres, ids):
    L = [{'soort': 'stad', 'id': i, 'naam': i.capitalize(), 'regio': 'Aanbod', 'pakket': f'{adres}/pakket/{i}/'} for i in ids]
    return L


def zet_aanbod(adres):
    pakket('dorp', GOED)
    pakket('half', GOED)
    pakket('knoei', GOED, sha256='0' * 64, pad='../../geheim')
    pakket('vreemd', GOED, id='ander')
    L = aanbod(adres, ['dorp', 'half', 'knoei', 'vreemd', 'omweg', 'zonder'])
    L += [{'soort': 'spel', 'id': 'spelletje', 'naam': 'Spel', 'pakket': 'iemand/spel'},
          {'soort': 'stad', 'id': 'elders', 'naam': 'Elders', 'pakket': 'https://voorbeeld.nl/stad/'},
          {'soort': 'stad', 'id': '../x', 'naam': 'Fout', 'pakket': 'iemand/x'}, 7]
    BESTANDEN['/aanbod.json'] = json.dumps({'formaat': 1, 'pakketten': L}).encode()
    extra = []
    for soort, id_, naam, doet in (
            ('land', 'land-nl', 'Nederland', {'rijdt': 'rechts', 'kenteken': [239, 196, 39], 'politie': [244, 245, 246], 'streep': [11, 63, 158]}),
            ('land', 'land-jp', 'Japan', {'rijdt': 'links', 'kenteken': [241, 241, 238], 'politie': [244, 245, 246], 'streep': [18, 19, 22]}),
            ('uitbreiding', 'kabouters', 'Kabouters', {'muts': [196, 30, 24]}), ('uitbreiding', 'sportwagens', 'Sportwagens', {'wagen': 'sport'}),
            ('uitbreiding', 'kapot', 'Kapot', None)):
        extra.append({'soort': soort, 'id': id_, 'naam': naam, 'beschrijving': 'Een proefpakket.', 'pakket': f'{adres}/pakket/{id_}/'})
        BESTANDEN[f'/pakket/{id_}/switch/lijst.json'] = json.dumps({'formaat': 1, 'id': id_, 'versie': '1.0.0', 'doet': doet}).encode()
    BESTANDEN['/menu/aanbod.json'] = json.dumps({'formaat': 1, 'pakketten': aanbod(adres, ['zonder']) + [{'soort': 'stad', 'id': 'nieuwegein', 'naam': 'Nieuwegein', 'regio': 'Utrecht, NL', 'pakket': f'{adres}/pakweb/nieuwegein/'}] + extra}).encode()


def nro(versie):
    """een .nro met alleen de kop, het ASET-deel en een NACP met de versie"""
    code = bytearray(b'\7' * 0x1000)
    code[0x10:0x14] = b'NRO0'
    struct.pack_into('<I', code, 0x18, len(code))
    nacp = bytearray(0x4000)
    nacp[0x3060:0x3060 + len(versie)] = versie.encode()
    aset = b'ASET' + struct.pack('<I6Q', 0, 0x38, 0, 0x38, 0x4000, 0x4038, 64)
    return bytes(code) + aset + bytes(nacp) + b'r' * 64


def deel(map_, naam, versie, data, **anders):
    BESTANDEN[f'/{map_}/{naam}'] = data
    d = {'versie': versie, 'grootte': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'pad': naam}
    d.update(anders)
    return d


def overzichten():
    spel = json.loads(lees(os.path.join(SWITCH, 'romfs', 'spel.json')))
    spel['versie'] = '9.0.0'
    spel = json.dumps(spel, ensure_ascii=False).encode()
    kop = {'formaat': 1, 'steden': []}
    bij = {**kop, 'programma': deel('bij', 'nieuwegein.nro', '8.0.0', nro('8.0.0')), 'spel': deel('bij', 'spel.json', '9.0.0', spel),
           'steden': [{**deel('bij', 'nieuwegein.bin', '99.0.0', GOED), 'id': 'nieuwegein', 'naam': 'Nieuwegein'},
                      {**deel('bij', 'later.bin', '1.0.0', GOED), 'id': 'later', 'naam': 'Later', 'vraagt': '99.0.0'}]}
    groot = {**kop, 'programma': deel('groot', 'nieuwegein.nro', '8.0.0', nro('8.0.0'), grootte=20_000_000)}
    fout = {**kop, 'programma': deel('fout', 'nieuwegein.nro', '8.0.0', b'<html>' * 900), 'spel': deel('fout', 'spel.json', '9.0.0', spel, sha256='0' * 64)}
    # en zoals het er bij een echte release uitziet, gemaakt door het gereedschap zelf
    with tempfile.TemporaryDirectory() as t:
        gereedschap = os.path.join(SWITCH, 'tools', 'overzicht.py')
        pad, uit = os.path.join(t, 'nieuwegein.nro'), os.path.join(t, 'overzicht.json')
        data = nro(lees(os.path.join(SWITCH, 'VERSIE')).decode().strip())
        with open(pad, 'wb') as f:
            f.write(data)
        subprocess.run([sys.executable, '-I', gereedschap, pad, '--vast', '0' * 40, '--uit', uit], check=True)
        subprocess.run([sys.executable, '-I', gereedschap, '--controle', '--vorige', uit], check=True)
        BESTANDEN['/echt/overzicht.json'] = lees(uit)
        BESTANDEN['/echt/nieuwegein.nro'] = data
        o = json.loads(lees(uit))
        o['spel']['sha256'] = '0' * 64
        with open(uit, 'w', encoding='utf-8') as f:
            json.dump(o, f)
        geweigerd = subprocess.run([sys.executable, '-I', gereedschap, '--controle', '--vorige', uit], capture_output=True).returncode
        print('goed' if geweigerd else 'FOUT', 'een verandering zonder hogere versie wordt tegengehouden')
        assert geweigerd
    for naam, o in (('bij', bij), ('groot', groot), ('fout', fout)):
        BESTANDEN[f'/{naam}/overzicht.json'] = json.dumps(o).encode()


def web(adres):
    """het echte spel in vijf standen, met een stad, een land en een uitbreiding die eigen pakketten zijn"""
    def regel(pad, data, **anders):
        return {'pad': pad, 'grootte': len(data), 'hash': hashlib.sha256(data).hexdigest(), **anders}

    for id_, soort, bestanden in (('dorp', 'stad', {'stad.json': b'{}', 'data/net.bin': b'net 1'}), ('land-nl', 'land', {'land.js': b'land'}),
                                  ('muts', 'uitbreiding', {'uitbreiding.js': b'muts'})):
        L = [regel(p, d) for p, d in bestanden.items()]
        for p, d in bestanden.items():
            BESTANDEN[f'/pakweb/{id_}/{p}'] = d
        BESTANDEN[f'/pakweb/{id_}/pack.json'] = json.dumps({'formaat': 2, 'soort': soort, 'id': id_, 'versie': '1.0.0', 'bestanden': L}).encode()
        sw = {'formaat': 1, 'id': id_, 'versie': '1.0.0', 'grootte': len(GOED), 'sha256': hashlib.sha256(GOED).hexdigest(), 'doet': {}}
        BESTANDEN[f'/pakweb/{id_}/switch/lijst.json'] = json.dumps(sw).encode()
    # in het nagespeelde menu: een stad die in de gewone lijst staat en waarvan het pakket geen deel voor de lichte versie heeft
    for id_, soort, weg in (('nieuwegein', 'stad', 'pakweb'), ('land-nl', 'land', 'pakket'), ('kabouters', 'uitbreiding', 'pakket'), ('sportwagens', 'uitbreiding', 'pakket')):
        BESTANDEN[f'/{weg}/{id_}/a.txt'] = id_.encode()
        BESTANDEN[f'/{weg}/{id_}/pack.json'] = json.dumps({'formaat': 2, 'soort': soort, 'id': id_, 'versie': '1.0.0', 'bestanden': [regel('a.txt', id_.encode())]}).encode()
    pakketten = [{'soort': s, 'id': i, 'naam': i, 'regio': 'Utrecht, NL', 'pakket': f'{adres}/pakweb/{i}/'} for s, i in
                 (('stad', 'dorp'), ('land', 'land-nl'), ('uitbreiding', 'muts'))]
    brewser = b'B' * 1_100_000

    def stand(map_, versie, main, los, server=None, extra=()):
        L = [regel('main.js', main, los='web-main.js'), *(regel(p, d) for p, d in los.items()), *extra]
        BESTANDEN[f'/{map_}/web-main.js'] = main
        for p, d in {**los, **(server or {})}.items():
            BESTANDEN[f'/{map_}/game/{p}'] = d
        lijst_ = json.dumps({'formaat': 1, 'id': 'webspel', 'versie': versie, 'bestanden': L}).encode()
        BESTANDEN[f'/{map_}/overzicht.json'] = json.dumps({'formaat': 1, 'steden': [], 'web': deel(map_, 'web-lijst.json', versie, lijst_),
                                                           'brewser': deel(map_, 'brewser.nro', '0.1.1.31', brewser)}).encode()
        BESTANDEN[f'/{map_}/aanbod.json'] = json.dumps({'formaat': 1, 'pakketten': pakketten}).encode()

    stand('web1', '1.0.0', b'een', {'tex/a.txt': b'aa', 'oud.txt': b'weg straks'})
    stand('web2', '2.0.0', b'twee', {'tex/a.txt': b'aa'}, {'tex/a.txt': b'xx'})
    stand('web3', '3.0.0', b'drie', {'tex/b.txt': b'bb', 'tex/c.txt': b'cc'}, {'tex/c.txt': b'xx'})
    stand('web4', '3.0.0', b'drie', {'tex/b.txt': b'bb', 'tex/c.txt': b'cc'}, {'tex/b.txt': b'xx'})
    stand('web5', '4.0.0', b'vier', {}, extra=[regel('../../../geheim', b'x')])
    BESTANDEN['/menu/overzicht.json'] = json.dumps({'formaat': 1, 'steden': json.loads(BESTANDEN['/menu/cities.json'])['steden'],
                                                    'web': json.loads(BESTANDEN['/web1/overzicht.json'])['web'],
                                                    'brewser': deel('menu', 'brewser.nro', '0.1.1.31', brewser)}).encode()
    for p in ('web-lijst.json', 'web-main.js', 'game/tex/a.txt', 'game/oud.txt'):
        BESTANDEN[f'/menu/{p}'] = BESTANDEN[f'/web1/{p}']


class Bron(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.0'

    def log_message(self, *a):
        pass

    def do_GET(self):
        p = self.path
        try:
            if p in ('/omweg/omweg.bin', '/kring'):
                self.send_response(302)
                self.send_header('Location', '/kring' if p == '/kring' else '/steden/ijsselstein.bin')
                self.end_headers()
            elif p == '/pakket/omweg/switch/lijst.json':
                self.send_response(302)
                self.send_header('Location', '/pakket/dorp/switch/lijst.json')
                self.end_headers()
            elif p in ('/afgebroken', '/traag', '/menu/traag.bin', '/pakket/half/switch/world.bin'):
                self.send_response(200)
                self.send_header('Content-Length', str(len(GOED)))
                self.end_headers()
                for i in range(0, len(GOED) // 2 if 'traag' not in p else len(GOED), 2000):
                    self.wfile.write(GOED[i:i + 2000])
                    time.sleep(0.05 if 'traag' in p else 0)
            else:
                data = b'x' * 2_000_000 if p == '/te-groot/cities.json' else BESTANDEN.get(p)
                self.send_response(200 if data is not None else 404)
                self.end_headers()
                self.wfile.write(data or b'')
        except (BrokenPipeError, ConnectionResetError):
            pass


def bouw(uit, *bestanden, vlaggen=()):
    cc = os.environ.get('CC', 'cc')
    subprocess.run([cc, '-std=gnu11', '-O2', '-g', '-Wall', '-Wextra', '-Wno-unused-const-variable', '-fsanitize=address,undefined',
                    '-I', os.path.join(HIER, 'nep'), *vlaggen, *bestanden, '-o', uit, '-lcurl', '-lm', '-lpthread'], check=True)


RIJDEN = ('spel', 'tekenen', 'letters', 'hud', 'kwaliteit', 'verkeersnet', 'spelgegevens', 'wereld', 'steden', 'bestand', 'json', 'sha256', 'overzicht', 'extras', 'aanbod')


def rijden(werk, meten):
    uit = os.path.join(werk, 'rijden')
    bronnen = [os.path.join(HIER, 'rijden.c'), os.path.join(HIER, 'nepgl.c'), *(os.path.join(BRON, n + '.c') for n in RIJDEN)]
    # bij het meten dezelfde vlaggen als op het toestel, zonder controles
    vlaggen = ['-O3', '-ffast-math', '-fno-sanitize=all'] if meten else []
    bouw(uit, *bronnen, vlaggen=vlaggen)
    return subprocess.run([uit, os.path.join(SWITCH, 'romfs'), *(['meten'] if meten else [])]).returncode


def main():
    if '--meten' in sys.argv:
        with tempfile.TemporaryDirectory() as werk:
            sys.exit(rijden(werk, True))
    beelden = sys.argv[sys.argv.index('--beelden') + 1] if '--beelden' in sys.argv else None
    los = [os.path.join(BRON, n + '.c') for n in ('steden', 'aanbod', 'extras', 'net', 'json', 'sha256', 'wereld', 'bestand', 'overzicht', 'spelgegevens', 'starter', 'web')]
    spel = [os.path.join(BRON, n + '.c') for n in ('app', 'menu', 'spel', 'tekenen', 'letters', 'bijwerken', 'hud', 'keuze', 'kwaliteit', 'stadkaart', 'verkeersnet')]
    bij = [os.path.join(BRON, n + '.c') for n in ('bijwerken', 'keuze')]
    with tempfile.TemporaryDirectory() as werk:
        BESTANDEN['/cities.json'] = lijst()
        BESTANDEN['/menu/cities.json'] = json.dumps({'formaat': 1, 'steden': [
            {**json.loads(lees(os.path.join(CITIES, 'nieuwegein', 'stad.json'))), 'pad': 'nieuwegein.bin'},
            {**stad('ijsselstein', GOED, 'IJsselstein', versie='1.2.0', regio='Utrecht, NL'), 'pad': 'traag.bin'}]}).encode()

        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Bron)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        adres = f'http://127.0.0.1:{server.server_port}'
        zet_aanbod(adres)

        # in de map van het programma zitten Nieuwegein en de proefstad; IJsselstein moet van de bron komen
        for n in ('nieuwegein', 'kaal'):
            shutil.copytree(os.path.join(CITIES, n), os.path.join(werk, 'rom', 'cities', n))
        shutil.copy(os.path.join(SWITCH, 'romfs', 'spel.json'), os.path.join(werk, 'rom'))
        overzichten()
        web(adres)
        proef = os.path.join(werk, 'ophalen')
        bouw(proef, os.path.join(HIER, 'ophalen.c'), *los, vlaggen=['-DNET_PROEF'])
        uit = subprocess.run([proef, werk, adres]).returncode

        proef = os.path.join(werk, 'web')
        kaart = os.path.join(werk, 'kaart')
        os.makedirs(kaart)
        bouw(proef, os.path.join(HIER, 'web.c'), *los, vlaggen=['-DNET_PROEF'])
        uit |= subprocess.run([proef, kaart, adres]).returncode

        # de kaart valt stil als de stroom uitvalt: rename en remove lopen langs een teller
        proef = os.path.join(werk, 'bijwerken')
        bouw(proef, os.path.join(HIER, 'bijwerken.c'), *bij, *los, vlaggen=['-DNET_PROEF', '-DVERSIE="1.9.0"', '-Drename=proef_rename', '-Dremove=proef_remove'])
        uit |= subprocess.run([proef, werk, adres]).returncode

        sd = os.path.join(werk, 'sd2')
        os.makedirs(sd)
        with open(os.path.join(sd, 'bron.txt'), 'w', encoding='utf-8') as f:
            f.write(adres + '/menu/\n')
        schermen = os.path.join(werk, 'schermen')
        bouw(schermen, os.path.join(HIER, 'schermen.c'), os.path.join(HIER, 'nepgl.c'), *spel, *los, vlaggen=['-DNET_PROEF', '-DVERSIE="2.0.0"'])
        map_ = beelden or os.path.join(werk, 'beelden')
        os.makedirs(map_, exist_ok=True)
        uit |= subprocess.run([schermen, sd, os.path.join(werk, 'rom'), map_]).returncode

        uit |= rijden(werk, False)

        # zoals op het toestel: dan mag alleen https
        streng = os.path.join(werk, 'streng')
        bouw(streng, os.path.join(HIER, 'streng.c'), *los)
        uit |= subprocess.run([streng, adres, os.path.join(werk, 'streng.txt')]).returncode
        server.shutdown()
    sys.exit(uit)


main()
