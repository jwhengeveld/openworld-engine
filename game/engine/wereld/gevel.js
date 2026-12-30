// Gevels dichtbij: kozijnen, balkons, dakranden en schoorstenen als echte vormen.
// Draait in de hulpdraad (tegelwerk.js), dus zonder three.js. De maten zijn die van de gevelshader in gevelstijl.js.
import { inGat, BINNENGEVEL, PANDGAT, HOLTE, KAALDAK } from '../kern/stad.js';
import { h11, ANT, plant, STY, DOEK, WIT, ZINK, pick, Bk, losseDeur } from './gevelbouw.js';
import { daken, dakRGB, meng, glad, roofCell, dakenOpnieuw } from './geveldak.js';
export { h11 } from './gevelbouw.js';

/** ligt deze plek onder het dak van een winkelcentrum? daar staan geen buitengevels */
const inHal = (x, z) =>
  !!inGat(BINNENGEVEL.vak || [], x, z) ||
  (BINNENGEVEL.rond || []).some(([cx, cz, r, zt]) => z < zt && Math.hypot(x - cx, z - cz) < r);
/** ligt dit dakvlak in een inrit, onderdoorgang of kelder, of is het een kaal dak (stad.json gaten)? daar staan geen dakspullen */
export const inRuimte = (x, z, y) =>
  PANDGAT.some(g => x > g[0] - 0.5 && x < g[1] + 0.5 && z > g[2] - 0.5 && z < g[3] + 0.5 && y < g[4]) ||
  HOLTE.some(g => x > g[0] && x < g[1] && z > g[2] && z < g[3] && y < g[5]) ||
  !!inGat(KAALDAK, x, z);
