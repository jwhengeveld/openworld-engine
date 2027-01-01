// Visuele motorsport-sfeer voor straatraces: gloeiende dynamische racelijn met remzones,
// 5-lichts startportaal (3-2-1-GO!), zwevende chevron-pijl boven de actieve poort en
// dubbele rode achterlichtstrepen achter de speler en tegenstanders bij hoge snelheid, remmen of nitro.
import * as T from 'three';
import { clamp } from '../../engine/kern/core.js';
import { hoogteLijn } from './racelijn.js';

const LIJN_SEGS = 72; // ~144 m vooruit langs de racelijn (om de 2 m)
const SPOOR_PUNTEN = 20;

let lijnMesh = null,
  lijnPos = null,
  lijnCol = null,
  lijnMat = null,
  startLichten = null,
  startGroep = null,
  pijl = null,
  sporen = [];

function maakLijnTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 128);
  // Strakke voorwaartse chevron-pijl over de breedte van de baan
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.fillRect(0, 0, 64, 128);
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineWidth = 10;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(8, 86);
  g.lineTo(32, 34);
  g.lineTo(56, 86);
  g.stroke();
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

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

function maakPijl() {
  const s = new T.Shape();
  s.moveTo(-1.8, 1.3);
  s.lineTo(0, 0);
  s.lineTo(1.8, 1.3);
  s.lineTo(1.2, 1.8);
  s.lineTo(0, 0.9);
  s.lineTo(-1.2, 1.8);
  s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false });
  g.translate(0, 0, -0.125);
  const m = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.92, side: T.DoubleSide })
  );
  m.visible = false;
  return m;
}

