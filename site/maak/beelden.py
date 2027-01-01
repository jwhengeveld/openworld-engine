#!/usr/bin/env python3
"""1) python3 site/maak/beelden.py stappen <map>   en laat een testbrowser elk stappen-<maat>.json uit die map draaien (op kwaliteit hoog, in de maat uit de bestandsnaam)
2) python3 site/maak/beelden.py verwerk <map met de png's>   zet alles op maat in site/beeld/: twee breedtes webp, en van de opening ook het deelplaatje

Camerapunten en onderschriften staan in tools/beelden.json. Namen achter de map beperken het tot die beelden. Nodig: Python 3 met Pillow.
"""
import json, os, sys
from pathlib import Path

HIER = Path(__file__).resolve().parent
WORTEL = HIER.parent.parent
PLAN = json.loads((WORTEL / 'tools/beelden.json').read_text())
UIT = HIER.parent / 'beeld'


def stappen(map_, kies):
    hulp = (HIER / 'meet.js').read_text()
    per = {}
    for b in PLAN['beelden']:
        if kies and b['naam'] not in kies: continue
        w, h = b['maat']; rij = per.setdefault(f'{w}x{h}', [])
        begin = f"(0, eval)({json.dumps(hulp)}); {PLAN['begin']} " if not rij else ''
        rij.append([f"site_{b['naam']}", f"(async () => {{ {begin}return await {b['stap']}; }})()", b.get('seconden', .4), b.get('rondes', 8)])
        if b.get('diepte'):
            s = .5
            rij.append([f"site_{b['naam']}_meet", f'meet({int(w * s)}, {int(h * s)})', 0, 0])
            rij.append([f"site_{b['naam']}_Z", "toonMeet('Z')", 0, 1])
            rij.append([f"site_{b['naam']}_klaar", 'toonMeet()', 0, 0])
    for maat, rij in per.items():
        p = Path(map_) / f'stappen-{maat}.json'; p.write_text(json.dumps(rij)); print(p, len(rij), 'stappen, in het spel openen met', PLAN['zoek'])


def bewaar(im, naam, breed, q=82):
    from PIL import Image
    h = round(im.height * breed / im.width); k = im if breed == im.width else im.resize((breed, h), Image.LANCZOS)
    p = UIT / f'{naam}-{breed}.webp'; k.save(p, quality=q, method=6); print(p.name, k.size, p.stat().st_size // 1024, 'KB')


def deelplaatje(foto, naam='Nieuwegein', uit='deel.jpg'):
    """1200x630 voor wie de link deelt: het spel vanuit de lucht, met het plaatsnaambord"""
    from PIL import Image, ImageDraw, ImageFont
    s, B, H = 2, 1200, 630; W2, H2 = B * s, H * s; h = round(foto.height * W2 / foto.width); y = -round((h - H2) * .62)
    film = foto.resize((W2, h), Image.LANCZOS).crop((0, -y, W2, H2 - y)); d = ImageDraw.Draw(film)
    letter = ImageFont.truetype(str(WORTEL / 'game/vendor/overpass.woff2'), 200); letter.set_variation_by_axes([700]); b = d.textbbox((0, 0), naam, font=letter); bw, bh = b[2] - b[0] + 150, 330; x0, y0 = 110, 120
    d.rounded_rectangle([x0, y0, x0 + bw, y0 + bh], 40, fill=(11, 63, 158)); d.rounded_rectangle([x0 + 20, y0 + 20, x0 + bw - 20, y0 + bh - 20], 26, outline=(255, 255, 255), width=11); cap = d.textbbox((0, 0), 'N', font=letter)
    d.text((x0 + 75 - b[0], y0 + bh / 2 - (cap[1] + cap[3]) / 2), naam, font=letter, fill=(255, 255, 255))
    p = UIT / uit; film.resize((B, H), Image.LANCZOS).save(p, quality=86, optimize=True, progressive=True); print(p.name, p.stat().st_size // 1024, 'KB')


def verwerk(map_, kies):
    from PIL import Image
    UIT.mkdir(exist_ok=True)
    for b in PLAN['beelden']:
        n = b['naam']; p = Path(map_) / f'site_{n}.png'
        if kies and n not in kies: continue
        if not p.exists(): print('ontbreekt:', p); continue
        im = Image.open(p).convert('RGB')
        if im.size != tuple(b['maat']): print('let op:', p.name, 'is', im.size, 'in plaats van', b['maat']); im = im.resize(b['maat'], Image.LANCZOS)
        for br in [1920, 960] + ([240] if 'nl' in b else []): bewaar(im, n, br, b.get('q', 82))
        if n == 'opening': deelplaatje(im)
    # andere steden: beelden met een vaste stand, zelf gemaakt en als <naam>.png in de map gezet
    for stad, titel, uit_deel in (('ijsselstein', 'IJsselstein', 'deel-ijsselstein.jpg'), ('woudenberg', 'Woudenberg', 'deel-woudenberg.jpg')):
        for b in PLAN.get(stad, ()):
            n = b['naam']; p = Path(map_) / f'{n}.png'
            if (kies and n not in kies) or not p.exists(): continue
            im = Image.open(p).convert('RGB')
            for br in [1920, 960, 240]: bewaar(im, n, br)
            if n.endswith('-opening'): deelplaatje(im, titel, uit_deel)


if __name__ == '__main__':
    if len(sys.argv) < 3 or sys.argv[1] not in ('stappen', 'verwerk'): sys.exit(__doc__)
    {'stappen': stappen, 'verwerk': verwerk}[sys.argv[1]](sys.argv[2], sys.argv[3:])
