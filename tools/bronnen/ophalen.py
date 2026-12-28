"""Gegevens ophalen bij open diensten: opnieuw proberen bij een storing, en een begrijpelijke melding als een bron niet antwoordt.
Een bestand komt pas op zijn plek als het helemaal binnen is, dus een afgebroken ronde kun je gewoon opnieuw starten."""
import os
import sys
import time
import requests

KOP = {'User-Agent': 'OpenworldEngine/2 (stadspijplijn)'}
SESSIE = requests.Session()
SESSIE.headers.update(KOP)
SESSIE.mount('https://', requests.adapters.HTTPAdapter(pool_connections=16, pool_maxsize=16))


class Bronfout(Exception):
    """Een dienst gaf ook na een paar keer geen bruikbaar antwoord."""


def haal(url, bron, params=None, soort='', keer=6, timeout=60):
    """Het antwoord van de dienst; soort = waar het content-type mee moet beginnen (bijvoorbeeld 'image')."""
    waarom = ''
    for k in range(keer):
        try:
            r = SESSIE.get(url, params=params, timeout=timeout)
            t = r.headers.get('content-type', '')
            if r.ok and t.startswith(soort):
                return r
            waarom = f'antwoord {r.status_code} ({t or "zonder soort"}): {" ".join(r.text[:240].split())}'
            if r.status_code in (400, 401, 403, 404, 410):
                break   # nog een keer vragen helpt dan niet
        except requests.RequestException as e:
            waarom = f'{type(e).__name__}: geen verbinding of te traag'
        if k < keer - 1:
            time.sleep(1.6 ** k)
    raise Bronfout(f'{bron} geeft geen bruikbaar antwoord.\n  adres: {url.split("?")[0]}\n  reden: {waarom}\n  Wat al binnen is blijft staan: probeer het later nog eens met hetzelfde commando.')


def bewaar(pad, inhoud):
    """Schrijf bytes eerst naast het doel en zet het bestand dan in een keer op zijn plek."""
    os.makedirs(os.path.dirname(pad), exist_ok=True)
    with open(pad + '.deel', 'wb') as f:
        f.write(inhoud)
    os.replace(pad + '.deel', pad)


def stop(e):
    """Nette stop zonder een lap Python-regels."""
    sys.exit(f'\nGESTOPT: {e}')
