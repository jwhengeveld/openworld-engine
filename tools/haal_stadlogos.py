#!/usr/bin/env python3
"""Haal echte logo's op van winkels, scholen, kerken en openbare gebouwen voor één stad
en bouw data/stadlogos.webp + data/stadlogos.bin (gebruikt door logo.js en kamer/shader.js).

Gebruik:
    python3 tools/haal_stadlogos.py woudenberg

- Slaat tijdelijke downloads op in /Volumes/JWH/tijdelijk/nieuwegein/logos-<stad>/ (nooit in git).
- Schrijft game/steden/<stad>/data/stadlogos.webp en stadlogos.bin.
- Maakt /Volumes/JWH/tijdelijk/nieuwegein/logos-<stad>/overzicht.jpg om alle logo's na te kijken.
"""
import gzip
import hashlib
import io
import json
import math
import os
import pathlib
import re
import subprocess
import sys
import urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed

import numpy as np
import requests
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = "OpenworldEngineLogoFetcher/1.0 (+https://github.com/jwhengeveld/openworld-engine)"
TIMEOUT = 10
ATLAS_MAX = 2048

# Bekende directe officiële websites of Wikimedia-titels voor Nederlandse winkelketens / lokale iconen
BEKEND = {
    "profile": ("https://www.profile.nl", "Profile_tyrecenter_logo"),
    "e:Hoogvliet": ("https://www.hoogvliet.com", None),
    "e:Hubo XL bouwmarkt": ("https://www.hubo.nl", "Hubo logo"),
    "e:Welkoop": ("https://www.welkoop.nl", "Welkoop logo"),
    "e:Dorcas": ("https://www.dorcas.nl", "Dorcas logo"),
    "e:AMI Kappers": ("https://www.amikappers.nl", None),
    "e:Jola mode": ("https://www.jolamode.nl", None),
    "e:Colors At Home": ("https://www.colorsathome.nl", None),
    "e:Bike Totaal Gerdo Hardeman": ("https://www.biketotaal.nl", None),
    "e:Wereldwinkel Woudenberg": ("https://www.wereldwinkels.nl", "Wereldwinkel logo"),
    "e:Het Oude Strandhuis": ("https://www.hetoudestrandhuis.nl", None),
    "e:Hotel Restaurant Schimmel": ("https://www.schimmelwoudenberg.nl", None),
    "e:Pannenkoekenhuis Bergzicht": ("https://www.bergzichtwoudenberg.nl", None),
    "e:Ribhouse Texas": ("https://www.ribhousetexas.nl", None),
    "e:De Kaasknabbel": ("https://www.dekaasknabbel.nl", None),
    "e:Bakkerij Wim Aalbertsen": ("https://www.bakkerijwimaalbertsen.nl", None),
    "e:Auto Versteeg Buurman": ("https://www.versteegbuurman.nl", None),
    "e:Autobedrijf Te Grotenhuis": ("https://www.tegrotenhuis.nl", None),
    "e:Autohuis de Poort": ("https://www.autohuisdepoort.nl", None),
    "e:Hoor en Zie": ("https://www.hoorenzie.nl", None),
    "e:LAVIE womanswear": ("https://www.laviewomanswear.nl", None),
    "e:Living24": ("https://www.living24.nl", None),
    "e:Meesterknecht fietsen": ("https://www.meesterknecht.nl", None),
    "e:Dalhuijsen Slapen en Wonen": ("https://www.dalhuijsen.nl", None),
}

# Geverifieerde fallback-kleuren per winkelsoort
SOORT_KLEUR = {
    "super": ("#0e4f7a", "#ffffff"),
    "bakker": ("#5c3a21", "#fef3c7"),
    "slager": ("#7f1d1d", "#fef2f2"),
    "kaas": ("#a16207", "#fef9c3"),
    "bloemen": ("#14532d", "#ecfdf5"),
    "kleding": ("#18181b", "#fafafa"),
    "kapper": ("#27272a", "#e4e4e7"),
    "optiek": ("#1e3a8a", "#eff6ff"),
    "eten": ("#451a03", "#ffedd5"),
    "cafe": ("#292524", "#f5f5f4"),
    "koffie": ("#3b2517", "#fef3c7"),
    "ijs": ("#9d174d", "#fdf2f8"),
    "snack": ("#991b1b", "#fef08a"),
    "auto": ("#1e293b", "#f8fafc"),
    "garage": ("#334155", "#f1f5f9"),
    "fietsen": ("#0f766e", "#f0fdfa"),
    "wonen": ("#3f3f46", "#fafaf9"),
    "bed": ("#1e3a5f", "#f0f9ff"),
    "kringloop": ("#166534", "#f0fdf4"),
    "cadeau": ("#7c2d12", "#fff7ed"),
    "winkel": ("#1f2937", "#f9fafb"),
}

