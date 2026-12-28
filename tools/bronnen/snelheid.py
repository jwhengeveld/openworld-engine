"""Snelheidslimiet-normalisatie per wegklasse (voor Router & verkeer AI)."""

STANDAARD_VMAX = {
    0: 27.8,  # 100 km/u hoofdweg / snelweg
    1: 19.4,  # 70 km/u gebiedsontsluiting
    2: 13.9,  # 50 km/u binnen bebouwde kom
    3: 8.3,   # 30 km/u woonstraat
    4: 4.2,   # 15 km/u woonerf
    5: 6.9,   # 25 km/u fietspad
    6: 1.4,   # 5 km/u voetpad
}


def parse_vmax(maxspeed, wegklasse=2):
    """Zet OSM maxspeed-string (bijv. '50', '30 mph', 'NL:urban') om naar m/s."""
    if not maxspeed:
        return STANDAARD_VMAX.get(wegklasse, 13.9)
    s = str(maxspeed).strip().lower()
    if s in ('nl:urban', 'de:urban'):
        return 13.9
    if s in ('nl:rural', 'de:rural'):
        return 22.2
    if s in ('nl:living_street', 'living_street'):
        return 4.2
    parts = s.split()
    try:
        val = float(parts[0])
        if len(parts) > 1 and 'mph' in parts[1]:
            return round(val * 0.44704, 2)
        return round(val / 3.6, 2)
    except ValueError:
        return STANDAARD_VMAX.get(wegklasse, 13.9)


def laad_wkd_snelheden(pad):
    """Laad een Rijkswaterstaat WKD-snelheden JSON/GeoJSON naar {wegvak_id: vmax_ms}."""
    import json
    from pathlib import Path
    p = Path(pad)
    if not p.exists():
        return {}
    try:
        data = json.loads(p.read_text(encoding='utf-8'))
    except Exception:
        return {}
    out = {}
    for feat in data.get('features', []):
        props = feat.get('properties') or {}
        wid = props.get('wvk_id') or props.get('id')
        kmh = props.get('max_snelheid') or props.get('vmax')
        if wid is not None and kmh:
            try:
                out[str(wid)] = round(float(kmh) / 3.6, 2)
            except (TypeError, ValueError):
                pass
    return out


def parse_afslagverboden(osm_json):
    """Haal OSM turn-restriction relaties (from, via, to, type) uit een Overpass JSON-object."""
    if not osm_json or 'elements' not in osm_json:
        return []
    out = []
    for el in osm_json['elements']:
        if el.get('type') != 'relation':
            continue
        tags = el.get('tags') or {}
        if tags.get('type') != 'restriction':
            continue
        restr = tags.get('restriction') or tags.get('restriction:motorcar')
        if not restr:
            continue
        rec = {'id': el.get('id'), 'type': restr, 'from': None, 'via': None, 'to': None}
        for m in el.get('members', []):
            role = m.get('role')
            if role in ('from', 'via', 'to'):
                rec[role] = (m.get('type'), m.get('ref'))
        if rec['from'] and rec['via'] and rec['to']:
            out.append(rec)
    return out
