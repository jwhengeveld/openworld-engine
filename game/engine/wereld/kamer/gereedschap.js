// Het gereedschap om een winkelkamer te bouwen: blokken, platen, glas, verpakkingen en gescande waren neerzetten.
import * as T from 'three';
import { clamp, hash2 } from '../../kern/core.js';
import { GB } from '../../bouw/geo.js';
import { Spul, maat, heeft, punten, TINT } from '../../bouw/waren.js';
import { plek, ratio } from '../../bouw/logo.js';
import { ET, DR } from './drukwerk.js';
import { PI, HP, lin, linA, maakGeo, XS } from './vormen.js';

/** maakt het gereedschap voor kamer K; alles wat je ermee neerzet komt in b (dicht) of gl (glas) */
export function gereedschap(K) {
  const { S, W, da, dw, echt } = K,
    D = (K.D = Math.min(K.D, { slager: 7.6, ijs: 7.2, kaas: 7.6, bakker: 8.8 }[K.S.sub] || 99)),
    H = 3.2,
    w2 = W / 2,
    sub = (K.sub = S.sub || S.kind),
    nm = S.name.toLowerCase(),
    F = K.licht ? 0 : 1;
  const b = new GB(),
    gl = new GB();
  let ri = 100;
  const s = new Spul(24000, K.licht);
  K.geo = [];
  K.box = [];
  K.npc = [];
  K.till = null;
  const r = () => hash2(S.i + 1, ri++),
    rk = (a, c) => a + r() * (c - a),
    j = q => (r() - 0.5) * 2 * q,
    kies = L => L[(r() * L.length) | 0],
    ac = S.accent,
    wandK = linA(S.wand),
    bakK = /^[0-9a-f]{6}$/i.test(S.bak) ? linA(S.bak) : [0.03, 0.03, 0.035];
  const stand = () => ri; // hoeveel keer er al gegooid is
  K.fijn = 0; // 1 tijdens het vullen van de etalage: dan mogen ook de zware scans
  const licht = N => {
    N = N.filter(heeft);
    const L = N.filter(n => punten(n) < 700 || r() < 500 / punten(n));
    return L.length ? L : N;
  };
  const af = () => {
      if (s.n && s.m) spoel();
      if (b.p.length > 135000) {
        K.geo.push(maakGeo(b));
        Object.assign(b, new GB());
      }
      return 1;
    },
    spoel = () => {
      if (s.n) {
        s.binnen(b);
        s.n = s.m = 0;
      }
    };
  /** alles wat f maakt draaien en verplaatsen */
  const op = (x, z, h, f) => {
    spoel();
    const n0 = b.p.length,
      g0 = gl.p.length,
      k0 = K.box.length,
      m0 = K.npc.length,
      t0 = K.till;
    f();
    spoel();
    const c = Math.abs(Math.cos(h)) < 1e-9 ? 0 : Math.cos(h),
      q = Math.abs(Math.sin(h)) < 1e-9 ? 0 : Math.sin(h);
    for (const [B, o] of [
      [b, n0],
      [gl, g0],
    ]) {
      const P = B.p,
        N = B.n;
      for (let i = o; i < P.length; i += 3) {
        const X = P[i],
          Z = P[i + 2];
        P[i] = x + X * c + Z * q;
        P[i + 2] = z - X * q + Z * c;
        const A = N[i],
          C = N[i + 2];
        N[i] = A * c + C * q;
        N[i + 2] = C * c - A * q;
      }
    }
    const pt = o => {
      const X = o.x,
        Z = o.z;
      o.x = x + X * c + Z * q;
      o.z = z - X * q + Z * c;
    };
    for (let i = k0; i < K.box.length; i++) {
      const o = K.box[i],
        w = o.w,
        d = o.d;
      pt(o);
      o.w = Math.abs(c) * w + Math.abs(q) * d;
      o.d = Math.abs(q) * w + Math.abs(c) * d;
    }
    for (let i = m0; i < K.npc.length; i++) {
      const o = K.npc[i],
        X = o.dx,
        Z = o.dz;
      pt(o);
      o.dx = X * c + Z * q;
      o.dz = Z * c - X * q;
    }
    if (K.till && K.till !== t0) pt(K.till);
  };
  const k = (c, ru = 0.5, me = 0, em = 0) => b.col(c).mat(ru, me, em / 8),
    bx = (x, y, z, w, h, d, p = 0) => {
      b.part = p;
      b.at(x, y + h / 2, z).box(w, h, d);
      b.part = 0;
    },
    rb = (x, y, z, w, h, d, rr = 0.012, p = 0, n = 1) => {
      b.part = p;
      b.at(x, y + h / 2, z).rbox(w, h, d, rr, n);
      b.part = 0;
    },
    cy = (x, y, z, r0, r1, h, n = 16, p = 0, open = false) => {
      b.part = p;
      b.at(x, y + h / 2, z).cyl(r0, r1, h, n, open);
      b.part = 0;
    },
    vl = (p, w, h, x, y, z, rx, ry = 0) => {
      b.part = p;
      b.at(x, y, z, rx, ry).add(new T.PlaneGeometry(w, h));
      b.part = 0;
    };
  const bots = (x, z, w, d, h = 1.2, o) => K.box.push({ x, z, w, d, h, ...o }),
    mens = (x, z, f, o = {}) => K.npc.push({ x, z, dx: Math.sin(f), dz: Math.cos(f), ...o });
  /** plaat met een beeld, voorkant naar +z (u loopt andersom, want een lokaal ligt gespiegeld) */
  const pl = (x, y, z, w, h, uv, p = 21, rx = 0, ry = 0, kl = [1, 1, 1], B = b) => {
    const o = B.p.length / 3,
      c = Math.cos(rx),
      q = Math.sin(rx),
      C = Math.cos(ry),
      Q = Math.sin(ry);
    for (const [u, v] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ]) {
      const X = u * w,
        Z = -v * h * q;
      B.p.push(x + X * C + Z * Q, y + v * h * c, z - X * Q + Z * C);
      B.n.push(c * Q, q, c * C);
      B.c.push(...kl);
      B.r.push(0.4, u < 0 ? uv[2] : uv[0], v > 0 ? uv[1] : uv[3]);
      B.a.push(p);
    }
    B.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const glas = (x, y, z, w, h, buiten = 0, rx = 0, ry = 0, kl = [0.35, 0.4, 0.4]) =>
      pl(x, y, z, w, h, [0, 0, 1, 1], buiten ? 255 : 0, rx, ry, kl, gl),
    glasDak = (x, y, z, w, d) => glas(x, y, z, w, d, 0, HP),
    lgM = (mw, mh) => {
      const q = ratio(S.logo),
        h = Math.min(mh, mw / q);
      return [h * q, h];
    },
    lg = (x, y, z, mw, mh, p = 19) => {
      if (S.logo) {
        const [w, h] = lgM(mw, mh);
        pl(x, y, z, w, h, plek(S.logo), p);
      }
    },
    bd = (t, x, y, z, w, p = 21, ry = 0) => pl(x, y, z, w, w / 4, DR['b:' + t][0], p, 0, ry);
  /** vlak dat van onder naar boven steeds feller gloeit, zoals een rugwand met een ledstrip erboven */
  const gloed = (x0, x1, y0, y1, z, kl, e0, e1, ru = 0.6, m = 0) => {
    const o = b.p.length / 3;
    for (const [x, y, e] of [
      [x0, y0, e0],
      [x1, y0, e0],
      [x1, y1, e1],
      [x0, y1, e1],
    ]) {
      b.p.push(x, y, z);
      b.n.push(0, 0, 1);
      b.c.push(...kl);
      b.r.push(ru, m, e / 8);
      b.a.push(0);
    }
    b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  /** een kant-en-klare vorm neerzetten in een kleur en stof */
  const leg = (v, x, y, z, h = 0, sc = 1, kl = [1, 1, 1], ru = 0.5, me = 0, em = 0, p = 0, uv = null, sy = sc) => {
    const P = v.p,
      N = v.n,
      o = b.p.length / 3,
      c = Math.cos(h),
      q = Math.sin(h),
      e = em / 8;
    for (let i = 0; i < P.length; i += 3) {
      const X = P[i] * sc,
        Z = P[i + 2] * sc,
        A = N[i],
        C = N[i + 2],
        a = v.a[i / 3];
      b.p.push(x + X * c + Z * q, y + P[i + 1] * sy, z - X * q + Z * c);
      b.n.push(A * c + C * q, N[i + 1], C * c - A * q);
      if (a === 200) {
        b.c.push(kl[0] * v.c[i], kl[1] * v.c[i], kl[2] * v.c[i]);
        b.r.push(ru, me, e);
        b.a.push(p);
      } else if (a === 201) {
        b.c.push(1, 1, 1);
        b.r.push(0.45, uv[0] + (uv[2] - uv[0]) * v.r[i + 1], uv[1] + (uv[3] - uv[1]) * v.r[i + 2]);
        b.a.push(21);
      } else {
        b.c.push(v.c[i], v.c[i + 1], v.c[i + 2]);
        b.r.push(v.r[i], v.r[i + 1], v.r[i + 2]);
        b.a.push(a);
      }
    }
    for (const i of v.i) b.i.push(i + o);
  };
  /** gescande waar; f = kijkrichting (0 = naar voren), schoenen wijzen met de neus die kant op */
  const waar = (n, x, y, z, f = 0, o = {}) => {
      s.ver = !(F && K.fijn) || punten(n, false) > 1600;
      s.zet(n, x, y, -z, (XS.has(n) ? -HP : PI) - f, { ao: 0.62, ...o });
    },
    doek = (n, x, y, z, f, kl, o = {}) => waar(n, x, y, z, f, { so: TINT, t: kl, ...o });
  // ---- verpakkingen met een etiket
  const pak = (x, y, z, w, h, d, cel, h0 = 0) => {
      const kl = lin(ET[cel][2]),
        cu = ((cel % 8) + 0.01) / 8,
        cv = (((cel / 8) | 0) + 0.01) / 6;
      pl(
        x + (Math.sin(h0) * d) / 2,
        y + h / 2,
        z + (Math.cos(h0) * d) / 2,
        w,
        h,
        [cu, cv, cu + 0.98 / 8, cv + 0.98 / 6],
        9,
        0,
        h0
      );
      k([kl.r * 0.85, kl.g * 0.85, kl.b * 0.85], 0.4);
      b.at(x, y + h / 2, z, 0, h0).box(w, h, d - 0.002);
    },
    blikV = (x, y, z, w, h, cel, fles) => {
      const kl = lin(ET[cel][2]),
        K3 = [kl.r, kl.g, kl.b],
        cu = ((cel % 8) + 0.01) / 8,
        cv = (((cel / 8) | 0) + 0.01) / 6,
        n = 8,
        i0 = b.p.length / 3;
      for (let q = 0; q <= n; q++) {
        const t = (q / n - 0.5) * PI * 2,
          S1 = Math.sin(t),
          C1 = Math.cos(t),
          uu = clamp((0.5 - q / n) * 1.9 + 0.5, 0, 1);
        for (const v of [0, 1]) {
          b.p.push(x + (S1 * w) / 2, y + h * v, z + (C1 * w) / 2);
          b.n.push(S1, 0, C1);
          b.c.push(...K3);
          b.r.push(0.3, cu + (uu * 0.98) / 8, cv + ((1 - v) * 0.98) / 6);
          b.a.push(9);
        }
      }
      for (let q = 0; q < n; q++) {
        const o = i0 + q * 2;
        b.i.push(o, o + 1, o + 3, o, o + 3, o + 2);
      }
      fles
        ? k(
            K3.map(q => q * 0.5),
            0.25
          )
        : k([0.62, 0.62, 0.63], 0.25, 0.7);
      if (fles) {
        cy(x, y + h, z, w * 0.18, w * 0.5, 0.04, 8, 0, true);
        cy(x, y + h + 0.04, z, w * 0.2, w * 0.2, 0.03, 7);
      } else cy(x, y + h, z, w * 0.5, w * 0.5, 0.003, 8);
    };
  /** een plank vol verpakkingen */
  const vulPak =
    (v0, v1, dicht = 1) =>
    (y, hh, L, d) => {
      let x = -L / 2 + 0.02;
      while (x < L / 2 - 0.08) {
        const cel = v0 + ((r() * (v1 - v0)) | 0),
          t = r(),
          w = t < 0.5 ? 0.09 + r() * 0.12 : 0.065 + r() * 0.035,
          h = Math.min(hh - 0.02, t < 0.5 ? 0.12 + r() * 0.18 : 0.11 + r() * 0.13),
          m = 2 + ((r() * 4) | 0);
        if (r() > dicht) {
          x += 0.12;
          continue;
        }
        for (let q = 0; q < m && x + w < L / 2 - 0.01; q++, x += w + 0.005) {
          if (r() < 0.04) continue;
          const Z = d - 0.02 - (r() < 0.15 ? 0.06 : 0);
          t < 0.5 ? pak(x + w / 2, y, Z - 0.07, w, h, 0.14, cel) : blikV(x + w / 2, y, Z - w / 2, w, h, cel, t > 0.75);
        }
        x += 0.012;
      }
    };
  /** een plank vol gescande waren; zware scans komen minder vaak voor */
  const vulWaar = (N, { s: sc0 = 1, gat = 0.035, dub = 3 } = {}) => {
    N = licht(N);
    return (y, hh, L, d) => {
      let x = -L / 2 + 0.04;
      while (x < L / 2 - 0.1) {
        const n = kies(N),
          [mw, mh, md] = maat(n),
          sc = Math.min(sc0, (hh * 0.94) / mh, (d - 0.02) / Math.min(mw, md)),
          dw = mw < md * 0.8,
          br = (dw || mw <= d / sc ? mw : md) * sc,
          m = 1 + ((r() * (br < 0.16 ? dub : 2)) | 0),
          st = /^(kom|bord|theed|hand|was|schotel)/.test(n) ? 1 + ((r() * Math.min(5, (hh * 0.8) / (mh * sc))) | 0) : 1;
        for (let q = 0; q < m && x + br < L / 2 - 0.02; q++, x += br + gat)
          for (let e = 0; e < st; e++)
            waar(n, x + br / 2, y + e * mh * sc * (/^kom/.test(n) ? 0.38 : 0.96), d / 2 + j(0.02), j(0.22), { s: sc });
        if (/^pot/.test(n) && r() < 0.7)
          waar('plant', x - br / 2 - gat, y + mh * sc * 0.85, d / 2, r() * 6, { s: 0.5 + r() * 0.3, sy: 1.6 });
        x += 0.05;
      }
    };
  };
  /** een plank met losse schoenen, neus schuin naar voren */
  const vulSchoen = N => (y, hh, L, d) => {
    const n = Math.max(2, Math.round(L / 0.175));
    let q = kies(N);
    for (let i = 0; i < n; i++) {
      if (r() < 0.75) q = kies(N);
      const mh = maat(q)[1],
        sc = Math.min(1, (hh * 0.96) / mh);
      waar(q, -L / 2 + ((i + 0.5) * L) / n, y + 0.002, d * 0.52, 0.55 + j(0.12), { s: sc });
    }
  };
  // ---- meubels
  const MB = {
      w: [[0.74, 0.74, 0.73], 0, 0.34],
      h: [[0.4, 0.28, 0.175], 11, 0.5],
      z: [[0.026, 0.026, 0.029], 0, 0.4],
      m: [[0.5, 0.51, 0.52], 0, 0.32],
    }[S.meubels] || [[0.74, 0.74, 0.73], 0, 0.34],
    mk = (M = MB) => (k(M[0], M[2], M === MB && S.meubels === 'm' ? 0.8 : 0), M[1]),
    HOUTL = [[0.44, 0.32, 0.205], 11, 0.5],
    HOUTD = [[0.17, 0.105, 0.062], 11, 0.45],
    WIT = [[0.76, 0.76, 0.75], 0, 0.32],
    ZWART = [[0.022, 0.022, 0.025], 0, 0.38],
    CHROOM = () => k([0.72, 0.73, 0.74], 0.16, 0.95),
    STAAL = () => k([0.62, 0.63, 0.64], 0.32, 0.85),
    GOUD = () => k([0.8, 0.6, 0.27], 0.24, 0.95),
    LED = (x, y, z, w, em = 1, kl = [1, 0.9, 0.74]) => {
      k(
        kl.map(q => q * em),
        0.5
      );
      bx(x, y, z, w, 0.007, 0.012, 7);
    };
  const kist_ = (x, y, z, f = 0, sc = 1) => waar('kist', x, y, z, f, { s: sc }),
    groep = (n, f) => {
      for (let i = 0; i < n; i++) f(i, n);
    };
  return {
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
    F,
    b,
    gl,
    s,
    r,
    stand,
    rk,
    j,
    kies,
    ac,
    wandK,
    bakK,
    licht,
    af,
    spoel,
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
    glasDak,
    lgM,
    lg,
    bd,
    gloed,
    leg,
    waar,
    doek,
    pak,
    blikV,
    vulPak,
    vulWaar,
    vulSchoen,
    MB,
    mk,
    HOUTL,
    HOUTD,
    WIT,
    ZWART,
    CHROOM,
    STAAL,
    GOUD,
    LED,
    kist_,
    groep,
  };
}
