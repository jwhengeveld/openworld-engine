"""Kunstwerken en beelden in de openbare ruimte uit Wikidata (CC0) -> data/kunst.json, als punten met een naam.
STAD=<id> python3 tools/bronnen/kunst_wikidata.py [--uit <bestand>]

{"punten": [[x, z, naam, soort, "Q…", maker, jaar], ...]}; x en z zijn spelmaten (z = zuid). Alleen wat buiten staat en
een plek heeft: beelden, sculpturen, gedenktekens, fonteinen en werken die als openbare kunst zijn ingevoerd.
Wat Wikidata mist zet je zelf in pijplijn.json: "kunstBij": [[x, z, naam, soort, maker, jaar], ...] (soort: beeld, buste, monument, fontein of sculptuur)."""
import json
import os
import re
import sys

from pyproj import Transformer

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from stad import WSEN, CX, CY, X0, X1, Y0, Y1, OUT, MAP   # noqa: E402
from bronnen.ophalen import haal, bewaar, stop, Bronfout   # noqa: E402

URL = 'https://query.wikidata.org/sparql'
# beeldhouwwerk, standbeeld, buste, gedenkteken, monument, oorlogsmonument, openbare kunst, fontein, installatie
SOORTEN = 'Q860861 Q179700 Q241045 Q5003624 Q4989906 Q575759 Q557141 Q483453 Q20437094'
VRAAG = '''SELECT ?w ?wLabel ?c ?soortLabel ?makerLabel ?jaar WHERE {
  SERVICE wikibase:box { ?w wdt:P625 ?c. bd:serviceParam wikibase:cornerWest "Point(%f %f)"^^geo:wktLiteral. bd:serviceParam wikibase:cornerEast "Point(%f %f)"^^geo:wktLiteral. }
  ?w wdt:P31 ?soort. VALUES ?wortel { %s } ?soort wdt:P279* ?wortel.
  OPTIONAL { ?w wdt:P170 ?maker. } OPTIONAL { ?w wdt:P571 ?datum. BIND(YEAR(?datum) AS ?jaar) }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "nl,mul,en". }
}'''


def eigen():
    pad = os.path.join(MAP, 'pijplijn.json')
    return json.load(open(pad, encoding='utf-8')).get('kunstBij', []) if os.path.exists(pad) else []


def maak():
    q = VRAAG % (*WSEN, ' '.join('wd:' + s for s in SOORTEN.split()))
    rijen = haal(URL, 'Wikidata', params={'query': q, 'format': 'json'}, keer=4, timeout=90).json()['results']['bindings']
    rd = Transformer.from_crs(4326, 28992, always_xy=True)
    punten = {}
    for r in rijen:
        w = lambda k: r.get(k, {}).get('value', '')
        qid = w('w').rsplit('/', 1)[-1]
        lon, lat = map(float, re.findall(r'-?\d+\.?\d*', w('c'))[:2])
        e, n = rd.transform(lon, lat)
        x, y = e - CX, n - CY
        naam = w('wLabel')
        if qid in punten or not (X0 < x < X1 and Y0 < y < Y1) or naam == qid or w('soortLabel') == 'sokkel':   # zonder naam of alleen een voetstuk: niets te tonen
            continue
        if re.search(r'poort|gebouw|kerk|molen|toren|brug', w('soortLabel')):   # geen beeld op een sokkel: het spel tekent er een steen voor
            continue
        maker = w('makerLabel')
        punten[qid] = [round(x, 1), round(-y, 1), naam, w('soortLabel'), qid, '' if maker.startswith(('Q', 'http')) else maker, int(w('jaar') or 0)]
    for i, (x, z, naam, soort, *rest) in enumerate(eigen()):
        punten[f'eigen{i}'] = [x, z, naam, soort, f'eigen{i}', *(rest + ['', 0][len(rest):])]
    return {'bron': 'Wikidata (CC0)', 'punten': sorted(punten.values(), key=lambda p: p[4])}


if __name__ == '__main__':
    uit = sys.argv[sys.argv.index('--uit') + 1] if '--uit' in sys.argv else os.path.join(OUT, 'kunst.json')
    try:
        d = maak()
    except Bronfout as e:
        stop(e)
    inhoud = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()
    bewaar(os.path.abspath(uit), inhoud)
    print(f'kunst: {len(d["punten"])} werken, {len(inhoud) / 1e3:.1f} kB -> {uit}')
