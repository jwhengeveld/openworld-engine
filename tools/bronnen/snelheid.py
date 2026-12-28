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
