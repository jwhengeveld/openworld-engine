"""Wereldwijde OpenStreetMap Overpass-adapter (bewerkt naar perezjoan/opengeoworld, MIT).
Haalt basisgegevens (wegen, gebouwen, water, bomen) op buiten Nederland waar geen 3D BAG/BGT bestaat.
"""
import json
import urllib.parse
import urllib.request

OVERPASS_URL = 'https://overpass-api.de/api/interpreter'


def overpass_query(south, west, north, east, include_buildings=True, timeout=45):
    """Bouw een compacte Overpass QL-query voor het venster."""
    parts = [
        f'way["highway"]({south},{west},{north},{east});',
        f'way["natural"="water"]({south},{west},{north},{east});',
        f'node["natural"="tree"]({south},{west},{north},{east});',
    ]
    if include_buildings:
        parts.append(f'way["building"]({south},{west},{north},{east});')
    body = f'[out:json][timeout:{timeout}];(' + ''.join(parts) + ');out body;>;out skel qt;'
    return body


def haal_osm(south, west, north, east, include_buildings=True, timeout=45):
    """Voer Overpass-query uit en geef het JSON-resultaat terug (of None bij netwerkfout)."""
    data = urllib.parse.urlencode({'data': overpass_query(south, west, north, east, include_buildings, timeout)}).encode('utf-8')
    req = urllib.request.Request(OVERPASS_URL, data=data, headers={'User-Agent': 'OpenCityEngine/2.0'})
    try:
        with urllib.request.urlopen(req, timeout=timeout + 10) as r:
            return json.loads(r.read().decode('utf-8'))
    except Exception as e:
        print(f'[osm] Overpass-fout: {e}')
        return None
