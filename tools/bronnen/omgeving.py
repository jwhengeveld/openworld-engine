"""Hoogtekaart-adapter op basis van AWS Terrarium RGB-tegels (openbare wereldwijde hoogtedata)."""
import math

TERRARIUM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'


def latlon_naar_tegel(lat, lon, z=12):
    """Slippy-map tegelcoördinaten (x, y) voor een gegeven (lat, lon) en zoomniveau."""
    n = 1 << z
    lat_r = math.radians(max(-85.0511, min(85.0511, lat)))
    x = int((lon + 180.0) / 360.0 * n)
    y = int((1.0 - math.asinh(math.tan(lat_r)) / math.pi) / 2.0 * n)
    return x, y


def terrarium_url(lat, lon, z=12):
    """Geef de publieke AWS Terrarium PNG-tegel-URL terug."""
    x, y = latlon_naar_tegel(lat, lon, z)
    return TERRARIUM_URL.format(z=z, x=x, y=y)


def decodeer_terrarium_rgb(r, g, b):
    """Zet een AWS Terrarium RGB-pixel om naar hoogte in meters boven zeeniveau."""
    return (r * 256.0 + g + b / 256.0) - 32768.0
