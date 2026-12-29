// Treinen en metro: ze rijden over het echte spoor volgens de dienstregeling, stoppen langs de perrons en verdwijnen aan de rand van de kaart of in een tunnel.
// Zonder dienstregeling rijdt er om de paar minuten een. Overwegen gaan dicht voor wie er te voet, op de fiets of met de auto aankomt.
// De assen elk apart op het spoor zetten: naar trainActor in rolandsmeenk/ede-in-3d (MIT).
import * as T from 'three';
import { G, patch, Veel, clamp, lerp } from '../kern/core.js';
import { GB, propMat } from '../bouw/geo.js';
import { live, stand } from '../kern/live.js';
import { cars, bump } from '../leven/actors.js';
import { sfx } from '../geluid/audio.js';
import { ui } from '../kern/melding.js';
import { STAD } from '../kern/stad.js';
const WAGEN = 22,
  DRAAI = 7.4,
  MAX = 8,
  AANTAL = { S: 4, IC: 6 };
/** hoogte van een perron boven het spoor uit de kaart: 76 cm boven de staven, die er zelf een handbreed bovenuit steken */
export const PERRONHOOG = 0.84;
/** de treinen die nu op de kaart zijn: { i spoor, s kop, v, n wagens } */ export const treinen = [];
let sporen = [],
  over = [],
  M = null,
  eigen = [],
  rooster = null;
