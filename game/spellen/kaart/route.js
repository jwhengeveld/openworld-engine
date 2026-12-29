// Je eigen bestemming: een punt dat je op de grote kaart kiest, met de weg erheen over het wegennet. Lopen gaat over paden en straten,
// rijden over de rijbaan en met de rijrichting mee. De weg staat als lijn op de kaarten, als pijltjes op straat en als wijzer in beeld.
// Dit staat los van het doel van een opdracht (game.way): dat blijft voorgaan, dit is een tweede lijn in een andere kleur.
import * as T from 'three';
import { getal } from '../../engine/kern/taal/taal.js';
import { G, ground, angDiff, clamp } from '../../engine/kern/core.js';
import { ZIJ } from '../../engine/kern/stad.js';
import { net, nearest, CARS } from '../../engine/wereld/net.js';
import { carOff } from '../../engine/leven/actors.js';
import { pl } from '../../engine/speler/player.js';
import { haak } from '../../engine/kern/haken.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { t as tekst } from '../taal/index.js';

export const KLEUR = '#9b5de5';
export const eigen = { doel: null, weg: null, rest: 0 }; // doel {x, z, naam}; weg: { P: [[x, y, z]], s: [meters vanaf het begin] }

export const waar = () => (pl.mode === 'drone' ? [pl.dx, pl.dz] : [pl.x, pl.z]);
export const soort = () =>
  pl.mode === 'car'
    ? 'auto'
    : pl.mode === 'bike'
      ? 'fiets'
      : pl.mode === 'plane' || pl.mode === 'drone' || pl.mode === 'boat'
        ? 'recht'
        : 'voet';
export const afstand = d => (d < 1000 ? `${Math.round(d / 5) * 5} m` : `${getal(d / 1000, 1)} km`);

