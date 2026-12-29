// Wat een uitbreiding aan mensen verandert: hun maat en wat ze dragen. Per vorm één tekenopdracht die één keer gemaakt wordt.
import { Veel, verweef, G, clamp } from '../kern/core.js';
import { propMat } from '../bouw/geo.js';
import { vouw, heeftHaak } from '../kern/haken.js';
import { botM, BOT, MAX } from './mensen.js';
import { scene } from './mens/figuren.js';
import * as T from 'three';

const M = new T.Matrix4(),
  lagen = new Map(); // vorm -> { m, n }

/** hoe deze figuur eruitziet volgens de uitbreidingen, of niets als er geen is */
export function uiterlijk(h, fig, a) {
  if (!heeftHaak('mens')) return null;
  const u = vouw(
      'mens',
      { maat: 1, op: [] },
      { rol: h.rol || fig.rol || '', kind: fig.rol === 'kind', vrouw: !!a.h.vrouw, speler: h === G.pl }
    ),
    maat = Number(u?.maat),
    op = (Array.isArray(u?.op) ? u.op : [])
      .filter(q => q?.geo?.isBufferGeometry && Object.hasOwn(BOT, q.bot))
      .slice(0, 4);
  return { maat: Number.isFinite(maat) ? clamp(maat, 0.3, 1.6) : 1, op };
}
function laag(geo) {
  let l = lagen.get(geo);
  if (!l) {
    const g = geo.clone();
    if (g.attributes.aRM) verweef(g, ['color', 'aRM', 'aP']);
    const m = new Veel(g, propMat(), MAX, { vorig: true });
    m.castShadow = true;
    scene.add(m);
    lagen.set(geo, (l = { m, n: 0 }));
  }
  return l;
}
export const beginOpsmuk = () => {
  for (const l of lagen.values()) l.n = 0;
};
/** zet wat h draagt op zijn botten */
export function zetOpsmuk(h, op) {
  for (const q of op) {
    const l = laag(q.geo),
      p = q.plek || [0, 0, 0];
    if (l.n < MAX && botM(h, BOT[q.bot], M, +p[0] || 0, +p[1] || 0, +p[2] || 0)) l.m.leg(l.n++, M);
  }
}
export const eindOpsmuk = () => {
  for (const l of lagen.values()) l.m.klaar(l.n);
};