class LichtLint {
  constructor(kleur) {
    this.pos = new Float32Array(SPOOR_PUNTEN * 2 * 3);
    const idx = [];
    for (let i = 0; i < SPOOR_PUNTEN - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    g.setIndex(idx);
    this.mat = new T.MeshBasicMaterial({
      color: kleur,
      transparent: true,
      opacity: 0.52,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    this.mesh = new T.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.pts = [];
  }
  wis() {
    this.pts.length = 0;
    this.mesh.visible = false;
  }
  stap(x, y, z, aan) {
    if (!aan) {
      if (this.pts.length) this.pts.shift();
      this.mesh.visible = this.pts.length > 2;
      if (!this.mesh.visible) return;
    } else {
      this.pts.push([x, y, z]);
      if (this.pts.length > SPOOR_PUNTEN) this.pts.shift();
    }
    const n = this.pts.length;
    if (n < 2) {
      this.mesh.visible = false;
      return;
    }
    for (let i = 0; i < SPOOR_PUNTEN; i++) {
      const p = this.pts[Math.min(i, n - 1)];
      const t = i / Math.max(1, n - 1);
      const hw = 0.03 + t * 0.09;
      const o = i * 6;
      this.pos[o] = p[0];
      this.pos[o + 1] = p[1] - hw;
      this.pos[o + 2] = p[2];
      this.pos[o + 3] = p[0];
      this.pos[o + 4] = p[1] + hw;
      this.pos[o + 5] = p[2];
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.visible = true;
  }
}

/** bouwt de race-sfeerlagen eenmalig in de scene */
export function bouwRaceSfeer(scene) {
  if (lijnMesh) return;
  const g = new T.BufferGeometry();
  lijnPos = new Float32Array((LIJN_SEGS + 1) * 2 * 3);
  lijnCol = new Float32Array((LIJN_SEGS + 1) * 2 * 3);
  const uv = new Float32Array((LIJN_SEGS + 1) * 2 * 2);
  const idx = [];
  for (let i = 0; i <= LIJN_SEGS; i++) {
    uv[i * 4] = 0;
    uv[i * 4 + 1] = i * 0.45;
    uv[i * 4 + 2] = 1;
    uv[i * 4 + 3] = i * 0.45;
    if (i < LIJN_SEGS) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  g.setAttribute('position', new T.BufferAttribute(lijnPos, 3));
  g.setAttribute('color', new T.BufferAttribute(lijnCol, 3));
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  g.setIndex(idx);
  lijnMat = new T.MeshBasicMaterial({
    map: maakLijnTex(),
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: T.DoubleSide,
  });
  lijnMesh = new T.Mesh(g, lijnMat);
  lijnMesh.frustumCulled = false;
  lijnMesh.renderOrder = 3;
  lijnMesh.visible = false;
  scene.add(lijnMesh);

  const sp = maakStartPortaal();
  startGroep = sp.g;
  startLichten = sp.lampen;
  scene.add(startGroep);

  pijl = maakPijl();
  scene.add(pijl);

  // 2 achterlichtlinten voor speler + 2×3 voor AI-tegenstanders = 8 linten
  sporen = Array.from({ length: 8 }, (_, i) => {
    const l = new LichtLint(i < 2 ? 0xff2b38 : 0xff4b2b);
    scene.add(l.mesh);
    return l;
  });
}

/** verbergt alle race-sfeerlagen bij stoppen van de race */
export function verbergRaceSfeer() {
  if (lijnMesh) lijnMesh.visible = false;
  if (startGroep) startGroep.visible = false;
  if (pijl) pijl.visible = false;
  for (const s of sporen) s.wis();
}

/** werkt dynamische racelijn, startportaal, zwevende chevron en achterlichtstrepen elk frame bij */
export function stapRaceSfeer(dt, a, pl, gateCur, tijd) {
  if (!lijnMesh || !a?.l) return;
  const l = a.l;
  const n = l.n;

  // 1. Animerende voorwaartse chevron-racelijn met remzones (groen/cyaan → amber → rood)
  if (lijnMat.map) lijnMat.map.offset.y = -((tijd * 2.4) % 1);
  const vNu = Math.hypot(pl.vx || 0, pl.vz || 0);
  const startI = a.pli || 0;
  for (let s = 0; s <= LIJN_SEGS; s++) {
    const idx = (startI + s) % n;
    const x = l.x[idx],
      z = l.z[idx],
      h = l.h[idx];
    const y = hoogteLijn(l, idx, x, z, pl.y) + 0.14;
    const rx = -Math.sin(h) * 0.85,
      rz = -Math.cos(h) * 0.85;
    const o = s * 6;
    lijnPos[o] = x - rx;
    lijnPos[o + 1] = y;
    lijnPos[o + 2] = z - rz;
    lijnPos[o + 3] = x + rx;
    lijnPos[o + 4] = y;
    lijnPos[o + 5] = z + rz;

    // Kleur op basis van doelsnelheid t.o.v. huidige snelheid + uitfaden aan begin/eind
    const vDoel = l.v?.[idx] || 40;
    const rem = clamp((vNu - vDoel + 2) / 14, 0, 1);
    const fade = clamp(s / 3, 0, 1) * clamp((LIJN_SEGS - s) / 14, 0, 1);
    const r = (rem < 0.5 ? rem * 2 * 0.98 : 0.98) * fade + (1 - rem) * 0.08 * fade;
    const g = (rem < 0.5 ? 0.92 - rem * 0.35 : 0.74 * (1 - (rem - 0.5) * 2) + 0.12) * fade;
    const b = (rem < 0.5 ? 0.85 * (1 - rem * 2) : 0.08) * fade;
    lijnCol[o] = lijnCol[o + 3] = r;
    lijnCol[o + 1] = lijnCol[o + 4] = g;
    lijnCol[o + 2] = lijnCol[o + 5] = b;
  }
  lijnMesh.geometry.attributes.position.needsUpdate = true;
  lijnMesh.geometry.attributes.color.needsUpdate = true;
  lijnMesh.visible = true;

  // 2. 5-lichts startportaal tijdens aftellen (3-2-1-GO!)
  if (a.cd > -1.2) {
    startGroep.visible = true;
    const sx = a.start.x + Math.cos(a.start.h) * 14,
      sz = a.start.z - Math.sin(a.start.h) * 14;
    startGroep.position.set(sx, hoogteLijn(l, 6, sx, sz, pl.y), sz);
    startGroep.rotation.y = a.start.h;
    const aan = a.cd > 0 ? Math.min(5, Math.floor((3.4 - a.cd) * 1.65) + 1) : 0;
    startLichten.forEach((m, i) => {
      if (a.cd <= 0) m.color.setHex(0x18f06a);
      else m.color.setHex(i < aan ? 0xff1e24 : 0x260808);
    });
  } else startGroep.visible = false;

  // 3. Zwevende chevron-pijl boven de actieve checkpoint-poort
  if (gateCur?.visible) {
    pijl.visible = true;
    pijl.position.set(gateCur.position.x, gateCur.position.y + 11.4 + Math.sin(tijd * 5.2) * 0.75, gateCur.position.z);
    pijl.rotation.y = gateCur.rotation.y + Math.PI / 2;
  } else pijl.visible = false;

  // 4. Dubbele rode achterlichtlinten achter speler & AI-rivals bij vaart, remmen of nitro
  const zetAutoLint = (i0, c, aan) => {
    if (!c) {
      sporen[i0]?.wis();
      sporen[i0 + 1]?.wis();
      return;
    }
    const co = Math.cos(c.h),
      si = -Math.sin(c.h);
    const bx = c.x - co * 2.15,
      bz = c.z - si * 2.15;
    sporen[i0].stap(bx - si * 0.68, c.y + 0.78, bz + co * 0.68, aan);
    sporen[i0 + 1].stap(bx + si * 0.68, c.y + 0.78, bz - co * 0.68, aan);
  };
  const spelerAan = pl.mode === 'car' && (vNu > 24 || pl.nitroOn || pl.brake > 0.25);
  sporen[0].mat.color.setHex(pl.nitroOn ? 0x22d3ee : 0xff2b38);
  sporen[1].mat.color.setHex(pl.nitroOn ? 0x22d3ee : 0xff2b38);
  zetAutoLint(0, pl.car, spelerAan);
  for (let k = 0; k < 3; k++) {
    const r = a.rivals?.[k];
    zetAutoLint(2 + k * 2, r, r && Math.hypot(r.vx || 0, r.vz || 0) > 20);
  }
}