// ---- kortste weg (A*) over het wegennet, met een eigen weging per manier van reizen
const NET = {
  auto: { ok: CARS, w: k => (k === 6 ? 1.6 : k === 5 ? 1.15 : 1), richting: true, strook: e => carOff(e) },
  fiets: { ok: k => k >= 3, w: k => (k === 7 ? 1 : k >= 8 ? 1.8 : 1.15), richting: true, strook: () => 0.9 },
  voet: {
    ok: () => true,
    w: k => (k >= 8 ? 1 : k >= 6 ? 1.2 : k >= 4 ? 1.15 : k === 3 ? 1.7 : 5),
    richting: false,
    strook: null,
  },
};
function zoekWeg(x0, z0, x1, z1, M, richting, kop) {
  const A = nearest(x0, z0, M.ok, 250),
    B = nearest(x1, z1, M.ok, 250);
  if (!A || !B) return null;
  const een = e => richting && !!e.o,
    P = [];
  /** punten van een stuk weg, in de rijrichting een strook naar rechts (of links) */
  const zet = (e, L) => {
    const o = M.strook ? M.strook(e) : 0;
    for (let i = 0; i < L.length; i++) {
      const q = L[i];
      let x = q[0],
        z = q[2];
      if (o) {
        const a = L[Math.max(0, i - 1)],
          b = L[Math.min(L.length - 1, i + 1)],
          dx = b[0] - a[0],
          dz = b[2] - a[2],
          l = Math.hypot(dx, dz) || 1,
          v = Math.min(o, q[3] ?? o) * ZIJ;
        x -= (dz / l) * v;
        z += (dx / l) * v;
      }
      const v = P[P.length - 1];
      if (!v || Math.hypot(v[0] - x, v[2] - z) > 0.5) P.push([x, q[1], z]);
    }
  };
  const punt = q => [q.x, q.y, q.z, q.e.p[q.k][3]];
  /** van q tot het eind (of het begin) van zijn stuk weg */ const stuk = (q, eind) => [
    punt(q),
    ...(eind ? q.e.p.slice(q.k + 1) : q.e.p.slice(0, q.k + 1).reverse()),
  ];
  const lang = L => {
    let s = 0;
    for (let i = 1; i < L.length; i++) s += Math.hypot(L[i][0] - L[i - 1][0], L[i][2] - L[i - 1][2]);
    return s;
  };
  if (A.e === B.e) {
    const voor =
      B.k > A.k ||
      (B.k === A.k &&
        Math.hypot(B.x - A.e.p[A.k][0], B.z - A.e.p[A.k][2]) >= Math.hypot(A.x - A.e.p[A.k][0], A.z - A.e.p[A.k][2]));
    if (voor || !een(A.e)) {
      zet(A.e, [punt(A), ...(voor ? A.e.p.slice(A.k + 1, B.k + 1) : A.e.p.slice(B.k + 1, A.k + 1).reverse()), punt(B)]);
      return P;
    }
  }
  const N = net.out.length,
    D = new Float64Array(N).fill(1e12),
    F = new Int32Array(N).fill(-1),
    E = new Array(N),
    klaar = new Uint8Array(N),
    H = [];
  const erin = (f, n) => {
      let i = H.length;
      H.push([f, n]);
      while (i) {
        const j = (i - 1) >> 1;
        if (H[j][0] <= f) break;
        H[i] = H[j];
        i = j;
      }
      H[i] = [f, n];
    },
    eruit = () => {
      const r = H[0],
        l = H.pop();
      if (H.length) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= H.length) break;
          if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++;
          if (l[0] <= H[c][0]) break;
          H[i] = H[c];
          i = c;
        }
        H[i] = l;
      }
      return r;
    };
  const h = n => Math.hypot(net.pos[n][0] - x1, net.pos[n][2] - z1),
    begin = (n, d) => {
      if (d < D[n]) {
        D[n] = d;
        erin(d + h(n), n);
      }
    };
  // wie in een auto zit keert niet graag meteen om
  const tegen = f => (richting && kop !== undefined && Math.abs(angDiff(A.h + (f ? 0 : Math.PI), kop)) > 2 ? 70 : 0);
  begin(A.e.b, lang(stuk(A, true)) * M.w(A.e.k) + tegen(true));
  if (!een(A.e)) begin(A.e.a, lang(stuk(A, false)) * M.w(A.e.k) + tegen(false));
  const eind = new Map([[B.e.a, lang(stuk(B, false)) * M.w(B.e.k)]]);
  if (!een(B.e)) eind.set(B.e.b, lang(stuk(B, true)) * M.w(B.e.k));
  let best = 1e12,
    bn = -1;
  while (H.length) {
    const [f, n] = eruit();
    if (f >= best) break;
    if (klaar[n]) continue;
    klaar[n] = 1;
    if (eind.has(n) && D[n] + eind.get(n) < best) {
      best = D[n] + eind.get(n);
      bn = n;
    }
    for (const [e, d] of net.out[n]) {
      if (!M.ok(e.k, e) || (d < 0 && een(e))) continue;
      const m = d > 0 ? e.b : e.a,
        nd = D[n] + e.L * M.w(e.k);
      if (nd < D[m]) {
        D[m] = nd;
        F[m] = n;
        E[m] = [e, d];
        erin(nd + h(m), m);
      }
    }
  }
  if (bn < 0) return null;
  const S = [];
  let n0 = bn;
  for (; E[n0]; n0 = F[n0]) S.push(E[n0]);
  S.reverse();
  zet(A.e, stuk(A, n0 === A.e.b));
  for (const [e, d] of S) zet(e, d > 0 ? e.p : [...e.p].reverse());
  zet(B.e, stuk(B, bn === B.e.b && B.e.a !== B.e.b).reverse());
  return P;
}
/** de weg van hier naar (x, z) voor wie zo reist; lukt het niet met de rijrichting mee, dan zonder */
export function routeNaar(x, z, s = soort(), x0 = waar()[0], z0 = waar()[1]) {
  const M = NET[s];
  if (!M) return null;
  const P =
    zoekWeg(x0, z0, x, z, M, M.richting, pl.mode === 'car' ? pl.h : undefined) ||
    (M.richting && zoekWeg(x0, z0, x, z, M, false));
  if (!P?.length) return null;
  const l = P[P.length - 1];
  if (s !== 'auto' && Math.hypot(l[0] - x, l[2] - z) < 40) P.push([x, l[1], z]); // het laatste stukje, van het pad naar de plek zelf
  const m = [0];
  for (let i = 1; i < P.length; i++) m.push(m[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]));
  return { P, s: m, soort: s };
}

let idx = 0,
  langs = 0,
  tel = 0,
  wacht = 0,
  spel = '';
