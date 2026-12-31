"""Bouwt en draait de proeven van de Switch-versie op een gewone computer (Mac of Linux, met cc en libcurl en zlib).

  python3 switch/test/proef.py                    alles
  python3 switch/test/proef.py --beelden <map>    bewaart ook de schermen als PPM

Een los servertje op 127.0.0.1 speelt de bron na, met goede en kapotte bestanden. Er gaat niets naar buiten.
"""
import hashlib
import http.server
import io
import json
import os
import struct
import subprocess
import sys
import tempfile
import threading
import zipfile

HIER = os.path.dirname(os.path.abspath(__file__))
SWITCH = os.path.dirname(HIER)
BRON = os.path.join(SWITCH, 'source')


def lees(pad):
    with open(pad, 'rb') as f:
        return f.read()


BESTANDEN = {}


def als_json(o):
    return json.dumps(o, ensure_ascii=False).encode()


def zet_aanbod(adres):
    """steden met een goed, een vreemd, een doorverwezen en een ontbrekend lijstje, en regels die niet door de controle mogen komen"""
    BESTANDEN['/pakket/dorp/switch/lijst.json'] = als_json({'formaat': 1, 'id': 'dorp', 'versie': '1.0.0'})
    BESTANDEN['/pakket/vreemd/switch/lijst.json'] = als_json({'formaat': 1, 'id': 'ander', 'versie': '1.0.0'})
    L = [{'soort': 'stad', 'id': i, 'naam': i.capitalize(), 'regio': 'Aanbod', 'pakket': f'{adres}/pakket/{i}/'} for i in ('dorp', 'vreemd', 'omweg', 'zonder')]
    L += [{'soort': 'spel', 'id': 'spelletje', 'naam': 'Spel', 'pakket': 'iemand/spel'},
          {'soort': 'stad', 'id': 'elders', 'naam': 'Elders', 'pakket': 'https://voorbeeld.nl/stad/'},
          {'soort': 'stad', 'id': '../x', 'naam': 'Fout', 'pakket': 'iemand/x'}, 7]
    BESTANDEN['/overzicht.json'] = als_json({'formaat': 1})
    BESTANDEN['/aanbod.json'] = als_json({'formaat': 1, 'pakketten': L})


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
    bij = {'formaat': 1, 'programma': deel('bij', 'openworld.nro', '8.0.0', nro('8.0.0'))}
    fout = {'formaat': 1, 'programma': deel('fout', 'openworld.nro', '8.0.0', b'<html>' * 900)}
    # en zoals het er bij een echte release uitziet, gemaakt door het gereedschap zelf
    with tempfile.TemporaryDirectory() as t:
        gereedschap = os.path.join(SWITCH, 'tools', 'overzicht.py')
        pad, uit = os.path.join(t, 'openworld.nro'), os.path.join(t, 'overzicht.json')
        data = nro(lees(os.path.join(SWITCH, 'VERSIE')).decode().strip())
        with open(pad, 'wb') as f:
            f.write(data)
        subprocess.run([sys.executable, '-I', gereedschap, pad, '--vast', '0' * 40, '--uit', uit], check=True)
        subprocess.run([sys.executable, '-I', gereedschap, '--controle', '--vorige', uit], check=True)
        BESTANDEN['/echt/overzicht.json'] = lees(uit)
        BESTANDEN['/echt/openworld.nro'] = data
        o = json.loads(lees(uit))
        o['programma']['bron'] = '0' * 64
        with open(uit, 'w', encoding='utf-8') as f:
            json.dump(o, f)
        geweigerd = subprocess.run([sys.executable, '-I', gereedschap, '--controle', '--vorige', uit], capture_output=True).returncode
        print('goed' if geweigerd else 'FOUT', 'een verandering zonder hogere versie wordt tegengehouden')
        assert geweigerd
    for naam, o in (('bij', bij), ('fout', fout)):
        BESTANDEN[f'/{naam}/overzicht.json'] = json.dumps(o).encode()


def zip_met(naam, data):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('switch/sphaira/leesmij.txt', b'x' * 3000)
        z.writestr(naam, data)
    return b.getvalue()


