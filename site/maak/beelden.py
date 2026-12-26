#!/usr/bin/env python3
"""1) python3 site/maak/beelden.py stappen <map>   en laat de testbrowser elk stappen-<maat>.json uit die map draaien (STAP=<bestand> ./kijk.sh <werkkopie> "q=hoog&gl" <maat>)
2) python3 site/maak/beelden.py verwerk <map met de png's>   zet alles op maat in site/beeld/: twee breedtes webp, de lijntekening van de opening en het deelplaatje

Camerapunten en onderschriften staan in tools/beelden.json. Namen achter de map beperken het tot die beelden. Nodig: Python 3 met Pillow, numpy en scipy.
"""
import json, os, sys
from pathlib import Path

HIER = Path(__file__).resolve().parent
WORTEL = HIER.parent.parent
PLAN = json.loads((WORTEL / 'tools/beelden.json').read_text())
UIT = HIER.parent / 'beeld'
SCHAAL = 2  # de lijntekening wordt op dubbele maat gemeten, zodat de lijnen glad worden


def stappen(map_, kies):
    hulp = (HIER / 'meet.js').read_text()
    per = {}
    for b in PLAN['beelden']:
        if kies and b['naam'] not in kies: continue
        w, h = b['maat']; rij = per.setdefault(f'{w}x{h}', [])
        begin = f"(0, eval)({json.dumps(hulp)}); {PLAN['begin']} " if not rij else ''
        rij.append([f"site_{b['naam']}", f"(async () => {{ {begin}return await {b['stap']}; }})()", b.get('seconden', .4), b.get('rondes', 8)])
        if b.get('tekening') or b.get('diepte'):
            s = SCHAAL if b.get('tekening') else .5
            rij.append([f"site_{b['naam']}_meet", f'meet({int(w * s)}, {int(h * s)})', 0, 0])
            for soort in ('NZKL' if b.get('tekening') else 'Z'): rij.append([f"site_{b['naam']}_{soort}", f"toonMeet('{soort}')", 0, 1])
            rij.append([f"site_{b['naam']}_klaar", 'toonMeet()', 0, 0])
    for maat, rij in per.items():
        p = Path(map_) / f'stappen-{maat}.json'; p.write_text(json.dumps(rij)); print(p, len(rij), 'stappen, in het spel openen met', PLAN['zoek'])


# ---------------------------------------------------------------- de lijntekening
INKT, SNIJ, KERF, MERK = (15, 21, 24), (226, 58, 46), (27, 87, 240), (14, 124, 102)  # de kleuren van jwh.app


def tekening(map_, naam, maat):
    import numpy as np
    from PIL import Image
    from scipy import ndimage as nd
    haal = lambda k: np.asarray(Image.open(Path(map_) / f'site_{naam}_{k}.png').convert('RGB'))
    N = haal('N').astype(np.float32) / 127.5 - 1; Zr = haal('Z').astype(np.int64); K = haal('K').astype(np.float32) / 255; L = haal('L')
    z = ((Zr[..., 0] << 16) + (Zr[..., 1] << 8) + Zr[..., 2]).astype(np.float64) / 1000; lucht = z <= 0; z[lucht] = 1e9
    iz = 1 / z; H, W = z.shape; huis = L[..., 2] > 127; grond = L[..., 1] > 127
    lijn = np.zeros((H, W), bool); dik = np.zeros((H, W), bool)
    for as_ in (0, 1):
        a, b, c = (np.roll(iz, s, as_) for s in (1, 0, -1)); knik = np.abs(a + c - 2 * b) / np.maximum(b, 1e-7)
        na, nc = np.roll(N, 1, as_), np.roll(N, -1, as_); hoek = np.minimum((N * na).sum(-1), (N * nc).sum(-1))
        rand = huis != np.roll(huis, -1, as_)
        lijn |= huis & ((knik > .0035) | (hoek < .93)) | rand & ~lucht
        dik |= huis & (np.maximum(b / np.maximum(a, 1e-7), b / np.maximum(c, 1e-7)) > 1.10)
    lijn[:2] = lijn[-2:] = lijn[:, :2] = lijn[:, -2:] = False; dik[:2] = dik[-2:] = dik[:, :2] = dik[:, -2:] = False
    # losse spikkels weg: een lijn is minstens een paar punten lang
    def schoon(m, n):
        lab, k = nd.label(m, np.ones((3, 3))); return m & (np.bincount(lab.ravel(), minlength=k + 1)[lab] >= n)
    lijn = schoon(lijn, 14); dik = schoon(dik & lijn, 20)
    def grens(v):
        m = v > .5; r = np.zeros((H, W), bool)
        for as_ in (0, 1): r |= (m != np.roll(m, -1, as_)) & grond & np.roll(grond, -1, as_)
        r[:2] = r[-2:] = r[:, :2] = r[:, -2:] = False; return schoon(r, 18)
    ver = np.clip(1 - (np.where(lucht, 0, z) - 500) / 1900, .16, 1)  # verder weg wordt de lijn lichter
    vol = nd.uniform_filter((lijn | dik).astype(np.float32), 41); ver = ver * np.clip(1.2 - vol * 3.4, .28, 1)  # en waar veel lijnen dicht op elkaar staan ook
    lagen = []
    lagen.append((MERK, nd.binary_dilation(grens(K[..., 1])) * .5 * ver ** 1.5))
    lagen.append((KERF, nd.binary_dilation(grens(K[..., 0]), iterations=1) * .8 * ver))
    lagen.append((SNIJ, nd.binary_dilation(grens(K[..., 2]), iterations=1) * 1.0 * ver))
    # gevels in de schaduw krijgen een fijne arcering, zoals een lasersnijder die graveert
    j, i = np.mgrid[0:H, 0:W]; streep = ((i + j) % 9) < 1.2
    lagen.append((INKT, (huis & ~lucht & (N[..., 0] > .25) & (N[..., 1] < .7) & streep) * .34 * ver))
    lagen.append((INKT, nd.binary_dilation(lijn, np.ones((2, 2))) * .8 * ver))
    lagen.append((INKT, nd.binary_dilation(dik, iterations=1) * 1.0 * ver))
    kim = np.zeros((H, W), bool); kim[1:] = lucht[:-1] & ~lucht[1:]; lagen.append((INKT, nd.binary_dilation(kim, np.ones((2, 1))) * .45))
    uit = np.zeros((H, W, 4), np.float32)
    for kl, al in lagen:
        al = np.asarray(al, np.float32)[..., None]; a0 = uit[..., 3:]; a = al + a0 * (1 - al)
        uit[..., :3] = np.where(a > 0, (np.array(kl, np.float32) * al + uit[..., :3] * a0 * (1 - al)) / np.maximum(a, 1e-6), uit[..., :3]); uit[..., 3:] = a
    uit[..., :3] *= uit[..., 3:]; f = W // maat[0]; uit = uit.reshape(maat[1], f, maat[0], f, 4).mean((1, 3)); uit[..., :3] /= np.maximum(uit[..., 3:], 1e-6)
    uit[..., 3] = np.clip(uit[..., 3] * 1.25, 0, 1) * 255
    return Image.fromarray(np.clip(uit + .5, 0, 255).astype(np.uint8), 'RGBA')