export function zetBestemming(x, z, naam) {
  Object.assign(eigen, { doel: { x, z, naam }, weg: null, rest: 0 });
  spel = G.gameMode;
  wacht = 0;
  tel = 0;
  reken();
  stapRoute(0.2);
}
export function wisBestemming() {
  eigen.doel = eigen.weg = null;
  if (pijlen) {
    pijlen.count = 0;
    speld.visible = false;
  }
  if (wijzer) wijzer.hidden = true;
}
function reken() {
  const d = eigen.doel;
  if (!d) return;
  eigen.weg = routeNaar(d.x, d.z);
  idx = 0;
  langs = 0;
  wacht = 1.2;
}
/** op welk stuk van de weg ben je: eerst vlak voor je kijken, pas als dat niet klopt de hele weg */
function volg(x, z) {
  const { P, s } = eigen.weg;
  let best = 1e9,
    bi = idx,
    bt = 0;
  const kijk = (van, tot) => {
    for (let i = Math.max(0, van); i < Math.min(P.length - 1, tot); i++) {
      const a = P[i],
        b = P[i + 1],
        dx = b[0] - a[0],
        dz = b[2] - a[2],
        t = clamp(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1),
        d = Math.hypot(a[0] + dx * t - x, a[2] + dz * t - z);
      if (d < best) {
        best = d;
        bi = i;
        bt = t;
      }
    }
  };
  kijk(idx - 3, idx + 30);
  if (best > 14) kijk(0, P.length);
  idx = bi;
  langs = s[bi] + ((s[bi + 1] ?? s[bi]) - s[bi]) * bt;
  return best;
}
function stapRoute(dt) {
  const d = eigen.doel;
  if (!d) return;
  if (G.gameMode !== spel) return wisBestemming();
  wacht -= dt;
  if ((tel -= dt) > 0) return;
  tel = 0.12;
  const [x, z] = waar(),
    s = soort(),
    recht = Math.hypot(d.x - x, d.z - z),
    dicht = s === 'voet' ? 7 : s === 'recht' ? 40 : 12;
  if (s === 'recht') eigen.weg = null;
  else if ((!eigen.weg || eigen.weg.soort !== s) && wacht <= 0) reken();
  let rest = recht,
    kijk = [d.x, 0, d.z];
  if (eigen.weg) {
    const af = volg(x, z),
      { P, s: m } = eigen.weg;
    if (af > (s === 'voet' ? 14 : 22) && wacht <= 0) return reken();
    rest = Math.max(recht, m[m.length - 1] - langs);
    let i = idx + 1;
    while (i < P.length - 1 && m[i] < langs + 14) i++;
    kijk = P[Math.min(i, P.length - 1)];
    const l = P[P.length - 1];
    if (s !== 'voet' && m[m.length - 1] - langs < 10 && Math.hypot(l[0] - x, l[2] - z) < 10) rest = 0; // verder kom je met de auto niet
  }
  eigen.rest = rest;
  if (recht < dicht || rest === 0) {
    wisBestemming();
    sfx.ok?.();
    ui.toast(tekst('reis.aangekomen', { naam: d.naam }), 'route');
    return;
  }
  wijs(rest, kijk, x, z);
  straat(s);
}

// ---- de wijzer in beeld
let wijzer = null,
  pijl,
  ver,
  naam;
function wijs(rest, kijk, x, z) {
  if (!wijzer) {
    wijzer = document.createElement('div');
    wijzer.id = 'route-wijzer';
    wijzer.innerHTML = `<svg viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0-8 6 7 0 3.4-6 7Z"/></svg><b></b><span></span><button type="button" aria-label="${tekst('kaart.routeWis')}">×</button>`;
    (document.getElementById('hud') || document.body).append(wijzer);
    pijl = wijzer.querySelector('svg');
    ver = wijzer.querySelector('b');
    naam = wijzer.querySelector('span');
    wijzer.querySelector('button').onclick = () => wisBestemming();
  }
  wijzer.hidden = false;
  const rot = pl.mode === 'drone' ? pl.yaw : (G.viewYaw ?? pl.yaw),
    h = Math.atan2(kijk[2] - z, kijk[0] - x) + rot + Math.PI / 2;
  pijl.style.transform = `rotate(${h.toFixed(2)}rad)`;
  const t = afstand(rest);
  if (ver.textContent !== t) ver.textContent = t;
  if (naam.textContent !== eigen.doel.naam) naam.textContent = eigen.doel.naam;
}

