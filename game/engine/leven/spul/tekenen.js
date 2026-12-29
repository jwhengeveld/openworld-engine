// Losse voorwerpen in beeld: per soort één tekenopdracht, alleen wat rond de camera ligt, en alleen bijgewerkt als er iets veranderd is.
import * as T from 'three';
import { G, Veel, ground } from '../../kern/core.js';
import { GB, propMat } from '../../bouw/geo.js';
import { contact } from '../../beeld/contact.js';
import { SOORTEN, raster, wakker, stand } from './lijst.js';
import { steun } from './natuurkunde.js';

const WIT = [1, 1, 1],
  P = new T.Vector3(),
  Q = new T.Quaternion(),
  S = new T.Vector3(1, 1, 1),
  M = new T.Matrix4(),
  poelen = [],
  dichtbij = [];
let nr = -1,
  X = 1e9,
  Z = 1e9,
  bereik = 0;

/** maakt voor elke soort het model en de tekenrij; tijdens het laden, daarna komt er niets nieuws bij */
export function bouwPoelen(scene) {
  for (const s of SOORTEN.values()) {
    const b = new GB();
    s.model(b);
    const g = b.build().translate(0, -s.maat[1], 0),
      m = new Veel(g, propMat(), s.cap || 48, { kleur: true });
    m.castShadow = false; // de vlek op de grond (contact) is genoeg: een schaduwkaart zou elke soort een paar keer extra tekenen
    m.name = 'spul-' + s.id;
    scene.add(m);
    poelen.push((s.poel = { s, m, L: [], vuil: true }));
  }
}
function kies(cx, cz) {
  for (const p of poelen) {
    if (p.L.length) p.vuil = true;
    p.L.length = 0;
  }
  dichtbij.length = 0;
  raster.near(cx, cz, bereik, o => {
    if (o.weg || o.vast) return;
    const d = Math.hypot(o.x - cx, o.z - cz),
      klein = o.s.maat[0] + o.s.maat[1] < 0.22 ? 0.5 : 1;
    if (d > bereik * klein) return;
    const p = o.s.poel;
    if (!p || p.L.length >= p.m.cap) return;
    p.L.push(o);
    p.vuil = true;
    if (d < 24) dichtbij.push(o);
  });
}
/** Elk beeld. hand = het voorwerp in de handen, met eigen plek en stand */
export function teken(cx, cz, hand) {
  if (!stand.aan) {
    for (const p of poelen) if (p.m.count) p.m.count = 0;
    nr = -1;
    return;
  }
  const R = ({ laag: 42, middel: 70, hoog: 95, ultra: 120 }[G.qn] || 70) * (G.zuinig > 1 ? 0.75 : 1);
  if (nr !== stand.nr || Math.hypot(cx - X, cz - Z) > 5 || R !== bereik) {
    nr = stand.nr;
    X = cx;
    Z = cz;
    bereik = R;
    kies(cx, cz);
  }
  for (const o of wakker) if (o.s.poel) o.s.poel.vuil = true;
  if (hand) hand.s.poel.vuil = true;
  for (const p of poelen) {
    if (!p.vuil) continue;
    p.vuil = false;
    const { m, L } = p;
    let n = 0;
    for (const o of L) if (!o.weg && !o.vast) leg(m, n++, o);
    if (hand?.s === p.s && n < m.cap) {
      leg(m, n++, hand);
      p.vuil = true; // na het neerleggen nog één keer opnieuw
    }
    m.klaar(n);
  }
  for (const o of dichtbij) {
    if (o.weg || o.vast || o.nat) continue;
    const hh = steun(o),
      g = o.slaapt ? o.y - hh : ground(o.x, o.z, o.y - hh + 0.3).h,
      los = o.y - hh - g;
    if (los > 1.2 || o.s.schim === 0) continue;
    const [x, , z, w] = o.q,
      h = o.s.vorm === 'doos' && Math.abs(x) + Math.abs(z) < 0.1 ? 2 * Math.atan2(o.q[1], w) : 0,
      ligt = o.s.vorm === 'doos' && !h ? Math.max(o.s.maat[0], o.s.maat[2]) : o.s.maat[0];
    contact(o.x, g, o.z, h, 0, (h ? o.s.maat[0] : ligt) * 0.85, (h ? o.s.maat[2] : ligt) * 0.85, 0.5 * (1 - los / 1.2));
  }
}
function leg(m, i, o) {
  M.compose(P.set(o.x, o.y, o.z), Q.set(o.q[0], o.q[1], o.q[2], o.q[3]), S);
  m.leg(i, M);
  m.K.set(o.kleur || WIT, i * 3);
}
