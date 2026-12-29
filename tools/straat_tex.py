#!/usr/bin/env python3
"""Genereert naadloze, tegelbare 1024x1024 PBR-texturen voor Nederlandse straten en baksteen.

Uitvoer in game/tex/:
- asphalt.jpg / asphalt_n.jpg   (3.0 m x 3.0 m — ZOAB/DAB mineraal aggregaat)
- klinker.jpg / klinker_n.jpg   (1.6 m x 1.6 m — Nederlands keper-/elleboogverband)
- tegel.jpg   / tegel_n.jpg     (1.8 m x 1.8 m — 6x6 stoeptegels 30x30 cm halfsteens)
- plein.jpg   / plein_n.jpg     (2.4 m x 2.4 m — 6x4 granietplaten 40x60 cm multi-tone)
- baksteen.jpg / baksteen_n.jpg (1.76 x 0.96 m — 8x16 Waalformaat 22x6 cm)

Encodering passend bij game/engine/wereld/gevelstijl.js:
- Albedo JPG (sRGB): gekalibreerd op lineair gemiddelde ~0.23 (de shader deelt door 0.23!)
- Normal/Roughness JPG (lineair): R = 0.5 + 0.5*nx, G = 0.5 + 0.5*ny, B = roughness
"""
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "game" / "tex"
N = 1024


def srgb_to_lin(c: np.ndarray) -> np.ndarray:
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lin_to_srgb(c: np.ndarray) -> np.ndarray:
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1.0 / 2.4) - 0.055)


def calibrate_albedo(lin_rgb: np.ndarray, target_lum: float = 0.23) -> np.ndarray:
    """Schaal lineaire RGB zodat gemiddelde luminantie rond target_lum ligt (zonder clipping)."""
    lum = 0.2126 * lin_rgb[..., 0] + 0.7152 * lin_rgb[..., 1] + 0.0722 * lin_rgb[..., 2]
    m = float(lum.mean())
    if m > 1e-5:
        lin_rgb = lin_rgb * (target_lum / m)
    return np.clip(lin_rgb, 0.01, 0.96)


def height_to_normal(h: np.ndarray, strength: float = 1.0) -> tuple[np.ndarray, np.ndarray]:
    """Bereken naadloze (nx, ny) uit periodieke hoogtekaart h."""
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5 * strength
    nx = -dx
    ny = dy  # OpenGL +Y omhoog
    nz = np.ones_like(nx)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    return nx * inv, ny * inv


def save_pair(name: str, lin_rgb: np.ndarray, height: np.ndarray, rough: np.ndarray, n_strength: float) -> None:
    lin_rgb = calibrate_albedo(lin_rgb, 0.23)
    srgb = np.clip(np.round(lin_to_srgb(lin_rgb) * 255.0), 0, 255).astype(np.uint8)
    Image.fromarray(srgb, mode="RGB").save(OUT / f"{name}.jpg", quality=92, subsampling=0)

    nx, ny = height_to_normal(height, n_strength)
    nr = np.empty((N, N, 3), dtype=np.uint8)
    nr[..., 0] = np.clip(np.round((0.5 + 0.5 * nx) * 255.0), 0, 255).astype(np.uint8)
    nr[..., 1] = np.clip(np.round((0.5 + 0.5 * ny) * 255.0), 0, 255).astype(np.uint8)
    nr[..., 2] = np.clip(np.round(np.clip(rough, 0.05, 1.0) * 255.0), 0, 255).astype(np.uint8)
    Image.fromarray(nr, mode="RGB").save(OUT / f"{name}_n.jpg", quality=90, subsampling=0)

    lum = 0.2126 * lin_rgb[..., 0] + 0.7152 * lin_rgb[..., 1] + 0.0722 * lin_rgb[..., 2]
    print(
        f"  {name:9s}: lin_mean={lum.mean():.3f}  sRGB_mean={srgb.mean(axis=(0,1)).round(1)}  "
        f"rough=({rough.min():.2f}..{rough.max():.2f})"
    )


