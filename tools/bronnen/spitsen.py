"""Spits- en torenherkenning voor kerken, stadhuizen en watertorens (naar alexbarakov/amsterdam-by-building, MIT)."""


def is_spits(hoogte, oppervlakte, tags=None):
    """Detecteer een slanke torenspits op basis van hoogte/oppervlakte-verhouding en optionele OSM/BAG-tags."""
    tags = tags or {}
    if tags.get('building') in ('church', 'cathedral', 'chapel', 'bell_tower', 'tower', 'water_tower'):
        return True
    if tags.get('man_made') in ('tower', 'water_tower', 'chimney', 'lighthouse'):
        return True
    if oppervlakte and oppervlakte > 0 and hoogte >= 18.0:
        ratio = hoogte / (oppervlakte ** 0.5)
        return ratio >= 2.2
    return False