SPHAIRA = zip_met('switch/sphaira/sphaira.nro', bytes(i * i % 251 for i in range(1_500_000)))


def web(adres):
    """het spel in vijf standen, met een stad, een land en een uitbreiding die eigen pakketten zijn"""
    def regel(pad, data, **anders):
        return {'pad': pad, 'grootte': len(data), 'hash': hashlib.sha256(data).hexdigest(), **anders}

    for id_, soort, bestanden in (('dorp', 'stad', {'stad.json': b'{}', 'data/net.bin': b'net 1'}), ('land-nl', 'land', {'land.js': b'land'}),
                                  ('muts', 'uitbreiding', {'uitbreiding.js': b'muts'}), ('potje', 'spel', {'spellen/potje/spel.js': b'potje'})):
        L = [regel(p, d) for p, d in bestanden.items()]
        for p, d in bestanden.items():
            BESTANDEN[f'/pakweb/{id_}/{p}'] = d
        BESTANDEN[f'/pakweb/{id_}/pack.json'] = json.dumps({'formaat': 2, 'soort': soort, 'id': id_, 'versie': '1.0.0', 'bestanden': L}).encode()
        BESTANDEN[f'/pakweb/{id_}/switch/lijst.json'] = als_json({'formaat': 1, 'id': id_, 'versie': '1.0.0'})
    # een stad die ook zonder Brewser kan, met haar bestanden in eigen/
    eigen = {'inhoud.bin': b'inhoud', 'd0.bin': b'd' * 5000}
    for p, d in eigen.items():
        BESTANDEN[f'/pakweb/echt/eigen/{p}'] = d
    BESTANDEN['/pakweb/echt/eigen/pack.json'] = json.dumps({'formaat': 1, 'soort': 'stad', 'id': 'echt', 'naam': 'Echt', 'regio': 'Limburg, NL', 'versie': '1.2.0',
                                                           'bestanden': [regel(p, d) for p, d in eigen.items()]}).encode()
    BESTANDEN['/pakweb/echt/switch/lijst.json'] = als_json({'formaat': 1, 'id': 'echt', 'versie': '1.0.0', 'eigen': {'versie': '1.2.0', 'grootte': 5006}})
    pakketten = [{'soort': s, 'id': i, 'naam': i, 'regio': 'Utrecht, NL', 'pakket': f'{adres}/pakweb/{i}/'} for s, i in
                 (('stad', 'dorp'), ('stad', 'echt'), ('land', 'land-nl'), ('uitbreiding', 'muts'), ('spel', 'potje'))]
    pakketten.append({'soort': 'stad', 'id': 'weg', 'naam': 'Weggehaald', 'regio': 'Aanbod', 'pakket': f'{adres}/pakweb/weg/'})
    brewser = b'B' * 1_100_000

    def stand(map_, versie, main, los, server=None, extra=()):
        L = [regel('main.js', main, los='web-main.js'), *(regel(p, d) for p, d in los.items()), *extra]
        BESTANDEN[f'/{map_}/web-main.js'] = main
        for p, d in {**los, **(server or {})}.items():
            BESTANDEN[f'/{map_}/game/{p}'] = d
        lijst_ = json.dumps({'formaat': 1, 'id': 'webspel', 'versie': versie, 'bestanden': L}).encode()
        BESTANDEN[f'/{map_}/overzicht.json'] = json.dumps({'formaat': 1, 'steden': [], 'web': deel(map_, 'web-lijst.json', versie, lijst_),
                                                           'brewser': deel(map_, 'brewser.nro', '0.1.1.31', brewser), 'sphaira': deel(map_, 'sphaira.zip', '1.1.7', SPHAIRA)}).encode()
        BESTANDEN[f'/{map_}/aanbod.json'] = json.dumps({'formaat': 1, 'pakketten': pakketten}).encode()

    stand('web1', '1.0.0', b'een', {'tex/a.txt': b'aa', 'oud.txt': b'weg straks'})
    stand('web2', '2.0.0', b'twee', {'tex/a.txt': b'aa'}, {'tex/a.txt': b'xx'})
    stand('web3', '3.0.0', b'drie', {'tex/b.txt': b'bb', 'tex/c.txt': b'cc'}, {'tex/c.txt': b'xx'})
    stand('web4', '3.0.0', b'drie', {'tex/b.txt': b'bb', 'tex/c.txt': b'cc'}, {'tex/b.txt': b'xx'})
    stand('web5', '4.0.0', b'vier', {}, extra=[regel('../../../geheim', b'x')])