def bewaar(im, naam, breed, q=82):
    from PIL import Image
    h = round(im.height * breed / im.width); k = im if breed == im.width else im.resize((breed, h), Image.LANCZOS)
    p = UIT / f'{naam}-{breed}.webp'; k.save(p, quality=q, method=6, **({'alpha_quality': 90} if im.mode == 'RGBA' else {})); print(p.name, k.size, p.stat().st_size // 1024, 'KB')


def deelplaatje(foto, lijn):
    """1200x630 voor wie de link deelt: links de kaart, rechts het spel, met het plaatsnaambord"""
    from PIL import Image, ImageDraw, ImageFont
    s, B, H = 2, 1200, 630; W2, H2 = B * s, H * s; h = round(foto.height * W2 / foto.width); y = -round((h - H2) * .62)
    film = Image.new('RGB', (W2, H2), (228, 233, 235)); d = ImageDraw.Draw(film)
    for x in range(0, W2, 64): d.line([(x, 0), (x, H2)], fill=(218, 224, 227) if x % 320 else (208, 215, 219), width=2)
    for q in range(0, H2, 64): d.line([(0, q), (W2, q)], fill=(218, 224, 227) if q % 320 else (208, 215, 219), width=2)
    li = lijn.resize((W2, h), Image.LANCZOS); film.paste(li, (0, y), li); snij = round(W2 * .46); film.paste(foto.resize((W2, h), Image.LANCZOS).crop((snij, -y, W2, H2 - y)), (snij, 0))
    d = ImageDraw.Draw(film); d.rectangle([snij - 3, 0, snij + 2, H2], fill=SNIJ); d.rectangle([snij - 26, H2 * .74 - 26, snij + 26, H2 * .74 + 26], fill=SNIJ)
    letter = ImageFont.truetype(str(WORTEL / 'game/vendor/overpass.woff2'), 200); letter.set_variation_by_axes([700]); b = d.textbbox((0, 0), 'Nieuwegein', font=letter); bw, bh = b[2] - b[0] + 150, 330; x0, y0 = 110, 120
    d.rounded_rectangle([x0, y0, x0 + bw, y0 + bh], 40, fill=(11, 63, 158)); d.rounded_rectangle([x0 + 20, y0 + 20, x0 + bw - 20, y0 + bh - 20], 26, outline=(255, 255, 255), width=11); cap = d.textbbox((0, 0), 'N', font=letter)
    d.text((x0 + 75 - b[0], y0 + bh / 2 - (cap[1] + cap[3]) / 2), 'Nieuwegein', font=letter, fill=(255, 255, 255))
    p = UIT / 'deel.jpg'; film.resize((B, H), Image.LANCZOS).save(p, quality=86, optimize=True, progressive=True); print(p.name, p.stat().st_size // 1024, 'KB')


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
        if b.get('tekening'):
            t = tekening(map_, n, b['maat'])
            for br in (1920, 960): bewaar(t, n + '-lijn', br, 80)
            deelplaatje(im, t)


if __name__ == '__main__':
    if len(sys.argv) < 3 or sys.argv[1] not in ('stappen', 'verwerk'): sys.exit(__doc__)
    {'stappen': stappen, 'verwerk': verwerk}[sys.argv[1]](sys.argv[2], sys.argv[3:])
