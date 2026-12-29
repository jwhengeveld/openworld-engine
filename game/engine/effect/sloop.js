// Verwoestbare lantaarnpalen, verkeersborden, verkeerslichten, paaltjes, prullenbakken en straatnaamborden.
import { puntLamp } from '../beeld/licht.js';
import * as T from 'three';
import { G, ground, clamp } from '../kern/core.js';
import { haak, roep } from '../kern/haken.js';
import { propMat } from '../bouw/geo.js';
import { poles } from '../wereld/props.js';
import { sparks, glassBurst, puff } from './fx.js';
import { sfx } from '../geluid/audio.js';
import { scherven, SOORT } from './knal.js';

export const sloopStats = { totaal: 0, lamp: 0, bord: 0, licht: 0, paaltje: 0, bak: 0, naam: 0 };

const MAX_BROKEN = 36,
  GRAV = -14.5;
const active = [];
let scene = null,
  flashLight = null,
  flashT = 0;

/** zet het slopen klaar, met splinters en stof bij omvallende bomen en een flitslamp */
export function buildSloop(sc) {
  haak('boomOm', t => {
    sloopStats.totaal++;
    const d = Math.hypot(t.x - G.pl.x, t.z - G.pl.z);
    if (d < 90) sfx.boomKraak?.(d);
    const y = ground(t.x, t.z).h;
    for (let i = 0; i < 26; i++)
      puff(
        4,
        t.x + (Math.random() - 0.5) * 3,
        y + t.h * (0.35 + Math.random() * 0.5),
        t.z + (Math.random() - 0.5) * 3,
        (Math.random() - 0.5) * 2,
        -0.5 - Math.random(),
        (Math.random() - 0.5) * 2,
        0.07,
        3,
        [0.12, 0.2, 0.05],
        0.9
      );
    fractureBurst(t.x, y + 0.5, t.z, 0, 0, 'hout', 7);
  });
  G.boomPlof = b => {
    const d = Math.hypot(b.x - G.pl.x, b.z - G.pl.z);
    if (d < 110) {
      sfx.boomPlof?.(d);
      G.shake?.(Math.min(0.5, b.h * 0.03) / (1 + d * 0.05));
    }
    for (let i = 0; i < 22; i++) {
      const u = b.h * (0.2 + Math.random() * 0.75),
        x = b.x + b.nx * u + (Math.random() - 0.5) * 3,
        z = b.z + b.nz * u + (Math.random() - 0.5) * 3;
      puff(
        i % 3 ? 4 : 1,
        x,
        b.y + 0.3 + Math.random(),
        z,
        (Math.random() - 0.5) * 3,
        1 + Math.random() * 1.6,
        (Math.random() - 0.5) * 3,
        i % 3 ? 0.07 : 0.7,
        i % 3 ? 2.6 : 1.4,
        i % 3 ? [0.12, 0.2, 0.05] : [0.3, 0.26, 0.2],
        i % 3 ? 0.9 : 0.35
      );
    }
  };
  scene = sc;
  flashLight = puntLamp(0xffb866, 14, 1.8);
  scene.add(flashLight);
}

/** een stofwolkje laag over de grond */
function stofje(x, y, z, n, vx = 0, vz = 0) {
  for (let i = 0; i < n; i++)
    puff(
      1,
      x + (Math.random() - 0.5) * 0.8,
      y + 0.15,
      z + (Math.random() - 0.5) * 0.8,
      vx * 0.25 + (Math.random() - 0.5) * 2.6,
      0.25 + Math.random() * 0.7,
      vz * 0.25 + (Math.random() - 0.5) * 2.6,
      0.3 + Math.random() * 0.3,
      1.2 + Math.random(),
      [0.44, 0.39, 0.31],
      0.3,
      0,
      1.6
    );
}

/** brokstukken van een kapot voorwerp; kind = soort uit knal.js */
export function fractureBurst(x, y, z, vx = 0, vz = 0, kind = 'metal', count = 9) {
  const [kleur, maat, plat] = SOORT[kind] || SOORT.metal,
    vat = kind === 'vat';
  scherven(x, y, z, count, {
    kleur,
    maat,
    plat,
    v: vat ? 8.5 : 5,
    op: vat ? 7 : 4.6,
    vx: vx * 0.35,
    vz: vz * 0.35,
    duur: 9,
  });
}