FONT_PATHS = [
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/HelveticaNeue.ttc",
    "/System/Library/Fonts/Avenir Next.ttc",
    "/System/Library/Fonts/Helvetica.ttc",
]


def load_font(px, idx=0):
    for fp in FONT_PATHS:
        if os.path.exists(fp):
            try:
                return ImageFont.truetype(fp, px, index=idx if fp.endswith(".ttc") else 0)
            except Exception:
                try:
                    return ImageFont.truetype(fp, px)
                except Exception:
                    pass
    return ImageFont.load_default()


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def svg_to_png(data, tmp_dir, tag):
    """Converteer SVG naar PNG met macOS qlmanage of cairo/rsvg indien beschikbaar."""
    svg_p = tmp_dir / f"{tag}.svg"
    svg_p.write_bytes(data)
    png_p = tmp_dir / f"{tag}.svg.png"
    for cmd in (
        ["rsvg-convert", "-w", "512", str(svg_p), "-o", str(png_p)],
        ["inkscape", str(svg_p), "--export-type=png", f"--export-filename={png_p}", "-w", "512"],
        ["qlmanage", "-t", "-s", "512", "-o", str(tmp_dir), str(svg_p)],
    ):
        try:
            subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=8, check=False)
            if png_p.exists() and png_p.stat().st_size > 200:
                return Image.open(png_p).convert("RGBA")
        except Exception:
            pass
    return None


def decode_image(data, url, tmp_dir, tag):
    if not data or len(data) < 120:
        return None
    head = data[:256].lstrip()
    if b"<svg" in head.lower() or url.lower().split("?")[0].endswith(".svg"):
        return svg_to_png(data, tmp_dir, tag)
    try:
        im = Image.open(io.BytesIO(data)).convert("RGBA")
        if im.width < 40 or im.height < 40:
            return None
        if im.width > 1200 or im.height > 1200:
            im.thumbnail((1200, 1200), Image.LANCZOS)
        return im
    except Exception:
        return None


def wikimedia_logo(query, sess, tmp_dir, tag):
    try:
        r = sess.get(
            "https://commons.wikimedia.org/w/api.php",
            params={
                "action": "query",
                "generator": "search",
                "gsrsearch": f"{query} filetype:bitmap|drawing",
                "gsrnamespace": 6,
                "gsrlimit": 5,
                "prop": "imageinfo",
                "iiprop": "url|size|mime",
                "iiurlwidth": 512,
                "format": "json",
            },
            timeout=TIMEOUT,
        )
        if not r.ok:
            return None
        pages = list((r.json().get("query", {}).get("pages") or {}).values())
        pages.sort(key=lambda p: p.get("index", 99))
        for p in pages:
            ii = (p.get("imageinfo") or [{}])[0]
            title = (p.get("title") or "").lower()
            if any(bad in title for bad in ("foto", "photo", "building", "gebouw", "winkel", "street", "straat", "kaart", "map", "flag")):
                continue
            url = ii.get("thumburl") or ii.get("url")
            if not url:
                continue
            img_r = sess.get(url, timeout=TIMEOUT)
            if img_r.ok:
                im = decode_image(img_r.content, url, tmp_dir, tag)
                if im and im.width >= 60 and im.height >= 40:
                    return im
    except Exception:
        pass
    return None


