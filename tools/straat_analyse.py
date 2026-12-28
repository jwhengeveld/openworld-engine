#!/usr/bin/env python3
"""Volledige per-straat Street View-analyse over alle 1.207 straten / 3.613 foto's.

Produceert 4 scherpe 10 m/px RGBA-kaarten (600 x 775 over GEB [-2500..3500, -4000..3750])
in game/data/ (zonder ruwe foto's in game/ of main op te slaan):
  - straatkleur.png  : witgebalanceerde wegdek-sRGB (RGB) + betrouwbaarheid (A)
  - straatmat.png    : R=wegmateriaal (0 asfalt .. 0.5 grijs/beige klinker .. 1 rood/bruin klinker),
                       G=slijtage/ruwheid (0 strak donker .. 1 verweerd licht),
                       B=stoep/band-helderheid t.o.v. wegdek, A=betrouwbaarheid
  - gevelkleur.png   : dominante gevelkleur (RGB sRGB) per straat/blok + betrouwbaarheid (A)
  - gevelmat.png     : R=gevelmateriaal (0 baksteen, 0.38 licht stuc/beton, 0.72 damwand/metaal/glas, 1 donker/hout),
                       G=kozijn-/paneeltint (0 donker/antraciet .. 0.5 bruin/hout .. 1 wit/creme),
                       B=dakpanwarmte/omgeving (0 donker/grijs dak .. 1 warm rood/oranje dak),
                       A=betrouwbaarheid

Schrijft optioneel ook een JSON-auditrapport per straat naar --audit.
"""
from __future__ import annotations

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
DATA_DIR = ROOT / "game" / "data"

# Moet exact overeenkomen met GEB in game/engine/kern/staat.js: { x: -2500, z: -4000, w: 6000, h: 7750 }
X0, Z0, W_M, H_M = -2500.0, -4000.0, 6000.0, 7750.0
STEP = 10.0
GW, GH = int(W_M / STEP), int(H_M / STEP)  # 600 x 775


def srgb_to_lum(r: np.ndarray, g: np.ndarray, b: np.ndarray) -> np.ndarray:
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def white_balance_factor(arr: np.ndarray) -> np.ndarray:
    """Schat een zachte witbalans/belichtingscorrectie per foto op basis van bovenste lucht/neutraal licht."""
    sky = arr[0:28, :, :]
    r, g, b = sky[..., 0], sky[..., 1], sky[..., 2]
    lum = srgb_to_lum(r, g, b)
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    sat = np.divide(mx - mn, mx, out=np.zeros_like(mx), where=mx > 1.0)
    # Neutrale bewolkte lucht of lichtgrijze wolken voor subtiele kleurcorrectie
    neut = (lum > 155.0) & (sat < 0.16)
    if int(neut.sum()) >= 80:
        mr = float(np.median(r[neut]))
        mg = float(np.median(g[neut]))
        mb = float(np.median(b[neut]))
        avg = (mr + mg + mb) / 3.0
        # Beperk kleurverschuiving tot max +/- 10% en helderheidsfactor tot [0.92, 1.14]
        gain = np.clip(np.array([avg / max(mr, 1.0), avg / max(mg, 1.0), avg / max(mb, 1.0)]), 0.90, 1.10)
        exp_f = float(np.clip(205.0 / max(avg, 1.0), 0.92, 1.14))
        return (gain * (0.60 + 0.40 * exp_f)).astype(np.float32)
    # Zonrijke foto met blauwe lucht: lichte koele-tint compensatie niet forceren, alleen extreme exposure zacht temperen
    med_all = float(np.median(srgb_to_lum(arr[..., 0], arr[..., 1], arr[..., 2])))
    exp_f = float(np.clip(138.0 / max(med_all, 40.0), 0.94, 1.12))
    return np.array([exp_f, exp_f, exp_f], dtype=np.float32)