// ================= model: een bak van 22 meter, met of zonder kop
function bak(kop, ic) {
  const b = new GB(),
    L = WAGEN,
    w = 1.42,
    /* eigen kleuren, dezelfde als de treinen van de rit (spoor/stel.js) */ ROMP = ic
      ? [0.022, 0.085, 0.062]
      : [0.62, 0.64, 0.63],
    BAND = ic ? [0.62, 0.55, 0.4] : [0.012, 0.16, 0.19],
    GRIJS = [0.5, 0.52, 0.54],
    D = [0.012, 0.014, 0.018],
    einde = kop ? L / 2 - 2.6 : L / 2 - 0.25;
  const sec = (x, k, zak = 0) =>
    [
      [0.95, 0.93],
      [1.05, 1],
      [2.2, 1.02],
      [3.2, 0.985],
      [3.62, 0.84],
      [3.86, 0.55],
      [3.93, 0],
    ].map(([y, z]) => [x, Math.min(y, 3.93 - zak * 1.2), z * w * k]);
  const R = [
      [-L / 2 + 0.25, 1],
      [einde, 1],
      ...(kop
        ? [
            [L / 2 - 1.7, 0.975, 0.1],
            [L / 2 - 0.9, 0.9, 0.55],
            [L / 2 - 0.35, 0.78, 1.15],
            [L / 2 - 0.05, 0.6, 1.75],
          ]
        : []),
    ].map(q => sec(...q)),
    spiegel = R.map(r => r.map(q => [q[0], q[1], -q[2]]));
  b.col(ROMP).mat(0.32);
  b.at().grid(R, false);
  b.grid(spiegel, true);
  for (const s of kop ? [-1] : [1, -1]) {
    b.col([0.06, 0.06, 0.065]).mat(0.8);
    b.at(s * (L / 2 - 0.24), 2.35, 0).box(0.04, 2.6, 2.5);
    b.at(s * (L / 2 - 0.06), 2.3, 0).box(0.34, 2.3, 1.9);
  }
  if (kop) {
    b.col(D).mat(0.08);
    b.at(L / 2 - 0.78, 2.62, 0, 0, 0, 0.7).box(0.1, 1.15, 2.1);
    b.col(BAND).mat(0.32);
    b.at(L / 2 - 0.1, 1.45, 0).box(0.16, 1.0, 1.66);
    b.col([0.1, 0.1, 0.11]).mat(0.6);
    b.at(L / 2 - 0.06, 0.92, 0).box(0.5, 0.32, 1.7);
    for (const s of [1, -1]) {
      b.col([1, 0.96, 0.88]).mat(0.2, 0, 2);
      b.at(L / 2 + 0.0, 1.42, s * 0.62).box(0.05, 0.14, 0.24);
    }
    b.at(L / 2 - 0.34, 3.02, 0).box(0.1, 0.1, 0.26);
  }
  // raamband met verlichte ruiten, deuren en een gekleurde band
  const x0 = -L / 2 + 0.7,
    x1 = einde - 0.3,
    deur = kop ? [-5.2, 3.4] : [-5.2, 5.2];
  for (const s of [1, -1]) {
    b.col(BAND).mat(0.3);
    b.at((x0 + x1) / 2, 1.28, s * w * 1.004).box(x1 - x0, 0.26, 0.02);
    b.col(D).mat(0.12);
    b.at((x0 + x1) / 2, 2.55, s * w * 1.012).box(x1 - x0, 0.92, 0.02);
    for (let x = x0 + 0.75; x < x1 - 0.5; x += 1.55)
      if (deur.every(d => Math.abs(d - x) > 1.35)) {
        b.col([0.055, 0.05, 0.036]).mat(0.06, 0, 1);
        b.at(x, 2.55, s * w * 1.02).box(1.3, 0.74, 0.014);
      }
    for (const d of deur) {
      b.col([0.72, 0.73, 0.74]).mat(0.35);
      b.at(d, 2.1, s * w * 1.014).box(1.7, 2.1, 0.03);
      b.col([0.055, 0.05, 0.036]).mat(0.06, 0, 1);
      for (const e of [-0.42, 0.42]) b.at(d + e, 2.5, s * w * 1.03).box(0.52, 0.95, 0.014);
      b.col([0.05, 0.05, 0.055]).mat(0.6);
      b.at(d, 2.1, s * w * 1.027).box(0.03, 2.1, 0.02);
    }
  }
  b.col([0.13, 0.135, 0.14]).mat(0.7, 0.2);
  b.at(-0.4, 0.82, 0).box(L * 0.5, 0.5, 2.4);
  b.at(0, 1.0, 0).box(L - (kop ? 3 : 0.6), 0.16, 2.5);
  b.col([0.34, 0.35, 0.36]).mat(0.6);
  for (const x of [-5.5, 0, 4]) b.at(x, 4.0, 0).box(3.2, 0.26, 1.7);
  for (const x of [-DRAAI, DRAAI]) {
    b.col([0.1, 0.1, 0.105]).mat(0.6, 0.4);
    b.at(x, 0.52, 0).box(3.1, 0.3, 2.1);
    for (const e of [-1.25, 1.25])
      for (const s of [1, -1]) {
        b.col([0.2, 0.2, 0.21]).mat(0.35, 0.8);
        b.at(x + e, 0.44, s * 0.74, Math.PI / 2).cyl(0.44, 0.44, 0.12, 20);
      }
  }
  if (!kop) {
    b.col([0.09, 0.09, 0.095]).mat(0.4, 0.7);
    for (const s of [1, -1]) {
      b.bar(-7.6, 4.1, s * 0.5, -6.4, 4.75, s * 0.45, 0.03);
      b.bar(-6.4, 4.75, s * 0.45, -7.2, 5.45, s * 0.6, 0.025);
    }
    b.bar(-7.2, 5.47, -0.85, -7.2, 5.47, 0.85, 0.035);
  }
  return b.build();
}
// ================= spoor
const tp = (t, s, o) => {
  const P = t.p;
  let a = 0,
    b = P.length - 1;
  s = clamp(s, 0, t.L);
  while (b - a > 1) {
    const m = (a + b) >> 1;
    P[m].s <= s ? (a = m) : (b = m);
  }
  const p = P[a],
    q = P[b],
    u = (s - p.s) / (q.s - p.s || 1);
  o.x = p.x + (q.x - p.x) * u;
  o.y = p.y + (q.y - p.y) * u;
  o.z = p.z + (q.z - p.z) * u;
  return o;
};
const A = {},
  B = {},
  O = {},
  M4 = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  P = new T.Vector3(),
  EEN = new T.Vector3(1, 1, 1);
