// Het speelveld: plekken in de stad uit de kaart zelf (grasveld, plein, speelplek, woonstraat), een raster van 1 m waar kinderen
// kunnen lopen, routes daarover, zichtlijnen (muren, bomen, auto's, struiken) en verstopplekken.
import { ground, kaartKlas, cls, collide, muren, rayWalls, rand } from '../../engine/kern/core.js';
import { nearest, net, CARS } from '../../engine/wereld/net.js';
import { treeHash } from '../../engine/wereld/nature.js';
import { cars } from '../../engine/leven/actors.js';
import { TYPES } from '../../engine/bouw/geo.js';
import { START, raakVast } from '../../engine/speler/player.js';
import { t as tekst } from './taal/index.js';

export const STRAAL = 27;
const WATER = 17,
  HUIS = 18;
const LOOP = new Set([2, 3, 4, 5, 6, 8, 9, 10, 11, 14, 15, 16, 19, 20, 21, 22, 23]);
const SOORTEN = {
  get gras() {
    return [[10, 11, 12], tekst('veld.grasveld')];
  },
  get plein() {
    return [[14, 15, 5], tekst('veld.plein')];
  },
  get speel() {
    return [[16, 22], tekst('veld.speelplek')];
  },
  get woon() {
    return [[2, 9, 6], tekst('veld.woonstraat')];
  },
};
const RING = [[0, 0]];
for (const [r, n] of [
  [6, 8],
  [12, 14],
  [18, 20],
  [24, 26],
])
  for (let i = 0; i < n; i++) RING.push([Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r]);

const straatBij = (x, z) => {
  const q = nearest(x, z, (k, e) => !!net.names[e.n], 130);
  return q ? net.names[q.e.n] : '';
};
/** een paar verschillende speelplekken, ver genoeg uit elkaar, liefst niet te ver van het begin of van de zelf gekozen plek `bij` { x, z } */
export function zoekPlekken(bij, max = 5) {
  const per = { gras: [], plein: [], speel: [], woon: [] },
    [sx, sz] = bij ? [bij.x, bij.z] : START,
    R = bij ? 360 : 640;
  for (let x = sx - R; x <= sx + R; x += 20)
    for (let z = sz - R; z <= sz + R; z += 20) {
      if (rand(x, z) < 60) continue;
      const m = kaartKlas(x, z);
      if (m === WATER || m === HUIS) continue;
      const tel = {};
      for (const [dx, dz] of RING) {
        const k = kaartKlas(x + dx, z + dz);
        tel[k] = (tel[k] || 0) + 1;
      }
      const n = RING.length,
        deel = L => L.reduce((s, k) => s + (tel[k] || 0), 0) / n,
        open = [...LOOP].reduce((s, k) => s + (tel[k] || 0), 0) / n;
      if (open < 0.55) continue;
      const dek = Math.min(0.25, deel([18, 11, 12])),
        basis = open + dek - deel([1, 7, 17]) * 0.9 - Math.hypot(x - sx, z - sz) / (bij ? 900 : 2600);
      for (const s in SOORTEN) {
        const f = deel(SOORTEN[s][0]);
        if (
          f < (s === 'speel' ? 0.06 : s === 'woon' ? 0.25 : 0.3) ||
          (s === 'woon' && (deel([18]) < 0.1 || deel([18]) > 0.45))
        )
          continue;
        per[s].push({ x, z, soort: s, p: basis + f * (s === 'speel' ? 2.2 : 1) });
      }
    }
  const uit = [],
    ver = (a, d) => uit.every(q => Math.hypot(q.x - a.x, q.z - a.z) > d);
  const rustig = a => {
    const q = nearest(a.x, a.z, k => k <= 3, 24);
    return !q;
  };
  // bomen om je achter te verstoppen maken een plek leuker dan een kale vlakte
  for (const s in per)
    for (const a of per[s]) {
      let n = 0;
      treeHash.near(a.x, a.z, 22, () => n++);
      a.p += Math.min(n, 14) * 0.03;
    }
  const neem = L => {
    L.sort((a, b) => b.p - a.p);
    for (const a of L)
      if (ver(a, 110) && rustig(a)) {
        uit.push(a);
        return true;
      }
    return false;
  };
  for (const s of ['gras', 'speel', 'plein', 'woon']) if (uit.length < max) neem(per[s]);
  for (let i = 0; i < 6 && uit.length < max; i++) if (!neem([...per.gras, ...per.plein, ...per.woon])) break;
  if (!uit.length) uit.push({ x: sx, z: sz, soort: 'gras' });
  const namen = {};
  for (const q of uit) {
    const s = straatBij(q.x, q.z);
    let t = s ? tekst('veld.bij', { wat: SOORTEN[q.soort][1], straat: s }) : SOORTEN[q.soort][1];
    if (namen[t]) t += ` (${++namen[t]})`;
    else namen[t] = 1;
    q.naam = t;
  }
  return uit;
}