def analyze_shot(args: tuple[str, list[int]]) -> dict | None:
    path, road_classes = args
    try:
        im = Image.open(path).convert("RGB").resize((160, 120), Image.Resampling.BILINEAR)
    except Exception:
        return None
    raw = np.asarray(im, dtype=np.float32)
    wb = white_balance_factor(raw)
    arr = np.clip(raw * wb[None, None, :], 0.0, 255.0)

    # ---------- 1. WEGDEK & STOEP ----------
    # Middenstrook (x=42..118) sluit rode fietspadstroken en geparkeerde auto's aan de zijkant uit
    roi = arr[80:112, 42:118, :]  # (32, 76, 3)
    rh, rw, _ = roi.shape
    yy, xx = np.mgrid[0:rh, 0:rw]
    cx = (xx - rw * 0.5) / (rw * 0.5)
    wt = (1.0 - 0.35 * cx * cx) * (0.7 + 0.3 * (yy / max(1, rh - 1)))

    rr, rg, rb = roi[..., 0], roi[..., 1], roi[..., 2]
    rmx = np.maximum(np.maximum(rr, rg), rb)
    rmn = np.minimum(np.minimum(rr, rg), rb)
    rsat = np.divide(rmx - rmn, rmx, out=np.zeros_like(rmx), where=rmx > 1.0)
    rlum = srgb_to_lum(rr, rg, rb)

    # Sluit ook uitgesproken rode fietspadpixels binnen de middenstrook uit (r >> b en hoge saturatie)
    is_bike_red = (rr > rb + 24.0) & (rr > rg + 10.0) & (rsat > 0.24)
    valid_r = ~((rsat > 0.34) | is_bike_red | (rlum < 42.0) | (rlum > 224.0) | ((rg > rr * 1.03) & (rg > rb * 1.05)))
    road_res = None
    if int(valid_r.sum()) >= 120:
        vr, vg, vb = rr[valid_r], rg[valid_r], rb[valid_r]
        vlum, vw = rlum[valid_r], wt[valid_r]
        lo, hi = np.percentile(vlum, [15, 85])
        keep = (vlum >= lo) & (vlum <= hi)
        if int(keep.sum()) < 45:
            keep = np.ones_like(vlum, dtype=bool)
        mr, mg, mb, mw = vr[keep], vg[keep], vb[keep], vw[keep]
        sw = float(mw.sum()) + 1e-6
        rc = 0.65 * float(np.median(mr)) + 0.35 * float((mr * mw).sum() / sw)
        gc = 0.65 * float(np.median(mg)) + 0.35 * float((mg * mw).sum() / sw)
        bc = 0.65 * float(np.median(mb)) + 0.35 * float((mb * mw).sum() / sw)

        # Hoogfrequente voegen/textuurenergie op het wegdek om klinkers vs asfalt te scheiden
        gx = np.abs(np.diff(rlum, axis=1, prepend=rlum[:, :1]))
        gy = np.abs(np.diff(rlum, axis=0, prepend=rlum[:1, :]))
        edge_e = float(np.median((gx + gy)[valid_r]))
        # Klinkers hebben significant hogere micro-gradientenergie dan glad ZOAB/DAB asfalt
        hf_score = np.clip((edge_e - 4.4) / 7.0, 0.0, 1.0)

        rb_diff = (rc - bc) / max(rc + gc + bc, 1.0) * 3.0  # positief = warm/rood/bruin
        sat_r = (max(rc, gc, bc) - min(rc, gc, bc)) / max(rc, gc, bc, 1.0)
        mean_l = float(0.2126 * rc + 0.7152 * gc + 0.0722 * bc)

        # Basis-prior uit road_classes (OSM/BGT): 1/2=hoofd-/gebiedsontsluitingsweg (asfalt), 4/5=woonerf (klinker)
        rc_set = set(road_classes or [])
        is_minor = (4 in rc_set or 5 in rc_set) and not (1 in rc_set or 2 in rc_set)
        is_major = 1 in rc_set or 2 in rc_set

        # Strengere drempel zodat warm zonlicht of zandbeige klinkers (rc-gc ≈ gc-bc) NOOIT als rode klinker worden gelabeld!
        rg_diff = (rc - gc) / max(rc + gc + bc, 1.0) * 3.0
        gb_diff = (gc - bc) / max(rc + gc + bc, 1.0) * 3.0
        is_true_red = (rg_diff > 0.085) and (rg_diff > gb_diff * 1.15) and (rb_diff > 0.16) and (sat_r > 0.14) and (not is_major)
        red_klinker = np.clip((rg_diff - 0.075) / 0.12, 0.0, 1.0) if is_true_red else 0.0
        grey_klinker = np.clip(
            hf_score * 0.85
            + (0.30 if is_minor else -0.35 if is_major else 0.0)
            + np.clip((mean_l - 152.0) / 70.0, 0.0, 0.25),
            0.0,
            1.0,
        )
        if red_klinker > 0.40:
            mat_r = 0.72 + 0.28 * red_klinker
        elif grey_klinker > 0.65 and not is_major:
            mat_r = 0.42 + 0.22 * np.clip(rb_diff / 0.18, 0.0, 1.0)
        elif is_major and hf_score > 0.82 and is_true_red:
            mat_r = 0.65
        else:
            mat_r = float(np.clip(grey_klinker * 0.30, 0.0, 0.26))
        # Slijtage/lichtheid/ruwheid
        wear_g = float(np.clip(0.55 * hf_score + 0.45 * np.clip((mean_l - 95.0) / 100.0, 0.0, 1.0), 0.0, 1.0))

        # Stoep/rand-helderheid: linker- en rechterrand onderin t.o.v. rijbaan
        side_l = arr[76:106, 0:26, :]
        side_r = arr[76:106, 134:160, :]
        side = np.concatenate([side_l, side_r], axis=1)
        slum = srgb_to_lum(side[..., 0], side[..., 1], side[..., 2])
        smx = np.maximum(np.maximum(side[..., 0], side[..., 1]), side[..., 2])
        smn = np.minimum(np.minimum(side[..., 0], side[..., 1]), side[..., 2])
        ssat = np.divide(smx - smn, smx, out=np.zeros_like(smx), where=smx > 1.0)
        sgreen = (side[..., 1] > side[..., 0] * 1.03) & (side[..., 1] > side[..., 2] * 1.05)
        sval = (ssat < 0.22) & (slum > 55.0) & (slum < 230.0) & (~sgreen)
        if int(sval.sum()) >= 60:
            side_l_med = float(np.median(slum[sval]))
            # Verhouding stoephelderheid genormaliseerd naar [0..1] (0.5 = gelijk, >0.5 = lichtere stoep)
            sw_b = float(np.clip(0.5 + (side_l_med - mean_l) / 140.0, 0.05, 0.95))
        else:
            sw_b = 0.56

        frac_r = float(valid_r.sum()) / float(rh * rw)
        conf_r = float(np.clip((frac_r - 0.12) / 0.55, 0.0, 1.0))
        road_res = (rc, gc, bc, float(mat_r), wear_g, sw_b, conf_r)

    # ---------- 2. GEVEL, MATERIAAL, KOZIJNEN & DAK ----------
    froi = arr[20:76, :, :]  # (56, 160, 3)
    fh, fw, _ = froi.shape
    fyy, fxx = np.mgrid[0:fh, 0:fw]
    side_w = np.where((fxx < 62) | (fxx > 98), 1.0, 0.35).astype(np.float32)

    fr, fg, fb = froi[..., 0], froi[..., 1], froi[..., 2]
    fmx = np.maximum(np.maximum(fr, fg), fb)
    fmn = np.minimum(np.minimum(fr, fg), fb)
    fsat = np.divide(fmx - fmn, fmx, out=np.zeros_like(fmx), where=fmx > 1.0)
    flum = srgb_to_lum(fr, fg, fb)

    # Luchtmasker vanaf de bovenrand van de hele foto (y=0..76): bewaart lichte/blauwwitte gevels onder dakranden
    ar_, ag_, ab_ = arr[:76, :, 0], arr[:76, :, 1], arr[:76, :, 2]
    amx = np.maximum(np.maximum(ar_, ag_), ab_)
    amn = np.minimum(np.minimum(ar_, ag_), ab_)
    asat = np.divide(amx - amn, amx, out=np.zeros_like(amx), where=amx > 1.0)
    sky_all = ((ab_ > ar_ + 8.0) & (ab_ > ag_ + 3.0) & (amx > 105.0)) | ((amx > 168.0) & (asat < 0.13))
    top_conn_all = np.minimum.accumulate(sky_all, axis=0)[20:76, :]

    is_blue_sky = (fb > fr + 10.0) & (fb > fg + 4.0) & (fmx > 110.0) & top_conn_all
    is_ovc_sky = (fyy < 40) & (fmx > 165.0) & (fsat < 0.13) & top_conn_all
    is_green = (fg > fr * 1.02) & (fg > fb * 1.04) & (fsat > 0.10)
    is_dgreen = (fg >= fr - 2.0) & (fg > fb + 6.0) & (flum < 120.0)
    is_dark = flum < 40.0
    is_vivid = fsat > 0.56
    is_road = (fyy > 38) & (fxx > 45) & (fxx < 115) & (fsat < 0.14) & (flum < 155.0)

    fval = ~(is_blue_sky | is_ovc_sky | is_green | is_dgreen | is_dark | is_vivid | is_road)
    fac_res = None
    if int(fval.sum()) >= 220:
        vr, vg, vb = fr[fval], fg[fval], fb[fval]
        vsat, vlum, vw = fsat[fval], flum[fval], side_w[fval]

        is_brick = (vr >= vg - 1.5) & (vr >= vb + 6.0) & (vsat >= 0.095) & (vlum >= 34.0) & (vlum <= 178.0)
        is_stucco = (vsat < 0.17) & (vlum >= 134.0) & (vlum <= 242.0)
        is_metal = (vsat < 0.13) & (vlum >= 78.0) & (vlum < 138.0)
        is_dark_panel = (vlum >= 38.0) & (vlum < 82.0) & (vsat < 0.18)

        tot_w = float(vw.sum()) + 1e-6
        bw = float(vw[is_brick].sum()) / tot_w
        sw = float(vw[is_stucco].sum()) / tot_w
        mw_f = float(vw[is_metal].sum()) / tot_w
        dw = float(vw[is_dark_panel].sum()) / tot_w

        if bw >= 0.18:
            mask = is_brick
            fmat_r = 0.08
        elif sw >= 0.50 and bw < 0.16:
            mask = is_stucco
            med_sat = float(np.median(vsat[is_stucco])) if int(is_stucco.sum()) > 0 else 0.0
            fmat_r = 0.44 if med_sat < 0.085 else 0.33
        elif mw_f >= 0.34 and mw_f >= bw * 0.90:
            mask = is_metal
            fmat_r = 0.68
        elif dw >= 0.36 and dw >= bw:
            mask = is_dark_panel
            fmat_r = 0.92
        else:
            mask = np.ones_like(vr, dtype=bool)
            fmat_r = float(np.clip(0.08 + 0.34 * sw + 0.60 * mw_f + 0.82 * dw, 0.0, 1.0))

        mr, mg, mb, mwt = vr[mask], vg[mask], vb[mask], vw[mask]
        ml = srgb_to_lum(mr, mg, mb)
        lo, hi = np.percentile(ml, [18, 85])
        keep = (ml >= lo) & (ml <= hi)
        if int(keep.sum()) < 35:
            keep = np.ones_like(ml, dtype=bool)
        ksw = float(mwt[keep].sum()) + 1e-6
        fcr = float((mr[keep] * mwt[keep]).sum() / ksw)
        fcg = float((mg[keep] * mwt[keep]).sum() / ksw)
        fcb = float((mb[keep] * mwt[keep]).sum() / ksw)

        # Kozijn-/paneeltint: zoek smalle zeer lichte lijnen/panelen (ook lichte horizontale rabatpanelen) vs donkere raamranden
        fgx = np.abs(np.diff(flum, axis=1, prepend=flum[:, :1]))
        fgy = np.abs(np.diff(flum, axis=0, prepend=flum[:1, :]))
        edge_mask = (fgx + fgy > 18.0) & (~is_blue_sky) & (~is_ovc_sky) & (~is_green) & (~is_dgreen) & ((fxx < 62) | (fxx > 98))
        panel_light = float(((flum[fval] > 165.0) & (fsat[fval] < 0.15)).mean()) if int(fval.sum()) > 0 else 0.0
        if int(edge_mask.sum()) >= 40:
            el = flum[edge_mask]
            white_trim = float((el > 170.0).mean())
            dark_trim = float((el < 70.0).mean())
            trim_g = float(np.clip(0.5 + 0.9 * (white_trim - dark_trim) + 0.65 * panel_light, 0.0, 1.0))
        else:
            trim_g = float(np.clip(0.55 + 0.65 * panel_light, 0.0, 1.0))

        # Dakpanwarmte: bovenste band (y=8..36) waar daken zitten, filter lucht & groen
        droi = arr[8:38, :, :]
        dr, dg, db = droi[..., 0], droi[..., 1], droi[..., 2]
        dmx = np.maximum(np.maximum(dr, dg), db)
        dmn = np.minimum(np.minimum(dr, dg), db)
        dsat = np.divide(dmx - dmn, dmx, out=np.zeros_like(dmx), where=dmx > 1.0)
        dlum = srgb_to_lum(dr, dg, db)
        dsky = ((db > dr + 8.0) & (dmx > 110.0)) | ((dmx > 190.0) & (dsat < 0.11))
        dgreen = (dg > dr * 1.02) & (dg > db * 1.03)
        dval = (~dsky) & (~dgreen) & (dlum > 30.0) & (dlum < 210.0)
        if int(dval.sum()) >= 80:
            warm_tile = ((dr[dval] - db[dval]) > 22.0) & (dr[dval] > dg[dval] * 1.08) & (dsat[dval] > 0.16)
            roof_b = float(np.clip(0.18 + 0.82 * float(warm_tile.mean()) * 1.8, 0.0, 1.0))
        else:
            roof_b = 0.45

        ffrac = float(fval.sum()) / float(fh * fw)
        fconf = float(np.clip((ffrac - 0.06) / 0.30, 0.0, 1.0))
        if bw >= 0.33:
            fconf = min(1.0, fconf * 1.15)
        fac_res = (fcr, fcg, fcb, float(fmat_r), trim_g, roof_b, fconf)

    if road_res is None and fac_res is None:
        return None
    return {"road": road_res, "fac": fac_res}