class Bron(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.0'

    def log_message(self, *a):
        pass

    def do_GET(self):
        p = self.path
        try:
            if p == '/pakket/omweg/switch/lijst.json':
                self.send_response(302)
                self.send_header('Location', '/pakket/dorp/switch/lijst.json')
                self.end_headers()
            else:
                data = b'x' * 2_000_000 if p == '/te-groot/overzicht.json' else BESTANDEN.get(p)
                self.send_response(200 if data is not None else 404)
                self.end_headers()
                self.wfile.write(data or b'')
        except (BrokenPipeError, ConnectionResetError):
            pass


def bouw(uit, *bestanden, vlaggen=()):
    cc = os.environ.get('CC', 'cc')
    subprocess.run([cc, '-std=gnu11', '-O2', '-g', '-Wall', '-Wextra', '-Wno-unused-const-variable', '-fsanitize=address,undefined',
                    '-I', os.path.join(HIER, 'nep'), *vlaggen, *bestanden, '-o', uit, '-lcurl', '-lz', '-lm', '-lpthread'], check=True)


def main():
    beelden = os.path.abspath(sys.argv[sys.argv.index('--beelden') + 1]) if '--beelden' in sys.argv else None
    los = [os.path.join(BRON, n + '.c') for n in ('steden', 'aanbod', 'extras', 'net', 'json', 'sha256', 'bestand', 'overzicht', 'starter', 'web', 'tegel', 'uitpak')]
    bij = [os.path.join(BRON, n + '.c') for n in ('bijwerken', 'keuze')]
    scherm = [os.path.join(BRON, n + '.c') for n in ('app', 'menu', 'menuteken', 'tekenen', 'letters')]
    with tempfile.TemporaryDirectory() as werk:
        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Bron)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        adres = f'http://127.0.0.1:{server.server_port}'
        zet_aanbod(adres)
        overzichten()
        web(adres)

        def draai(naam, bronnen, vlaggen, *args):
            uit = os.path.join(werk, naam)
            bouw(uit, os.path.join(HIER, naam + '.c'), *bronnen, vlaggen=vlaggen)
            return subprocess.run([uit, *args]).returncode

        def map_(naam):
            p = os.path.join(werk, naam)
            os.makedirs(p, exist_ok=True)
            return p

        m = map_('sd1')
        kapot = bytearray(SPHAIRA)
        kapot[len(kapot) // 2] ^= 255
        for naam, data in (('proef.zip', SPHAIRA), ('kapot.zip', kapot)):
            with open(os.path.join(m, naam), 'wb') as f:
                f.write(data)
        mis = draai('ophalen', los, ['-DNET_PROEF'], m, adres)
        mis |= draai('web', los, ['-DNET_PROEF'], map_('sd2'), adres)
        # de kaart valt stil als de stroom uitvalt: rename en remove lopen langs een teller
        mis |= draai('bijwerken', bij + los, ['-DNET_PROEF', '-DVERSIE="1.9.0"', '-Drename=proef_rename', '-Dremove=proef_remove'], map_('sd3'), adres)

        sd = map_('sd4')
        os.makedirs(os.path.join(sd, 'opencity'))
        with open(os.path.join(sd, 'opencity', 'bron.txt'), 'w', encoding='utf-8') as f:
            f.write(adres + '/web1/\n')
        uit = beelden or map_('beelden')
        os.makedirs(uit, exist_ok=True)
        mis |= draai('schermen', [os.path.join(HIER, 'nepgl.c'), *scherm, *bij, *los], ['-DNET_PROEF', '-DVERSIE="2.7.0"'], sd, os.path.join(SWITCH, 'romfs'), uit)
        # zoals op het toestel: dan mag alleen https
        mis |= draai('streng', los, [], adres, os.path.join(werk, 'streng.txt'))
        server.shutdown()
    sys.exit(mis)


main()
