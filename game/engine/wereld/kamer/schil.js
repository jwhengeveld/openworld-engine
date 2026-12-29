// De schil van de kamer: vloer, wanden, plafond, lampen, ruiten en deur, en de vaste plekken voor etalage en logowand.
import { maat } from '../../bouw/waren.js';
import { plek } from '../../bouw/logo.js';
import { PI, HP, mengK } from './vormen.js';

/** bouwt de schil en geeft terug wat elke inrichting daarna nodig heeft */
export function* schil(kamer) {
  const {
    K,
    S,
    W,
    da,
    dw,
    echt,
    D,
    H,
    w2,
    sub,
    nm,
    b,
    r,
    j,
    kies,
    ac,
    wandK,
    bakK,
    licht,
    op,
    k,
    bx,
    rb,
    cy,
    vl,
    bots,
    mens,
    pl,
    glas,
    lgM,
    bd,
    waar,
    MB,
    mk,
    STAAL,
    hlamp,
    groep,
  } = kamer;
  // ---- schil: vloer, wanden, plafond, lampen
  const zw = S.plafond === 'z',
    hg = K.hg || 2.75,
    HOR = /^(eten|cafe|kroeg|koffie|thee)$/.test(sub),
    VL_ = {
      tg: [2, [0.3, 0.3, 0.3]],
      tl: [2, [0.52, 0.49, 0.45]],
      td: [2, [0.07, 0.073, 0.08]],
      hl: [1, [0.43, 0.325, 0.215]],
      hd: [1, [0.165, 0.1, 0.06]],
      bt: [25, [0.33, 0.33, 0.325]],
    },
    [vp, vk0] = VL_[S.vloer] || VL_.tl,
    muur = wandK.map(q => q * 0.86),
    acw = mengK(ac, muur, 0.12);
  let vkl = vk0,
    vdeel = vp;
  if (/juwelier|casino|bank/.test(sub)) {
    vdeel = 24;
    vkl = sub === 'casino' ? [0.26, 0.025, 0.035] : mengK(ac, [0.13, 0.125, 0.12], 0.75);
  }
  const LT = HOR ? 2 : zw ? 1 : 0,
    la = (K.lamp = [Math.max(1, Math.round(W / 2.8)), Math.max(1, Math.round(D / 2.9)), HOR ? 2.3 : 2.95, LT ? 1 : 0]);
  K.warm = HOR
    ? [1, 0.8, 0.58]
    : /bakker|slager|snoep|juwelier|bloemen|slijter|kaas|parfum/.test(sub)
      ? [1, 0.885, 0.74]
      : /telefoon|elektro|optiek|super|discount|gym|hoor/.test(sub)
        ? [1, 0.975, 0.935]
        : [1, 0.93, 0.83];
  K.wand = muur;
  {
    k(vkl, 0.5);
    vl(vdeel, W, D + 0.05, 0, 0, D / 2 - 0.025, -HP);
    k(zw ? [0.028, 0.028, 0.03] : [0.64, 0.64, 0.625], 0.95);
    vl(zw ? 0 : 4, W, D, 0, H, D / 2, HP);
    const tegelW = /snack|bakker|slager|ijs|kaas/.test(sub),
      Wd = tegelW ? 23 : 3;
    k(tegelW ? mengK(muur, [0.72, 0.71, 0.68], 0.6) : muur, 0.85);
    vl(Wd, D, H, -w2, H / 2, D / 2, 0, HP);
    vl(Wd, D, H, w2, H / 2, D / 2, 0, -HP);
    const steen = !tegelW && /^(eten|cafe|kroeg|kapper|koffie)$/.test(sub) && r() < 0.6;
    k(steen ? [1, 1, 1] : /snack/.test(sub) && nm.includes('duck') ? [0.05, 0.12, 0.04] : acw, 0.85);
    vl(steen ? 12 : /snack/.test(sub) && nm.includes('duck') ? 27 : 3, W, H, 0, H / 2, D, 0, PI);
    // binnenkant van de pui: stukken muur naast en boven het glas
    if (echt) {
      const [o0, o1] = K.op;
      k(muur, 0.85);
      if (o0 > -w2 + 0.02) vl(3, o0 + w2, H, (o0 - w2) / 2, H / 2, 0.012, 0, 0);
      if (o1 < w2 - 0.02) vl(3, w2 - o1, H, (o1 + w2) / 2, H / 2, 0.012, 0, 0);
      if (hg < H) {
        bx((o0 + o1) / 2, hg, 0.05, o1 - o0, H - hg, 0.1);
      }
    }
    if (zw) {
      k([0.05, 0.05, 0.053], 0.4, 0.5);
      const x = w2 > 3 ? w2 * 0.56 : 0;
      for (const X of x ? [-x, x] : [0]) {
        b.at(X, H - 0.2, D / 2 + 0.3, HP).cyl(0.12, 0.12, D - 0.8, 16, true);
        for (let z = 1; z < D - 0.4; z += 1.3) b.at(X, H - 0.2, z, HP).cyl(0.127, 0.127, 0.03, 16, true);
      }
      k([0.035, 0.035, 0.037], 0.7);
      for (let z = 1.4; z < D; z += 2.4) bx(0, H - 0.07, z, W, 0.05, 0.05);
    }
    for (let i = 0; i < la[0]; i++)
      for (let q = 0; q < la[1]; q++) {
        const x = ((i + 0.5) / la[0] - 0.5) * W,
          z = ((q + 0.5) / la[1]) * D;
        if (LT === 2)
          hlamp(
            x,
            z,
            2.2,
            sub === 'kroeg' ? 3 : /thee|cafe/.test(sub) ? 2 : r() < 0.5 ? 1 : 0,
            mengK(ac, [0.05, 0.05, 0.05], 0.3)
          );
        else if (LT === 1) {
          k([0.02, 0.02, 0.022], 0.4, 0.3);
          bx(x, H - 0.03, z, 0.035, 0.03, 1.5);
          for (const e of [-1, 0, 1]) {
            const f = e * 0.5 + (i % 2 ? 0.6 : -0.6);
            b.bar(x, H - 0.03, z + e * 0.55, x, H - 0.13, z + e * 0.55, 0.008, 5);
            b.at(x + Math.sin(f) * 0.03, H - 0.2, z + e * 0.55, 0, 0, Math.sin(f) * 0.7).cyl(0.045, 0.045, 0.15, 12);
            k([1, 0.95, 0.86]);
            b.part = 7;
            b.at(x + Math.sin(f) * 0.055, H - 0.276, z + e * 0.55, 0, 0, Math.sin(f) * 0.7).cyl(
              0.036,
              0.036,
              0.006,
              12
            );
            b.part = 0;
            k([0.02, 0.02, 0.022], 0.4, 0.3);
          }
        } else {
          k([1, 1, 1]);
          bx(x, H - 0.022, z, 0.3, 0.016, 1.25, 7);
          k([0.66, 0.66, 0.65], 0.4);
          bx(x, H - 0.012, z, 0.36, 0.014, 1.31);
        }
      }
    // nooduitgang, rookmelder, sprinklers
    k([0.8, 0.8, 0.79], 0.4);
    groep(Math.max(1, Math.round(D / 5)), i => {
      cy(w2 * 0.22, H - 0.045, ((i + 0.5) * D) / Math.max(1, Math.round(D / 5)) + 0.5, 0.05, 0.06, 0.04, 14);
    });
  }
  yield;
  // ruiten naast de deur en de deur zelf
  {
    const [o0, o1] = K.op || [-w2, w2],
      a0 = Math.max(o0, -w2),
      a1 = Math.min(o1, w2);
    K.ruit = (
      dw
        ? [
            [a0, da - dw / 2],
            [da + dw / 2, a1],
          ]
        : [[a0, a1]]
    ).filter(q => q[1] - q[0] > 0.35);
    if (echt) {
      for (const [p, q] of K.ruit) glas((p + q) / 2, hg / 2, -0.044, q - p, hg, 1);
      if (dw) {
        if (dw < 1.6) {
          const kl = S.lijst || [0.03, 0.03, 0.034];
          glas(da, (2.25 + hg) / 2, -0.044, dw, hg - 2.25, 1);
          k(kl, 0.4, 0.1);
          bx(da, 2.22, -0.02, dw, 0.06, 0.07);
          op(da - dw / 2 + 0.05, 0.06, -HP - 0.22 + (r() - 0.5) * 0.3, () => {
            const L = dw - 0.1;
            for (const q of [0.03, L - 0.03]) bx(q, 0.01, 0, 0.06, 2.18, 0.045);
            for (const y of [0.01, 2.11]) bx(L / 2, y, 0, L, 0.08, 0.045);
            glas(L / 2, 1.1, 0, L - 0.1, 2.02, 1);
            STAAL();
            for (const e of [-1, 1]) b.bar(L - 0.1, 0.85, e * 0.045, L - 0.1, 1.35, e * 0.045, 0.012, 7);
            bd('RUILEN MAG', L / 2, 1.5, 0.012, 0.3);
          });
          bots(da - dw / 2 + 0.06, 0.55, 0.08, 1.0, 2.1, { dun: 1 });
        }
      }
    }
    k([0.022, 0.022, 0.024], 0.95);
    bx(da, 0.001, 0.62, Math.max(1.2, dw - 0.3), 0.008, 1.0, 24);
  }
  const achterdeur = (e = 1) =>
    op(e * (w2 - 0.62), D - 0.012, PI, () => {
      k([0.3, 0.3, 0.31], 0.5);
      bx(0, 0, 0.012, 0.98, 2.14, 0.03);
      k([0.58, 0.58, 0.57], 0.45);
      rb(0, 0.01, 0.03, 0.88, 2.06, 0.035, 0.004);
      STAAL();
      rb(0.36, 1.0, 0.06, 0.13, 0.02, 0.03, 0.006);
      bd('ALLEEN PERSONEEL', 0, 1.62, 0.052, 0.42);
      bd('UIT', 0, 2.42, 0.03, 0.4, 22);
    });
  const poortjes = () => {
    if (dw < 1.2) return;
    for (const e of [-1, 1]) {
      const x = da + e * (dw / 2 - 0.1);
      k([0.74, 0.74, 0.73], 0.3);
      rb(x, 0, 0.42, 0.055, 0.14, 0.46, 0.02);
      for (const q of [-1, 1]) rb(x, 0.1, 0.42 + q * 0.2, 0.032, 1.42, 0.035, 0.012);
      rb(x, 1.48, 0.42, 0.032, 0.04, 0.42, 0.014);
      k([0.55, 0.62, 0.66], 0.1);
      bx(x, 0.14, 0.42, 0.008, 1.33, 0.38);
      k([0.9, 0.1, 0.1], 0.4, 0, 3);
      bx(x, 1.52, 0.3, 0.02, 0.012, 0.03);
      bots(x, 0.42, 0.06, 0.46, 1.5, { dun: 1 });
    }
  };
  /** etalage: podium achter elke ruit; vul(breedte, hoogte) met de voorkant naar de straat */
  const etalage = (h, vul, { d = 0.8, m = MB } = {}) => {
      for (const [a, c] of K.ruit) {
        const L = c - a - 0.12;
        if (L < 0.55) continue;
        op((a + c) / 2, d + 0.08, PI, () => {
          if (h) {
            mk(m);
            rb(0, 0, d / 2, L, h, d - 0.02, 0.008, m[1]);
            bots(0, d / 2, L, d, Math.max(h, 0.5));
          }
          K.fijn = 1;
          vul(L, h, d);
          K.fijn = 0;
        });
      }
    },
    zE = d => (K.ruit.length ? d : 0.35);
  const klanten = (...P) => {
    for (const [x, z, f, o] of P) if (r() < 0.72) mens(x, z, f, o);
  };
  const rijAcc = (N, L, y, z, gat = 0.14, sc = 1) => {
    N = licht(N);
    let x = -L / 2 + 0.12;
    while (x < L / 2 - 0.12) {
      const n = kies(N),
        [mw, , md] = maat(n),
        w = (/^sch/.test(n) ? 0.16 : Math.max(mw, md)) * sc;
      waar(n, x + w / 2, y, z + j(0.05), (/^sch/.test(n) ? 0.6 : 0) + j(0.3), { s: sc });
      x += w + gat * (0.6 + r() * 0.8);
    }
  };
  const logoWand = (L, y0, y1, p = 3, kl = null, lit = 1) => {
    k(kl || bakK, 0.6);
    if (p === 18) {
      bx(0, y0, 0.01, L, y1 - y0, 0.02);
      b.part = 18;
      for (let i = 0, n = Math.round(L / 0.085); i < n; i++)
        b.at(-L / 2 + ((i + 0.5) * L) / n, (y0 + y1) / 2, 0.034).box(0.045, y1 - y0, 0.034);
      b.part = 0;
    } else bx(0, y0, 0.01, L, y1 - y0, 0.03, p);
    if (S.logo) {
      const [w, h] = lgM(L * 0.62, Math.min(0.62, (y1 - y0) * 0.42));
      if (p === 18) {
        k(bakK, 0.4);
        rb(0, (y0 + y1) / 2 + 0.12 - h / 2 - 0.06, 0.055, w + 0.18, h + 0.12, 0.02, 0.006);
      }
      pl(0, (y0 + y1) / 2 + 0.12, p === 18 ? 0.08 : 0.029, w, h, plek(S.logo), lit ? 20 : 19);
    }
  };
  return { zw, hg, HOR, muur, acw, LT, la, achterdeur, poortjes, etalage, zE, klanten, rijAcc, logoWand };
}
