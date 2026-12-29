"""Begin van een nagelopen winkellijst: winkels en horeca uit OpenStreetMap (ODbL) op hun adres -> tools/winkels/<stad>.txt.
STAD=<id> python3 tools/bronnen/winkels_osm.py [--uit <bestand>]     (na de stap overture: die haalt de adressen op)

Een regel is: merk (of -) | naam | soort | straat nummer | breedte van de pui. Loop de lijst daarna na: is de zaak er nog, hoort ze in
een spel voor kinderen? Zet hem aan met "winkellijst" in pijplijn.json. Met "lijstStraal": 60 vervalt wat andere bronnen binnen
60 m van een zaak uit de lijst nog noemen; dat zijn vaak zaken die al weg zijn."""
import os
import re
import sys

import numpy as np
import pyarrow.parquet as pq
import shapely

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from stad import CX, CY, V, WSEN, DATA, STAD   # noqa: E402
from bronnen.ophalen import haal, bewaar, stop, Bronfout   # noqa: E402

SOORT = {'supermarket': ('super', 12), 'convenience': ('super', 7), 'greengrocer': ('super', 6.5), 'clothes': ('kleding', 7), 'shoes': ('schoenen', 7), 'fast_food': ('snack', 6), 'restaurant': ('eten', 7), 'cafe': ('koffie', 6.5), 'bar': ('kroeg', 6.5),
         'pub': ('kroeg', 7), 'ice_cream': ('ijs', 5.5), 'bakery': ('bakker', 6), 'butcher': ('slager', 6), 'cheese': ('kaas', 5.5), 'deli': ('kaas', 5.5), 'seafood': ('snack', 5.5), 'optician': ('optiek', 6), 'chemist': ('drogist', 8), 'health_food': ('drogist', 6),
         'perfumery': ('parfum', 6), 'beauty': ('schoonheid', 6), 'hairdresser': ('kapper', 5.5), 'bicycle': ('fietsen', 8), 'florist': ('bloemen', 6), 'garden_centre': ('bloemen', 14), 'kitchen': ('koken', 8), 'alcohol': ('slijter', 6), 'wine': ('slijter', 6),
         'second_hand': ('kringloop', 9), 'charity': ('kringloop', 8), 'car': ('auto', 12), 'car_repair': ('garage', 9), 'furniture': ('bed', 8), 'bed': ('bed', 8), 'interior_decoration': ('cadeau', 6.5), 'lighting': ('cadeau', 6), 'flooring': ('bouw', 8), 'window_blind': ('bouw', 7),
         'paint': ('bouw', 7), 'doityourself': ('bouw', 14), 'trade': ('bouw', 9), 'computer': ('elektro', 6), 'electronics': ('elektro', 9), 'jewelry': ('juwelier', 5.5), 'mobile_phone': ('telefoon', 5), 'variety_store': ('discount', 11), 'department_store': ('warenhuis', 12),
         'pet': ('dieren', 7), 'newsagent': ('kaarten', 6), 'books': ('boeken', 7), 'gift': ('cadeau', 6), 'chocolate': ('snoep', 5.5), 'confectionery': ('snoep', 5.5), 'toys': ('speelgoed', 7), 'party': ('cadeau', 6.5), 'travel_agency': ('reis', 6), 'tailor': ('naai', 5.5), 'sports': ('sport', 8)}
NIET = r'smart ?shop|coffee ?shop|vape|sex|erotic|casino|cannabis|tabak'


def kort(n):
    """hooguit 26 tekens op de gevel, afgekapt op een heel woord"""
    return n if len(n) <= 26 else n[:27].rsplit(' ', 1)[0].rstrip(' &-')


def main():
    w, z, o, n = WSEN
    vraag = f'[out:json][timeout:60];(nwr["shop"]({z},{w},{n},{o});nwr["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream)$"]({z},{w},{n},{o}););out center tags;'
    try:
        L = haal('https://overpass-api.de/api/interpreter', 'OpenStreetMap (Overpass)', params={'data': vraag}, keer=5, timeout=90).json()['elements']
    except Bronfout as e:
        stop(e)
    from pyproj import Transformer
    rd = Transformer.from_crs(4326, 28992, always_xy=True).transform
    A = pq.read_table(os.path.join(DATA, 'address.parquet'), columns=['street', 'number', 'geometry']).to_pylist()
    adres = [((a['street'] or '').lower(), re.sub(r'\D.*', '', str(a['number'] or ''))) for a in A]
    P = shapely.get_coordinates(shapely.from_wkb([a['geometry'] for a in A]))
    if abs(P[0, 0]) <= 180:
        P = np.stack(rd(P[:, 0], P[:, 1]), 1)
    weet, uit, over = set(adres), [], []
    merken = {r.split('|')[1].lower(): r.split('|')[0] for r in open(os.path.join(os.path.dirname(__file__), '..', 'winkels', 'merken.txt'), encoding='utf-8') if r[0] != '#' and r.count('|') > 2}
    for e in L:
        t, c = e['tags'], e.get('center', e)
        naam, soort = re.sub(r'[|\s]+', ' ', t.get('name', '')).strip(), SOORT.get(t.get('shop') or t.get('amenity'))
        if not naam or not soort or re.search(NIET, naam, re.I) or t.get('disused') == 'yes':
            over.append(naam or '(zonder naam)')
            continue
        x, y = rd(c['lon'], c['lat'])
        if not (V['x'] < x - CX < V['x'] + V['w'] and V['z'] < CY - y < V['z'] + V['h']):
            continue
        ad = (t.get('addr:street', '').lower(), re.sub(r'\D.*', '', t.get('addr:housenumber', '')))
        if ad not in weet:
            ad = adres[int(np.argmin(np.hypot(P[:, 0] - x, P[:, 1] - y)))]
        merk = next((i for m, i in merken.items() if re.match(re.escape(m) + r'\b', naam.lower())), '-')
        uit.append((ad[0], int(ad[1] or 0), f"{merk}|{'' if merk != '-' else kort(naam)}|{'' if merk != '-' else soort[0]}|{ad[0]} {ad[1]}|{soort[1]}"))
    regels = list(dict.fromkeys(r for *_, r in sorted(uit)))
    pad = sys.argv[sys.argv.index('--uit') + 1] if '--uit' in sys.argv else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'winkels', STAD + '.txt')
    kop = '# winkels en horeca, uit OpenStreetMap (ODbL), nog na te lopen: merk (of - ) | naam | soort | straat nummer | breedte van de pui\n'
    bewaar(os.path.abspath(pad), (kop + '\n'.join(regels) + '\n').encode())
    print(f'{len(regels)} zaken -> {pad}; overgeslagen: {", ".join(over)}')


if __name__ == '__main__':
    main()
