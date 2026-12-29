"""Welke auto's er in Nederland rijden, uit de open data van de RDW (CC0) -> data/automix.json.
STAD=<id> python3 tools/bronnen/automix_rdw.py [--uit <bestand>]

De RDW publiceert geen woonplaats bij een voertuig, dus dit is het landelijke beeld; het geldt voor elke Nederlandse stad.
Geteld worden verzekerde voertuigen. Het bestand:
  "kleuren": [[r, g, b, aandeel], ...]   lak van personenauto's, als lineaire kleur zoals in engine/bouw/geo.js
  "soorten": {"hatch", "estate", "suv", "van": aandeel}   samen 1; dezelfde soorten als in engine/leven/wagenlijst.js
  "merken": {"VOLKSWAGEN": aandeel, ...}   de twintig grootste, en "voertuigen": aantallen per voertuigsoort"""
import datetime
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from stad import OUT   # noqa: E402
from bronnen.ophalen import haal, bewaar, stop, Bronfout   # noqa: E402

URL = 'https://opendata.rdw.nl/resource/m9d7-ebf2.json'
PERSOON = "voertuigsoort='Personenauto' AND wam_verzekerd='Ja'"
BESTEL = "voertuigsoort='Bedrijfsauto' AND wam_verzekerd='Ja' AND toegestane_maximum_massa_voertuig<=3500"
# de kleurnamen van de RDW; zilver staat er als grijs, vandaar twee tinten
TINT = {'GRIJS': [(.62, .63, .64), (.27, .28, .30), (.10, .105, .115)], 'ZWART': [(.028, .03, .034)], 'WIT': [(.72, .72, .70)],
        'BLAUW': [(.03, .07, .20), (.035, .10, .26), (.10, .22, .33)], 'ROOD': [(.34, .02, .02), (.09, .02, .025)], 'GROEN': [(.05, .11, .09)],
        'BRUIN': [(.09, .05, .03)], 'GEEL': [(.75, .50, .03)], 'ORANJE': [(.65, .18, .02)], 'BEIGE': [(.32, .28, .22)], 'PAARS': [(.08, .03, .12)],
        'CREME': [(.62, .58, .45)], 'ROSE': [(.60, .20, .30)]}
# de RDW kent geen SUV: die staan als MPV of stationwagen ingeschreven
SOORT = {'hatchback': 'hatch', 'stationwagen': 'estate', 'sedan': 'estate', 'coupe': 'estate', 'cabriolet': 'hatch', 'MPV': 'suv', 'terreinvoertuig': 'suv'}


def tel(veld, waar, limiet=50):
    r = haal(URL, 'De voertuigregistratie van de RDW', params={'$select': f'{veld},count(*) as n', '$where': waar, '$group': veld, '$order': 'n DESC', '$limit': limiet}, keer=4, timeout=300)
    return {x.get(veld, ''): int(x['n']) for x in r.json()}


def maak():
    kleur = tel('eerste_kleur', PERSOON)
    bouw = tel('inrichting', PERSOON)
    merk = tel('merk', PERSOON, 20)
    soort = tel('voertuigsoort', "wam_verzekerd='Ja'")
    bestel = tel('voertuigsoort', BESTEL)['Bedrijfsauto']
    bekend = sum(n for k, n in kleur.items() if k in TINT)
    kleuren = [[*t, round(n / bekend / len(TINT[k]), 4)] for k, n in kleur.items() if k in TINT for t in TINT[k]]
    s = dict.fromkeys(('hatch', 'estate', 'suv', 'van'), 0)
    for k, n in bouw.items():
        if k in SOORT:
            s[SOORT[k]] += n
    s['van'] = bestel
    som = sum(s.values())
    pers = soort['Personenauto']
    return {'bron': 'RDW Open Data: Gekentekende voertuigen (CC0)', 'datum': datetime.date.today().isoformat(), 'gebied': 'Nederland',
            'kleuren': kleuren, 'soorten': {k: round(n / som, 3) for k, n in s.items()},
            'merken': {k: round(n / pers, 3) for k, n in merk.items()}, 'voertuigen': soort}


if __name__ == '__main__':
    uit = sys.argv[sys.argv.index('--uit') + 1] if '--uit' in sys.argv else os.path.join(OUT, 'automix.json')
    try:
        d = maak()
    except Bronfout as e:
        stop(e)
    inhoud = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()
    bewaar(os.path.abspath(uit), inhoud)
    print(f'automix: {d["voertuigen"]["Personenauto"]} verzekerde personenauto\'s, soorten {d["soorten"]}, {len(inhoud) / 1e3:.1f} kB -> {uit}')
