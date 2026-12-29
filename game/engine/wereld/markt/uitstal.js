// Kratten, dozen en bakken met waren uitstallen.
import { G } from '../../kern/core.js';
import { GB } from '../../bouw/geo.js';
import { maat, GLAD, VERF } from '../../bouw/waren.js';
import { PI } from '../markt.js';
import { TOP, kaart, MERK, doosdruk } from './borden.js';

export const FR = ['friet1', 'friet2', 'friet3'],
  /** gemiddelde kleur van een berg, voor de vulling onderin */ VUL = {
    appel: [0.4, 0.04, 0.03],
    peer: [0.32, 0.34, 0.04],
    sinaas: [0.72, 0.22, 0.02],
    citroen: [0.75, 0.52, 0.03],
    banaan: [0.7, 0.46, 0.04],
    perzik: [0.62, 0.25, 0.06],
    pruim: [0.1, 0.015, 0.04],
    aardbei: [0.42, 0.02, 0.02],
    tomaat: [0.5, 0.04, 0.02],
    komkommer: [0.03, 0.1, 0.02],
    paprika: [0.4, 0.3, 0.1],
    wortel: [0.55, 0.17, 0.02],
    ui: [0.35, 0.16, 0.05],
    aardappel: [0.36, 0.24, 0.11],
    broccoli: [0.05, 0.13, 0.03],
    sla: [0.14, 0.28, 0.05],
    bloemkool: [0.6, 0.56, 0.42],
    ei: [0.5, 0.32, 0.2],
    oliebol: [0.24, 0.1, 0.03],
    oliebolsuiker: [0.5, 0.35, 0.22],
    bolletje: [0.42, 0.22, 0.08],
    croissant: [0.42, 0.2, 0.06],
    kroket: [0.3, 0.13, 0.04],
  };
