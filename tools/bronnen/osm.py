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
    req = urllib.request.Request(OVERPASS_URL, data=data, headers={'User-Agent': 'OpenworldEngine/2.0'})
    try:
        with urllib.request.urlopen(req, timeout=timeout + 10) as r:
            return json.loads(r.read().decode('utf-8'))
    except Exception as e:
        print(f'[osm] Overpass-fout: {e}')
        return None


WEG_BREEDTE = {
    'motorway': 14.0,
    'trunk': 11.0,
    'primary': 9.0,
    'secondary': 7.5,
    'tertiary': 6.5,
    'residential': 5.5,
    'unclassified': 5.5,
    'living_street': 4.5,
    'service': 3.5,
    'cycleway': 2.5,
    'footway': 1.8,
    'pedestrian': 4.0,
    'path': 1.5,
}


def osm_wegvlakken(osm_json, lat0, lon0):
    """Zet OSM-wegmiddenlijnen om naar eenvoudige buffered polygoonvlakken (x = oost, z = -noord)."""
    import math
    if not osm_json or 'elements' not in osm_json:
        return []
    m_lat = 111320.0
    m_lon = 111320.0 * math.cos(math.radians(lat0))
    nodes = {}
    for el in osm_json['elements']:
        if el.get('type') == 'node' and 'lat' in el and 'lon' in el:
            nodes[el['id']] = ((el['lon'] - lon0) * m_lon, -(el['lat'] - lat0) * m_lat)
    vlakken = []
    for el in osm_json['elements']:
        if el.get('type') != 'way':
            continue
        tags = el.get('tags') or {}
        hw = tags.get('highway')
        if not hw:
            continue
        try:
            parts = str(tags.get('width', '')).split()
            breed = float(parts[0]) if parts else WEG_BREEDTE.get(hw, 5.0)
        except (ValueError, IndexError):
            breed = WEG_BREEDTE.get(hw, 5.0)
        half = max(0.75, breed * 0.5)
        pts = [nodes[nid] for nid in el.get('nodes', []) if nid in nodes]
        if len(pts) < 2:
            continue
        links, rechts = [], []
        for i, (x, z) in enumerate(pts):
            x0, z0 = pts[max(0, i - 1)]
            x1, z1 = pts[min(len(pts) - 1, i + 1)]
            dx, dz = x1 - x0, z1 - z0
            ln = math.hypot(dx, dz) or 1.0
            nx, nz = -dz / ln * half, dx / ln * half
            links.append((round(x + nx, 2), round(z + nz, 2)))
            rechts.append((round(x - nx, 2), round(z - nz, 2)))
        vlakken.append({
            'id': el.get('id'),
            'highway': hw,
            'breedte': breed,
            'polygoon': links + list(reversed(rechts)),
        })
    return vlakken