def splat_grid(pts: list[tuple], sigma: float, rad: int, ch: int = 3) -> tuple[np.ndarray, np.ndarray]:
    acc = np.zeros((GH, GW, ch), dtype=np.float64)
    acc_w = np.zeros((GH, GW), dtype=np.float64)
    inv_2s2 = 1.0 / (2.0 * sigma * sigma)
    for row in pts:
        x, z = row[0], row[1]
        vals = row[2 : 2 + ch]
        conf = row[2 + ch]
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
        for k in range(ch):
            acc[iz0 : iz1 + 1, ix0 : ix1 + 1, k] += w * vals[k]
    return acc, acc_w


def fill_invalid_rgb(out: np.ndarray, valid: np.ndarray, fallback: tuple[int, int, int]) -> None:
    """Vul lege pixels vanuit directe buren (meerdere passes) zodat bilineaire randen nooit zwart/donker kleuren."""
    cur = out[..., :3].copy()
    mask = valid.copy()
    for _ in range(4):
        if mask.all():
            break
        nxt = cur.copy()
        nmask = mask.copy()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            sh_m = np.roll(np.roll(mask, dy, axis=0), dx, axis=1)
            sh_c = np.roll(np.roll(cur, dy, axis=0), dx, axis=1)
            take = (~nmask) & sh_m
            if take.any():
                nxt[take] = sh_c[take]
                nmask[take] = True
        cur = nxt
        mask = nmask
    cur[~mask] = fallback
    out[..., :3] = cur


