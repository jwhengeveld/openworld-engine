"""Bouwt en draait de proeven van de Switch-versie op een gewone computer (Mac of Linux, met cc en libcurl).

  python3 switch/test/proef.py                    alles
  python3 switch/test/proef.py --beelden <map>    bewaart ook de schermen als PPM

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
            elif p in ('/afgebroken', '/traag', '/menu/traag.bin'):
                self.send_response(200)
                self.send_header('Content-Length', str(len(GOED)))
                self.end_headers()
                for i in range(0, len(GOED) // 2 if p == '/afgebroken' else len(GOED), 2000):
                    self.wfile.write(GOED[i:i + 2000])
                    time.sleep(0.05 if p != '/afgebroken' else 0)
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


def main():
    beelden = sys.argv[sys.argv.index('--beelden') + 1] if '--beelden' in sys.argv else None
    los = [os.path.join(BRON, n + '.c') for n in ('steden', 'net', 'json', 'sha256', 'wereld')]
    spel = [os.path.join(BRON, n + '.c') for n in ('app', 'menu', 'spel', 'tekenen', 'letters')]
    with tempfile.TemporaryDirectory() as werk:
        BESTANDEN['/cities.json'] = lijst()
        BESTANDEN['/menu/cities.json'] = json.dumps({'formaat': 1, 'steden': [
            {**json.loads(lees(os.path.join(CITIES, 'nieuwegein', 'stad.json'))), 'pad': 'nieuwegein.bin'},
            {**stad('ijsselstein', GOED, 'IJsselstein', versie='1.2.0', regio='Utrecht, NL'), 'pad': 'traag.bin'}]}).encode()

        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Bron)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        adres = f'http://127.0.0.1:{server.server_port}'

        # in de map van het programma zitten Nieuwegein en de proefstad; IJsselstein moet van de bron komen
        for n in ('nieuwegein', 'kaal'):
            shutil.copytree(os.path.join(CITIES, n), os.path.join(werk, 'rom', 'cities', n))
        proef = os.path.join(werk, 'ophalen')
        bouw(proef, os.path.join(HIER, 'ophalen.c'), *los, vlaggen=['-DNET_PROEF'])
        uit = subprocess.run([proef, werk, adres]).returncode

        sd = os.path.join(werk, 'sd2')
        os.makedirs(sd)
        with open(os.path.join(sd, 'bron.txt'), 'w', encoding='utf-8') as f:
            f.write(adres + '/menu/\n')
        schermen = os.path.join(werk, 'schermen')
        bouw(schermen, os.path.join(HIER, 'schermen.c'), os.path.join(HIER, 'nepgl.c'), *spel, *los, vlaggen=['-DNET_PROEF'])
        map_ = beelden or os.path.join(werk, 'beelden')
        os.makedirs(map_, exist_ok=True)
        uit |= subprocess.run([schermen, sd, os.path.join(werk, 'rom'), map_]).returncode

        # zoals op het toestel: dan mag alleen https
        streng = os.path.join(werk, 'streng')
        bouw(streng, os.path.join(HIER, 'streng.c'), *los)
        uit |= subprocess.run([streng, adres, os.path.join(werk, 'streng.txt')]).returncode
        server.shutdown()
    sys.exit(uit)


main()