/** hoge bovenbouw boven een plint (vlag 64): kozijnen en balkons op de ramen die world.js daar tekent. Niets onder de 4,6 m, en geen balkon door een lager dak heen */
function bovenbouw(b, w, S) {
  const { s, W, H, fl, sd, bk } = w,
    side = fl % 4;
  if (side < 1 || W < 1.35 || s === 9 || s === 10 || s === 12 || !(S[2] > 0.1) || (fl & 16 && s <= 3)) return;
  if (
    BOVEN.some(
      o =>
        o.s === s &&
        Math.abs(o.x - w.x) < 0.6 &&
        Math.abs(o.z - w.z) < 0.6 &&
        Math.abs(o.y - w.y) < 0.6 &&
        Math.abs(o.W - W) < 0.6
    )
  )
    return;
  BOVEN.push(w); // een wand in stukken telt één keer
  const fh = S[0],
    nF = Math.max(1, Math.floor((H + 0.45) / fh)),
    marg = W < S[1] * 1.4 ? 0.1 : 0.35,
    nc = Math.max(1, Math.floor((W - 2 * marg) / S[1] + 0.35)),
    cw = (W - 2 * marg) / nc,
    hb = h11(bk * 1.37 + 0.3),
    seed = sd * 13.7 + bk * 3.1 + W,
    woon = (s <= 5 || s === 7) && side < 3 && W > 3.2;
  const ax = w.x + (w.tx * W) / 2,
    az = w.z + (w.tz * W) / 2,
    R = W / 2 + 3,
    L = daken().filter(
      p =>
        Math.max(p[0][0], p[1][0], p[2][0]) > ax - R &&
        Math.min(p[0][0], p[1][0], p[2][0]) < ax + R &&
        Math.max(p[0][2], p[1][2], p[2][2]) > az - R &&
        Math.min(p[0][2], p[1][2], p[2][2]) < az + R
    );
  const dakOp = (u, a) => {
    const x = w.x + w.tx * u + w.nx * a,
      z = w.z + w.tz * u + w.nz * a;
    let h = -1e9;
    for (const p of L) {
      const q = opTri(p, x, z);
      if (q > h) h = q;
    }
    return h;
  };
  const erAchter = (u, y) => dakOp(u, -0.6) > w.y + y - 0.4,
    open = new Map(); // zonder dak erachter staat daar geen wand: H geldt voor het hele pand
  const vrij = (u, y) =>
    [0.5, 1.2].every(
      a =>
        w.y + y - grond(w.x + w.tx * u + w.nx * a, w.z + w.tz * u + w.nz * a) > 2.6 && !(dakOp(u, a) > w.y + y - 0.25)
    );
  for (let fi = Math.floor(4.6 / fh) + 1; fi < nF; fi++)
    for (let ci = 0; ci < nc; ci++) {
      const cid = ci + fi * 17 + sd * 131,
        hc = h11(cid * 0.731),
        cx = marg + (ci + 0.5) * cw;
      let ww = Math.min(S[2], cw - 0.28),
        wh = S[3],
        sl = S[4];
      if (s === 6 || s === 11) ww = cw - (s === 11 ? 0.12 : 0.08);
      if (s === 1 && (ci + Math.floor(hb * 2)) % 2 && hb > 0.35) ww *= 0.55;
      if (s === 7) {
        if (!(hb < 0.45 || H > 7.8)) continue;
        ww = Math.min(1.7, cw - 0.5);
        wh = 1.6;
        sl = 1.2;
      }
      if (s === 8 && (hc <= 0.35 || side > 2)) continue;
      const u0 = cx - ww / 2,
        u1 = cx + ww / 2,
        v0 = fi * fh + sl,
        v1 = v0 + wh;
      if (v1 > H || ww < 0.3 || !erAchter(u0, v1) || !erAchter(u1, v1) || dakOp(cx, 0.15) > w.y + v0 - 0.1) continue;
      if (s !== 6)
        b.col(s === 0 || s === 2 ? [0.34, 0.33, 0.31] : s === 1 ? [0.16, 0.08, 0.06] : ANT, 0.6).box(
          u0 - 0.07,
          u1 + 0.07,
          v0 - 0.08,
          v0 - 0.005,
          -0.02,
          0.085
        );
      if (s === 3 || s === 5 || s === 7)
        b.col(ANT, 0.4, 0.3)
          .box(u0 - 0.05, u0, v0, v1, -0.02, 0.045)
          .box(u1, u1 + 0.05, v0, v1, -0.02, 0.045)
          .box(u0 - 0.05, u1 + 0.05, v1, v1 + 0.05, -0.02, 0.055);
      if (s === 0) b.col([0.4, 0.39, 0.36], 0.7).box(u0 - 0.1, u1 + 0.1, v1, v1 + 0.2, -0.02, 0.035);
      if (!woon || ci % 2 || cw < 1.7) continue;
      // balkon: vloer net zo hoog dat het hek onder het raam uitkomt, met een deur ernaartoe
      const y = fi * fh + Math.max(0, sl - 0.95),
        a = Math.max(0.05, cx - Math.min(1.45, cw * 0.62)),
        z = Math.min(W - 0.05, cx + Math.min(1.45, cw * 0.62)),
        D = 1.2;
      if (!open.has(y + ':' + ci)) open.set(y + ':' + ci, vrij(a, y) && vrij(z, y));
      if (!open.get(y + ':' + ci)) continue;
      if (v0 - y > 0.3)
        b.col([0.02, 0.028, 0.035], 0.12, 0.2).box(u0, Math.min(u1, u0 + 0.9), y, v0 - 0.085, -0.02, 0.03);
      b.col([0.4, 0.39, 0.37], 0.8).box(a, z, y - 0.18, y - 0.01, 0, D);
      if (hb < 0.5) {
        b.col([0.03, 0.035, 0.04], 0.35, 0.6);
        for (let k = 0; k <= (z - a) / 0.16; k++)
          b.box(a + k * 0.16, a + k * 0.16 + 0.018, y, y + 1.05, D - 0.03, D - 0.012, true);
        for (let d = 0.1; d < D; d += 0.16)
          b.box(a, a + 0.018, y, y + 1.05, d, d + 0.018).box(z - 0.018, z, y, y + 1.05, d, d + 0.018);
      } else
        b.col(hb < 0.75 ? [0.22, 0.3, 0.3] : [0.4, 0.36, 0.28], 0.12)
          .box(a, z, y + 0.08, y + 1.0, D - 0.04, D - 0.02, true)
          .box(a, a + 0.02, y + 0.08, y + 1, 0.05, D - 0.02, true)
          .box(z - 0.02, z, y + 0.08, y + 1, 0.05, D - 0.02, true);
      b.col(ANT, 0.35, 0.6)
        .box(a, z, y + 1.04, y + 1.09, D - 0.05, D + 0.01, true)
        .box(a, a + 0.05, y + 1.04, y + 1.09, 0, D)
        .box(z - 0.05, z, y + 1.04, y + 1.09, 0, D);
      const q = seed + fi * 5 + ci;
      if (h11(q) < 0.3) plant(b, a + 0.35, y, D - 0.35, q, 1.3);
    }
}
/** wat er om een losse deur heen zit: kozijn, stoepje, mat, luifel en lamp. De deur zelf tekent de gevelshader (vlag 128) */
function deurwerk(b, w, d, g) {
  const { s, H, sd, bk } = w,
    voor = w.fl % 4 === 1 || s > 3,
    k = h11(sd * 13.7 + bk * 3.1 + w.W),
    a = d.c - d.b / 2,
    z = d.c + d.b / 2,
    h = s === 12 ? 2.95 : s <= 3 ? 2.46 : s === 8 ? 2.12 : 2.42;
  if (s === 9 || h > H - 0.1) return;
  // het kozijn steekt een stukje voor de muur uit
  if (s !== 12)
    b.col(s <= 3 ? (k < 0.5 ? WIT : ANT) : ANT, 0.45)
      .box(a - 0.09, a - 0.02, g, h, -0.02, 0.05)
      .box(z + 0.02, z + 0.09, g, h, -0.02, 0.05)
      .box(a - 0.09, z + 0.09, h, h + 0.07, -0.02, 0.06);
  b.col([0.36, 0.35, 0.33], 0.8).box(a - 0.15, z + 0.15, g - 0.05, g + 0.045, 0, s <= 3 ? 0.42 : 0.7);
  b.col([0.05, 0.045, 0.04], 0.98).box(d.c - 0.38, d.c + 0.38, g + 0.045, g + 0.065, 0.06, 0.4);
  if (s === 7 || s === 12 || !voor) return;
  if (!(s === 4 && w.fl % 4 === 1 && H > 4.5) && H > h + 0.35)
    b.col(k < 0.4 ? WIT : ANT, 0.5).box(a - 0.25, z + 0.25, h + 0.1, h + 0.22, 0, s <= 3 ? 0.75 : s === 8 ? 0.7 : 1.3);
  b.col([0.05, 0.05, 0.05], 0.4).box(z + 0.16, z + 0.28, 1.92, 2.12, 0, 0.11);
  b.col([1, 0.72, 0.38], 0.5, 0, 1).box(z + 0.18, z + 0.26, 1.86, 1.94, 0.02, 0.1);
  if (s <= 3) b.col([0.03, 0.05, 0.14], 0.3).box(z + 0.14, z + 0.3, 1.56, 1.72, 0, 0.02);
}
function facade(b, w) {
  const { s, W, H, fl, sd, bk } = w;
  if (
    (w.y < 2.4 && inGat(BINNENGEVEL.kelder || [], w.x + (w.tx * W) / 2, w.z + (w.tz * W) / 2)) ||
    inHal(w.x + (w.tx * W) / 2 + w.nx * 0.7, w.z + (w.tz * W) / 2 + w.nz * 0.7) ||
    inHal(w.x + w.nx * 0.7, w.z + w.nz * 0.7) ||
    inHal(w.x + w.tx * W + w.nx * 0.7, w.z + w.tz * W + w.nz * 0.7)
  )
    return;
  const S = STY[s];
  if (!S || s === 10 || s === 12) return;
  const side = fl % 4,
    top = ((fl >> 3) & 1) > 0,
    gable = ((fl >> 4) & 1) > 0,
    hb = h11(bk * 1.37 + 0.3),
    hs = h11(sd * 2.31 + 0.7);
  if (top && !(fl & 64)) return;
  b.frame([w.x, w.y, w.z], [w.tx, 0, w.tz], [0, 1, 0], [w.nx, 0, w.nz]);
  if (top) return bovenbouw(b, w, S);
  const front = side === 1,
    seed = sd * 13.7 + bk * 3.1 + W;
  const fh = S[0],
    nF0 = Math.max(1, Math.floor((H + 0.45) / fh)),
    rL = H - nF0 * fh,
    laag = s <= 5 && rL > 1.45,
    nF = nF0 + laag,
    /* lage bovenlaag onder een lage goot (zelfde regel als in world.js) */ kL = (fi, sl, wh) =>
      laag && fi === nF - 1 ? Math.min(1, (rL - 0.24) / (sl + wh)) : 1,
    marg = W < S[1] * 1.4 ? 0.1 : 0.35,
    nc = Math.max(1, Math.floor((W - 2 * marg) / S[1] + 0.35)),
    cw = (W - 2 * marg) / nc,
    summer = SZ === 'zomer' || SZ === 'lente';
  if (!gable && !(fl & 32) && W > 1.2 && H > 2) {
    if (s <= 3) {
      b.col(ZINK, 0.45, 0.5).box(-0.05, W + 0.05, H - 0.13, H - 0.01, 0, 0.15);
      if (front || side === 2) b.pipe(0.09, 0.06, 0, H - 0.1, 0.04);
    } else if (s !== 9 && H > 2.6)
      b.col(s === 4 ? [0.42, 0.41, 0.39] : hb < 0.5 ? ANT : ZINK, 0.4, 0.4).box(
        -0.06,
        W + 0.06,
        H - 0.22,
        H + 0.1,
        -0.06,
        0.07,
        true
      );
    else if (s === 9) b.col(ANT, 0.5).box(-0.04, W + 0.04, H - 0.12, H + 0.04, -0.05, 0.05, true);
  }
  if (side < 1 || W < 1.35 || s === 9) {
    return;
  }
  const fGrond = u => {
    const g = grond(w.x + w.tx * u + w.nx * 0.6, w.z + w.tz * u + w.nz * 0.6) - w.y;
    return Math.abs(g) < 0.8 ? g : 0;
  };
  const los = fl & 128 ? losseDeur(W, s, (fl >> 8) & 15) : null;
  if (los) deurwerk(b, w, los, fGrond(los.c));
  /** de kolom waar de losse deur zit heeft beneden geen raam */
  const bijDeur = (fi, cx) => los && !fi && s !== 8 && Math.abs(cx - los.c) < 0.1;
  const isBay = !top && side === 1 && s <= 3 && W > 3.2 && !gable;
  const dw = 1.02;
  if (gable && s <= 3) {
    if (!(side === 1 && W > 4.2)) return;
    // straatzijde kopgevel: raamdorpels op begane grond en 1e verdieping in de puntgevel
    for (let fi = 0; fi < nF; fi++)
      for (let ci = 0; ci < nc; ci++) {
        const kl = kL(fi, S[4], S[3]),
          ww = Math.min(S[2], cw - 0.28),
          wh = S[3] * kl,
          sl = S[4] * kl,
          cx = marg + (ci + 0.5) * cw;
        const u0 = cx - ww / 2,
          u1 = cx + ww / 2,
          v0 = fi * fh + sl,
          v1 = v0 + wh;
        if (v1 > H - 0.1 || bijDeur(fi, cx)) continue;
        b.col(s === 0 || s === 2 ? [0.34, 0.33, 0.31] : s === 1 ? [0.16, 0.08, 0.06] : ANT, 0.6).box(
          u0 - 0.07,
          u1 + 0.07,
          v0 - 0.08,
          v0 - 0.005,
          -0.02,
          0.085
        );
        if (s === 0) b.col([0.4, 0.39, 0.36], 0.7).box(u0 - 0.1, u1 + 0.1, v1, v1 + 0.2, -0.02, 0.035);
      }
    const gWins =
      W > 5.4
        ? [
            [W * 0.5 - 0.95, 1.05],
            [W * 0.5 + 0.95, 1.05],
          ]
        : [[W * 0.5, 1.3]];
    const slopeTop = Math.max(0, W * 0.5 - 1.7 * 0.78 - 0.35);
    for (const [gx, gw] of gWins) {
      if (Math.abs(gx - W * 0.5) + gw * 0.45 > slopeTop + 0.35) continue;
      const u0 = Math.max(W * 0.5 - slopeTop, gx - gw / 2),
        u1 = Math.min(W * 0.5 + slopeTop, gx + gw / 2);
      if (u1 - u0 < 0.4) continue;
      b.col(s === 0 || s === 2 ? [0.34, 0.33, 0.31] : s === 1 ? [0.16, 0.08, 0.06] : ANT, 0.6).box(
        u0 - 0.06,
        u1 + 0.06,
        H + 0.37,
        H + 0.445,
        -0.02,
        0.085
      );
    }
    return;
  }
  if (isBay) {
    const nH = W > 8.2 ? Math.max(1, Math.floor(W / 5.4 + 0.35)) : 1,
      hw = W / nH;
    for (let hi = 0; hi < nH; hi++) {
      const bx0 = hi * hw,
        doorL = (hi + (hs >= 0.5 ? 1 : 0)) % 2 === 0;
      const dx = doorL ? 0.48 : hw - 0.48 - dw,
        a0 = doorL ? dx + dw + 0.26 : 0.3,
        a1 = doorL ? hw - 0.3 : dx - 0.26;
      const w0 = Math.min(a1 - a0, s === 0 ? 1.65 : 2.65),
        c0 = (a0 + a1) * 0.5;
      const baySeed = seed + hi * 29.3;
      // 3D raamdorpels, zonneschermen & bloembakken per huisstramien (exact gelijk aan world.js)
      for (let fi = 0; fi < nF; fi++) {
        const wins = [];
        if (fi === 0) {
          if (w0 > 0.7) wins.push([c0, w0, s === 0 ? 0.72 : 0.64, s === 0 ? 1.68 : 1.56, 0]);
        } else if (s === 1 && hb > 0.65) {
          wins.push([c0, Math.min(hw - 0.6, Math.max(w0, 2.9)), 0.88, 1.32, 0]);
        } else {
          wins.push([c0, Math.min(w0 * 0.92, s === 0 ? 1.35 : 2.15), S[4], S[3], 0]);
          if (hw >= 4.4)
            wins.push([dx + dw * 0.5, Math.min(dw + 0.04, 1.05), S[4] + (s === 0 ? 0 : 0.05), S[3] * 0.92, 7]);
        }
        for (const [lcx, ww, sl0, wh0, coff] of wins) {
          const kl = kL(fi, sl0, wh0),
            sl = sl0 * kl,
            wh = wh0 * kl;
          const u0 = bx0 + lcx - ww / 2,
            u1 = bx0 + lcx + ww / 2,
            v0 = fi * fh + sl,
            v1 = v0 + wh;
          if (v1 > H) continue;
          const cid = hi * 29 + fi * 17 + sd * 131 + coff,
            h = h11(cid * 2.37 + bk);
          b.col(s === 0 || s === 2 ? [0.34, 0.33, 0.31] : s === 1 ? [0.16, 0.08, 0.06] : ANT, 0.6).box(
            u0 - 0.07,
            u1 + 0.07,
            v0 - 0.08,
            v0 - 0.005,
            -0.02,
            0.085
          );
          if (s === 3)
            b.col(ANT, 0.4, 0.3)
              .box(u0 - 0.05, u0, v0, v1, -0.02, 0.045)
              .box(u1, u1 + 0.05, v0, v1, -0.02, 0.045)
              .box(u0 - 0.05, u1 + 0.05, v1, v1 + 0.05, -0.02, 0.055);
          if (s === 0) b.col([0.4, 0.39, 0.36], 0.7).box(u0 - 0.1, u1 + 0.1, v1, v1 + 0.2, -0.02, 0.035);
          if (ww > 1.1 && h < (s === 1 ? 0.34 : 0.22)) {
            const c = pick(DOEK, h11(bk * 5.1 + (h < 0.1 ? cid : 0)));
            b.col(WIT, 0.45).box(u0 - 0.08, u1 + 0.08, v1 - 0.02, v1 + 0.15, 0, 0.15);
            if (summer && h11(cid * 9.1) < 0.55) {
              if (s === 1 || s === 2) {
                const n = Math.max(4, Math.round(ww / 0.22));
                for (let k = 0; k < n; k++) {
                  b.col(k % 2 ? c : [0.62, 0.6, 0.54], 0.85);
                  const a = u0 + (ww * k) / n,
                    z = u0 + (ww * (k + 1)) / n;
                  b.hex([
                    b.pt(a, v1 - 0.62, 0.92),
                    b.pt(z, v1 - 0.62, 0.92),
                    b.pt(z, v1 - 0.6, 0.93),
                    b.pt(a, v1 - 0.6, 0.93),
                    b.pt(a, v1 + 0.04, 0.14),
                    b.pt(z, v1 + 0.04, 0.14),
                    b.pt(z, v1 + 0.07, 0.14),
                    b.pt(a, v1 + 0.07, 0.14),
                  ]);
                  b.box(a, z, v1 - 0.76, v1 - 0.6, 0.915, 0.93);
                }
              } else b.col(c, 0.85).box(u0, u1, v0 + wh * (0.15 + 0.5 * h11(cid * 7)), v1, 0.06, 0.075);
            }
          } else if (fi > 0 && h > 0.9) {
            b.col([0.2, 0.11, 0.06], 0.8).box(u0, u1, v0 - 0.06, v0 + 0.14, 0.09, 0.29);
            for (let k = 0; k < ww / 0.3; k++) plant(b, u0 + 0.15 + k * 0.3, v0 + 0.02, 0.19, cid + k * 7, 0.7);
          }
        }
      }
      // voordeur-luifel, lamp, mat, huisnummer, brievenbus & schaarse kliko's langs de gevel
      const wdx = bx0 + dx,
        c = wdx + dw / 2,
        g = fGrond(c),
        k = h11(baySeed);
      b.col(k < 0.4 ? WIT : k < 0.7 ? ANT : [0.3, 0.18, 0.09], 0.5).box(wdx - 0.2, wdx + dw + 0.2, 2.5, 2.61, 0, 0.82);
      if (k < 0.28) b.col([0.4, 0.4, 0.4], 0.4, 0.6).pipe(wdx - 0.13, 0.76, g, 2.5, 0.035);
      b.col([0.05, 0.05, 0.05], 0.4).box(wdx + dw + 0.14, wdx + dw + 0.26, 1.92, 2.12, 0, 0.11);
      b.col([1, 0.72, 0.38], 0.5, 0, 1).box(wdx + dw + 0.16, wdx + dw + 0.24, 1.86, 1.94, 0.02, 0.1);
      b.col([0.05, 0.045, 0.04], 0.98).box(c - 0.38, c + 0.38, g + 0.002, g + 0.03, 0.1, 0.6);
      const nx = doorL ? wdx + dw + 0.14 : wdx - 0.3;
      b.col([0.03, 0.05, 0.14], 0.3).box(nx, nx + 0.16, 1.56, 1.72, 0, 0.02);
      if (h11(baySeed + 3) < 0.5) {
        const uP = doorL ? wdx - 0.22 : wdx + dw + 0.22,
          gg = fGrond(uP);
        b.col(pick([[0.32, 0.13, 0.06], ANT, [0.45, 0.44, 0.4]], h11(baySeed + 4)), 0.8).pipe(
          uP,
          0.4,
          gg,
          gg + 0.36,
          0.16,
          10
        );
        plant(b, uP, gg + 0.32, 0.4, baySeed, 1.0);
      }
      if (h11(baySeed + 6) < 0.16) {
        const uK = doorL ? bx0 + 0.34 : bx0 + hw - 0.34,
          gg = fGrond(uK);
        b.col([0.05, 0.055, 0.06], 0.55).hex([
          b.pt(uK - 0.21, gg + 0.05, 0.58),
          b.pt(uK + 0.21, gg + 0.05, 0.58),
          b.pt(uK + 0.25, gg + 0.94, 0.66),
          b.pt(uK - 0.25, gg + 0.94, 0.66),
          b.pt(uK - 0.21, gg + 0.05, 0.12),
          b.pt(uK + 0.21, gg + 0.05, 0.12),
          b.pt(uK + 0.25, gg + 0.94, 0.09),
          b.pt(uK - 0.25, gg + 0.94, 0.09),
        ]);
        b.col(
          [
            [0.03, 0.22, 0.06],
            [0.55, 0.28, 0.02],
            [0.02, 0.12, 0.42],
            [0.05, 0.055, 0.06],
          ][(h11(baySeed + 8) * 4) | 0],
          0.5
        ).box(uK - 0.27, uK + 0.27, gg + 0.94, gg + 1.01, 0.05, 0.7);
      }
    }
    return;
  }
  if (gable) return;
  for (let fi = 0; fi < nF; fi++)
    for (let ci = 0; ci < nc; ci++) {
      const cid = ci + fi * 17 + sd * 131,
        hc = h11(cid * 0.731);
      let ww = Math.min(S[2], cw - 0.28),
        wh = S[3],
        sl = S[4],
        cx = marg + (ci + 0.5) * cw;
      if (bijDeur(fi, cx)) continue;
      // in een doorgang (stad.json gaten.pand) is de muur weg, dus ook wat eraan hangt
      if (PANDGAT.length && inRuimte(w.x + w.tx * cx, w.z + w.tz * cx, w.y + (fi + 0.5) * fh)) continue;
      if (s === 6 || s === 11) ww = cw - (s === 11 ? 0.12 : 0.08);
      if (s === 1) {
        if (side > 1 && fi < 1) {
          if (ci % 2 === 0 || hb < 0.55) {
            wh = 1.58;
            sl = 0.56;
          } else {
            wh = 2.02;
            sl = 0.14;
          }
        }
        if ((ci + Math.floor(hb * 2)) % 2 && fi > 0 && hb > 0.35) ww *= 0.55;
      }
      if (s === 7 && fi > 0) {
        if (hb >= 0.45 && H <= 7.8) continue;
        ww = Math.min(1.7, cw - 0.5);
        wh = 1.6;
        sl = 1.2;
      }
      if (s === 7 && !fi) continue;
      if (s === 8 && hc <= 0.35) continue;
      {
        const kl = kL(fi, sl, wh);
        sl *= kl;
        wh *= kl;
      }
      const u0 = cx - ww / 2,
        u1 = cx + ww / 2,
        v0 = fi * fh + sl,
        v1 = v0 + wh,
        h = h11(cid * 2.37 + bk);
      if (v1 > H) continue;
      if (s < 6) {
        b.col(s === 0 || s === 2 ? [0.34, 0.33, 0.31] : s === 1 ? [0.16, 0.08, 0.06] : ANT, 0.6).box(
          u0 - 0.07,
          u1 + 0.07,
          v0 - 0.08,
          v0 - 0.005,
          -0.02,
          0.085
        );
        if (s === 3 || s === 5) {
          b.col(ANT, 0.4, 0.3)
            .box(u0 - 0.05, u0, v0, v1, -0.02, 0.045)
            .box(u1, u1 + 0.05, v0, v1, -0.02, 0.045)
            .box(u0 - 0.05, u1 + 0.05, v1, v1 + 0.05, -0.02, 0.055);
        }
        if (s === 0) b.col([0.4, 0.39, 0.36], 0.7).box(u0 - 0.1, u1 + 0.1, v1, v1 + 0.2, -0.02, 0.035);
      }
      if (s <= 5 && ww > 1.1 && h < (s === 1 ? 0.42 : 0.26)) {
        const c = pick(DOEK, h11(bk * 5.1 + (h < 0.1 ? cid : 0)));
        b.col(WIT, 0.45).box(u0 - 0.08, u1 + 0.08, v1 - 0.02, v1 + 0.15, 0, 0.15);
        if (summer && h11(cid * 9.1) < 0.6) {
          if (s === 1 || s === 2) {
            const n = Math.max(4, Math.round(ww / 0.22));
            for (let k = 0; k < n; k++) {
              b.col(k % 2 ? c : [0.62, 0.6, 0.54], 0.85);
              const a = u0 + (ww * k) / n,
                z = u0 + (ww * (k + 1)) / n;
              b.hex([
                b.pt(a, v1 - 0.62, 0.92),
                b.pt(z, v1 - 0.62, 0.92),
                b.pt(z, v1 - 0.6, 0.93),
                b.pt(a, v1 - 0.6, 0.93),
                b.pt(a, v1 + 0.04, 0.14),
                b.pt(z, v1 + 0.04, 0.14),
                b.pt(z, v1 + 0.07, 0.14),
                b.pt(a, v1 + 0.07, 0.14),
              ]);
              b.box(a, z, v1 - 0.76, v1 - 0.6, 0.915, 0.93);
            }
          } else b.col(c, 0.85).box(u0, u1, v0 + wh * (0.15 + 0.5 * h11(cid * 7)), v1, 0.06, 0.075);
        }
      } else if (s <= 3 && fi > 0 && h > 0.9) {
        b.col([0.2, 0.11, 0.06], 0.8).box(u0, u1, v0 - 0.06, v0 + 0.14, 0.09, 0.29);
        for (let k = 0; k < ww / 0.3; k++) plant(b, u0 + 0.15 + k * 0.3, v0 + 0.02, 0.19, cid + k * 7, 0.7);
      }
      if (s === 6 && hb < 0.5)
        b.col([0.45, 0.46, 0.47], 0.35, 0.7).box(
          marg + ci * cw - 0.03,
          marg + ci * cw + 0.03,
          fi ? fi * fh : 0.3,
          (fi + 1) * fh,
          0,
          0.22
        );
      if (((s === 6 && hb >= 0.5) || s === 11) && ci === 0)
        for (let k = 0; k < 3; k++)
          b.col(s === 11 ? [0.42, 0.41, 0.39] : [0.45, 0.46, 0.47], 0.4, 0.5).box(
            0.1,
            W - 0.1,
            v1 + 0.02 + k * 0.09,
            v1 + 0.045 + k * 0.09,
            0.04,
            0.38 - k * 0.06
          );
      if (s === 4 && !front && h > 0.82) {
        const c = [u1 + 0.2, v0 + 0.5];
        b.col([0.55, 0.55, 0.54], 0.5);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * 6.283,
            e = ((k + 1) / 8) * 6.283;
          b.quad(
            b.pt(c[0], c[1], 0.3),
            b.pt(c[0] + Math.cos(a) * 0.33, c[1] + 0.08 + Math.sin(a) * 0.33, 0.42 + Math.sin(a) * 0.1),
            b.pt(c[0] + Math.cos(e) * 0.33, c[1] + 0.08 + Math.sin(e) * 0.33, 0.42 + Math.sin(e) * 0.1),
            b.pt(c[0], c[1], 0.3)
          );
        }
        b.box(c[0] - 0.02, c[0] + 0.02, c[1] - 0.02, c[1] + 0.02, 0, 0.3);
      }
    }
  if (s === 4 && front)
    for (let fi = 1; fi < nF; fi++) {
      const y = fi * fh,
        c = hb < 0.33 ? [0.1, 0.2, 0.3] : hb < 0.66 ? [0.42, 0.4, 0.36] : [0.32, 0.12, 0.07];
      b.col([0.42, 0.41, 0.39], 0.8).box(0, W, y - 0.2, y - 0.02, 0, 1.35);
      if (hb < 0.6) {
        b.col(c, 0.55).box(0.02, W - 0.02, y + 0.06, y + 0.98, 1.28, 1.32, true);
      } else {
        b.col(ZINK, 0.4, 0.6);
        for (let k = 0; k < W / 0.14; k++) b.box(k * 0.14, k * 0.14 + 0.02, y, y + 1, 1.29, 1.31);
      }
      b.col(ZINK, 0.35, 0.7).box(0, W, y + 1.0, y + 1.05, 1.26, 1.34, true);
      for (let k = 1; k * 6.8 < W; k++)
        b.col([0.4, 0.39, 0.37], 0.8).box(
          k * 6.8 - 0.1,
          k * 6.8 + 0.1,
          y - fh + (fi > 1 ? 0 : 0),
          y - 0.2,
          1.05,
          1.28,
          true
        );
      for (let ci = 0; ci < nc; ci++)
        if (h11(seed + fi * 7 + ci) < 0.3) plant(b, marg + ci * cw + 0.3, y, 0.5, seed + ci + fi, 1.3);
    }
  if (s === 5 && front)
    for (let fi = 1; fi < nF; fi++)
      for (let ci = 0; ci < nc; ci += 2) {
        const y = fi * fh,
          u0 = marg + ci * cw + 0.05,
          u1 = u0 + Math.min(cw * 1.25, W - u0 - 0.05),
          D = 1.35,
          q = seed + fi * 5 + ci;
        b.col([0.4, 0.39, 0.37], 0.8).box(u0, u1, y - 0.18, y - 0.01, 0, D);
        const bars = (a, z, f) => {
          for (let k = 0; k <= (z - a) / 0.11; k++) f(a + k * 0.11);
        };
        if (hb < 0.5) {
          b.col([0.03, 0.035, 0.04], 0.35, 0.6);
          bars(u0, u1, u => b.box(u, u + 0.015, y, y + 1.05, D - 0.03, D - 0.015, true));
          bars(0.05, D, d => {
            b.box(u0, u0 + 0.015, y, y + 1.05, d, d + 0.015);
            b.box(u1 - 0.015, u1, y, y + 1.05, d, d + 0.015);
          });
        } else {
          b.col(hb < 0.75 ? [0.22, 0.3, 0.3] : [0.4, 0.36, 0.28], 0.12)
            .box(u0, u1, y + 0.08, y + 1.0, D - 0.04, D - 0.02, true)
            .box(u0, u0 + 0.02, y + 0.08, y + 1, 0.05, D - 0.02, true)
            .box(u1 - 0.02, u1, y + 0.08, y + 1, 0.05, D - 0.02, true);
        }
        b.col(ANT, 0.35, 0.6)
          .box(u0, u1, y + 1.04, y + 1.09, D - 0.05, D + 0.01, true)
          .box(u0, u0 + 0.05, y + 1.04, y + 1.09, 0, D)
          .box(u1 - 0.05, u1, y + 1.04, y + 1.09, 0, D);
        const r = h11(q);
        if (r < 0.45) plant(b, u0 + 0.35, y, D - 0.35, q, 1.5);
        if (r > 0.3 && r < 0.7) {
          b.col(pick(DOEK, h11(q + 1)), 0.8)
            .box(u1 - 0.75, u1 - 0.3, y + 0.4, y + 0.45, 0.5, 0.95, true)
            .box(u1 - 0.75, u1 - 0.3, y + 0.45, y + 0.9, 0.5, 0.54, true);
          b.col([0.5, 0.5, 0.5], 0.4, 0.5);
          for (const k of [u1 - 0.74, u1 - 0.33])
            b.box(k, k + 0.03, y, y + 0.4, 0.52, 0.55).box(k, k + 0.03, y, y + 0.4, 0.9, 0.93);
        }
        if (r > 0.8 && summer)
          for (let k = 0; k < 5; k++)
            b.col([h11(q + k) * 0.6, h11(q + k * 2) * 0.5, h11(q + k * 3) * 0.6], 0.9).box(
              u0 + 0.3 + k * 0.32,
              u0 + 0.54 + k * 0.32,
              y + 0.62,
              y + 1.08,
              D + 0.012,
              D + 0.024,
              true
            );
      }
  if (s === 8 && front && W > 9) {
    for (let u = 2; u < W - 4; u += 7.5) {
      const g = 0;
      b.col([0.55, 0.42, 0.03], 0.6)
        .box(u - 0.2, u - 0.05, g, 1.1, 0.3, 0.45)
        .box(u + 3.35, u + 3.5, g, 1.1, 0.3, 0.45);
      b.col([0.38, 0.39, 0.4], 0.4, 0.4);
      for (let k = 0; k < 9; k++) b.box(u, u + 3.3, 0.05 + k * 0.42, 0.44 + k * 0.42, 0, 0.05 + (k % 2) * 0.012);
      b.col([0.06, 0.06, 0.065], 0.5).box(u - 0.12, u + 3.42, 3.85, 4.1, 0, 0.32);
      b.col([1, 0.85, 0.6], 0.5, 0, 1).box(u + 1.45, u + 1.85, 4.3, 4.42, 0.05, 0.35);
    }
  }
}
// ---- daken
/** hoogte van driehoek p op (x, z), of NaN als het punt ernaast ligt */
export const opTri = (p, x, z) => {
  const [a, b, c] = p,
    d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
  if (Math.abs(d) < 1e-6) return NaN;
  const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d,
    v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
  return u >= -1e-3 && v >= -1e-3 && u + v <= 1.001 ? a[1] * u + b[1] * v + c[1] * (1 - u - v) : NaN;
};
/** geeft aan of punt x, z binnen driehoek p ligt, van boven gezien */
export const inTri = (p, x, z) => {
  const [a, b, c] = p,
    d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
  if (Math.abs(d) < 1e-6) return false;
  const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d,
    v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
  return u >= -1e-3 && v >= -1e-3 && u + v <= 1.001;
};
/** nokvorsten en hoekkepers op de pannendaken, windveren langs de open kant van een puntgevel. k = dakkleur uit de luchtfoto (565), -1 = geen pannen */
export function randen(b, L) {
  const E = new Map(),
    P = L.filter(t => t.k >= 0 && t.n[1] > 0.3 && t.n[1] < 0.96),
    in_ = (x, z, y) => P.some(t => inTri(t.p, x, z) && Math.abs(opTri(t.p, x, z) - y) < 0.6),
    dm = v => Math.round(v * 5);
  for (const t of P)
    for (let i = 0; i < 3; i++) {
      let A = t.p[i],
        B = t.p[(i + 1) % 3];
      const ka = `${dm(A[0])},${dm(A[1])},${dm(A[2])}`,
        kb = `${dm(B[0])},${dm(B[1])},${dm(B[2])}`;
      if (ka === kb) continue;
      const k = ka < kb ? ka + '|' + kb : kb + '|' + ka;
      let e = E.get(k);
      if (!e) E.set(k, (e = { A, B, t, C: t.p[(i + 2) % 3], q: null }));
      else if (!e.q && t.n[0] * e.t.n[0] + t.n[1] * e.t.n[1] + t.n[2] * e.t.n[2] < 0.97) e.q = t.p[(i + 2) % 3];
      else e.vlak = 1;
    }
  for (const { A, B, t, C, q, vlak } of E.values()) {
    if (vlak && !q) continue;
    const dx = B[0] - A[0],
      dy = B[1] - A[1],
      dz = B[2] - A[2],
      l = Math.hypot(dx, dy, dz),
      h = Math.hypot(dx, dz);
    if (l < 0.8 || h < 0.2) continue;
    const a = [dx / l, dy / l, dz / l],
      up = [-a[0] * a[1], 1 - a[1] * a[1], -a[2] * a[1]],
      ul = Math.hypot(...up) || 1,
      u = up.map(v => v / ul),
      d = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]];
    const mx = (A[0] + B[0]) / 2,
      my = (A[1] + B[1]) / 2,
      mz = (A[2] + B[2]) / 2,
      wm = dakRGB(t.k),
      wr = wm[0] / Math.max(wm[2], 0.01),
      pan = meng(
        meng([0.046, 0.045, 0.047], [0.098, 0.062, 0.048], glad(1.08, 1.26, wr)),
        [0.255, 0.088, 0.044],
        glad(1.42, 1.62, wr)
      );
    if (q) {
      // gedeelde rand van twee dakvlakken: alleen een bolle (nok of hoekkeper), geen kilgoot
      if (t.n[0] * (q[0] - A[0]) + t.n[1] * (q[1] - A[1]) + t.n[2] * (q[2] - A[2]) > -0.05) continue;
      const n = Math.min(24, Math.max(1, Math.round(l / 0.42))),
        st = l / n;
      b.frame(A, a, u, d);
      for (let i = 0; i < n; i++) {
        const s = 0.86 + 0.28 * h11(mx * 3.1 + mz * 1.7 + i),
          u0 = i * st,
          u1 = u0 + st + 0.015,
          p = (x, y, w) => b.pt(x, y, w);
        b.col([pan[0] * s, pan[1] * s, pan[2] * s], 0.72).hex(
          [
            p(u0, -0.06, 0.17),
            p(u1, -0.06, 0.17),
            p(u1, 0.075, 0.065),
            p(u0, 0.09, 0.075),
            p(u0, -0.06, -0.17),
            p(u1, -0.06, -0.17),
            p(u1, 0.075, -0.065),
            p(u0, 0.09, -0.075),
          ],
          false
        );
      }
      continue;
    }
    if (Math.abs(dy) / h < 0.35) continue;
    const px = (-dz / h) * 0.2,
      pz = (dx / h) * 0.2;
    if (in_(mx + px, mz + pz, my) && in_(mx - px, mz - pz, my)) continue; // naad midden in een dakvlak
    b.frame(A, a, u, d)
      .col(h11(t.bk * 4.3) < 0.72 ? WIT : ANT, 0.55)
      .box(0, l, -0.13, 0.05, -0.045, 0.045, true);
    b.col(pan, 0.75).box(0, l, 0.05, 0.095, -0.09, 0.09, true);
  }
}
export let SZ = 'zomer',
  TGL = null;