def tileable_noise(rng: np.random.Generator, cells: int, out_size: int = N) -> np.ndarray:
    """Periodieke value noise op raster van `cells x cells`, vloeiend opgeschaald via FFT/bilinear."""
    grid = rng.standard_normal((cells, cells)).astype(np.float32)
    yy = np.linspace(0, cells, out_size, endpoint=False, dtype=np.float32)
    xx = np.linspace(0, cells, out_size, endpoint=False, dtype=np.float32)
    iy = np.floor(yy).astype(np.int32)
    ix = np.floor(xx).astype(np.int32)
    fy = yy - iy
    fx = xx - ix
    # Smoothstep
    sy = fy * fy * (3.0 - 2.0 * fy)
    sx = fx * fx * (3.0 - 2.0 * fx)
    iy1 = (iy + 1) % cells
    ix1 = (ix + 1) % cells

    a = grid[np.ix_(iy, ix)]
    b = grid[np.ix_(iy, ix1)]
    c = grid[np.ix_(iy1, ix)]
    d = grid[np.ix_(iy1, ix1)]

    top = a + (b - a) * sx[None, :]
    bot = c + (d - c) * sx[None, :]
    res = top + (bot - top) * sy[:, None]
    std = float(res.std())
    return res / std if std > 1e-6 else res


def fbm_tileable(rng: np.random.Generator, freqs: list[tuple[int, float]]) -> np.ndarray:
    out = np.zeros((N, N), dtype=np.float32)
    wsum = 0.0
    for f, w in freqs:
        out += tileable_noise(rng, f) * w
        wsum += w
    return out / max(1e-6, wsum)


def hash2d(ix: np.ndarray, iy: np.ndarray, seed: int = 0) -> np.ndarray:
    h = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = h ^ (h >> 16)
    return (h & 0xFFFFFF).astype(np.float32) / float(0x1000000)


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def make_asphalt(rng: np.random.Generator) -> None:
    """ZOAB/DAB asfalt (3.0 m x 3.0 m): scherp mineraal aggregaat, subtiele wielsporen, micro-poriën."""
    fine = rng.standard_normal((N, N)).astype(np.float32)
    # Korte-afstand aggregaatkorrels (~3-8 mm)
    agg_s = fbm_tileable(rng, [(256, 0.55), (128, 0.35), (64, 0.10)])
    agg_m = fbm_tileable(rng, [(64, 0.5), (32, 0.35), (16, 0.15)])
    macro = fbm_tileable(rng, [(8, 0.55), (4, 0.45)])

    # Basalt (donker) + kwarts/porfier spikkels (licht/warm) — scherpere Nederlandse ZOAB-korrel
    speck_q = np.clip(tileable_noise(rng, 256) * 0.55 + fine * 0.72, -3.5, 3.5)
    quartz = (speck_q > 1.25).astype(np.float32) * (0.34 + 0.30 * np.clip(speck_q - 1.25, 0, 1.5))
    basalt = (speck_q < -1.00).astype(np.float32) * 0.30
    pores = (agg_s < -0.95).astype(np.float32) * 0.30
    amber = (tileable_noise(rng, 200) > 1.75).astype(np.float32) * 0.22

    # Neutraal-warm steengrijs basis met uitgesproken mineraal aggregaat
    base_v = 0.228 * (1.0 + 0.16 * agg_s + 0.08 * agg_m + 0.05 * macro)
    r = base_v * 1.02 + quartz * 0.28 + amber * 0.24 - basalt * 0.14 - pores * 0.14
    g = base_v * 1.00 + quartz * 0.27 + amber * 0.16 - basalt * 0.14 - pores * 0.14
    b = base_v * 0.96 + quartz * 0.24 + amber * 0.08 - basalt * 0.13 - pores * 0.13

    # Heel lichte slijtage-/polijstvariatie
    pol = smoothstep(-0.3, 1.3, agg_m + 0.4 * macro)
    lin = np.stack([r, g, b], axis=-1)
    lin = np.clip(lin, 0.02, 0.85)

    # Hoogtekaart met echte korrelruwheid en micro-poriën
    height = 0.50 + 0.28 * agg_s + 0.16 * np.clip(fine, -2, 2) + 0.20 * quartz - 0.28 * pores
    rough = 0.70 + 0.20 * (1.0 - pol) + 0.09 * pores - 0.14 * quartz
    rough = np.clip(rough, 0.65, 0.94)
    save_pair("asphalt", lin, height, rough, n_strength=4.8)


