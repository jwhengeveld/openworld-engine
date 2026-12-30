"""Maakt van een foto kale punten (RGB565) voor het startscherm, zodat er op de Switch geen lezer voor JPEG of WebP nodig is.

  python3 switch/tools/foto.py [<beeld>] [<uit>]     standaard site/beeld/bovenaf-1920.webp naar switch/romfs/foto.565

Nodig: Pillow. De maat is die van FOTO_B en FOTO_H in source/tekenen.h.
"""
import os
import struct
import sys

from PIL import Image

HIER = os.path.dirname(os.path.abspath(__file__))
B, H = 960, 540

van = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HIER, '..', '..', 'site', 'beeld', 'bovenaf-1920.webp')
uit = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HIER, '..', 'romfs', 'foto.565')
im = Image.open(van).convert('RGB')
b = min(im.width, im.height * B // H)
h = b * H // B
x, y = (im.width - b) // 2, (im.height - h) // 2
p = im.crop((x, y, x + b, y + h)).resize((B, H), Image.LANCZOS).tobytes()
with open(uit, 'wb') as f:
    f.write(b''.join(struct.pack('<H', (p[i] >> 3) << 11 | (p[i + 1] >> 2) << 5 | p[i + 2] >> 3) for i in range(0, len(p), 3)))
print(f'{uit}: {B} bij {H}')
