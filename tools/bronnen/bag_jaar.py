"""Bouwjaar- en pandgevelkleur-paletten (bewerkt naar alexbarakov/amsterdam-by-building, MIT)."""

# Nederlandse gevel- en dakkleuren per bouwperiode (sRGB 0..1)
PERIODES = [
    (1650, 'oud', (.54, .34, .26), (.22, .22, .24)),
    (1850, 'gracht', (.42, .27, .20), (.20, .21, .23)),
    (1920, 'vooroorlog', (.56, .31, .22), (.32, .20, .16)),
    (1945, 'jaren30', (.60, .33, .21), (.44, .23, .16)),
    (1970, 'wederopbouw', (.64, .60, .54), (.28, .28, .30)),
    (1995, 'modern', (.62, .52, .44), (.26, .27, .29)),
    (2015, 'hedendaags', (.68, .66, .63), (.24, .25, .28)),
    (9999, 'nieuw', (.74, .72, .68), (.22, .24, .27)),
]


PLACEHOLDER_JAREN = {1005, 1905}


def schoon_bouwjaar(jaar):
    """Filter bekende BAG-plaatsaanduidingen (1005, 1905) en ongeldige bouwjaren (<1200 of >2035)."""
    try:
        j = int(jaar)
    except (TypeError, ValueError):
        return None
    if j in PLACEHOLDER_JAREN or j < 1200 or j > 2035:
        return None
    return j


def bouwjaar_stijl(jaar):
    """Geef (stijlnaam, gevel_rgb, dak_rgb) op basis van het BAG-bouwjaar."""
    j = schoon_bouwjaar(jaar)
    if j is None:
        return 'modern', (.62, .52, .44), (.26, .27, .29)
    for grens, naam, gevel, dak in PERIODES:
        if j <= grens:
            return naam, gevel, dak
    return 'nieuw', (.74, .72, .68), (.22, .24, .27)