def website_logo(base_url, sess, tmp_dir, tag):
    try:
        r = sess.get(base_url, timeout=TIMEOUT, allow_redirects=True)
        if not r.ok or "text/html" not in r.headers.get("content-type", ""):
            return None
        html = r.text[:180000]
        final = r.url
        cands = []
        # Zoek expliciete logo <img> tags
        for m in re.finditer(r'<img\b[^>]*>', html, re.I):
            tag_s = m.group(0)
            src_m = re.search(r'\b(?:src|data-src)\s*=\s*["\']([^"\']+)["\']', tag_s, re.I)
            if not src_m:
                continue
            src = src_m.group(1)
            if src.startswith("data:"):
                continue
            score = 0
            low = tag_s.lower()
            if "logo" in low:
                score += 10
            if "header" in low or "brand" in low:
                score += 3
            if src.lower().split("?")[0].endswith(".svg"):
                score += 4
            if src.lower().split("?")[0].endswith(".png"):
                score += 2
            if any(b in src.lower() for b in ("pixel", "tracker", "banner", "slider", "hero", "avatar", "icon-16")):
                score -= 10
            if score >= 8:
                cands.append((score, urllib.parse.urljoin(final, src)))
        # apple-touch-icon als schone vierkante merk-fallback
        for m in re.finditer(r'<link\b[^>]*rel=["\'][^"\']*apple-touch-icon[^"\']*["\'][^>]*href=["\']([^"\']+)["\']', html, re.I):
            cands.append((6, urllib.parse.urljoin(final, m.group(1))))
        cands.sort(key=lambda x: -x[0])
        seen = set()
        for _, u in cands[:6]:
            if u in seen:
                continue
            seen.add(u)
            try:
                ir = sess.get(u, timeout=TIMEOUT)
                if not ir.ok:
                    continue
                im = decode_image(ir.content, u, tmp_dir, tag)
                if im and im.width >= 48 and im.height >= 24 and im.width / max(1, im.height) <= 9.0:
                    return im
            except Exception:
                continue
    except Exception:
        pass
    return None


