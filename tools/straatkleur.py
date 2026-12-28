#!/usr/bin/env python3
"""Leidt uit de lokale Street View-referentiebeelden een compacte wegdek-kleurkaart af.

Uitvoer: game/data/straatkleur.png (240 x 310 px = 25 m/px over GEB [-2500..3500, -4000..3750]).
- RGB: dominante wegdek-/steenkleur (sRGB) uit echte Nieuwegeinse straatfoto's
- A:   betrouwbaarheid / mengsterkte (0 = geen meting, 255 = sterke meting)

Bevat geen foto's; alleen een sterk gecomprimeerde kleurkaart (25 m-raster) voor world.js.
"""
import argparse
import concurrent.futures as cf
import json
import math
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SV = ROOT.parent / "Nieuwegein-streetview" / "streetview"
OUT_PNG = ROOT / "game" / "data" / "straatkleur.png"

# Moet exact overeenkomen met GEB in game/engine/kern/staat.js: { x: -2500, z: -4000, w: 6000, h: 7750 }
X0, Z0, W_M, H_M = -2500.0, -4000.0, 6000.0, 7750.0
STEP = 25.0
GW, GH = int(W_M / STEP), int(H_M / STEP)  # 240 x 310

SAMPLES = [
    "Zuidstedeweg",
    "Bazuinlaan",
    "Raadstede",
    "Schakelstede",
    "Handelskade",
    "Galecopperlaan",
]