def save_rgba(path: Path, rgb_u8: np.ndarray, alpha_u8: np.ndarray, valid: np.ndarray, fallback: tuple[int, int, int]) -> float:
    out = np.zeros((GH, GW, 4), dtype=np.uint8)
    out[..., :3] = rgb_u8
    out[..., 3] = alpha_u8
    fill_invalid_rgb(out, valid, fallback)
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(out, mode="RGBA").save(path, optimize=True)
    return path.stat().st_size / 1024.0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--sv-dir", type=Path, default=DEFAULT_SV)
    ap.add_argument("--out-dir", type=Path, default=DATA_DIR)
    ap.add_argument("--audit", type=Path, default=None)
    ap.add_argument("--workers", type=int, default=8)
    args = ap.parse_args()

    t0 = time.time()
    manifest = json.loads((args.sv_dir / "manifest.json").read_text(encoding="utf-8"))
    jobs = []
    meta = []
    for st in manifest["streets"]:
        rc = st.get("road_classes") or []
        for sh in st["shots"]:
            if sh.get("status") == "OK" and sh.get("file"):
                x, z = sh["pano_local"]
                jobs.append((str(args.sv_dir / sh["file"]), rc))
                meta.append((float(x), float(z), st["name"], st["slug"], sh["index"], rc, sh["heading"], sh["file"]))

    print(f"Analyseer {len(jobs)} Street View-beelden over {len(manifest['streets'])} straten...", flush=True)
    with cf.ThreadPoolExecutor(max_workers=args.workers) as ex:
        results = list(ex.map(analyze_shot, jobs))

    road_col_pts, road_mat_pts = [], []
    fac_col_pts, fac_mat_pts = [], []
    street_stats: dict[str, dict] = defaultdict(lambda: {
        "name": "", "slug": "", "road_classes": [], "shots": [],
        "road_rgb": [], "road_mat": [], "fac_rgb": [], "fac_mat": [],
    })

    for (x, z, name, slug, idx, rc, hdg, frel), res in zip(meta, results):
        srec = street_stats[slug]
        srec["name"] = name
        srec["slug"] = slug
        srec["road_classes"] = rc
        srec["shots"].append({"index": idx, "x": x, "z": z, "heading": hdg, "file": frel})
        if not res:
            continue
        if res["road"] is not None:
            r_, g_, b_, mr, mg, mb, conf = res["road"]
            if conf > 0.05:
                road_col_pts.append((x, z, r_, g_, b_, conf))
                road_mat_pts.append((x, z, mr, mg, mb, conf))
                srec["road_rgb"].append([r_, g_, b_])
                srec["road_mat"].append([mr, mg, mb])
        if res["fac"] is not None:
            r_, g_, b_, mr, mg, mb, conf = res["fac"]
            if conf > 0.08:
                fac_col_pts.append((x, z, r_, g_, b_, conf))
                fac_mat_pts.append((x, z, mr, mg, mb, conf))
                srec["fac_rgb"].append([r_, g_, b_])
                srec["fac_mat"].append([mr, mg, mb])

    print(
        f"Metingen ({time.time() - t0:.1f}s): wegdek={len(road_col_pts)}/{len(jobs)}, "
        f"gevels={len(fac_col_pts)}/{len(jobs)}",
        flush=True,
    )

    # 1. straatkleur.png (10 m/px, sigma=22 m, rad=5 => 50 m bereik)
    acc_rc, w_rc = splat_grid(road_col_pts, sigma=22.0, rad=5, ch=3)
    v_rc = w_rc > 0.06
    rgb_rc = np.zeros((GH, GW, 3), dtype=np.float64)
    rgb_rc[v_rc] = np.clip(acc_rc[v_rc] / w_rc[v_rc, None], 68.0, 218.0)
    a_rc = np.where(v_rc, np.clip(1.0 - np.exp(-w_rc * 1.15), 0.0, 1.0) * 245.0, 0.0)
    kb_rc = save_rgba(args.out_dir / "straatkleur.png", np.round(rgb_rc).astype(np.uint8), np.round(a_rc).astype(np.uint8), v_rc, (148, 142, 134))

    # 2. straatmat.png (lineaire gewichten: R=materiaal, G=slijtage/licht, B=stoepcontrast)
    acc_rm, w_rm = splat_grid(road_mat_pts, sigma=22.0, rad=5, ch=3)
    v_rm = w_rm > 0.06
    val_rm = np.zeros((GH, GW, 3), dtype=np.float64)
    val_rm[v_rm] = np.clip(acc_rm[v_rm] / w_rm[v_rm, None], 0.0, 1.0) * 255.0
    a_rm = np.where(v_rm, np.clip(1.0 - np.exp(-w_rm * 1.15), 0.0, 1.0) * 250.0, 0.0)
    kb_rm = save_rgba(args.out_dir / "straatmat.png", np.round(val_rm).astype(np.uint8), np.round(a_rm).astype(np.uint8), v_rm, (60, 110, 140))

    # 3. gevelmat.png (10 m/px, sigma=18 m, rad=4 => scherp per straatblok zonder uitsmeren)
    acc_fm, w_fm = splat_grid(fac_mat_pts, sigma=18.0, rad=4, ch=3)
    v_fm = w_fm > 0.06
    fm_norm = np.zeros((GH, GW, 3), dtype=np.float64)
    fm_norm[v_fm] = np.clip(acc_fm[v_fm] / w_fm[v_fm, None], 0.0, 1.0)
    val_fm = fm_norm * 255.0
    a_fm = np.where(v_fm, np.clip(1.0 - np.exp(-w_fm * 0.95), 0.0, 1.0) * 245.0, 0.0)
    kb_fm = save_rgba(args.out_dir / "gevelmat.png", np.round(val_fm).astype(np.uint8), np.round(a_fm).astype(np.uint8), v_fm, (25, 140, 115))

    # 4. gevelkleur.png (10 m/px, sigma=18 m, rad=4 => scherp per straatblok, alleen baksteen lichte chroma-boost)
    acc_fc, w_fc = splat_grid(fac_col_pts, sigma=18.0, rad=4, ch=3)
    v_fc = w_fc > 0.06
    rgb_fc = np.zeros((GH, GW, 3), dtype=np.float64)
    rgb_fc[v_fc] = acc_fc[v_fc] / w_fc[v_fc, None]
    flum = srgb_to_lum(rgb_fc[..., 0], rgb_fc[..., 1], rgb_fc[..., 2])[..., None]
    fm_r = fm_norm[..., 0]
    brick_ness = np.clip((0.32 - fm_r) / 0.32, 0.0, 1.0)
    chroma_k = 1.0 + 0.12 * brick_ness[..., None]
    rgb_fc[v_fc] = np.clip(flum[v_fc] + (rgb_fc[v_fc] - flum[v_fc]) * chroma_k[v_fc], 42.0, 238.0)
    a_fc = np.where(v_fc, np.clip(1.0 - np.exp(-w_fc * 0.95), 0.0, 1.0) * 240.0, 0.0)
    kb_fc = save_rgba(args.out_dir / "gevelkleur.png", np.round(rgb_fc).astype(np.uint8), np.round(a_fc).astype(np.uint8), v_fc, (145, 118, 98))

    print(
        f"Opgeslagen ({GW}x{GH} @ {STEP:.0f} m/px):\n"
        f"  straatkleur.png: {kb_rc:.1f} kB (dekking {v_rc.mean()*100:.1f}%)\n"
        f"  straatmat.png  : {kb_rm:.1f} kB (dekking {v_rm.mean()*100:.1f}%)\n"
        f"  gevelkleur.png : {kb_fc:.1f} kB (dekking {v_fc.mean()*100:.1f}%)\n"
        f"  gevelmat.png   : {kb_fm:.1f} kB (dekking {v_fm.mean()*100:.1f}%)",
        flush=True,
    )

    if args.audit:
        audit_list = []
        for srec in street_stats.values():
            rrgb = np.mean(srec["road_rgb"], axis=0).tolist() if srec["road_rgb"] else None
            rmat = np.mean(srec["road_mat"], axis=0).tolist() if srec["road_mat"] else None
            frgb = np.mean(srec["fac_rgb"], axis=0).tolist() if srec["fac_rgb"] else None
            fmat = np.mean(srec["fac_mat"], axis=0).tolist() if srec["fac_mat"] else None
            audit_list.append({
                "name": srec["name"],
                "slug": srec["slug"],
                "road_classes": srec["road_classes"],
                "shots": srec["shots"],
                "road_rgb": [round(v, 1) for v in rrgb] if rrgb else None,
                "road_mat": [round(v, 3) for v in rmat] if rmat else None,
                "fac_rgb": [round(v, 1) for v in frgb] if frgb else None,
                "fac_mat": [round(v, 3) for v in fmat] if fmat else None,
            })
        args.audit.parent.mkdir(parents=True, exist_ok=True)
        args.audit.write_text(json.dumps({"total_streets": len(audit_list), "streets": audit_list}, indent=1), encoding="utf-8")
        print(f"Audit opgeslagen: {args.audit} ({len(audit_list)} straten)", flush=True)


if __name__ == "__main__":
    main()