/** ov.json kent van elke rit het spoor en de meters waar het begint; staat dat er niet bij, dan rijdt de trein niet */
const plek = r => r.p[4],
  isTrein = r => r.p.L[2] === 'trein' || r.p.L[2] === 'metro',
  wagens = r => (r.p.L[2] === 'metro' ? 3 : AANTAL[r.p.L[1]] || 4);
/** bouwt de treinsporen en treinmodellen op uit de stadsgegevens */
export function buildTreinen(scene, W) {
  sporen = [];
  over = [];
  eigen = [];
  rooster = null;
  treinen.length = 0;
  if (!W.treinen?.length) return;
  for (const [i, q] of W.treinen.entries()) {
    const p = [];
    let L = 0;
    for (let j = 0; j < q.r.length; j += 3) {
      const a = { x: q.r[j], y: q.r[j + 2], z: -q.r[j + 1] },
        o = p.at(-1);
      if (o) L += Math.hypot(a.x - o.x, a.z - o.z);
      a.s = L;
      p.push(a);
    }
    sporen.push({ i, p, L, st: q.p, dicht: q.dicht || [], soort: q.soort, n: q.soort === 'metro' ? 3 : 4 });
  }
  // zonder dienstregeling: op elk echt verschillend spoor een eigen trein
  const D = {};
  for (const t of [...sporen].sort((a, b) => b.st.length - a.st.length || b.L - a.L)) {
    if (
      eigen.some(e => {
        tp(t, t.L / 2, D);
        return e.t.p.some(p => Math.hypot(p.x - D.x, p.z - D.z) < 3.5);
      })
    )
      continue;
    const e = rijplan(t, t.n);
    eigen.push({ t, ...e, elke: Math.max(210, e.duur + 50), fase: eigen.length * 97 });
  }
  overwegen(scene, W.overwegen || []);
  borden(scene);
  const m = propMat();
  M = [[true], [false], [true, true], [false, true]].map(([k, ic]) => {
    const v = new Veel(bak(k, ic), m, k ? MAX * 2 : MAX * 5, { vorig: true });
    v.castShadow = v.receiveShadow = true;
    scene.add(v);
    return v;
  });
}
/** wanneer een trein van n bakken waar is: stukken { van, duur, s, d, ta }, met een stop bij elk perron of in één keer door */
function rijplan(t, n, stopt = true) {
  const lang = n * WAGEN,
    H = [0, ...(stopt ? t.st.map(q => Math.min((q[1] + q[2]) / 2 + lang / 2, t.L)) : []), t.L + lang + 20],
    V = [];
  let u = 0;
  for (let j = 1; j < H.length; j++) {
    const d = H[j] - H[j - 1],
      ta = stopt ? 14 : 0.5,
      duur = Math.max(d / 24 + ta, ta * 2.2);
    V.push({ van: u, duur, s: H[j - 1], d, ta });
    u += duur + (j < H.length - 1 ? STILTE : 0);
  }
  return { V, duur: u, n };
}
/** De treinen van de vertrekborden (spoor/stad.js): per spoor een rij { m: minuut van de dag, ic, door: rijdt zonder stoppen voorbij, j: hoeveelste perron op dit spoor }.
 *  Een trein vertrekt op de minuut van het bord, maar rijdt en stopt in gewone seconden. Loopt de speelklok harder, dan zouden er treinen over elkaar heen rijden: dan komt niet elke trein. */
export function zetRooster(per) {
  rooster = { per, tempo: 0, tijd: null };
}
const STILTE = 28,
  TUSSEN = 80;