def make_typographic_logo(title, bg="#1e293b", fg="#f8fafc", sub=None, max_w=440, max_h=150):
    """Maak een scherp, rustig typografisch logobord als een lokaal bedrijf geen downloadbaar logobestand heeft."""
    W, H = max_w, max_h
    im = Image.new("RGBA", (W, H), (*hex_rgb(bg), 255))
    d = ImageDraw.Draw(im)
    # Subtiele bies
    br = tuple(min(255, int(c * 0.7 + 255 * 0.3)) for c in hex_rgb(fg))
    d.rectangle([6, 6, W - 7, H - 7], outline=(*br, 110), width=3)
    # Pas tekstgrootte automatisch aan
    title_s = title.strip()
    px = 56 if not sub else 44
    while px >= 20:
        f = load_font(px)
        bb = d.textbbox((0, 0), title_s, font=f)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        if tw <= W - 36:
            break
        px -= 2
    ty = (H - th) // 2 - (16 if sub else 2) - bb[1]
    d.text(((W - tw) // 2 - bb[0], ty), title_s, font=f, fill=(*hex_rgb(fg), 255))
    if sub:
        fs = load_font(20)
        sb = d.textbbox((0, 0), sub, font=fs)
        sw = sb[2] - sb[0]
        d.text(((W - sw) // 2 - sb[0], H - 40 - sb[1]), sub, font=fs, fill=(*br, 225))
    return im


# Directe geverifieerde Wikimedia-bestandsnamen of nette skip-regels voor foutieve favicons
WIKI_EXACT = {
    "gebouw:politie": "File:Logo_Politie.svg",
    "gebouw:brandweer": "File:Logo_Brandweer.svg",
    "gebouw:raadhuis": "File:Woudenberg_wapen.svg",
}
SKIP_WEB = {
    "gebouw:ligthart",
    "e:Dorcas",
    "e:Hoogvliet",
    "e:Jola mode",
    "e:Auto Versteeg Buurman",
    "e:Autohuis de Poort",
    "gebouw:raadhuis",
    "gebouw:politie",
    "gebouw:brandweer",
}


def wikimedia_exact(file_title, sess, tmp_dir, tag):
    try:
        r = sess.get(
            "https://commons.wikimedia.org/w/api.php",
            params={
                "action": "query",
                "titles": file_title,
                "prop": "imageinfo",
                "iiprop": "url|size|mime",
                "iiurlwidth": 512,
                "format": "json",
            },
            timeout=TIMEOUT,
        )
        if not r.ok:
            return None
        for p in (r.json().get("query", {}).get("pages") or {}).values():
            ii = (p.get("imageinfo") or [{}])[0]
            url = ii.get("thumburl") or ii.get("url")
            if url:
                ir = sess.get(url, timeout=TIMEOUT)
                if ir.ok:
                    return decode_image(ir.content, url, tmp_dir, tag)
    except Exception:
        pass
    return None


def trim_and_fit(im, target_h=112, max_w=360):
    """Snijd transparante/witte rand bij en schaal netjes voor de 2048x2048 atlas."""
    arr = np.asarray(im)
    a = arr[..., 3]
    mask = a > 20
    if not mask.any():
        return None
    # Als afbeelding ondoorzichtig op wit staat, snijd ook overbodige witte randen bij
    if (a > 240).mean() > 0.85:
        rgb = arr[..., :3]
        nonwhite = (rgb.min(axis=2) < 240)
        if nonwhite.sum() > 100:
            mask = nonwhite
    ys, xs = np.nonzero(mask)
    y0, y1, x0, x1 = max(0, ys.min() - 2), min(arr.shape[0], ys.max() + 3), max(0, xs.min() - 2), min(arr.shape[1], xs.max() + 3)
    crop = im.crop((x0, y0, x1, y1))
    r = crop.width / max(1, crop.height)
    h = target_h
    w = int(round(h * r))
    if w > max_w:
        w = max_w
        h = max(24, int(round(w / r)))
    if h < 24:
        h = 24
        w = min(max_w, int(round(h * r)))
    return crop.resize((max(16, w), max(16, h)), Image.LANCZOS)


def fetch_one(item, tmp_dir):
    key, info = item
    tag = hashlib.sha1(key.encode()).hexdigest()[:10]
    sess = requests.Session()
    sess.headers.update({"User-Agent": UA})
    im = None
    src_kind = "typo"

    if key in WIKI_EXACT:
        im = wikimedia_exact(WIKI_EXACT[key], sess, tmp_dir, tag)
        if im:
            src_kind = "wiki"
    if im is None and info.get("wiki") and key not in SKIP_WEB:
        im = wikimedia_logo(info["wiki"], sess, tmp_dir, tag)
        if im:
            src_kind = "wiki"
    if im is None and info.get("url") and key not in SKIP_WEB:
        im = website_logo(info["url"], sess, tmp_dir, tag)
        if im:
            src_kind = "web"

    if im is None:
        im = make_typographic_logo(info["naam"], info["bg"], info["fg"], info.get("sub"))
    else:
        im = trim_and_fit(im)
        if im is None:
            im = make_typographic_logo(info["naam"], info["bg"], info["fg"], info.get("sub"))
            src_kind = "typo"
        else:
            return key, im, src_kind
    im = trim_and_fit(im)
    return key, im, src_kind


def main():
    stad = sys.argv[1] if len(sys.argv) > 1 else "woudenberg"
    stad_dir = ROOT / "game/steden" / stad / "data"
    tmp_dir = pathlib.Path(f"/Volumes/JWH/tijdelijk/nieuwegein/logos-{stad}")
    tmp_dir.mkdir(parents=True, exist_ok=True)

    base = json.loads(gzip.decompress((ROOT / "game/data/logos.bin").read_bytes()))["logos"]
    winkels = json.loads((stad_dir / "winkels.json").read_text(encoding="utf-8"))
    gebouwen_p = ROOT / "tools/winkels" / f"{stad}_gebouwen.json"
    gebouwen = json.loads(gebouwen_p.read_text(encoding="utf-8")) if gebouwen_p.exists() else {}

    taken = {}
    # 1. Gebouwen, scholen, monumenten, kerken
    for k, g in gebouwen.items():
        taken[k] = {
            "naam": g["naam"],
            "url": g.get("url"),
            "wiki": g.get("wiki"),
            "bg": g.get("kleur", "#1e293b"),
            "fg": g.get("fg", "#ffffff"),
            "sub": g.get("sub"),
        }
    # 2. Lokale winkels & ontbrekende ketens
    for r in winkels["puien"]:
        merk, naam, srt = r[1], r[13], r[14] or "winkel"
        if merk != "-":
            if merk not in base and merk not in taken:
                url, wiki = BEKEND.get(merk, (None, f"{merk} logo"))
                bg, fg = SOORT_KLEUR.get(srt, ("#1e293b", "#f8fafc"))
                taken[merk] = {"naam": merk.upper(), "url": url, "wiki": wiki, "bg": bg, "fg": fg}
        elif naam:
            k = "e:" + naam
            if k not in base and k not in taken:
                url, wiki = BEKEND.get(k, (None, None))
                bg, fg = SOORT_KLEUR.get(srt, ("#1f2937", "#f9fafb"))
                taken[k] = {"naam": naam, "url": url, "wiki": wiki, "bg": bg, "fg": fg}

    print(f"Stad {stad}: {len(taken)} logo's ophalen/opbouwen...")
    result = {}
    counts = {"wiki": 0, "web": 0, "typo": 0}
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = [ex.submit(fetch_one, it, tmp_dir) for it in taken.items()]
        for fu in as_completed(futs):
            k, im, kind = fu.result()
            if im is not None:
                result[k] = (im, kind)
                counts[kind] += 1
                print(f"  [{kind:4s}] {k:34s} {im.width}x{im.height}")

    # Pak in 2048xN atlas (plank-layout, hoogste eerst)
    items = sorted(result.items(), key=lambda kv: -kv[1][0].height)
    pad = 6
    x = y = row_h = pad
    placed = {}
    for k, (im, _) in items:
        w, h = im.size
        if x + w + pad > ATLAS_MAX:
            x = pad
            y += row_h + pad
            row_h = 0
        if y + h + pad > ATLAS_MAX:
            print("WAARSCHUWING: atlas vol bij", k)
            break
        placed[k] = (x, y, im)
        x += w + pad
        row_h = max(row_h, h)

    atlas_h = min(ATLAS_MAX, max(256, ((y + row_h + pad + 127) // 128) * 128))
    atlas = Image.new("RGBA", (ATLAS_MAX, atlas_h), (0, 0, 0, 0))
    meta = {}
    for k, (px, py, im) in placed.items():
        atlas.paste(im, (px, py))
        w, h = im.size
        arr = np.asarray(im)
        m = arr[..., 3] > 128
        col = np.median(arr[m][:, :3], axis=0) if m.any() else np.array([255, 255, 255])
        # Schone rechthoekige omtrek (x*8, y*8) voor eventuele 3D-extrude
        meta[k] = {
            "r": [px, py, w, h],
            "k": "".join(f"{int(v):02x}" for v in col),
            "p": [[[0, 0, w * 8, 0, w * 8, h * 8, 0, h * 8]]],
        }

    out_webp = stad_dir / "stadlogos.webp"
    out_bin = stad_dir / "stadlogos.bin"
    atlas.save(out_webp, "WEBP", quality=88, method=6)
    raw = json.dumps({"maat": [ATLAS_MAX, atlas_h], "logos": meta}, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    out_bin.write_bytes(gzip.compress(raw, 9, mtime=0))

    # Overzichtskaart voor visuele controle
    cols = 6
    cw, ch = 260, 120
    rows = max(1, math.ceil(len(placed) / cols))
    sheet = Image.new("RGB", (cols * cw, rows * ch), (55, 65, 81))
    dr = ImageDraw.Draw(sheet)
    fn = load_font(13)
    for i, (k, (_, _, im)) in enumerate(placed.items()):
        cx, cy = (i % cols) * cw, (i // cols) * ch
        kind = result[k][1]
        bg = (40, 80, 55) if kind == "wiki" else (35, 65, 105) if kind == "web" else (70, 72, 78)
        dr.rectangle([cx + 3, cy + 3, cx + cw - 4, cy + ch - 4], fill=bg)
        thumb = im.copy()
        thumb.thumbnail((cw - 24, ch - 32), Image.LANCZOS)
        sheet.paste(thumb, (cx + (cw - thumb.width) // 2, cy + (ch - 22 - thumb.height) // 2), thumb)
        dr.text((cx + 8, cy + ch - 20), f"[{kind}] {k[:28]}", font=fn, fill=(255, 240, 140))
    sheet.save(tmp_dir / "overzicht.jpg", quality=88)

    print(
        f"\nKlaar! {len(meta)} logo's (wiki={counts['wiki']}, web={counts['web']}, typo={counts['typo']})\n"
        f"  {out_webp} ({out_webp.stat().st_size // 1024} KB, {ATLAS_MAX}x{atlas_h})\n"
        f"  {out_bin} ({out_bin.stat().st_size // 1024} KB)\n"
        f"  overzicht: {tmp_dir / 'overzicht.jpg'}"
    )


if __name__ == "__main__":
    main()