let BOVEN = [];
/** hoogte van de grond op x, z binnen de huidige tegel, iets verlaagd */
export const grond = (x, z) => {
  const t = TGL,
    c = Math.min(125.99, Math.max(0, (x - t.ix * 250) / 2 + 0.5)),
    r = Math.min(125.99, Math.max(0, ((t.iy + 1) * 250 + z) / 2 + 0.5)),
    i = c | 0,
    j = r | 0,
    u = c - i,
    v = r - j,
    k = j * 127 + i,
    H = t.hoogte;
  return ((H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + 127] * (1 - u) + H[k + 128] * u) * v) / 100 - 0.07;
};
const vakje = (t, x, z) =>
  Math.min(4, Math.max(0, Math.floor((x - t.ix * 250) / 50))) +
  5 * Math.min(4, Math.max(0, Math.floor((-z - t.iy * 250) / 50)));
/** welke vakken van een tegel hebben iets te bouwen */
export function verdeel(t) {
  const g = (t.vg = Array.from({ length: 25 }, () => [])),
    d = (t.vd = Array.from({ length: 25 }, () => [])),
    G = t.gevel || [],
    D = t.dak || [];
  for (let i = 0; i < G.length; i += 13)
    g[vakje(t, G[i] + (G[i + 3] * G[i + 7]) / 2, G[i + 2] + (G[i + 4] * G[i + 7]) / 2)].push(i);
  for (let i = 0; i < D.length; i += 15)
    d[vakje(t, (D[i] + D[i + 3] + D[i + 6]) / 3, (D[i + 2] + D[i + 5] + D[i + 8]) / 3)].push(i);
  let m = 0;
  for (let i = 0; i < 25; i++) if (g[i].length || d[i].length) m |= 1 << i;
  return m;
}
/** geometrie van een vak */
export function cel(t, c, seizoen) {
  if (!t) return null;
  if (!t.vg) verdeel(t);
  SZ = seizoen;
  TGL = t;
  BOVEN = [];
  dakenOpnieuw();
  const b = new Bk(),
    G = t.gevel,
    D = t.dak;
  for (const i of t.vg[c])
    facade(b, {
      x: G[i],
      y: G[i + 1],
      z: G[i + 2],
      tx: G[i + 3],
      tz: G[i + 4],
      nx: G[i + 5],
      nz: G[i + 6],
      W: G[i + 7],
      H: G[i + 8],
      s: G[i + 9],
      fl: G[i + 10],
      sd: G[i + 11],
      bk: G[i + 12],
    });
  if (t.vd[c].length)
    roofCell(
      b,
      t.vd[c].map(i => ({
        p: [
          [D[i], D[i + 1], D[i + 2]],
          [D[i + 3], D[i + 4], D[i + 5]],
          [D[i + 6], D[i + 7], D[i + 8]],
        ],
        n: [D[i + 9], D[i + 10], D[i + 11]],
        k: D[i + 12],
        s: D[i + 13],
        bk: D[i + 14],
      }))
    );
  return b.build();
}
