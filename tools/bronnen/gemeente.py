"""Nederlandse gemeentegrenzen via PDOK Bestuurlijke Gebieden (WFS) + rijksdriehoek-omzetting."""
import json
import urllib.parse
import urllib.request

PDOK_BG = 'https://service.pdok.nl/kadaster/bestuurlijkegebieden/wfs/v1_0'


def haal_gemeentegrens(naam, timeout=20):
    """Zoek een Nederlandse gemeente op naam en geef GeoJSON-feature terug (of None bij fout)."""
    cql = f"naam='{naam}'"
    params = urllib.parse.urlencode({
        'service': 'WFS',
        'version': '2.0.0',
        'request': 'GetFeature',
        'typeName': 'bestuurlijkegebieden:Gemeentegebied',
        'outputFormat': 'application/json',
        'srsName': 'EPSG:28992',
        'CQL_FILTER': cql,
    })
    url = f'{PDOK_BG}?{params}'
    req = urllib.request.Request(url, headers={'User-Agent': 'OpenworldEngine/2.0'})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = json.loads(r.read().decode('utf-8'))
            feats = data.get('features') or []
            return feats[0] if feats else None
    except Exception as e:
        print(f'[gemeente] Kon {naam} niet ophalen via PDOK: {e}')
        return None


def schrijf_grens_json(feature, cx, cy, out_path):
    """Zet de buitenring van de gemeentepolygoon om naar lokale meters t.o.v. (cx, cy)."""
    geom = feature['geometry']
    gtype = geom['type']
    if gtype == 'Polygon':
        ring = geom['coordinates'][0]
    elif gtype == 'MultiPolygon':
        ring = max((p[0] for p in geom['coordinates']), key=len)
    else:
        raise ValueError(f'Onbekend geometrietype: {gtype}')
    local = [[round(p[0] - cx, 1), round(p[1] - cy, 1)] for p in ring]
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(local, f, separators=(',', ':'))
    return local