def analyze_road(path: str) -> tuple[float, float, float, float] | None:
    """Extraheer robuuste wegdek-kleur (sRGB 0..255) en betrouwbaarheid (0..1) uit een straatfoto."""
    try:
        im = Image.open(path).convert("RGB").resize((160, 120), Image.Resampling.BILINEAR)
    except Exception:
        return None
    arr = np.asarray(im, dtype=np.float32)  # (120, 160, 3)

    # Onderste strook met wegdek / klinkers / plein, buiten de randen waar geparkeerde auto's staan
    roi = arr[78:112, 28:132, :]  # (34, 104, 3)
    h, w, _ = roi.shape
    yy, xx = np.mgrid[0:h, 0:w]
    # Midden en onderkant krijgen iets hoger gewicht (dichterbij, minder schaduwrand/auto's)
    cx = (xx - w * 0.5) / (w * 0.5)
    weight = (1.0 - 0.35 * (cx * cx)) * (0.7 + 0.3 * (yy / max(1, h - 1)))

    r, g, b = roi[..., 0], roi[..., 1], roi[..., 2]
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    sat = np.divide(mx - mn, mx, out=np.zeros_like(mx), where=mx > 1.0)
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b

    # Maskeer felle objecten/auto's, diepe schaduw, overbelichting en bermgroen
    is_vivid = sat > 0.34
    is_dark = lum < 45.0
    is_bright = lum > 225.0
    is_green = (g > r * 1.03) & (g > b * 1.05)

    valid = ~(is_vivid | is_dark | is_bright | is_green)
    n_valid = int(valid.sum())
    if n_valid < 180:
        return None

    vr, vg, vb = r[valid], g[valid], b[valid]
    vlum = lum[valid]
    vw = weight[valid]

    # Trim extreme 15% donkerste en 15% lichtste pixels (wegmarkering, teer, auto-schaduw)
    lo, hi = np.percentile(vlum, [15, 85])
    keep = (vlum >= lo) & (vlum <= hi)
    if int(keep.sum()) < 60:
        keep = np.ones_like(vlum, dtype=bool)

    mr, mg, mb, mw = vr[keep], vg[keep], vb[keep], vw[keep]
    # Combineer gewogen mediaan en gemiddelde voor maximale kleurzuiverheid
    med_r = float(np.median(mr))
    med_g = float(np.median(mg))
    med_b = float(np.median(mb))
    sw = float(mw.sum()) + 1e-6
    mean_r = float((mr * mw).sum() / sw)
    mean_g = float((mg * mw).sum() / sw)
    mean_b = float((mb * mw).sum() / sw)

    cr = 0.65 * med_r + 0.35 * mean_r
    cg = 0.65 * med_g + 0.35 * mean_g
    cb = 0.65 * med_b + 0.35 * mean_b

    frac = n_valid / float(h * w)
    conf = min(1.0, max(0.0, (frac - 0.12) / 0.55))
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
                jobs.append((float(x), float(z), str(args.sv_dir / sh["file"]), st["name"]))

    print(f"Analyseer {len(jobs)} referentiebeelden voor wegdek...", flush=True)
    pts = []
    by_name: dict[str, list[tuple[float, float, float]]] = defaultdict(list)

    with cf.ThreadPoolExecutor(max_workers=args.workers) as ex:
        res = list(ex.map(lambda j: analyze_road(j[2]), jobs))

    for (x, z, _, name), r in zip(jobs, res):
        if r is not None and r[3] > 0.08:
            pts.append((x, z, r[0], r[1], r[2], r[3]))
            by_name[name].append((r[0], r[1], r[2]))

    print(f"Bruikbare wegdekmetingen: {len(pts)}/{len(jobs)} in {time.time() - t0:.1f}s", flush=True)

    # Gaussische / IDW projectie op 25 m raster (sigma = 38 m, bereik rad = 4 => 100 m)
    acc_rgb = np.zeros((GH, GW, 3), dtype=np.float64)
    acc_w = np.zeros((GH, GW), dtype=np.float64)

    sigma = 38.0
    rad = 4
    inv_2s2 = 1.0 / (2.0 * sigma * sigma)

    for x, z, cr, cg, cb, conf in pts:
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
        dx = xs[None, :] - x
        dz = zs[:, None] - z
        d2 = dx * dx + dz * dz
        w = conf * np.exp(-d2 * inv_2s2)
        w[d2 > (100.0 * 100.0)] = 0.0
        acc_w[iz0 : iz1 + 1, ix0 : ix1 + 1] += w
        acc_rgb[iz0 : iz1 + 1, ix0 : ix1 + 1, 0] += w * cr
        acc_rgb[iz0 : iz1 + 1, ix0 : ix1 + 1, 1] += w * cg
        acc_rgb[iz0 : iz1 + 1, ix0 : ix1 + 1, 2] += w * cb

    # Vul lege cellen met neutrale warme steen-grijs basis, alpha=0
    has = acc_w > 1e-4
    rgb = np.zeros((GH, GW, 3), dtype=np.float64)
    rgb[..., 0] = 148.0
    rgb[..., 1] = 142.0
    rgb[..., 2] = 135.0
    rgb[has, 0] = acc_rgb[has, 0] / acc_w[has]
    rgb[has, 1] = acc_rgb[has, 1] / acc_w[has]
    rgb[has, 2] = acc_rgb[has, 2] / acc_w[has]

    # Betrouwbaarheid verzadigt rond gewicht ~1.8
    alpha = np.clip(acc_w / 1.8, 0.0, 1.0) * 255.0
    rgba = np.empty((GH, GW, 4), dtype=np.uint8)
    rgba[..., :3] = np.clip(np.round(rgb), 0, 255).astype(np.uint8)
    rgba[..., 3] = np.clip(np.round(alpha), 0, 255).astype(np.uint8)

    args.out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, mode="RGBA").save(args.out, optimize=True)
    cov = 100.0 * float(has.mean())
    print(f"Opgeslagen: {args.out} ({GW}x{GH}, dekking {cov:.1f}%, {args.out.stat().st_size} bytes)")

    print("\nGemeten gemiddelde wegdekkleur (sRGB):")
    for nm in SAMPLES:
        vals = by_name.get(nm, [])
        if vals:
            arr = np.array(vals)
            m = arr.mean(axis=0)
            print(f"  {nm:16s}: n={len(vals):2d}  sRGB=({m[0]:.1f}, {m[1]:.1f}, {m[2]:.1f})")
        else:
            # Zoek case-insensitief deelstring
            hit = [(k, v) for k, v in by_name.items() if nm.lower() in k.lower()]
            if hit:
                vals = [x for _, v in hit for x in v]
                m = np.array(vals).mean(axis=0)
                print(f"  {nm:16s}: n={len(vals):2d}  sRGB=({m[0]:.1f}, {m[1]:.1f}, {m[2]:.1f}) [match {hit[0][0]}]")
            else:
                print(f"  {nm:16s}: geen metingen")


if __name__ == "__main__":
    main()