def make_klinker(rng: np.random.Generator) -> None:
    """Nederlands keper-/elleboogverband (1.6 m x 1.6 m) met 21x10.5 cm klinkers."""
    # Exacte periodieke eenheid: 8 eenheden = 1.6 m -> 1 cel = 0.20 m (bijna exact 21x10.5 cm waal/dikformaat)
    # In keperverband op 16x16 halve cellen (elke klinker = 2x1 cellen = 20x10 cm)
    M = 16
    u = (np.arange(N, dtype=np.float32) / N) * M
    v = (np.arange(N, dtype=np.float32) / N) * M
    uu, vv = np.meshgrid(u, v)

    iu = np.floor(uu).astype(np.int32)
    iv = np.floor(vv).astype(np.int32)
    fu = uu - iu
    fv = vv - iv

    # Keperverband: diagonaal (iu + iv) % 2 bepaalt of klinker liggend (2x1) of staand (1x2) is
    # Let op: om naadloos te tegelen moet M even zijn (16 is even!).
    diag = (iu + iv) & 1
    # Voor consistente brick-ID over beide halve cellen van elke steen:
    # - diag==0: liggende steen start bij (iu, iv), beslaat ook (iu+1, iv) waar diag==1?
    # Klassiek herringbone formula (altijd waterdicht en 100% periodiek voor even M):
    p = (iu + iv) % 4
    # In een 2x1 / 1x2 keperpatroon:
    # p in {0, 1}: liggende steen met anker (iu - p, iv)
    # p in {2, 3}: staande steen met anker (iu, iv - (p - 2))
    # Controle: voor (iu, iv) met p==0 -> linkerhelft; (iu+1, iv) heeft p==1 -> rechterhelft.
    #           voor (iu, iv) met p==2 -> bovenhelft; (iu, iv+1) heeft p==3 -> onderhelft.
    horiz = p < 2
    bid_x = np.where(horiz, (iu - p) % M, iu % M)
    bid_y = np.where(horiz, iv % M, (iv - (p - 2)) % M)

    # Lokale coördinaten binnen de 2x1 steen: s in [0..2], t in [0..1]
    s = np.where(horiz, fu + p.astype(np.float32), fv + (p - 2).astype(np.float32))
    t = np.where(horiz, fv, fu)

    # Voegbreedte & facet (smalle Nederlandse zandvoeg ~4 mm op 10 cm = 0.04 in cel-eenheden)
    d_edge = np.minimum(np.minimum(s, 2.0 - s), np.minimum(t, 1.0 - t))
    joint = 1.0 - smoothstep(0.022, 0.046, d_edge)
    bevel = smoothstep(0.032, 0.115, d_edge)

    # Per-steen variatie (warm Hollands zand/taupe/steen, géén vlak grijs!)
    h1 = hash2d(bid_x, bid_y, 11)
    h2 = hash2d(bid_x, bid_y, 23)
    h3 = hash2d(bid_x, bid_y, 37)

    grain = fbm_tileable(rng, [(256, 0.50), (128, 0.30), (32, 0.20)])
    macro = fbm_tileable(rng, [(8, 0.6), (4, 0.4)])
    wear = smoothstep(-0.2, 1.2, macro)

    # Rustiger Nederlands betonklinker-palet (warme zand-taupe tint, géén bonte blokjes)
    l_var = 0.89 + 0.22 * h1
    warm = (h2 - 0.40) * 0.11
    br = l_var * (1.03 + warm)
    bg = l_var * (1.00 + warm * 0.35)
    bb = l_var * (0.94 - warm * 0.55)
    cool = (h3 > 0.82).astype(np.float32) * 0.06
    br *= 1.0 - cool * 0.6
    bg *= 1.0 - cool * 0.4
    bb *= 1.0 - cool * 0.1

    stone_lin = np.stack([br, bg, bb], axis=-1) * 0.238 * (1.0 + 0.11 * grain[..., None])
    # Iets diepere, realistische zandvoeg
    sand_n = fbm_tileable(rng, [(256, 0.7), (64, 0.3)])
    sand = np.stack([
        0.132 + 0.025 * sand_n,
        0.118 + 0.022 * sand_n,
        0.095 + 0.020 * sand_n,
    ], axis=-1)

    # Donkere contactschaduw in de rand van de facet
    edge_ao = 0.66 + 0.34 * bevel
    lin = stone_lin * edge_ao[..., None] * (1.0 - joint[..., None]) + sand * joint[..., None]

    height = 0.10 * (1.0 - joint) + 0.66 * bevel + 0.055 * grain * (1.0 - joint) + 0.04 * sand_n * joint
    rough = 0.68 + 0.16 * (1.0 - bevel) + 0.08 * (1.0 - wear) + 0.06 * joint + 0.03 * h2
    rough = np.clip(rough, 0.64, 0.94)
    save_pair("klinker", lin, height, rough, n_strength=5.6)