/** het raster voor een plek; pas bouwen als de tegels er zijn */
export class Veld {
  constructor(cx, cz, R = STRAAL) {
    this.cx = cx;
    this.cz = cz;
    this.R = R;
    const N = (this.N = 2 * R + 3);
    this.x0 = cx - N / 2;
    this.z0 = cz - N / 2;
    this.y = ground(cx, cz).h;
    this.vrij = new Uint8Array(N * N);
    this.h = new Float32Array(N * N);
    this.bomen = [];
    this.autos = [];
    this.struiken = [];
    treeHash.near(cx, cz, R + 4, t => {
      if (!t.kapot && Math.hypot(t.x - cx, t.z - cz) < R + 3)
        this.bomen.push({ x: t.x, z: t.z, r: Math.max(0.34, (t.r || 0.25) + 0.08) });
    });
    cars.near(cx, cz, R + 8, c => {
      if (c.state !== 'park') return;
      const T_ = TYPES[c.type];
      this.autos.push({
        x: c.x,
        z: c.z,
        c: Math.cos(c.h),
        s: -Math.sin(c.h),
        L: T_.L / 2,
        w: T_.w,
        y: c.y + Math.min(2.6, T_.H || 1.45),
      });
    });
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i,
          x = this.x0 + i + 0.5,
          z = this.z0 + j + 0.5;
        if (Math.hypot(x - cx, z - cz) > R) continue;
        const g = ground(x, z, this.y + 2.5),
          c = cls(x, z);
        this.h[k] = g.h;
        if (c === WATER || c === HUIS || c === 1 || c === 7 || Math.abs(g.h - this.y) > 3.5) continue;
        const weg = nearest(x, z, k => k <= 4, 6);
        if (weg && weg.d < (weg.e.k <= 3 ? 5 : 3.4) && Math.abs(weg.y - g.h) < 2) continue; // de rijbaan is niet van ons
        if (collide({ x, z }, 0.34, g.h, 1.2) || raakVast({ x, z }, 0.34, g.h, 1.2) || this.inAuto(x, z, 0.35))
          continue;
        this.vrij[k] = 1;
      }
    this.verbonden();
  }
  inAuto(x, z, m) {
    for (const a of this.autos) {
      const dx = x - a.x,
        dz = z - a.z;
      if (Math.abs(dx * a.c + dz * a.s) < a.L + m && Math.abs(dz * a.c - dx * a.s) < a.w + m) return true;
    }
    return false;
  }
  /** alleen het grootste aaneengesloten stuk telt: niemand raakt opgesloten in een tuintje */
  verbonden() {
    const N = this.N,
      merk = new Int32Array(N * N);
    let best = 0,
      bn = 0,
      nr = 0;
    for (let s = 0; s < N * N; s++) {
      if (!this.vrij[s] || merk[s]) continue;
      merk[s] = ++nr;
      const st = [s];
      let n = 0;
      while (st.length) {
        const k = st.pop();
        n++;
        for (const q of [k - 1, k + 1, k - N, k + N])
          if (this.vrij[q] && !merk[q]) {
            merk[q] = nr;
            st.push(q);
          }
      }
      const dk = ((s % N) - N / 2) ** 2 + (((s / N) | 0) - N / 2) ** 2,
        waarde = n - Math.sqrt(dk) * 2;
      if (waarde > best) {
        best = waarde;
        bn = nr;
      }
    }
    this.cellen = [];
    for (let k = 0; k < N * N; k++) {
      if (merk[k] !== bn) this.vrij[k] = 0;
      else if (this.vrij[k]) this.cellen.push(k);
    }
  }
  vak(x, z) {
    const i = Math.floor(x - this.x0),
      j = Math.floor(z - this.z0);
    return i < 1 || j < 1 || i >= this.N - 1 || j >= this.N - 1 ? -1 : j * this.N + i;
  }
  punt(k) {
    return { x: this.x0 + (k % this.N) + 0.5, z: this.z0 + ((k / this.N) | 0) + 0.5 };
  }
  isVrij(x, z) {
    const k = this.vak(x, z);
    return k >= 0 && !!this.vrij[k];
  }
  /** dichtstbijzijnde vrije vak */
  bij(x, z) {
    let k = this.vak(x, z);
    if (k >= 0 && this.vrij[k]) return k;
    let b = this.cellen[0] ?? 0,
      bd = 1e9;
    for (const q of this.cellen) {
      const p = this.punt(q),
        d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) {
        bd = d;
        b = q;
      }
    }
    return b;
  }
  /** looptijden vanaf een vak (Dijkstra, 8 richtingen); duur(k) maakt een vak minder aantrekkelijk, bijvoorbeeld vlak bij de tikker */
  velden(start, duur) {
    const N = this.N,
      d = new Float64Array(N * N).fill(
        1e9
      ) /* dubbele precisie: afgeronde looptijden zetten hetzelfde vak eindeloos opnieuw in de rij */,
      ouder = new Int32Array(N * N).fill(-1),
      H = [];
    const erin = (w, k) => {
      H.push([w, k]);
      let i = H.length - 1;
      while (i) {
        const j = (i - 1) >> 1;
        if (H[j][0] <= H[i][0]) break;
        [H[i], H[j]] = [H[j], H[i]];
        i = j;
      }
    };
    const eruit = () => {
      const r = H[0],
        l = H.pop();
      if (H.length) {
        H[0] = l;
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= H.length) break;
          if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++;
          if (H[i][0] <= H[c][0]) break;
          [H[i], H[c]] = [H[c], H[i]];
          i = c;
        }
      }
      return r;
    };
    d[start] = 0;
    erin(0, start);
    const B = [
      [-1, 1],
      [1, 1],
      [-N, 1],
      [N, 1],
      [-N - 1, 1.41],
      [-N + 1, 1.41],
      [N - 1, 1.41],
      [N + 1, 1.41],
    ];
    while (H.length) {
      const [w, k] = eruit();
      if (w > d[k]) continue;
      for (const [o, c] of B) {
        const q = k + o;
        if (!this.vrij[q]) continue;
        if (c > 1) {
          const a = o === -N - 1 ? [-1, -N] : o === -N + 1 ? [1, -N] : o === N - 1 ? [-1, N] : [1, N];
          if (!this.vrij[k + a[0]] || !this.vrij[k + a[1]]) continue;
        }
        const nw = w + c * (1 + (duur ? duur(q) : 0));
        if (nw < d[q]) {
          d[q] = nw;
          ouder[q] = k;
          erin(nw, q);
        }
      }
    }
    return { d, ouder };
  }
  /** kun je recht van a naar b lopen? */
  recht(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4) || 1;
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        x = a.x + (b.x - a.x) * t,
        z = a.z + (b.z - a.z) * t;
      if (
        !this.isVrij(x, z) ||
        !this.isVrij(x + 0.25, z) ||
        !this.isVrij(x - 0.25, z) ||
        !this.isVrij(x, z + 0.25) ||
        !this.isVrij(x, z - 0.25)
      )
        return false;
    }
    return true;
  }
  /** route naar vak doel uit de velden vanaf het beginvak: knikken weg waar het recht kan */
  pad(V, doel) {
    if (V.d[doel] >= 1e9) return [];
    const ruw = [];
    for (let k = doel; k >= 0; k = V.ouder[k]) ruw.push(this.punt(k));
    ruw.reverse();
    const uit = [];
    for (let i = 0; i < ruw.length - 1;) {
      let j = Math.min(ruw.length - 1, i + 14);
      while (j > i + 1 && !this.recht(ruw[i], ruw[j])) j--;
      uit.push(ruw[j]);
      i = j;
    }
    return uit;
  }
  route(a, b, duur) {
    const V = this.velden(this.bij(a.x, a.z), duur);
    return this.pad(V, this.bij(b.x, b.z));
  }
  /** zie je van a (oog op hoogte ay) het punt b (op hoogte by)? */
  zicht(ax, az, ay, bx, bz, by) {
    if (rayWalls(ax, ay, az, bx, by, bz) < 0.985) return false;
    const dx = bx - ax,
      dz = bz - az,
      L = dx * dx + dz * dz || 1;
    for (const b of [this.bomen, this.struiken])
      for (const o of b) {
        const t = ((o.x - ax) * dx + (o.z - az) * dz) / L;
        if (t < 0.03 || t > 0.97) continue;
        if (Math.hypot(ax + dx * t - o.x, az + dz * t - o.z) < o.r && (!o.y || ay + (by - ay) * t < o.y)) return false;
      }
    for (const a of this.autos) {
      // de lijn in de assen van de auto, tegen zijn rechthoek
      const u = (ax - a.x) * a.c + (az - a.z) * a.s,
        v = (az - a.z) * a.c - (ax - a.x) * a.s,
        du = dx * a.c + dz * a.s,
        dv = dz * a.c - dx * a.s;
      let t0 = 0,
        t1 = 1;
      for (const [p, dp, m] of [
        [u, du, a.L],
        [v, dv, a.w],
      ]) {
        if (Math.abs(dp) < 1e-6) {
          if (Math.abs(p) > m) t0 = 2;
          continue;
        }
        const q = (-m - p) / dp,
          r = (m - p) / dp;
        t0 = Math.max(t0, Math.min(q, r));
        t1 = Math.min(t1, Math.max(q, r));
      }
      if (t0 <= t1 && t0 > 0.03 && t0 < 0.97 && ay + (by - ay) * t0 < a.y) return false;
    }
    return true;
  }
  /** hoeveel van iemand op (x, z) zie je vanaf a: 0, 1/3, 2/3 of 1 (midden en beide schouders) */
  zichtdeel(a, x, z, hoogte, ay) {
    const dx = x - a.x,
      dz = z - a.z,
      l = Math.hypot(dx, dz) || 1,
      nx = (-dz / l) * 0.24,
      nz = (dx / l) * 0.24,
      y = this.hoogte(x, z) + hoogte;
    let n = 0;
    for (const s of [0, 1, -1])
      if (this.zicht(a.x, a.z, ay ?? this.hoogte(a.x, a.z) + 1.25, x + nx * s, z + nz * s, y)) n++;
    return n / 3;
  }
  hoogte(x, z) {
    const k = this.vak(x, z);
    return k >= 0 && this.vrij[k] ? this.h[k] : ground(x, z, this.y + 2.5).h;
  }
  /** een willekeurig vrij punt, op minstens ver meter van elk punt in weg */
  los(weg = [], ver = 6) {
    let p = this.punt(this.cellen[0]);
    for (let t = 0; t < 60; t++) {
      p = this.punt(this.cellen[(Math.random() * this.cellen.length) | 0]);
      if (weg.every(q => Math.hypot(q.x - p.x, q.z - p.z) > ver * (1 - t / 70))) break;
    }
    return p;
  }
  /** verstopplekken: vakken naast iets dat je verbergt, gemeten vanaf de buut en een paar andere standpunten */
  plekjes(buut, n = 12) {
    const kijk = [buut];
    for (let i = 0; i < 6; i++) kijk.push(this.los(kijk, 10));
    const L = [];
    for (const k of this.cellen) {
      const N = this.N,
        p = this.punt(k),
        d = Math.hypot(p.x - buut.x, p.z - buut.z);
      if (d < 9 || Math.hypot(p.x - this.cx, p.z - this.cz) > this.R - 1) continue;
      if (
        this.vrij[k - 1] &&
        this.vrij[k + 1] &&
        this.vrij[k - N] &&
        this.vrij[k + N] &&
        !this.struiken.some(s => Math.hypot(s.x - p.x, s.z - p.z) < s.r + 1)
      )
        continue;
      let dicht = 0;
      for (let i = 0; i < kijk.length; i++) {
        const w = i ? 1 : 2;
        dicht += w * (1 - this.zichtdeel(kijk[i], p.x, p.z, 0.7));
      }
      dicht /= kijk.length + 1;
      if (dicht > 0.35) L.push({ ...p, dicht, p: dicht + Math.random() * 0.25 });
    }
    L.sort((a, b) => b.p - a.p);
    const uit = [];
    for (const q of L) {
      if (uit.every(o => Math.hypot(o.x - q.x, o.z - q.z) > 5)) uit.push(q);
      if (uit.length >= n) break;
    }
    return uit;
  }
  /** een struik erbij (dekking), alleen op een open stuk met ruimte eromheen */
  struik(x, z) {
    const s = { x, z, r: 0.85, y: this.hoogte(x, z) + 1.25 };
    const k = this.vak(x, z);
    if (k < 0) return null;
    this.struiken.push(s);
    this.vrij[k] = 0;
    return s;
  }
  openStuk() {
    const N = this.N;
    for (let t = 0; t < 200; t++) {
      const k = this.cellen[(Math.random() * this.cellen.length) | 0];
      let ok = true;
      for (let i = -2; i <= 2 && ok; i++)
        for (let j = -2; j <= 2; j++)
          if (!this.vrij[k + i + j * N]) {
            ok = false;
            break;
          }
      if (!ok) continue;
      const p = this.punt(k);
      if (
        Math.hypot(p.x - this.cx, p.z - this.cz) > 6 &&
        this.struiken.every(s => Math.hypot(s.x - p.x, s.z - p.z) > 8)
      )
        return p;
    }
    return null;
  }
}
