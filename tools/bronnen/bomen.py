"""Bomenadapter: ondersteunt Nederlandse gemeentelijke bomenkaarten (GeoJSON/CSV) of OSM natural=tree."""
import json


def laad_bomen_geojson(pad, cx=0.0, cy=0.0):
    """Lees een GeoJSON met boompunten en geef [(x, z, hoogte, straal, soort), ...] terug."""
    with open(pad, encoding='utf-8') as f:
        data = json.load(f)
    uit = []
    for feat in data.get('features', []):
        g = feat.get('geometry') or {}
        if g.get('type') != 'Point':
            continue
        x, y = g['coordinates'][:2]
        p = feat.get('properties') or {}
        h = float(p.get('hoogte') or p.get('BOOMHOOGTE') or p.get('height') or 9.0)
        r = float(p.get('kroonradius') or p.get('radius') or max(2.2, h * 0.34))
        soort = str(p.get('soort') or p.get('BOOMSOORT') or p.get('species') or 'loof')
        uit.append((round(x - cx, 2), round(-(y - cy), 2), round(h, 2), round(r, 2), soort))
    return uit