def make_tegel(rng: np.random.Generator) -> None:
    """Nederlandse 30x30 cm betonnen stoeptegels (1.8 m x 1.8 m = 6x6 tegels, halfsteens)."""
    M = 6
    u = (np.arange(N, dtype=np.float32) / N) * M
    v = (np.arange(N, dtype=np.float32) / N) * M
    uu, vv = np.meshgrid(u, v)

    row = np.floor(vv).astype(np.int32)
    uu_s = (uu + 0.5 * (row & 1)) % M
    col = np.floor(uu_s).astype(np.int32)
    fu = uu_s - col
    fv = vv - row

    d_edge = np.minimum(np.minimum(fu, 1.0 - fu), np.minimum(fv, 1.0 - fv))
    # Dunne voeg (~5 mm op 30 cm = 0.017) + nette facet
    joint = 1.0 - smoothstep(0.010, 0.022, d_edge)
    bevel = smoothstep(0.015, 0.052, d_edge)

    h1 = hash2d(col, row, 53)
    h2 = hash2d(col, row, 71)
    grain = fbm_tileable(rng, [(256, 0.55), (128, 0.30), (32, 0.15)])
    macro = fbm_tileable(rng, [(8, 0.55), (4, 0.45)])
    micro = rng.standard_normal((N, N)).astype(np.float32)

    # Subtiele warme/koele betontegel-variatie per tegel
    lv = 0.87 + 0.25 * h1
    wm = (h2 - 0.5) * 0.08
    stone = np.stack([
        lv * (1.01 + wm),
        lv * 1.00,
        lv * (0.98 - wm),
    ], axis=-1) * 0.238 * (1.0 + 0.085 * grain[..., None] + 0.045 * macro[..., None] + 0.022 * micro[..., None])

    # Zandige/licht bemoste voeg
    moss_m = smoothstep(0.45, 1.45, fbm_tileable(rng, [(16, 0.6), (32, 0.4)]))
    sand = np.stack([0.105 + 0.02 * grain, 0.100 + 0.02 * grain, 0.082 + 0.015 * grain], axis=-1)
    moss = np.stack([0.055, 0.082, 0.036], axis=-1)
    seam_col = sand * (1.0 - 0.45 * moss_m[..., None]) + moss * (0.45 * moss_m[..., None])

    lin = stone * (0.80 + 0.20 * bevel[..., None]) * (1.0 - joint[..., None]) + seam_col * joint[..., None]
    height = 0.15 * (1.0 - joint) + 0.68 * bevel + 0.035 * grain * (1.0 - joint) + 0.015 * (h1 - 0.5) * (1.0 - joint)
    rough = 0.72 + 0.13 * (1.0 - bevel) + 0.08 * joint + 0.04 * (grain * 0.5 + 0.5)
    rough = np.clip(rough, 0.68, 0.92)
    save_pair("tegel", lin, height, rough, n_strength=4.8)


def make_plein(rng: np.random.Generator) -> None:
    """Cityplaza/Raadstede architecturale granietplaten (2.4 m x 2.4 m = 6x4 platen van 40x60 cm)."""
    NX, NY = 4, 6  # 4 kolommen x 6 rijen = 60 x 40 cm platen op 2.4 x 2.4 m
    u = (np.arange(N, dtype=np.float32) / N) * NX
    v = (np.arange(N, dtype=np.float32) / N) * NY
    uu, vv = np.meshgrid(u, v)

    row = np.floor(vv).astype(np.int32)
    # Strak architecturaal verband (halfsteens per rij zoals Raadstede #1)
    uu_s = (uu + 0.5 * (row & 1)) % NX
    col = np.floor(uu_s).astype(np.int32)
    fu = uu_s - col
    fv = vv - row

    # Metrische randafstand (cm-proportioneel)
    dx_m = np.minimum(fu, 1.0 - fu) * 0.60
    dy_m = np.minimum(fv, 1.0 - fv) * 0.40
    d_m = np.minimum(dx_m, dy_m)
    joint = 1.0 - smoothstep(0.003, 0.0065, d_m)
    bevel = smoothstep(0.004, 0.014, d_m)

    h1 = hash2d(col, row, 101)
    h2 = hash2d(col, row, 131)
    # Raadstede multi-tone ritme: lichtgrijs (~42%), middengrijs (~34%), dieper leigrijs/antraciet (~24%)
    tone = np.where(h1 < 0.42, 1.16, np.where(h1 < 0.76, 0.88, 0.56))
    tone = tone * (0.93 + 0.14 * h2)

    # Fijne granietspikkel (kwarts + glimmer)
    speck = tileable_noise(rng, 256)
    micro = rng.standard_normal((N, N)).astype(np.float32)
    grain = fbm_tileable(rng, [(128, 0.5), (64, 0.3), (16, 0.2)])
    glint = (micro > 1.85).astype(np.float32) * 0.13
    dark_f = (speck < -1.25).astype(np.float32) * 0.14

    base = 0.225 * tone * (1.0 + 0.09 * grain + 0.05 * speck) + glint - dark_f * 0.08
    warm = (h2 - 0.5) * 0.025
    stone = np.stack([base * (1.0 + warm), base, base * (1.0 - warm * 0.6)], axis=-1)
    seam_col = np.stack([0.062 + 0.012 * grain, 0.062 + 0.012 * grain, 0.060 + 0.012 * grain], axis=-1)

    lin = stone * (0.86 + 0.14 * bevel[..., None]) * (1.0 - joint[..., None]) + seam_col * joint[..., None]
    height = 0.12 * (1.0 - joint) + 0.72 * bevel + 0.025 * speck * (1.0 - joint) + 0.012 * (h1 - 0.5)
    rough = 0.58 + 0.12 * (1.0 - bevel) + 0.08 * (tone < 0.7).astype(np.float32) + 0.08 * joint + 0.03 * grain
    rough = np.clip(rough, 0.55, 0.78)
    save_pair("plein", lin, height, rough, n_strength=4.0)