/** welke treinen passen er achter elkaar op één spoor? `tempo` is hoeveel speelseconden er in een echte seconde gaan */
export function kiesTreinen(L, tempo) {
  const uit = [],
    r = (TUSSEN * tempo) / 60;
  /* eerst wie hier stopt, dan pas wie voorbijrijdt */ for (const door of [false, true])
    for (const q of L) {
      if (!!q.door !== door) continue;
      if (uit.every(o => Math.abs(((((o.m - q.m) % 1440) + 2160) % 1440) - 720) >= r)) uit.push(q);
    }
  return uit.sort((a, b) => a.m - b.m);
}
/** loopt mee met de klok van het spel, maar zonder de schokjes van een klok die op hele seconden springt */
function klokBij(dt) {
  const R = rooster,
    nu = G.hour * 60;
  if (R.tijd == null) R.tijd = R.vorig = nu;
  const stap = nu - R.vorig,
    /* 60: gewoon spel, 6: in een wedstrijd, 1: echte tijd */ meet = dt > 0 ? (stap * 60) / dt : 0;
  R.vorig = nu;
  const tempo = live.aan ? 1 : [60, 6, 1].find(t => Math.abs(meet / t - 1) < 0.2) || R.tempo || 60;
  if (tempo !== R.tempo) {
    R.tempo = tempo;
    R.gekozen = new Map([...R.per].map(([i, L]) => [i, kiesTreinen(L, tempo)]));
  }
  R.tijd += (dt * tempo) / 60;
  /* staat de klok stil, dan rijden de treinen gewoon door */ if (stap && Math.abs(nu - R.tijd) > tempo / 60) R.tijd = nu; // prettier-ignore
}
/** seconden na het begin van het rijplan */
const seconden = (q, P) => {
  const d = ((((rooster.tijd - q.m) % 1440) + 2160) % 1440) - 720;
  return P.nul + (d * 60) / rooster.tempo;
};
/** plek van een trein zonder dienstregeling, u seconden na het begin */
const eigenS = (e, u) => {
  for (const q of e.V) {
    if (u < q.van) return [q.s, 0];
    const t = u - q.van;
    if (t >= q.duur) continue;
    const ta = q.ta,
      m = q.d / (q.duur - ta),
      r = q.duur - t;
    return t < ta
      ? [q.s + ((0.5 * m) / ta) * t * t, (m * t) / ta]
      : r < ta
        ? [q.s + q.d - ((0.5 * m) / ta) * r * r, (m * r) / ta]
        : [q.s + m * (t - ta / 2), m];
  }
  return [1e9, 0];
};
// ================= borden op het perron
function borden(scene) {
  const L = sporen
      .flatMap(t => t.st.map(q => ({ t, q })))
      .filter(({ t, q }, i, a) => {
        tp(t, (q[1] + q[2]) / 2, O);
        q.x = O.x;
        q.z = O.z;
        return a.findIndex(o => o.q.x !== undefined && Math.hypot(o.q.x - q.x, o.q.z - q.z) < 3) === i;
      }),
    namen = [...new Set(L.map(l => l.q[0]))];
  if (!namen.length) return;
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 128 * namen.length;
  const g = cv.getContext('2d'),
    tx = new T.CanvasTexture(cv);
  tx.colorSpace = T.SRGBColorSpace;
  tx.flipY = false;
  tx.anisotropy = 8;
  const teken = () => {
    namen.forEach((n, i) => {
      g.fillStyle = '#0d3b40';
      g.fillRect(0, i * 128, 1024, 128);
      g.fillStyle = '#fff';
      g.font = '700 72px Overpass,Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(n, 512, i * 128 + 70, 960);
    });
    tx.needsUpdate = true;
  };
  teken();
  document.fonts?.ready.then(teken);
  const b = new GB(),
    vp = [],
    vn = [],
    vu = [],
    vi = [];
  for (const { t, q } of L) {
    const [n, a, z, kant, w0, w1] = q,
      rij = namen.indexOf(n),
      w = Math.min(w0 + 2.6, (w0 + w1) / 2 + 0.4);
    for (const u of [0.2, 0.5, 0.8]) {
      const s = lerp(a, z, u);
      tp(t, s - 1, A);
      tp(t, s + 1, B);
      tp(t, s, O);
      const l = Math.hypot(B.x - A.x, B.z - A.z) || 1,
        fx = (B.x - A.x) / l,
        fz = (B.z - A.z) / l,
        x = O.x - fz * w * kant,
        zz = O.z + fx * w * kant,
        /* waar geen spoorkaart is bouwt spoor/stad.js geen perron: dan zit het al in de grond */ y =
          O.y + (STAD.rd && t.soort !== 'metro' ? PERRONHOOG : 0.35);
      b.col([0.2, 0.21, 0.22]).mat(0.4, 0.6);
      for (const e of [-1, 1]) b.at(x + fx * e, y + 1.45, zz + fz * e).cyl(0.04, 0.04, 2.9, 8);
      b.col([0.05, 0.23, 0.25]).mat(0.5);
      b.at(x, y + 2.65, zz, 0, Math.atan2(-fz, fx), 0).box(2.3, 0.34, 0.06);
      for (const f of [1, -1]) {
        const k = vp.length / 3,
          nx = -fz * f,
          nz = fx * f;
        for (const [p, v] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          vp.push(x + fx * p * 1.1 * f + nx * 0.034, y + 2.65 + v * 0.14, zz + fz * p * 1.1 * f + nz * 0.034);
          vn.push(nx, 0, nz);
          vu.push((p + 1) / 2, (rij + (1 - v) / 2) / namen.length);
        }
        vi.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
      if (u !== 0.5) {
        const e = Math.atan2(-fz, fx);
        b.col([0.3, 0.2, 0.11]).mat(0.7);
        b.at(x + fx * 4, y + 0.45, zz + fz * 4, 0, e, 0).box(1.9, 0.07, 0.45);
        b.col([0.16, 0.17, 0.18]).mat(0.5, 0.5);
        for (const h of [-0.7, 0.7]) b.at(x + fx * (4 + h), y + 0.22, zz + fz * (4 + h), 0, e, 0).box(0.08, 0.42, 0.4);
      }
    }
  }
  const m = new T.Mesh(b.build(), propMat());
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  const h = new T.BufferGeometry();
  h.setAttribute('position', new T.Float32BufferAttribute(vp, 3));
  h.setAttribute('normal', new T.Float32BufferAttribute(vn, 3));
  h.setAttribute('uv', new T.Float32BufferAttribute(vu, 2));
  h.setIndex(vi);
  scene.add(
    new T.Mesh(
      h,
      patch(new T.MeshStandardMaterial({ map: tx, roughness: 0.4, side: T.DoubleSide }), {
        key: 'station',
        snow: '0.',
        fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*.5;',
      })
    )
  );
}
// ================= overwegen
function overwegen(scene, W) {
  const pb = propMat();
  for (const [x, y, h, a, w, l, boom] of W) {
    const c = Math.cos(a),
      s = -Math.sin(a),
      q = { x, z: -y, c, s, w, l, punten: [], dicht: 0, stand: 0, bomen: [], lamp: [] };
    for (const t of sporen) {
      let d = 4,
        b = -1;
      for (const p of t.p) {
        const e = Math.hypot(p.x - q.x, p.z - q.z);
        if (e < d) {
          d = e;
          b = p.s;
        }
      }
      if (b >= 0) q.punten.push([t.i, b]);
    }
    if (!q.punten.length) continue;
    const vast = new GB(),
      rood = [new GB(), new GB()];
    for (const f of [1, -1]) {
      /* f = 1: wie in de richting van de weg rijdt; de paal staat rechts, voor het spoor */ const px =
          q.x - c * f * l - s * f * (w + 0.55),
        pz = q.z - s * f * l + c * f * (w + 0.55),
        r = Math.atan2(-s * f, c * f),
        At = (g, vx, vy, vz, rx = 0) => {
          const C = Math.cos(r),
            S = -Math.sin(r);
          return g.at(px + C * vx - S * vz, h + vy, pz + S * vx + C * vz, rx, r, 0);
        };
      vast.col([0.55, 0.56, 0.57]).mat(0.4, 0.5);
      At(vast, 0, 1.4, 0).cyl(0.055, 0.065, 2.8, 10);
      vast.col([0.02, 0.02, 0.022]).mat(0.6);
      At(vast, -0.05, 2.25, 0).box(0.08, 0.34, 0.82);
      for (const e of [0.785, -0.785])
        for (const [k, m] of [
          [[0.82, 0.82, 0.8], 1],
          [[0.65, 0.03, 0.02], 0.45],
        ]) {
          vast.col(k).mat(0.5);
          At(vast, -0.05 - (1 - m) * 0.02, 2.72, 0, e).box(0.03, 0.12, 1.1 * m);
        }
      for (const [k, e] of [
        [0, -0.24],
        [1, 0.24],
      ]) {
        rood[k].col([1, 0.03, 0.02]).mat(0.3, 0, 2);
        At(rood[k], -0.105, 2.25, e, 0).box(0.03, 0.2, 0.2);
      }
      if (boom) {
        vast.col([0.62, 0.63, 0.64]).mat(0.5, 0.3);
        At(vast, 0.3, 0.55, 0).box(0.42, 1.1, 0.42);
        const L = w > 2 ? w + 0.2 : w * 2 + 0.6,
          g = new GB();
        for (let k = 0; k < L / 0.5; k++) {
          g.col(k % 2 ? [0.72, 0.03, 0.02] : [0.86, 0.86, 0.84]).mat(0.5);
          g.at(0, 0, -0.25 - k * 0.5).box(0.06, 0.1, 0.5);
        }
        g.col([0.25, 0.26, 0.27]);
        g.at(0, 0, 0.35).box(0.1, 0.22, 0.6);
        const m = new T.Mesh(g.build(), pb),
          C = Math.cos(r),
          S = -Math.sin(r);
        m.position.set(px + C * 0.3, h + 1.02, pz + S * 0.3);
        m.rotation.set(0, r, 0, 'YXZ');
        m.castShadow = true;
        scene.add(m);
        q.bomen.push(m);
      }
    }
    const v = new T.Mesh(vast.build(), pb);
    v.castShadow = true;
    scene.add(v);
    for (const g of rood) {
      const m = new T.Mesh(g.build(), pb);
      scene.add(m);
      q.lamp.push(m);
    }
    over.push(q);
  }
}
/** ligt (x, z) op een dichte overweg waar je nog voor staat? (vx, vz) is waar je nu bent */
export function overwegDicht(x, z, vx, vz) {
  for (const q of over) {
    if (!q.dicht || Math.abs(x - q.x) > 30 || Math.abs(z - q.z) > 30) continue;
    const op = (x, z, r) => {
      const dx = x - q.x,
        dz = z - q.z;
      return Math.abs(dx * q.c + dz * q.s) < q.l + r && Math.abs(-dx * q.s + dz * q.c) < q.w + 2.5;
    };
    if (op(x, z, 0.4) && !op(vx, vz, -1.4)) return true;
  }
  return false;
}
// ================= rijden
const straks = {};
let tik = 0,
  toet = 0,
  gauw = [];
function bijwerken() {
  gauw = [];
  if (live.aan && live.haltes.length) {
    for (const r of live.ritten) {
      if (!isTrein(r) || r.uit) continue;
      const k = plek(r);
      if (!k || !sporen[k[0]]) continue;
      const q = Object.create(r);
      q.v = r.v - 17;
      straks.i = r.i;
      stand(q, straks);
      gauw.push({ i: k[0], r, s0: k[1], n: wagens(r), tot: straks.d - k[1] });
    }
  }
  if (!gauw.length && (rooster || !live.aan || !live.haltes.length))
    for (const e of eigen) {
      if (rooster?.gekozen) {
        for (const q of rooster.gekozen.get(e.t.i) || []) {
          const n = q.ic ? AANTAL.IC : AANTAL.S,
            P = (e[n + (q.door ? 'door' : '') + (q.j || 0)] ||= beginplan(e.t, n, q)),
            u = seconden(q, P);
          if (u > -17 && u < P.duur) gauw.push({ i: e.t.i, e: P, q, n: P.n, ic: q.ic, tot: eigenS(P, u + 17)[0] });
        }
        continue;
      }
      const u = (G.time + e.fase) % e.elke;
      gauw.push({ i: e.t.i, e, n: e.t.n, tot: eigenS(e, u + 17)[0] });
    }
  for (const q of over) {
    q.dicht = 0;
    for (const g of gauw)
      for (const [i, s] of q.punten)
        if (g.i === i) {
          const nu = plaats(g)[0];
          if (nu > -160 && nu < 1e8 && s > nu - g.n * WAGEN - 8 && s < g.tot + 14) q.dicht = 1;
        }
  }
}
/** het rijplan met erbij hoeveel seconden na het begin de trein van perron j vertrekt (of er voorbijkomt) */
function beginplan(t, n, q) {
  const st = t.st[q.j || 0];
  /* niet langer dan het perron */ if (st && !q.door)
    n = Math.max(2, Math.min(n, Math.floor((st[2] - st[1] + 12) / WAGEN)));
  const P = rijplan(t, n, !q.door);
  P.nul = q.door ? P.V[0].duur * ((q.s ?? t.L / 2) / P.V[0].d) : (P.V[(q.j || 0) + 1]?.van ?? 0);
  return P;
}
const PL = [0, 0];
function plaats(g) {
  if (g.r) {
    stand(g.r);
    PL[0] = g.r.d - g.s0;
    PL[1] = g.r.tempo;
  } else [PL[0], PL[1]] = eigenS(g.e, g.q ? seconden(g.q, g.e) : (G.time + g.e.fase) % g.e.elke);
  return PL;
}
/** voor de kaart: het midden van elke trein die nu op het spoor staat */
export const treinPlekken = () =>
  treinen.map(q => {
    const t = sporen[q.i],
      P = { x: 0, y: 0, z: 0 };
    tp(t, clamp(q.s - (q.n * WAGEN) / 2, 0, t.L), P);
    return P;
  });
/** bepaalt waar de treinen nu rijden en laat bellen en geluiden horen */
export function updateTreinen(dt, pl) {
  if (!sporen.length || !M) return;
  if (rooster) klokBij(dt);
  if ((tik -= dt) < 0) {
    tik = 0.5;
    bijwerken();
  }
  treinen.length = 0;
  for (const g of gauw) {
    const [s, v] = plaats(g),
      t = sporen[g.i],
      lang = g.n * WAGEN;
    if (
      s <= 0 ||
      s - lang >= t.L ||
      treinen.length >= MAX ||
      treinen.some(o => o.i === g.i && s < o.s + lang && s > o.s - o.n * WAGEN)
    )
      continue;
    treinen.push({ i: g.i, s, v, n: g.n, r: g.r, ic: g.ic ?? g.r?.p.L[1] === 'IC' });
  }
  toet -= dt;
  for (const q of treinen) {
    if (q.v < 0.5) continue;
    const t = sporen[q.i];
    if (pl && pl.mode !== 'tram' && pl.mode !== 'drone') {
      const wie = (pl.mode === 'car' && pl.car) || pl,
        r = pl.mode === 'car' ? 2.7 : 2.1;
      /* wie op het spoor staat hoort de hoorn en wordt opzij gezet: niemand wordt aangereden */ let raak = null;
      for (let u = -q.v * 2.2; u < q.n * WAGEN; u += 2.5) {
        if (q.s - u < 0 || q.s - u > t.L) continue;
        tp(t, q.s - u, O);
        if (Math.abs((wie.y ?? pl.y) - O.y) > 2.5) continue;
        const d = Math.hypot(wie.x - O.x, wie.z - O.z);
        if (d < r + (u < 0 ? 0.4 : 0) && (!raak || d < raak.d)) raak = { d, u, x: O.x, z: O.z };
      }
      if (raak) {
        if (toet < 0) {
          toet = 2.5;
          sfx.horn?.(0.8, 0.7);
          ui.toast?.('Van het spoor af, er komt een trein', 'trein');
        }
        if (raak.u > -Math.max(6, q.v * 0.5)) {
          tp(t, q.s - raak.u - 1, A);
          tp(t, q.s - raak.u + 1, B);
          const l = Math.hypot(B.x - A.x, B.z - A.z) || 1,
            nx = -(B.z - A.z) / l,
            nz = (B.x - A.x) / l,
            w = (wie.x - raak.x) * nx + (wie.z - raak.z) * nz,
            z = w < 0 ? -1 : 1,
            d = Math.min(r + 0.1 - Math.abs(w), dt * 9);
          if (d > 0) {
            wie.x += nx * z * d;
            wie.z += nz * z * d;
            if (wie !== pl) {
              pl.x = wie.x;
              pl.z = wie.z;
            }
          }
        }
      }
    }
    tp(t, q.s + 1.5, O);
    tp(t, q.s - 3, A);
    const ux = O.x - A.x,
      uz = O.z - A.z,
      l = Math.hypot(ux, uz) || 1;
    if (q.s < t.L)
      cars.near(O.x, O.z, 5, o => {
        if (o === pl?.car || Math.abs(o.y - O.y) > 2.5 || (o.hitT && G.time - o.hitT < 0.4)) return;
        const dx = o.x - O.x,
          dz = o.z - O.z,
          w = (-dx * uz + dz * ux) / l;
        if (Math.abs(w) > 2.3) return;
        o.hitT = G.time;
        const k = Math.sign(w || 1);
        bump(o, (ux / l) * 4 - (uz / l) * k * 5, (uz / l) * 4 + (ux / l) * k * 5, k);
      });
  }
  for (const q of over) {
    q.stand = clamp(q.stand + (q.dicht ? dt / 5 : -dt / 4), 0, 1);
    const k = q.stand * q.stand * (3 - 2 * q.stand);
    for (const m of q.bomen) m.rotation.x = (1 - k) * 1.42;
    const aan = q.dicht || q.stand > 0.1,
      f = (G.time * 1.6) % 1 < 0.5;
    q.lamp[0].visible = !!aan && f;
    q.lamp[1].visible = !!aan && !f;
    if (aan && q.dicht && pl) {
      const d = Math.hypot(pl.x - q.x, pl.z - q.z);
      if (d < 45 && (q.bel = (q.bel || 0) - dt) < 0) {
        q.bel = 0.55;
        sfx.overweg?.(1 - d / 45);
      }
    }
  }
}
/** zet elke wagon op zijn plek op het spoor, buiten tunnels en kaartrand */
export function drawTreinen() {
  if (!M) return;
  const N = [0, 0, 0, 0];
  for (const q of treinen) {
    const t = sporen[q.i];
    for (let k = 0; k < q.n; k++) {
      const s = q.s - k * WAGEN - WAGEN / 2;
      if (s < WAGEN / 2 || s > t.L - WAGEN / 2 || t.dicht.some(d => s > d[0] - 4 && s < d[1] + 4)) continue;
      tp(t, s + DRAAI, A);
      tp(t, s - DRAAI, B);
      const om = k && k === q.n - 1 ? Math.PI : 0,
        h = Math.atan2(-(A.z - B.z), A.x - B.x),
        kop = !k || !!om,
        w = (kop ? 0 : 1) + (q.ic ? 2 : 0),
        v = M[w],
        i = N[w]++;
      if (i >= v.cap) continue;
      E.set(0, h + om, Math.atan2(A.y - B.y, DRAAI * 2) * (om ? -1 : 1), 'YZX');
      Q.setFromEuler(E);
      P.set((A.x + B.x) / 2, (A.y + B.y) / 2 + 0.06, (A.z + B.z) / 2);
      M4.compose(P, Q, EEN);
      v.leg(i, M4);
    }
  }
  M.forEach((v, w) => v.klaar(Math.min(N[w], v.cap)));
}
