#!/usr/bin/env python3
"""Leidt uit de lokale Street View-referentiebeelden een compacte kleurkaart per blok/straat af.

Uitvoer: game/data/gevelkleur.png (240 x 310 px = 25 m/px over GEB [-2500..3500, -4000..3750]).
- RGB: dominante gevelkleur (sRGB) van echte bebouwing in de directe omgeving
- A:   betrouwbaarheid / mengsterkte (0 = geen meting, 255 = sterke meting uit meerdere gevels)

Bevat geen foto's; alleen een sterk gecomprimeerde kleurkaart (25 m-raster) voor world.js.
"""
import argparse
import concurrent.futures as cf
import json
import math
import time
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SV = ROOT.parent / "Nieuwegein-streetview" / "streetview"
OUT_PNG = ROOT / "game" / "data" / "gevelkleur.png"

# Moet exact overeenkomen met GEB in game/engine/kern/staat.js: { x: -2500, z: -4000, w: 6000, h: 7750 }
X0, Z0, W_M, H_M = -2500.0, -4000.0, 6000.0, 7750.0
STEP = 25.0
GW, GH = int(W_M / STEP), int(H_M / STEP)  # 240 x 310


def analyze_image(path: str) -> tuple[float, float, float, float] | None:
    """Extraheer dominante gevelkleur (sRGB 0..255) en betrouwbaarheid (0..1) uit een straatfoto."""
    try:
        # Verklein naar 160x120 voor snelle en ruisarme verwerking
        im = Image.open(path).convert("RGB").resize((160, 120), Image.Resampling.BILINEAR)
    except Exception:
        return None
    arr = np.asarray(im, dtype=np.float32)  # (120, 160, 3)

    # Gevels zitten typisch in y=[22..76] (boven auto's/wegdek, onder bovenste lucht)
    # en vooral links/rechts van het verdwijnpunt (x < 64 of x > 96), maar ook middenboven bij schuine shots
    roi = arr[22:76, :, :]  # (54, 160, 3)
    h, w, _ = roi.shape
    yy, xx = np.mgrid[0:h, 0:w]
    side_weight = np.where((xx < 62) | (xx > 98), 1.0, 0.35).astype(np.float32)

    r, g, b = roi[..., 0], roi[..., 1], roi[..., 2]
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    delta = mx - mn
    sat = np.divide(delta, mx, out=np.zeros_like(mx), where=mx > 1.0)
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b

    # Filter 1: geen blauwe lucht of felle bewolkte lucht in de bovenste helft
    is_blue_sky = (b > r + 10.0) & (b > g + 4.0) & (mx > 115.0)
    is_overcast_sky = (yy < 28) & (mx > 195.0) & (sat < 0.10)
    # Filter 2: geen bomen / struiken / gras (groen-dominant)
    is_green = (g > r * 1.02) & (g > b * 1.04) & (sat > 0.11)
    is_dark_green = (g >= r - 2.0) & (g > b + 6.0) & (lum < 120.0)
    # Filter 3: geen diepe schaduw / donkere ramen / banden en geen felle verkeersborden/auto's
    is_dark = lum < 45.0
    is_vivid = sat > 0.58
    # Filter 4: geen neutraal asfalt/wegdek onderin het midden
    is_road = (yy > 36) & (xx > 45) & (xx < 115) & (sat < 0.14) & (lum < 150.0)

    valid = ~(is_blue_sky | is_overcast_sky | is_green | is_dark_green | is_dark | is_vivid | is_road)
    n_valid = int(valid.sum())
    if n_valid < 260:
        return None

    # Baksteen/gevelkleur krijgt iets hoger gewicht dan neutraal grijs/beton om gevels van stoepen te scheiden
    vr, vg, vb = r[valid], g[valid], b[valid]
    vsat, vlum = sat[valid], lum[valid]
    vw = side_weight[valid]

    # Geef warm metselwerk (rood/bruin/geel/oker) en licht stucwerk realistisch gewicht
    is_brick_like = (vr >= vg - 2.0) & (vr >= vb + 8.0) & (vsat >= 0.12) & (vlum >= 55.0) & (vlum <= 205.0)
    is_stucco_like = (vsat < 0.14) & (vlum >= 148.0) & (vlum <= 232.0)
    vw = vw * np.where(is_brick_like, 1.85, np.where(is_stucco_like, 1.15, 0.75))

    # Gebruik robuuste gewogen mediaan/trimmed mean rond dominante tint (voorkomt grijs uitmiddelen van rood + wit)
    # Split in 2 hoofdclusters: warm/gekleurd metselwerk vs neutraal/licht/donker materiaal
    brick_w = float(vw[is_brick_like].sum())
    stucco_w = float(vw[is_stucco_like].sum())
    tot_w = float(vw.sum())
    if tot_w < 1e-3:
        return None

    if brick_w / tot_w >= 0.34:
        mask = is_brick_like
    elif stucco_w / tot_w >= 0.42:
        mask = is_stucco_like
    else:
        mask = np.ones_like(vr, dtype=bool)

    mr, mg, mb, mw = vr[mask], vg[mask], vb[mask], vw[mask]
    # Trim extreme 15% donkerste en lichtste pixels binnen de gekozen groep
    ml = 0.2126 * mr + 0.7152 * mg + 0.0722 * mb
    lo, hi = np.percentile(ml, [18, 85])
    keep = (ml >= lo) & (ml <= hi)
    if keep.sum() < 40:
        keep = np.ones_like(ml, dtype=bool)

    sw = mw[keep].sum()
    cr = float((mr[keep] * mw[keep]).sum() / sw)
    cg = float((mg[keep] * mw[keep]).sum() / sw)
    cb = float((mb[keep] * mw[keep]).sum() / sw)

    # Betrouwbaarheid schaalt met aandeel geldige gevelpixels (typisch 0.15..0.55)
    frac = n_valid / float(h * w)
    conf = min(1.0, max(0.0, (frac - 0.06) / 0.32))
    if brick_w / tot_w >= 0.34:
        conf = min(1.0, conf * 1.15)
    return cr, cg, cb, conf


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--sv-dir", type=Path, default=DEFAULT_SV)
    ap.add_argument("--out", type=Path, default=OUT_PNG)
    ap.add_argument("--workers", type=int, default=8)
    args = ap.parse_args()

    t0 = time.time()
    manifest = json.loads((args.sv_dir / "manifest.json").read_text(encoding="utf-8"))
    jobs = []
    for st in manifest["streets"]:
        for sh in st["shots"]:
            if sh.get("status") == "OK" and sh.get("file"):
                x, z = sh["pano_local"]
                jobs.append((x, z, str(args.sv_dir / sh["file"]), st["name"]))

    print(f"Analyseer {len(jobs)} referentiebeelden...", flush=True)
    pts = []
    with cf.ThreadPoolExecutor(max_workers=args.workers) as ex:
        res = list(ex.map(lambda j: analyze_image(j[2]), jobs))
    for (x, z, _, name), r in zip(jobs, res):
        if r is not None and r[3] > 0.08:
            pts.append((x, z, r[0], r[1], r[2], r[3], name))
    print(f"Bruikbare gevelmetingen: {len(pts)}/{len(jobs)} in {time.time() - t0:.1f}s", flush=True)

    # Projecteer naar 25 m raster met Gaussische kernel (sigma = 55 m, bereik 150 m)
    # Let op: image y=0 komt overeen met v=0 in inVak(vW.xz) = (z - Z0) / H_M, dus z = Z0 + (gy + 0.5) * STEP
    acc_rgb = np.zeros((GH, GW, 3), dtype=np.float64)
    acc_w = np.zeros((GH, GW), dtype=np.float64)

    sigma = 55.0
    rad = 6  # 6 * 25 m = 150 m
    inv_2s2 = 1.0 / (2.0 * sigma * sigma)

    for x, z, cr, cg, cb, conf, _ in pts:
        gx_f = (x - X0) / STEP - 0.5
        gz_f = (z - Z0) / STEP - 0.5
        ix0 = max(0, int(math.floor(gx_f)) - rad)
        ix1 = min(GW - 1, int(math.ceil(gx_f)) + rad)
        iz0 = max(0, int(math.floor(gz_f)) - rad)
        iz1 = min(GH - 1, int(math.ceil(gz_f)) + rad)
        if ix0 > ix1 or iz0 > iz1:
            continue
        xs = X0 + (np.arange(ix0, ix1 + 1) + 0.5) * STEP
        zs = Z0 + (np.arange(iz0, iz1 + 1) + 0.5) * STEP
        d2 = (xs[None, :] - x) ** 2 + (zs[:, None] - z) ** 2
        w = conf * np.exp(-d2 * inv_2s2)
        acc_w[iz0 : iz1 + 1, ix0 : ix1 + 1] += w
        acc_rgb[iz0 : iz1 + 1, ix0 : ix1 + 1, 0] += w * cr
        acc_rgb[iz0 : iz1 + 1, ix0 : ix1 + 1, 1] += w * cg
        acc_rgb[iz0 : iz1 + 1, ix0 : ix1 + 1, 2] += w * cb

    out = np.zeros((GH, GW, 4), dtype=np.uint8)
    valid = acc_w > 0.08
    rgb = np.zeros((GH, GW, 3), dtype=np.float64)
    rgb[valid] = acc_rgb[valid] / acc_w[valid, None]

    # Versterk kleurverschil subtiel zodat rood/bruin metselwerk, zandgeel en grijs damwand helder spreken
    lum_g = (0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2])[..., None]
    rgb[valid] = lum_g[valid] + (rgb[valid] - lum_g[valid]) * 1.28
    # Zorg dat de tint realistisch blijft binnen bouwkundige grenzen (niet te fel of te donker)
    rgb = np.clip(rgb, 42.0, 228.0)
    # Alpha = mengsterkte: 0 bij geen data, tot ~215 bij meerdere sterke gevelmetingen
    alpha = np.where(valid, np.clip(1.0 - np.exp(-acc_w * 0.75), 0.0, 1.0) * 235.0, 0.0)

    out[..., :3] = np.round(rgb).astype(np.uint8)
    out[..., 3] = np.round(alpha).astype(np.uint8)

    # Vul zwakke randpixels met nul-alpha RGB uit buren om donkere bilineaire randen te voorkomen
    out[~valid, :3] = [145, 118, 98]

    args.out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(out, mode="RGBA").save(args.out, optimize=True)
    kb = args.out.stat().st_size / 1024.0
    print(f"Opgeslagen: {args.out} ({GW}x{GH}, {kb:.1f} kB, dekking={valid.mean()*100:.1f}%)")

    # Steekproef over bekende wijken
    samples = [
        ("Bazuinlaan (Zuilenstein)", 40, -1584),
        ("Muntplein (Batau-Noord)", -582, -1544),
        ("Galecop", -200, -2852),
        ("Hoogzandveld", 0, 2468),
        ("Vreeswijk / Handelskade", 631, 2665),
        ("Doorslag", -550, 650),
        ("Fokkesteeg", 550, 1100),
        ("Plettenburg (bedrijf)", 1500, -1200),
    ]
    for lbl, sx, sz in samples:
        gx = int(np.clip((sx - X0) / STEP, 0, GW - 1))
        gz = int(np.clip((sz - Z0) / STEP, 0, GH - 1))
        r_, g_, b_, a_ = out[gz, gx]
        print(f"  {lbl:28s}: #{r_:02x}{g_:02x}{b_:02x} (alpha={a_})")


if __name__ == "__main__":
    main()