/** geeft hulpfuncties om in model s waren uit te stallen met toevalsbron R */
export function uitstal(s, R) {
  const j = a => (R() - 0.5) * a,
    kies = a => a[(R() * a.length) | 0],
    lang = n => {
      const [w, , d] = maat(n);
      return Math.max(w, d) / Math.min(w, d) > 1.5;
    };
  const kaartje = (x, y, z, a, b, c, o = {}) => {
    const h = o.h ?? 0.145,
      r = kaart(a, b, c, o.kl);
    s.op(x, y, z, j(0.16) + (o.d || 0), 0, 0, () => {
      const q = new GB().col([0.5, 0.5, 0.5]).mat(0.4, 0.8).bar(0, 0, 0, 0, h, 0, 0.0022, 5);
      s.gb(q, GLAD);
      s.druk(0.004, h + 0.036, 0, 0.128, 0.096, r, { rz: 0.16, ru: 0.45 });
    });
  };
  /** berg losse waren over wx (diep) bij wz (lang); bol = hoeveel hoger het midden is */
  const berg = (N, x, y, z, wx, wz, o = {}) => {
    N = [].concat(N);
    const n0 = typeof N[0] === 'string' ? N[0] : N[0][0],
      [mw, mh, md] = maat(n0),
      sc = o.s || 1,
      d = (o.d || Math.min(Math.max(mw, md), Math.max(mh, 0.05) * 1.5)) * sc,
      bol = o.bol ?? 0.05,
      kv = o.vul || VUL[n0] || [0.3, 0.2, 0.1],
      rol = !lang(n0) && !o.plat,
      hz = (X, Z) => y + bol * (1 - ((2 * X) / wx) ** 2 * 0.7) * (1 - ((2 * Z) / wz) ** 4 * 0.8);
    s.vlak(
      8,
      6,
      (u, v) => {
        const X = (v - 0.5) * wx,
          Z = (u - 0.5) * wz;
        return [x + X, hz(X, Z) - mh * sc * 0.12, z + Z];
      },
      { so: VERF, k: kv.map(c => c * 0.45), w: () => 0.6 }
    );
    const nx = Math.max(1, Math.round(wx / (d * 0.88))),
      nz = Math.max(1, Math.round(wz / d)),
      dx = wx / nx,
      dz = wz / nz;
    for (let l = 0; l < (o.lagen || 2); l++)
      for (let i = 0; i < nx; i++)
        for (let k = 0; k < nz; k++) {
          if (l && R() > (o.top ?? 0.42)) continue;
          if (G.mobile && l) continue;
          const X = (i + 0.5 + (l ? 0.5 : 0) - nx / 2) * dx + j(d * 0.22),
            Z = (k + 0.5 + (i % 2 ? 0.25 : -0.25) + (l ? 0.25 : 0) - nz / 2) * dz + j(d * 0.22);
          if (Math.abs(X) > wx / 2 - d * 0.2 || Math.abs(Z) > wz / 2 - d * 0.2) continue;
          const q = kies(N),
            [n, t] = typeof q === 'string' ? [q] : q,
            v = 0.86 + R() * 0.28,
            Y = hz(X, Z) + l * d * 0.52 + mh * sc * (rol ? 0.42 : 0.2) + j(0.006);
          s.zet(n, x + X, Y, z + Z, (o.h ?? R() * 6.28) + j(o.dh ?? 0.5), {
            mid: 1,
            s: sc * (0.93 + R() * 0.14),
            rx: rol ? j(6) : j(0.35),
            rz: rol ? j(6) : j(0.35) + (o.rz || 0),
            t: (t || [1, 1, 1]).map(c => Math.min(1, c * v)),
            ao: 0.62,
          });
        }
  };
  /** kist met waar, schuin naar de klant */
  const kist = (x, y, z, N, o = {}) =>
    s.op(x, y, z, 0, 0, o.kant ?? -0.2, () => {
      const tk = o.tk || [1, 1, 1],
        v = 0.8 + R() * 0.3;
      s.zet(o.bak || 'kist', 0, 0, 0, PI / 2, { t: tk.map(c => Math.min(1, c * v)), ao: 0.7 });
      const [w, h, d] = maat(o.bak || 'kist');
      berg(N, 0, o.vulh ?? h * 0.62, 0, d - 0.05, w - 0.055, o);
      if (o.k) kaartje(d / 2 - 0.02, h - 0.04, j(0.1), ...o.k);
    });
  const stapel = (n, x, y, z, k, h = 0, o = {}) => {
    const [, dy] = maat(n);
    for (let i = 0; i < k; i++)
      s.zet(n, x + j(0.012), y + i * dy * (o.dy || 0.93) * (o.s || 1), z + j(0.012), h + j(o.dh ?? 0.12), {
        ...o,
        t: o.ts ? o.ts[(i + (o.i0 || 0)) % o.ts.length] : o.t,
      });
    return y + k * dy;
  };
  /** trapje van planken achter op de tafel */
  const trap = (x, h, b, k = [0.42, 0.31, 0.19]) => {
    s.plank(x, TOP + h - 0.012, 0, 4.02, 0.024, b, PI / 2, k);
    for (const z of [-1.95, -0.65, 0.65, 1.95])
      s.plank(
        x,
        TOP + (h - 0.024) / 2,
        z,
        h - 0.024,
        0.022,
        b * 0.94,
        0,
        k.map(c => c * 0.85),
        { rz: PI / 2, ao: 0.7 }
      );
  };
  const weeg = (x, y, z) => {
    const b = new GB().col([0.62, 0.63, 0.64]).mat(0.35, 0.2);
    b.at(x, y + 0.045, z).box(0.3, 0.07, 0.28);
    b.col([0.05, 0.055, 0.06]).mat(0.3);
    b.at(x + 0.152, y + 0.052, z, 0, 0, 0).box(0.006, 0.04, 0.16);
    b.at(x - 0.13, y + 0.24, z).cyl(0.012, 0.012, 0.34, 8);
    b.at(x - 0.13, y + 0.43, z, 0, 0, -0.12).box(0.05, 0.13, 0.26);
    s.gb(b);
    const c = new GB().col([0.72, 0.73, 0.74]).mat(0.22, 0.95);
    c.at(x, y + 0.092, z).box(0.34, 0.008, 0.32);
    s.gb(c, GLAD);
    const l = new GB().col([0.25, 0.95, 0.55]).mat(0.4, 0, 1);
    for (let k = 0; k < 5; k++) l.at(x - 0.102, y + 0.435, z - 0.08 + k * 0.04, 0, 0, -0.12).box(0.002, 0.034, 0.02);
    s.gb(l);
  };
  const pin = (x, y, z) => {
    const b = new GB()
      .col([0.03, 0.03, 0.035])
      .mat(0.4)
      .at(x, y + 0.035, z, 0, 0, -0.35)
      .box(0.17, 0.03, 0.08);
    b.col([0.25, 0.45, 0.55])
      .mat(0.15)
      .at(x - 0.035, y + 0.064, z, 0, 0, -0.35)
      .box(0.055, 0.003, 0.06);
    b.col([0.4, 0.4, 0.42]);
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 3; k++)
        b.at(x + 0.018 + i * 0.016, y + 0.046 - i * 0.0058, z - 0.02 + k * 0.02, 0, 0, -0.35).box(0.01, 0.006, 0.014);
    s.gb(b);
  };
  const zakken = (x, y, z, n = 3) => {
    for (let i = 0; i < n; i++) s.zet('zak', x + j(0.03), y, z + i * 0.13, PI / 2 + j(0.4), { ao: 0.6 });
  };
  /** rooster achterin met hangende waar */
  const rek = (y0, y1, z0, z1, x = -1.42) => {
    const b = new GB().col([0.75, 0.76, 0.78]).mat(0.35, 0.8);
    for (let y = y0; y <= y1 + 0.01; y += (y1 - y0) / 5) b.bar(x, y, z0, x, y, z1, 0.0035, 5);
    for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 24) b.bar(x, y0, z, x, y1, z, 0.0035, 5);
    for (const [a, c, d, e] of [
      [y0, z0, y0, z1],
      [y1, z0, y1, z1],
      [y0, z0, y1, z0],
      [y0, z1, y1, z1],
    ])
      b.bar(x, a, c, x, d, e, 0.006, 7);
    s.gb(b, GLAD);
  };
  const doos = (x, y, z, w, h, d, k, o = {}) => {
    const b = new GB()
      .col(k)
      .mat(o.ru ?? 0.6, o.me || 0)
      .at(x, y + h / 2, z, 0, o.h || 0, 0)
      .box(w, h, d);
    s.gb(b, o.so ?? VERF, o.ao ?? 0.9);
  };
  /** schoenendoos met deksel, etiket op de kopse kanten en het merk op de lange kant */
  const schoendoos = (x, y, z, m, h = 0) =>
    s.op(x, y, z, h, 0, 0, () => {
      const k = MERK[m][3],
        b = new GB().col(k).mat(0.62).at(0, 0.055, 0).box(0.194, 0.11, 0.324);
      b.col(k.map(c => c * (m === 1 ? 0.5 : 0.82)))
        .at(0, 0.1035, 0)
        .box(0.204, 0.034, 0.334);
      s.gb(b, VERF, 0.9);
      for (const q of [-1, 1]) {
        s.druk(0, 0.045, q * 0.1628, 0.092, 0.069, doosdruk(m), { h: (-q * PI) / 2 });
        s.druk(q * 0.0978, 0.044, 0, 0.112, 0.078, doosdruk(m, 1), { h: q > 0 ? 0 : PI });
      }
    });
  /** ondiepe open bak */
  const bak = (x, y, z, w, h, d, k, o = {}) => {
    const b = new GB().col(k).mat(o.ru ?? 0.4, o.me || 0),
      t = o.t || 0.008;
    b.at(x, y + t / 2, z).box(w, t, d);
    for (const q of [-1, 1]) {
      b.at(x + (q * (w - t)) / 2, y + h / 2, z).box(t, h, d);
      b.at(x, y + h / 2, z + (q * (d - t)) / 2).box(w - 2 * t, h, t);
      b.at(x + (q * w) / 2, y + h, z).box(0.018, t, d + 0.018);
      b.at(x, y + h, z + (q * d) / 2).box(w + 0.018, t, 0.018);
    }
    s.gb(b, o.so ?? VERF, 0.85);
  };
  /** emmer met een bos bloemen */
  const steel = (x, y, z, a, t, l) => [
    x + Math.cos(a) * Math.sin(t) * l,
    y + Math.cos(t) * l,
    z + Math.sin(a) * Math.sin(t) * l,
  ];
  const emmer = (x, y, z, soort, t, n = 15) => {
    const zw = R() < 0.6 ? [0.02, 0.022, 0.025] : [0.42, 0.43, 0.45],
      b = new GB().col(zw).mat(0.45, zw[0] > 0.1 ? 0.8 : 0);
    b.at(x, y + 0.13, z).cyl(0.125, 0.095, 0.26, 22, true);
    b.at(x, y + 0.258, z, PI / 2).tor(0.125, 0.006, 5, 22);
    b.at(x, y + 0.005, z).cyl(0.095, 0.095, 0.01, 22);
    b.col([0.02, 0.05, 0.03])
      .at(x, y + 0.16, z)
      .cyl(0.11, 0.11, 0.004, 18);
    s.gb(b, VERF, 0.8);
    const g2 = new GB().mat(0.7);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4,
        q = Math.sqrt((i + 0.5) / n),
        t0 = q * 0.5 + j(0.06),
        l = (soort === 'zonnebloem' ? 0.44 : 0.37) + j(0.05),
        [X, Y, Z] = steel(x + Math.cos(a) * q * 0.05, y + 0.14, z + Math.sin(a) * q * 0.05, a, t0, l),
        v = 0.8 + R() * 0.35,
        k = (t || [[1, 1, 1]])[i % (t || [1]).length].map(c => Math.min(1, c * v));
      g2.col([0.06, 0.18 + R() * 0.06, 0.035]).bar(
        x + Math.cos(a) * q * 0.05,
        y + 0.14,
        z + Math.sin(a) * q * 0.05,
        X,
        Y,
        Z,
        0.0035,
        5
      );
      if (soort === 'zonnebloem') s.zet('zonnebloem', X, Y, Z, -a, { rz: -0.35 - q * 0.7, s: 0.82, t: k, ao: 0.8 });
      else {
        s.zet(soort, X, Y - 0.01, Z, j(6), {
          rx: Math.sin(a) * t0,
          rz: -Math.cos(a) * t0,
          s: soort === 'roos' ? 1.05 : 1.25,
          sy: soort === 'tulp' ? 1.15 : 1,
          t: k,
          ao: 0.7,
        });
        if (i % 2 === 0)
          s.zet('tulpblad', x + Math.cos(a) * q * 0.05, y + 0.13, z + Math.sin(a) * q * 0.05, j(6), {
            rx: Math.sin(a) * t0 * 0.8,
            rz: -Math.cos(a) * t0 * 0.8,
            s: 1.05,
            ao: 0.55,
          });
      }
    }
    s.gb(g2, VERF, 0.8);
  };
  return { R, j, kies, kaartje, berg, kist, stapel, trap, weeg, pin, zakken, rek, doos, schoendoos, bak, emmer };
}
