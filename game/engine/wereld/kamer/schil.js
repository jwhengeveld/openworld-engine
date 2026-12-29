// De schil van de kamer: vloer, wanden, plafond, lampen, ruiten en deur, en de vaste plekken voor etalage en logowand.
import { maat } from '../../bouw/waren.js';
import { plek } from '../../bouw/logo.js';
import { PI, HP, mengK } from './vormen.js';

/** bouwt de schil en geeft terug wat elke inrichting daarna nodig heeft */
export function* schil(kamer) {
  const { K, S, W, da, dw, echt, D, H, w2, sub, nm, b, r, j, kies, ac, wandK, bakK, licht, op, k, bx, rb, cy, vl, bots, mens, pl, glas, lgM, bd, waar, MB, mk, STAAL, hlamp, groep } = kamer;
  // ---- schil: vloer, wanden, plafond, lampen
  const zw = S.plafond === 'z', hg = K.hg || 2.75, HOR = /^(eten|cafe|kroeg|koffie|thee)$/.test(sub), VL_ = { tg: [2, [.30, .30, .30]], tl: [2, [.52, .49, .45]], td: [2, [.070, .073, .080]], hl: [1, [.43, .325, .215]], hd: [1, [.165, .10, .06]], bt: [25, [.33, .33, .325]] }, [vp, vk0] = VL_[S.vloer] || VL_.tl, muur = wandK.map(q => q * .86), acw = mengK(ac, muur, .12);
  let vkl = vk0, vdeel = vp;
  if (/juwelier|casino|bank/.test(sub)) { vdeel = 24; vkl = sub === 'casino' ? [.26, .025, .035] : mengK(ac, [.13, .125, .12], .75); }
  const LT = HOR ? 2 : zw ? 1 : 0, la = K.lamp = [Math.max(1, Math.round(W / 2.8)), Math.max(1, Math.round(D / 2.9)), HOR ? 2.3 : 2.95, LT ? 1 : 0];
  K.warm = HOR ? [1, .80, .58] : /bakker|slager|snoep|juwelier|bloemen|slijter|kaas|parfum/.test(sub) ? [1, .885, .74] : /telefoon|elektro|optiek|super|discount|gym|hoor/.test(sub) ? [1, .975, .935] : [1, .93, .83];
  K.wand = muur;
  { k(vkl, .5); vl(vdeel, W, D + .05, 0, 0, D / 2 - .025, -HP); k(zw ? [.028, .028, .030] : [.64, .64, .625], .95); vl(zw ? 0 : 4, W, D, 0, H, D / 2, HP); const tegelW = /snack|bakker|slager|ijs|kaas/.test(sub), Wd = tegelW ? 23 : 3; k(tegelW ? mengK(muur, [.72, .71, .68], .6) : muur, .85); vl(Wd, D, H, -w2, H / 2, D / 2, 0, HP); vl(Wd, D, H, w2, H / 2, D / 2, 0, -HP);
    const steen = !tegelW && /^(eten|cafe|kroeg|kapper|koffie)$/.test(sub) && r() < .6; k(steen ? [1, 1, 1] : /snack/.test(sub) && nm.includes('duck') ? [.05, .12, .04] : acw, .85); vl(steen ? 12 : /snack/.test(sub) && nm.includes('duck') ? 27 : 3, W, H, 0, H / 2, D, 0, PI);
    // binnenkant van de pui: stukken muur naast en boven het glas
    if (echt) { const [o0, o1] = K.op; k(muur, .85); if (o0 > -w2 + .02) vl(3, o0 + w2, H, (o0 - w2) / 2, H / 2, .012, 0, 0); if (o1 < w2 - .02) vl(3, w2 - o1, H, (o1 + w2) / 2, H / 2, .012, 0, 0); if (hg < H) { bx((o0 + o1) / 2, hg, .05, o1 - o0, H - hg, .10); } }
    if (zw) { k([.05, .05, .053], .4, .5); const x = w2 > 3 ? w2 * .56 : 0; for (const X of x ? [-x, x] : [0]) { b.at(X, H - .20, D / 2 + .3, HP).cyl(.12, .12, D - .8, 16, true); for (let z = 1; z < D - .4; z += 1.3) b.at(X, H - .20, z, HP).cyl(.127, .127, .03, 16, true); } k([.035, .035, .037], .7); for (let z = 1.4; z < D; z += 2.4) bx(0, H - .07, z, W, .05, .05); }
    for (let i = 0; i < la[0]; i++) for (let q = 0; q < la[1]; q++) { const x = ((i + .5) / la[0] - .5) * W, z = (q + .5) / la[1] * D; if (LT === 2) hlamp(x, z, 2.2, sub === 'kroeg' ? 3 : /thee|cafe/.test(sub) ? 2 : r() < .5 ? 1 : 0, mengK(ac, [.05, .05, .05], .3)); else if (LT === 1) { k([.02, .02, .022], .4, .3); bx(x, H - .03, z, .035, .03, 1.5); for (const e of [-1, 0, 1]) { const f = e * .5 + (i % 2 ? .6 : -.6); b.bar(x, H - .03, z + e * .55, x, H - .13, z + e * .55, .008, 5); b.at(x + Math.sin(f) * .03, H - .20, z + e * .55, 0, 0, Math.sin(f) * .7).cyl(.045, .045, .15, 12); k([1, .95, .86]); b.part = 7; b.at(x + Math.sin(f) * .055, H - .276, z + e * .55, 0, 0, Math.sin(f) * .7).cyl(.036, .036, .006, 12); b.part = 0; k([.02, .02, .022], .4, .3); } } else { k([1, 1, 1]); bx(x, H - .022, z, .30, .016, 1.25, 7); k([.66, .66, .65], .4); bx(x, H - .012, z, .36, .014, 1.31); } }
    // nooduitgang, rookmelder, sprinklers
    k([.80, .80, .79], .4); groep(Math.max(1, Math.round(D / 5)), i => { cy(w2 * .22, H - .045, (i + .5) * D / Math.max(1, Math.round(D / 5)) + .5, .05, .06, .04, 14); }); }
  yield;
  // ruiten naast de deur en de deur zelf
  { const [o0, o1] = K.op || [-w2, w2], a0 = Math.max(o0, -w2), a1 = Math.min(o1, w2); K.ruit = (dw ? [[a0, da - dw / 2], [da + dw / 2, a1]] : [[a0, a1]]).filter(q => q[1] - q[0] > .35);
    if (echt) { for (const [p, q] of K.ruit) glas((p + q) / 2, hg / 2, -.044, q - p, hg, 1); if (dw) { if (dw < 1.6) { const kl = S.lijst || [.03, .03, .034]; glas(da, (2.25 + hg) / 2, -.044, dw, hg - 2.25, 1); k(kl, .4, .1); bx(da, 2.22, -.02, dw, .06, .07); op(da - dw / 2 + .05, .06, -HP - .22 + (r() - .5) * .3, () => { const L = dw - .1; for (const q of [.03, L - .03]) bx(q, .01, 0, .06, 2.18, .045); for (const y of [.01, 2.11]) bx(L / 2, y, 0, L, .08, .045); glas(L / 2, 1.1, 0, L - .1, 2.02, 1); STAAL(); for (const e of [-1, 1]) b.bar(L - .10, .85, e * .045, L - .10, 1.35, e * .045, .012, 7); bd('RUILEN MAG', L / 2, 1.5, .012, .30); }); bots(da - dw / 2 + .06, .55, .08, 1.0, 2.1, { dun: 1 }); } } }
    k([.022, .022, .024], .95); bx(da, .001, .62, Math.max(1.2, dw - .3), .008, 1.0, 24); }
  const achterdeur = (e = 1) => op(e * (w2 - .62), D - .012, PI, () => { k([.30, .30, .31], .5); bx(0, 0, .012, .98, 2.14, .03); k([.58, .58, .57], .45); rb(0, .01, .03, .88, 2.06, .035, .004); STAAL(); rb(.36, 1.0, .06, .13, .02, .03, .006); bd('ALLEEN PERSONEEL', 0, 1.62, .052, .42); bd('UIT', 0, 2.42, .03, .40, 22); });
  const poortjes = () => { if (dw < 1.2) return; for (const e of [-1, 1]) { const x = da + e * (dw / 2 - .10); k([.74, .74, .73], .3); rb(x, 0, .42, .055, .14, .46, .02); for (const q of [-1, 1]) rb(x, .10, .42 + q * .20, .032, 1.42, .035, .012); rb(x, 1.48, .42, .032, .04, .42, .014); k([.55, .62, .66], .1); bx(x, .14, .42, .008, 1.33, .38); k([.9, .1, .1], .4, 0, 3); bx(x, 1.52, .30, .02, .012, .03); bots(x, .42, .06, .46, 1.5, { dun: 1 }); } };
  /** etalage: podium achter elke ruit; vul(breedte, hoogte) met de voorkant naar de straat */
  const etalage = (h, vul, { d = .80, m = MB } = {}) => { for (const [a, c] of K.ruit) { const L = c - a - .12; if (L < .55) continue; op((a + c) / 2, d + .08, PI, () => { if (h) { mk(m); rb(0, 0, d / 2, L, h, d - .02, .008, m[1]); bots(0, d / 2, L, d, Math.max(h, .5)); } K.fijn = 1; vul(L, h, d); K.fijn = 0; }); } }, zE = d => K.ruit.length ? d : .35;
  const klanten = (...P) => { for (const [x, z, f, o] of P) if (r() < .72) mens(x, z, f, o); };
  const rijAcc = (N, L, y, z, gat = .14, sc = 1) => { N = licht(N); let x = -L / 2 + .12; while (x < L / 2 - .12) { const n = kies(N), [mw, , md] = maat(n), w = (/^sch/.test(n) ? .16 : Math.max(mw, md)) * sc; waar(n, x + w / 2, y, z + j(.05), (/^sch/.test(n) ? .6 : 0) + j(.3), { s: sc }); x += w + gat * (.6 + r() * .8); } };
  const logoWand = (L, y0, y1, p = 3, kl = null, lit = 1) => { k(kl || bakK, .6); if (p === 18) { bx(0, y0, .01, L, y1 - y0, .02); b.part = 18; for (let i = 0, n = Math.round(L / .085); i < n; i++) b.at(-L / 2 + (i + .5) * L / n, (y0 + y1) / 2, .034).box(.045, y1 - y0, .034); b.part = 0; } else bx(0, y0, .01, L, y1 - y0, .03, p); if (S.logo) { const [w, h] = lgM(L * .62, Math.min(.62, (y1 - y0) * .42)); if (p === 18) { k(bakK, .4); rb(0, (y0 + y1) / 2 + .12 - h / 2 - .06, .055, w + .18, h + .12, .02, .006); } pl(0, (y0 + y1) / 2 + .12, p === 18 ? .080 : .029, w, h, plek(S.logo), lit ? 20 : 19); } };
  return { zw, hg, HOR, muur, acw, LT, la, achterdeur, poortjes, etalage, zE, klanten, rijAcc, logoWand };
}