/** bouwt de vallende 3D-mesh/groep voor een omgeslagen object */
function maakPuin(o, b) {
  if (b.soort === 'bord' && b.platen && b.mat) {
    const grp = new T.Group();
    const pm = new T.Mesh(b.paalGeo, propMat());
    pm.castShadow = true;
    grp.add(pm);
    // bordplaatjes met exacte UV's uit de RVV-atlas
    const p = [],
      n = [],
      u = [],
      ix = [];
    const { atlasCol: COL, atlasRows: rows, kinds: KIND } = b;
    for (const [dy, s, k] of b.platen) {
      const i = KIND.indexOf(k);
      if (i < 0) continue;
      const u0 = (i % COL) / COL,
        v0 = ((i / COL) | 0) / rows,
        u1 = u0 + 1 / COL,
        v1 = v0 + 1 / rows;
      const nx = Math.cos(b.h),
        nz = -Math.sin(b.h),
        rx = -nz * s,
        rz = nx * s,
        oo = p.length / 3;
      const ox = nx * 0.035,
        oz = nz * 0.035;
      for (const [d, e] of [
        [1, -1],
        [-1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        p.push(ox + rx * d, dy + s * e, oz + rz * d);
        n.push(nx, 0, nz);
      }
      u.push(u0, v1, u1, v1, u1, v0, u0, v0);
      ix.push(oo, oo + 1, oo + 2, oo, oo + 2, oo + 3);
    }
    if (ix.length) {
      const bg = new T.BufferGeometry();
      bg.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      bg.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
      bg.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
      bg.setIndex(ix);
      const bm = new T.Mesh(bg, b.mat);
      bm.castShadow = true;
      bm.userData.disposeGeo = true;
      grp.add(bm);
    }
    grp.position.set(o.x, o.y, o.z);
    return grp;
  }
  if (b.soort === 'naam' && b.paalGeo) {
    const grp = new T.Group();
    const pm = new T.Mesh(b.paalGeo, propMat());
    pm.castShadow = true;
    grp.add(pm);
    // vereenvoudigd blauw straatnaambordje zodat het zichtbaar meevliegt
    const bm = new T.Mesh(
      new T.BoxGeometry(0.05, 0.14, 0.92),
      new T.MeshStandardMaterial({ color: 0x0b3a8c, roughness: 0.35 })
    );
    bm.position.set(0, 2.35, 0);
    bm.rotation.y = b.h || 0;
    bm.castShadow = true;
    bm.userData.disposeGeo = true;
    bm.userData.disposeMat = true;
    grp.add(bm);
    grp.position.set(o.x, o.y, o.z);
    return grp;
  }
  const geo = b.geo || b.sc?.mesh?.geometry;
  if (!geo) return null;
  let mat = propMat();
  let disposeMat = false;
  if (b.kleur) {
    mat = mat.clone();
    mat.color.setRGB(b.kleur[0], b.kleur[1], b.kleur[2]);
    disposeMat = true;
  }
  const m = new T.Mesh(geo, mat);
  m.castShadow = true;
  m.position.set(o.x, o.y, o.z);
  m.rotation.y = b.h || 0;
  if (b.soort === 'spul') m.scale.setScalar(b.item[4] || 1);
  if (disposeMat) m.userData.disposeMat = true;
  return m;
}

function ruimOp(it) {
  scene?.remove(it.m);
  it.m.traverse?.(ch => {
    if (ch.userData?.disposeGeo) ch.geometry?.dispose?.();
    if (ch.userData?.disposeMat) ch.material?.dispose?.();
  });
}

/** paal, bord of lantaarn tijdelijk weghalen zonder puin; geeft terug hoe hij weer terugkomt */
export function haalWeg(o) {
  const b = o.breek;
  poles.del(o);
  if (!b || o.kapot) return () => poles.add(o);
  const uit = b.item?.uit,
    l3 = b.licht?.[3],
    bew = b.soort === 'bord' && b.geo?.index && b.ixN > 0 ? b.geo.index.array.slice(b.ix0, b.ix0 + b.ixN) : null;
  const vers = () => {
    if (b.sc) b.sc.x = 1e9;
    if (b.soort === 'naam') G.bordVuil = 1;
    if (b.licht) G.lampVuil = 1;
    if (bew) b.geo.index.needsUpdate = true;
  };
  if (b.item) b.item.uit = 1;
  if (bew) b.geo.index.array.fill(0, b.ix0, b.ix0 + b.ixN);
  if (b.licht) b.licht[3] = 1;
  vers();
  return () => {
    if (b.item) b.item.uit = uit;
    if (bew) b.geo.index.array.set(bew, b.ix0);
    if (b.licht) b.licht[3] = l3;
    vers();
    poles.add(o);
  };
}

/** sla een breekbare paal, lantaarn of verkeersbord om */
export function slaOm(o, vx, vz, carX = o.x, carZ = o.z, doorSpeler = true) {
  if (!scene || !o || o.kapot || !o.breek) return false;
  const b = o.breek;
  const sp = Math.hypot(vx, vz) || 1;
  o.kapot = 1;
  poles.del(o);

  // origineel object verbergen
  if (b.item) b.item.uit = 1;
  if (b.sc) b.sc.x = 1e9;
  if (b.soort === 'bord' && b.geo?.index && b.ixN > 0) {
    const arr = b.geo.index.array;
    for (let i = b.ix0; i < b.ix0 + b.ixN; i++) arr[i] = 0;
    b.geo.index.needsUpdate = true;
  }
  if (b.soort === 'naam') G.bordVuil = 1;
  if (b.soort === 'lamp' && b.licht) {
    b.licht[3] = 1;
    G.lampVuil = 1;
  }
  if (b.soort === 'brandkraan') {
    G.onBrandkraan?.(o);
  }

  // teller & stats
  sloopStats.totaal++;
  if (b.soort === 'lamp') sloopStats.lamp++;
  else if (b.soort === 'bord') sloopStats.bord++;
  else if (b.soort === 'verkeerslicht') sloopStats.licht++;
  else if (b.soort === 'paaltje') sloopStats.paaltje++;
  else if (b.soort === 'prullenbak') sloopStats.bak++;
  else if (b.soort === 'naam') sloopStats.naam++;

  // bouw tuimelend puin
  const m = maakPuin(o, b);
  if (m) {
    while (active.length >= MAX_BROKEN) ruimOp(active.shift());
    scene.add(m);
    const nx = vx / sp,
      nz = vz / sp;
    const zwaar = b.soort === 'lamp' || b.soort === 'verkeerslicht';
    const launch = clamp(sp * (zwaar ? 0.68 : 0.95), 4, zwaar ? 19 : 26);
    const offX = (Math.random() - 0.5) * 1.4,
      offZ = (Math.random() - 0.5) * 1.4;
    // kantelas loodrecht op impactrichting zodat de paal wegklapt in de rijrichting
    const axis = new T.Vector3(nz, 0, -nx).normalize();
    const angSp = clamp(sp * (zwaar ? 0.26 : 0.42), 2.4, 7.5);
    active.push({
      m,
      x: o.x,
      y: o.y,
      z: o.z,
      vx: nx * launch + offX,
      vy: clamp(sp * (zwaar ? 0.18 : 0.26), 1.8, zwaar ? 5.2 : 7.0),
      vz: nz * launch + offZ,
      axis,
      ang: 0,
      angV: angSp,
      spinY: (Math.random() - 0.5) * (zwaar ? 2.2 : 4.5),
      yaw: b.h || 0,
      t: 0,
      rust: false,
      zwaar,
    });
  }

  // effecten: vonken, 3D brokstukken (three-pinata stijl), lichtflits bij elektriciteit, geluid
  const vonkN = b.soort === 'lamp' || b.soort === 'verkeerslicht' ? 28 : 14;
  sparks(o.x, o.y + (b.soort === 'paaltje' ? 0.6 : 1.15), o.z, vonkN);
  if (b.soort === 'lamp' || b.soort === 'verkeerslicht') {
    fractureBurst(o.x, o.y + 2.4, o.z, vx, vz, 'glass', 7);
    fractureBurst(o.x, o.y + 1.2, o.z, vx, vz, 'metal', 5);
    glassBurst(o.x, o.y + 2.5, o.z, 14);
    flashLight.position.set(o.x, o.y + 1.8, o.z);
    flashLight.color.setHex(b.soort === 'verkeerslicht' ? 0xff4422 : 0xffcc77);
    flashLight.intensity = 45;
    flashT = 0.18;
  } else if (b.soort === 'prullenbak') {
    fractureBurst(o.x, o.y + 0.7, o.z, vx, vz, 'plastic', 8);
  } else if (b.soort === 'paaltje') {
    fractureBurst(o.x, o.y + 0.6, o.z, vx, vz, 'concrete', 6);
  } else {
    fractureBurst(o.x, o.y + 1.4, o.z, vx, vz, 'metal', 6);
  }
  stofje(o.x, o.y, o.z, b.soort === 'lamp' || b.soort === 'verkeerslicht' || b.soort === 'paaltje' ? 8 : 4, vx, vz);
  const vol = clamp(sp / 16, 0.35, 1);
  if (Math.hypot(o.x - G.pl.x, o.z - G.pl.z) < 90) {
    sfx.sloop?.(b.soort, vol);
  }
  if (doorSpeler) roep('gesloopt', o, sp);
  return true;
}

const Q_ = new T.Quaternion(),
  QY_ = new T.Quaternion(),
  UP_ = new T.Vector3(0, 1, 0);

/** laat omgereden straatmeubels vallen, stuiteren en na een tijd verdwijnen, en dooft de flits */
export function updateSloop(dt) {
  if (!scene) return;
  if (flashT > 0) {
    flashT -= dt;
    flashLight.intensity = Math.max(0, flashT / 0.18) * 45 * (Math.random() > 0.25 ? 1 : 0.2);
  } else if (flashLight && flashLight.intensity > 0) {
    flashLight.intensity = 0;
  }

  for (let i = active.length - 1; i >= 0; i--) {
    const it = active[i];
    it.t += dt;
    if (it.t > 24) {
      ruimOp(it);
      active.splice(i, 1);
      continue;
    }
    if (it.rust) continue;

    it.vy += GRAV * dt;
    it.x += it.vx * dt;
    it.y += it.vy * dt;
    it.z += it.vz * dt;
    it.ang += it.angV * dt;
    it.yaw += it.spinY * dt;

    const gh = ground(it.x, it.z, it.y + 1.2).h;
    const minY = gh + (it.zwaar ? 0.1 : 0.08);
    if (it.y < minY) {
      it.y = minY;
      if (it.vy < -2.2) {
        it.vy = -it.vy * 0.32;
        it.vx *= 0.66;
        it.vz *= 0.66;
        it.angV *= 0.58;
        it.spinY *= 0.55;
        if (Math.hypot(it.vx, it.vz) > 4) sparks(it.x, minY + 0.05, it.z, 4);
        stofje(it.x, gh, it.z, it.zwaar ? 6 : 3, it.vx, it.vz); // de klap op de grond jaagt stof op
      } else {
        it.vy = 0;
        const fr = Math.exp(-dt * 4.5);
        it.vx *= fr;
        it.vz *= fr;
        it.spinY *= fr;
        // laat paal vlak op de grond vallen (~90° gekanteld)
        const target = Math.PI / 2;
        const d = target - it.ang;
        if (Math.abs(d) < 0.9 && Math.abs(it.angV) < 1.2) {
          it.ang += d * Math.min(1, dt * 10);
          it.angV *= 0.8;
        } else {
          it.angV *= Math.exp(-dt * 4.2);
        }
      }
    }

    it.m.position.set(it.x, it.y, it.z);
    Q_.setFromAxisAngle(it.axis, it.ang);
    QY_.setFromAxisAngle(UP_, it.yaw);
    it.m.quaternion.multiplyQuaternions(Q_, QY_);

    if (it.t > 2.2 && Math.abs(it.vy) < 0.05 && Math.hypot(it.vx, it.vz) < 0.18 && Math.abs(it.angV) < 0.18) {
      it.rust = true;
    }
  }
}

/** geeft de lijst met omgevallen voorwerpen die nu actief zijn */
export const sloopActief = () => active;
