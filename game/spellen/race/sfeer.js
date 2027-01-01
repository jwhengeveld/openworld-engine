// De hulplijn op de weg en het startportaal met vijf lampen. De lijn is wit, en kleurt naar oranje en rood waar je moet remmen.
import * as T from 'three';
import { clamp } from '../../engine/kern/core.js';
import { hoogteLijn } from './racelijn.js';

/** zoveel punten vooruit, om de 2 meter */ const SEGS = 60;
/** halve breedte van de lijn in meters */ const BREED = 0.16;

let lijn = null,
  pos = null,
  kleur = null,
  lampen = null,
  portaal = null;

function maakStartPortaal() {
  const g = new T.Group();
  const balkMat = new T.MeshStandardMaterial({ color: 0x101319, roughness: 0.35, metalness: 0.65 });
  const balk = new T.Mesh(new T.BoxGeometry(0.45, 0.95, 7.6), balkMat);
  balk.position.set(0, 5.9, 0);
  g.add(balk);
  const paalGeo = new T.CylinderGeometry(0.14, 0.18, 6.2, 8);
  for (const s of [-3.9, 3.9]) {
    const p = new T.Mesh(paalGeo, balkMat);
    p.position.set(0, 3.1, s);
    g.add(p);
  }
  const lampen = [];
  const lGeo = new T.CircleGeometry(0.32, 16);
  for (let i = 0; i < 5; i++) {
    const m = new T.MeshBasicMaterial({ color: 0x2a0909, side: T.DoubleSide });
    const l = new T.Mesh(lGeo, m);
    l.position.set(-0.24, 5.9, (i - 2) * 1.15);
    l.rotation.y = -Math.PI / 2;
    g.add(l);
    lampen.push(m);
  }
  g.visible = false;
  return { g, lampen };
}

/** bouwt de lijn en het portaal één keer */
export function bouwRaceSfeer(scene) {
  if (lijn) return;
  const g = new T.BufferGeometry(),
    idx = [];
  pos = new Float32Array((SEGS + 1) * 6);
  kleur = new Float32Array((SEGS + 1) * 8);
  // om en om een stuk lijn en een gat: 2 m streep, 2 m leeg
  for (let i = 0; i < SEGS; i += 2) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('color', new T.BufferAttribute(kleur, 4));
  g.setIndex(idx);
  lijn = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })
  );
  lijn.frustumCulled = false;
  lijn.renderOrder = 3;
  lijn.visible = false;
  scene.add(lijn);

  const sp = maakStartPortaal();
  portaal = sp.g;
  lampen = sp.lampen;
  scene.add(portaal);
}

/** verbergt de lijn en het portaal */
export function verbergRaceSfeer() {
  if (!lijn) return;
  lijn.visible = portaal.visible = false;
}

/** hoe hard je hier moet remmen, 0 (niets doen) tot 1: v = jouw snelheid, doel = wat de bocht toelaat, in m/s */
export const remmen = (v, doel) => clamp((v - doel + 2) / 14, 0, 1);

/** legt de lijn voor de auto en zet de lampen. hulp: 'uit', 'bochten' (alleen waar je moet remmen) of 'altijd' */
export function stapRaceSfeer(a, pl, hulp = 'bochten') {
  if (!lijn || !a?.l) return;
  const l = a.l;
  lijn.visible = hulp !== 'uit';
  if (lijn.visible) {
    const v = Math.hypot(pl.vx || 0, pl.vz || 0),
      begin = a.pli || 0,
      basis = hulp === 'altijd' ? 0.34 : 0;
    for (let s = 0; s <= SEGS; s++) {
      const i = l.rond ? (begin + s) % l.n : Math.min(begin + s, l.n - 1),
        x = l.x[i],
        z = l.z[i],
        y = hoogteLijn(l, i, x, z, pl.y) + 0.06,
        rx = -Math.sin(l.h[i]) * BREED,
        rz = -Math.cos(l.h[i]) * BREED,
        rem = remmen(v, l.v?.[i] || 40),
        o = s * 6,
        k = s * 8;
      pos[o] = x - rx;
      pos[o + 1] = pos[o + 4] = y;
      pos[o + 2] = z - rz;
      pos[o + 3] = x + rx;
      pos[o + 5] = z + rz;
      kleur[k] = kleur[k + 4] = 0.9;
      kleur[k + 1] = kleur[k + 5] = 0.9 - 0.82 * rem;
      kleur[k + 2] = kleur[k + 6] = 0.88 - 0.86 * Math.min(1, rem * 1.6);
      // aan het begin en het eind loopt hij weg
      kleur[k + 3] = kleur[k + 7] =
        Math.max(basis, Math.min(0.75, rem * 1.5)) * clamp((s - 2) / 4, 0, 1) * clamp((SEGS - s) / 12, 0, 1);
    }
    lijn.geometry.attributes.position.needsUpdate = true;
    lijn.geometry.attributes.color.needsUpdate = true;
  }

  portaal.visible = a.cd > -1.2;
  if (!portaal.visible) return;
  const sx = a.start.x + Math.cos(a.start.h) * 14,
    sz = a.start.z - Math.sin(a.start.h) * 14;
  portaal.position.set(sx, hoogteLijn(l, 6, sx, sz, pl.y), sz);
  portaal.rotation.y = a.start.h;
  const aan = a.cd > 0 ? Math.min(5, Math.floor((3.4 - a.cd) * 1.65) + 1) : 0;
  lampen.forEach((m, i) => m.color.setHex(a.cd <= 0 ? 0x18f06a : i < aan ? 0xff1e24 : 0x260808));
}