def make_baksteen(rng: np.random.Generator) -> None:
    """Waalformaat metselwerk (1.76 x 0.96 m = 8x16 stenen, heldere dieper liggende voeg)."""
    NX, NY = 8, 16
    u = (np.arange(N, dtype=np.float32) / N) * NX
    v = (np.arange(N, dtype=np.float32) / N) * NY
    uu, vv = np.meshgrid(u, v)

    row = np.floor(vv).astype(np.int32)
    uu_s = (uu + 0.5 * (row & 1)) % NX
    col = np.floor(uu_s).astype(np.int32)
    fu = uu_s - col
    fv = vv - row

    # Voegbreedte: 10 mm lint- en stootvoeg (op 220 x 60 mm => 0.045 en 0.167)
    dx_m = np.minimum(fu, 1.0 - fu) * 0.220
    dy_m = np.minimum(fv, 1.0 - fv) * 0.060
    d_m = np.minimum(dx_m, dy_m)
    joint = 1.0 - smoothstep(0.0040, 0.0068, d_m)
    bevel = smoothstep(0.0052, 0.0110, d_m)

    h1 = hash2d(col, row, 211)
    h2 = hash2d(col, row, 229)
    h3 = hash2d(col, row, 241)

    grain = fbm_tileable(rng, [(256, 0.45), (128, 0.35), (32, 0.20)])
    pitting = (tileable_noise(rng, 256) < -1.1).astype(np.float32) * 0.25
    # Subtiele bakvariatie per steen (neutraal genoeg zodat brickCol/uGevel de tint stuurt!)
    bv = 0.72 + 0.50 * h1
    # Soms een wat dieper/donkerder gebakken steen
    bv *= np.where(h3 > 0.90, 0.68, 1.0)
    warm = (h2 - 0.45) * 0.10
    brick = np.stack([
        bv * (1.03 + warm),
        bv * (0.99 + warm * 0.2),
        bv * (0.95 - warm * 0.6),
    ], axis=-1) * 0.225 * (1.0 + 0.14 * grain[..., None] - 0.14 * pitting[..., None])

    # Duidelijke, iets lichtere kalkcement-voeg zoals op Raadstede/Schakelstede/Bazuinlaan
    mg = fbm_tileable(rng, [(256, 0.65), (64, 0.35)])
    mortar = np.stack([
        0.31 + 0.045 * mg,
        0.30 + 0.042 * mg,
        0.275 + 0.038 * mg,
    ], axis=-1)

    lin = brick * (0.86 + 0.14 * bevel[..., None]) * (1.0 - joint[..., None]) + mortar * joint[..., None]
    height = 0.08 * (1.0 - joint) + 0.70 * bevel + 0.08 * grain * (1.0 - joint) - 0.08 * pitting * (1.0 - joint) + 0.03 * mg * joint
    rough = 0.74 + 0.16 * joint + 0.08 * (grain * 0.5 + 0.5) + 0.04 * pitting
    rough = np.clip(rough, 0.70, 0.96)
    save_pair("baksteen", lin, height, rough, n_strength=6.2)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(20261227)
    print("Genereer naadloze 1024x1024 PBR-texturen in", OUT)
    make_asphalt(rng)
    make_klinker(rng)
    make_tegel(rng)
    make_plein(rng)
    make_baksteen(rng)
    print("Klaar.")


if __name__ == "__main__":
    main()
