// Losse dingen in het land langs het spoor: koeien, schapen, windmolens, hoogspanningsmasten en zendmasten. Per soort één tekenopdracht.
import * as T from 'three';
import { G, Veel } from '../kern/core.js';
import { GB, propMat } from '../bouw/geo.js';

const WIT = [0.62, 0.61, 0.58],
  ZWART = [0.025, 0.024, 0.024],
  GRIJS = [0.36, 0.38, 0.38];
function dier(schaap) {
  const b = new GB().mat(0.9),
    k = schaap ? 0.62 : 1;
  b.col(schaap ? [0.55, 0.52, 0.44] : WIT);
  b.at(0, 0.98 * k, 0).rbox(1.55 * k, 0.72 * k, 0.62 * k, 0.16 * k, 2);
  if (!schaap) {
    b.col(ZWART);
    b.at(0.32, 1.05, 0).rbox(0.62, 0.66, 0.66, 0.14, 2);
    b.at(-0.55, 1.12, 0.03).rbox(0.36, 0.5, 0.65, 0.12, 2);
  }
  /* de kop gaat omlaag naar het gras */ b.col(schaap ? [0.05, 0.045, 0.04] : ZWART);
  b.at(0.92 * k, 0.82 * k, 0, 0, 0, -0.7).rbox(0.52 * k, 0.28 * k, 0.28 * k, 0.08 * k, 2);
  b.at(1.16 * k, 0.5 * k, 0, 0, 0, -1.1).rbox(0.42 * k, 0.24 * k, 0.24 * k, 0.07 * k, 2);
  b.col(schaap ? [0.05, 0.045, 0.04] : WIT);
  for (const x of [-0.56, 0.56])
    for (const z of [-0.2, 0.2]) b.at(x * k, 0.36 * k, z * k).box(0.13 * k, 0.72 * k, 0.13 * k);
  return b.build();
}
function molenlijf() {
  const b = new GB().mat(0.85).col([0.13, 0.075, 0.05]);
  b.at(0, 5, 0).cyl(2.9, 4.1, 10, 8);
  b.col([0.09, 0.06, 0.035]).at(0, 11.4, 0).cyl(2.35, 3.1, 3.2, 8);
  b.at(0, 13.9, 0).sph(2.5, 10, 7);
  b.col([0.6, 0.58, 0.52]).at(0, 9.9, 0).cyl(4.6, 4.6, 0.16, 16);
  b.col([0.05, 0.12, 0.07]).at(3.9, 1.1, 0).box(0.3, 2.2, 1.2);
  return b.build();
}
function molenkruis() {
  const b = new GB().mat(0.8);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4,
      P = (r, w) => [Math.cos(a) * r - Math.sin(a) * w, Math.sin(a) * r + Math.cos(a) * w];
    b.col([0.3, 0.07, 0.04]);
    const [x, y] = P(11.5, 0);
    b.bar(0.4, 0, 0, 0.4, y, x, 0.16, 4);
    b.col([0.42, 0.35, 0.24]);
    for (let r = 2.4; r < 11.5; r += 1) {
      const [p, q] = P(r, 0),
        [s, t] = P(r, 2);
      b.bar(0.4, q, p, 0.4, t, s, 0.05, 3);
    }
    const [c, d] = P(2.4, 2),
      [e, f] = P(11.4, 2);
    b.bar(0.4, d, c, 0.4, f, e, 0.06, 3);
  }
  return b.build();
}
function turbinevoet() {
  const b = new GB().mat(0.5).col([0.62, 0.63, 0.63]);
  b.at(0, 39, 0).cyl(1.1, 2, 78, 14);
  b.at(0, 79, 0).rbox(6.4, 2.6, 2.6, 0.5, 2);
  return b.build();
}
function turbineblad() {
  const b = new GB().mat(0.5).col([0.62, 0.63, 0.63]);
  b.at(3.9, 0, 0, 0, 0, Math.PI / 2).cyl(0.9, 1.2, 1.6, 12);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3,
      c = Math.cos(a),
      s = Math.sin(a);
    b.bar(4, 0, 0, 4, s * 15, c * 15, 0.75, 6);
    b.bar(4, s * 14, c * 14, 4, s * 33, c * 33, 0.42, 5);
  }
  return b.build();
}
function hoogspanning() {
  const b = new GB().mat(0.55, 0.4).col(GRIJS),
    H = [0, 11, 21, 29, 36],
    W = [3.2, 2.1, 1.25, 0.75, 0.2];
  for (let i = 1; i < 5; i++)
    for (const [p, q] of [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ]) {
      // prettier-ignore
      b.bar(p * W[i - 1], H[i - 1], q * W[i - 1], p * W[i], H[i], q * W[i], 0.12, 4);
      b.bar(p * W[i - 1], H[i - 1], q * W[i - 1], q * W[i], H[i], -p * W[i], 0.06, 3);
    }
  for (const [y, z] of [
    [24, 7],
    [31, 5],
  ]) {
    // prettier-ignore
    for (const s of [1, -1]) {
      b.bar(0.5, y, 0, 0, y, s * z, 0.1, 4);
      b.bar(-0.5, y, 0, 0, y, s * z, 0.1, 4);
      b.bar(0, y + 2.2, 0, 0, y, s * z, 0.08, 4);
    }
  }
  return b.build();
}
function zendmast() {
  const b = new GB().mat(0.5, 0.4).col(GRIJS);
  b.at(0, 18, 0).cyl(0.22, 0.45, 36, 10);
  b.col([0.6, 0.6, 0.6]);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    b.at(Math.cos(a) * 0.8, 33, Math.sin(a) * 0.8, 0, -a).box(0.2, 2.4, 0.4);
  }
  return b.build();
}
/** vak: { x, z } en land met vee en dingen (land.js) */
export class Dingen {
  constructor(groep) {
    const m = propMat(),
      k = G.q?.simpel ? 0.5 : 1,
      V = (g, n) => {
        const v = new Veel(g, m, Math.ceil(n * k));
        groep.add(v);
        return v;
      };
    this.vee = [V(dier(false), 260), V(dier(true), 160)];
    this.vast = {
      turbine: V(turbinevoet(), 40),
      molen: V(molenlijf(), 12),
      mast: V(hoogspanning(), 60),
      zendmast: V(zendmast(), 24),
    };
    this.wiek = { turbine: V(turbineblad(), 40), molen: V(molenkruis(), 12) };
    this.draait = [];
    this.M = new T.Matrix4();
    this.E = new T.Euler(0, 0, 0, 'YXZ');
  }
  /** opnieuw neerzetten: alleen als er een vak bij komt, weggaat of de wereld verschuift */
  zet(vakken, y) {
    const n = new Map(),
      bij = v => {
        const i = n.get(v) || 0;
        if (i >= v.cap) return -1;
        n.set(v, i + 1);
        return i;
      };
    this.draait = [];
    for (const q of vakken) {
      const D = q.land.vee;
      for (let i = 0; i < D.length; i += 4) {
        const v = this.vee[D[i + 3] ? 1 : 0],
          j = bij(v);
        if (j >= 0) v.zet(j, q.x + D[i], y, q.z + D[i + 1], D[i + 2], 1);
      }
      for (const [t, x, z, h] of q.land.dingen) {
        const v = this.vast[t];
        if (!v) continue;
        /* windmolens staan allemaal met hun neus in dezelfde wind */ const a = this.wiek[t] ? 0.6 : h,
          j = bij(v);
        if (j < 0) continue;
        v.zet(j, q.x + x, y, q.z + z, a, 1);
        if (this.wiek[t]) this.draait.push({ t, j, x: q.x + x, z: q.z + z, a, f: h });
      }
    }
    for (const v of [...this.vee, ...Object.values(this.vast)]) v.klaar(n.get(v) || 0);
    this.y = y;
  }
  stap(tijd) {
    const N = { turbine: 0, molen: 0 };
    for (const d of this.draait) {
      const v = this.wiek[d.t],
        tb = d.t === 'turbine',
        h = tb ? 79 : 13.6,
        u = tb ? 0 : 2.4;
      this.E.set(tijd * (tb ? 1.1 : 0.7) + d.f, d.a, 0, 'YXZ');
      this.M.makeRotationFromEuler(this.E).setPosition(d.x + Math.cos(d.a) * u, this.y + h, d.z - Math.sin(d.a) * u);
      v.leg(N[d.t]++, this.M);
    }
    for (const t in N) this.wiek[t].klaar(N[t]);
  }
}