// ---- pijltjes op straat en een speld boven de bestemming; vooraf gemaakt, zodat er onderweg niets bij hoeft
let pijlen = null,
  speld = null;
const MAX = 24,
  O = new T.Object3D();
haak('bouwLaat', scene => {
  const g = new T.BufferGeometry(),
    V = [
      [0.85, 0],
      [-0.15, 1],
      [-0.85, 1],
      [0.15, 0],
      [-0.85, -1],
      [-0.15, -1],
    ];
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      V.flatMap(([x, z]) => [x, 0, z]),
      3
    )
  );
  g.setIndex([0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4]);
  g.computeVertexNormals();
  const mat = new T.MeshBasicMaterial({
    color: KLEUR,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  pijlen = new T.InstancedMesh(g, mat, MAX);
  pijlen.frustumCulled = false;
  O.scale.setScalar(0);
  O.updateMatrix();
  pijlen.setMatrixAt(0, O.matrix);
  pijlen.count = 1;
  speld = new T.Mesh(new T.OctahedronGeometry(0.6), mat);
  speld.scale.set(1, 1.7, 1);
  speld.visible = false;
  scene.add(pijlen, speld);
});
function straat(s) {
  if (!pijlen) return;
  const d = eigen.doel;
  let n = 0;
  const y = ground(d.x, d.z, eigen.weg ? eigen.weg.P.at(-1)[1] + 1.5 : 1e9).h;
  speld.position.set(d.x, y + (s === 'voet' ? 3.2 : 4.5), d.z);
  speld.visible = true;
  if (eigen.weg) {
    const { P, s: m } = eigen.weg,
      stap = s === 'voet' ? 4.5 : 8,
      groot = s === 'voet' ? 0.65 : 1.35;
    let i = idx;
    // vaste plekken langs de weg: de pijltjes schuiven niet met je mee
    for (
      let a = (Math.floor(langs / stap) + 1) * stap;
      n < MAX && a < Math.min(m[m.length - 1], langs + stap * MAX);
      a += stap
    ) {
      while (i < P.length - 2 && m[i + 1] < a) i++;
      const p = P[i],
        q = P[i + 1],
        t = (a - m[i]) / (m[i + 1] - m[i] || 1),
        x = p[0] + (q[0] - p[0]) * t,
        z = p[2] + (q[2] - p[2]) * t;
      O.position.set(x, ground(x, z, p[1] + (q[1] - p[1]) * t + 1.3).h + 0.07, z);
      O.rotation.set(0, Math.atan2(-(q[2] - p[2]), q[0] - p[0]), 0);
      O.scale.setScalar(groot);
      O.updateMatrix();
      pijlen.setMatrixAt(n++, O.matrix);
    }
  }
  pijlen.count = n;
  pijlen.instanceMatrix.needsUpdate = true;
}
haak('stap', dt => stapRoute(dt));

/** op de kaarten: g staat in wereldmaten, k is beeldpunten per meter. Alleen wat nog voor je ligt */
export function tekenRoute(g, k) {
  const d = eigen.doel;
  if (!d) return;
  const P = eigen.weg?.P;
  g.save();
  g.lineJoin = g.lineCap = 'round';
  g.beginPath();
  if (P) {
    for (let i = idx; i < P.length; i++) g[i > idx ? 'lineTo' : 'moveTo'](P[i][0], P[i][2]);
  } else {
    const [x, z] = waar();
    g.setLineDash([9 / k, 9 / k]);
    g.moveTo(x, z);
    g.lineTo(d.x, d.z);
  }
  g.strokeStyle = '#fff';
  g.lineWidth = 7.5 / k;
  g.stroke();
  g.strokeStyle = KLEUR;
  g.lineWidth = 4.6 / k;
  g.stroke();
  g.setLineDash([]);
  g.beginPath();
  g.arc(d.x, d.z, 7 / k, 0, 7);
  g.fillStyle = KLEUR;
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = 3 / k;
  g.stroke();
  g.restore();
}
