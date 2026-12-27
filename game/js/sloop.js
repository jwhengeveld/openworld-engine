// Verwoestbare lantaarnpalen, verkeersborden, verkeerslichten, paaltjes, prullenbakken en straatnaamborden.
import { puntLamp } from './licht.js';
import * as T from 'three';
import { G, ground, clamp } from './core.js';
import { propMat } from './geo.js';
import { poles } from './props.js';
import { sparks, glassBurst, puff } from './fx.js';
import { sfx } from './audio.js';

export const sloopStats = { totaal: 0, lamp: 0, bord: 0, licht: 0, paaltje: 0, bak: 0, naam: 0 };

const MAX_BROKEN = 36, MAX_SHARDS = 64, GRAV = -14.5;
const active = [], shards = [];
let scene = null, flashLight = null, flashT = 0;
let shardBoxGeo = null, shardTetGeo = null, shardMats = null;

export function buildSloop(sc) {
  G.boomOm = (t, sp) => { sloopStats.totaal++; const d = Math.hypot(t.x - G.pl.x, t.z - G.pl.z); if (d < 90) sfx.boomKraak?.(d); const y = ground(t.x, t.z).h; for (let i = 0; i < 26; i++) puff(4, t.x + (Math.random() - .5) * 3, y + t.h * (.35 + Math.random() * .5), t.z + (Math.random() - .5) * 3, (Math.random() - .5) * 2, -.5 - Math.random(), (Math.random() - .5) * 2, .07, 3, [.12, .20, .05], .9); fractureBurst(t.x, y + .5, t.z, 0, 0, 'hout', 7); };
  G.boomPlof = b => { const d = Math.hypot(b.x - G.pl.x, b.z - G.pl.z); if (d < 110) { sfx.boomPlof?.(d); G.shake?.(Math.min(.5, b.h * .03) / (1 + d * .05)); } for (let i = 0; i < 22; i++) { const u = b.h * (.2 + Math.random() * .75), x = b.x + b.nx * u + (Math.random() - .5) * 3, z = b.z + b.nz * u + (Math.random() - .5) * 3; puff(i % 3 ? 4 : 1, x, b.y + .3 + Math.random(), z, (Math.random() - .5) * 3, 1 + Math.random() * 1.6, (Math.random() - .5) * 3, i % 3 ? .07 : .7, i % 3 ? 2.6 : 1.4, i % 3 ? [.12, .20, .05] : [.30, .26, .20], i % 3 ? .9 : .35); } };
  scene = sc;
  flashLight = puntLamp(0xffb866, 14, 1.8);
  scene.add(flashLight);
  shardBoxGeo = new T.BoxGeometry(.16, .08, .22);
  shardTetGeo = new T.TetrahedronGeometry(.14, 0);
  shardMats = {
    glass: new T.MeshStandardMaterial({ color: 0xbce8ff, emissive: 0x226688, emissiveIntensity: .6, roughness: .12, metalness: .15 }),
    metal: new T.MeshStandardMaterial({ color: 0x626872, roughness: .38, metalness: .72 }),
    concrete: new T.MeshStandardMaterial({ color: 0x8b877d, roughness: .88, metalness: .05 }),
    hout: new T.MeshStandardMaterial({ color: 0x6b4a2c, roughness: .9 }),
    plastic: new T.MeshStandardMaterial({ color: 0x2d6a4f, roughness: .52, metalness: .08 }),
    vat: new T.MeshStandardMaterial({ color: 0xc82820, roughness: .42, metalness: .35 })
  };
}

/** 3D mesh-fracturing brokstukken geïnspireerd door dgreenheck/three-pinata */
export function fractureBurst(x, y, z, vx = 0, vz = 0, kind = 'metal', count = 9) {
  if (!scene || !shardMats) return;
  const mat = shardMats[kind] || shardMats.metal;
  for (let i = 0; i < count; i++) {
    while (shards.length >= MAX_SHARDS) scene.remove(shards.shift().m);
    const geo = (kind === 'glass' || i % 2 === 0) ? shardTetGeo : shardBoxGeo;
    const m = new T.Mesh(geo, mat);
    const sc = (kind === 'vat' ? 1.15 : .65) + Math.random() * .85;
    m.scale.set(sc * (.7 + Math.random() * .6), sc * (.6 + Math.random() * .7), sc);
    m.position.set(x + (Math.random() - .5) * .4, y + Math.random() * .4, z + (Math.random() - .5) * .4);
    m.castShadow = true;
    scene.add(m);
    const a = Math.random() * Math.PI * 2, sp = (kind === 'vat' ? 5.5 : 3.0) + Math.random() * 6.5;
    shards.push({
      m,
      x: m.position.x, y: m.position.y, z: m.position.z,
      vx: vx * .35 + Math.cos(a) * sp,
      vy: (kind === 'vat' ? 4.8 : 2.8) + Math.random() * 5.2,
      vz: vz * .35 + Math.sin(a) * sp,
      rx: (Math.random() - .5) * 14,
      ry: (Math.random() - .5) * 14,
      rz: (Math.random() - .5) * 14,
      t: 0,
      life: 7 + Math.random() * 4
    });
  }
}

/** bouwt de vallende 3D-mesh/groep voor een omgeslagen object */
function maakPuin(o, b) {
  if (b.soort === 'bord' && b.platen && b.mat) {
    const grp = new T.Group();
    const pm = new T.Mesh(b.paalGeo, propMat());
    pm.castShadow = true;
    grp.add(pm);
    // bordplaatjes met exacte UV's uit de RVV-atlas
    const p = [], n = [], u = [], ix = [];
    const { atlasCol: COL, atlasRows: rows, kinds: KIND } = b;
    for (const [dy, s, k] of b.platen) {
      const i = KIND.indexOf(k);
      if (i < 0) continue;
      const u0 = (i % COL) / COL, v0 = (i / COL | 0) / rows, u1 = u0 + 1 / COL, v1 = v0 + 1 / rows;
      const nx = Math.cos(b.h), nz = -Math.sin(b.h), rx = -nz * s, rz = nx * s, oo = p.length / 3;
      const ox = nx * .035, oz = nz * .035;
      for (const [d, e] of [[1, -1], [-1, -1], [-1, 1], [1, 1]]) {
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
      new T.BoxGeometry(.05, .14, .92),
      new T.MeshStandardMaterial({ color: 0x0b3a8c, roughness: .35 })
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
  const b = o.breek; poles.del(o); if (!b || o.kapot) return () => poles.add(o);
  const uit = b.item?.uit, l3 = b.licht?.[3], bew = b.soort === 'bord' && b.geo?.index && b.ixN > 0 ? b.geo.index.array.slice(b.ix0, b.ix0 + b.ixN) : null;
  const vers = () => { if (b.sc) b.sc.x = 1e9; if (b.soort === 'naam') G.bordVuil = 1; if (b.licht) G.lampVuil = 1; if (bew) b.geo.index.needsUpdate = true; };
  if (b.item) b.item.uit = 1; if (bew) b.geo.index.array.fill(0, b.ix0, b.ix0 + b.ixN); if (b.licht) b.licht[3] = 1; vers();
  return () => { if (b.item) b.item.uit = uit; if (bew) b.geo.index.array.set(bew, b.ix0); if (b.licht) b.licht[3] = l3; vers(); poles.add(o); };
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
    const nx = vx / sp, nz = vz / sp;
    const zwaar = b.soort === 'lamp' || b.soort === 'verkeerslicht';
    const launch = clamp(sp * (zwaar ? .68 : .95), 4, zwaar ? 19 : 26);
    const offX = (Math.random() - .5) * 1.4, offZ = (Math.random() - .5) * 1.4;
    // kantelas loodrecht op impactrichting zodat de paal wegklapt in de rijrichting
    const axis = new T.Vector3(nz, 0, -nx).normalize();
    const angSp = clamp(sp * (zwaar ? .26 : .42), 2.4, 7.5);
    active.push({
      m,
      x: o.x, y: o.y, z: o.z,
      vx: nx * launch + offX,
      vy: clamp(sp * (zwaar ? .18 : .26), 1.8, zwaar ? 5.2 : 7.0),
      vz: nz * launch + offZ,
      axis,
      ang: 0,
      angV: angSp,
      spinY: (Math.random() - .5) * (zwaar ? 2.2 : 4.5),
      yaw: b.h || 0,
      t: 0,
      rust: false,
      zwaar
    });
  }

  // effecten: vonken, 3D brokstukken (three-pinata stijl), lichtflits bij elektriciteit, geluid
  const vonkN = b.soort === 'lamp' || b.soort === 'verkeerslicht' ? 28 : 14;
  sparks(o.x, o.y + (b.soort === 'paaltje' ? .6 : 1.15), o.z, vonkN);
  if (b.soort === 'lamp' || b.soort === 'verkeerslicht') {
    fractureBurst(o.x, o.y + 2.4, o.z, vx, vz, 'glass', 7);
    fractureBurst(o.x, o.y + 1.2, o.z, vx, vz, 'metal', 5);
    glassBurst(o.x, o.y + 2.5, o.z, 14);
    flashLight.position.set(o.x, o.y + 1.8, o.z);
    flashLight.color.setHex(b.soort === 'verkeerslicht' ? 0xff4422 : 0xffcc77);
    flashLight.intensity = 45;
    flashT = .18;
  } else if (b.soort === 'prullenbak') {
    fractureBurst(o.x, o.y + .7, o.z, vx, vz, 'plastic', 8);
  } else if (b.soort === 'paaltje') {
    fractureBurst(o.x, o.y + .6, o.z, vx, vz, 'concrete', 6);
  } else {
    fractureBurst(o.x, o.y + 1.4, o.z, vx, vz, 'metal', 6);
  }
  const vol = clamp(sp / 16, .35, 1);
  if (Math.hypot(o.x - G.pl.x, o.z - G.pl.z) < 90) {
    sfx.sloop?.(b.soort, vol);
  }
  if (doorSpeler) G.onSloop?.(o, sp);
  return true;
}

const Q_ = new T.Quaternion(), QY_ = new T.Quaternion(), UP_ = new T.Vector3(0, 1, 0);

export function updateSloop(dt) {
  if (!scene) return;
  if (flashT > 0) {
    flashT -= dt;
    flashLight.intensity = Math.max(0, flashT / .18) * 45 * (Math.random() > .25 ? 1 : .2);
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
    const minY = gh + (it.zwaar ? .10 : .08);
    if (it.y < minY) {
      it.y = minY;
      if (it.vy < -2.2) {
        it.vy = -it.vy * .32;
        it.vx *= .66;
        it.vz *= .66;
        it.angV *= .58;
        it.spinY *= .55;
        if (Math.hypot(it.vx, it.vz) > 4) sparks(it.x, minY + .05, it.z, 4);
      } else {
        it.vy = 0;
        const fr = Math.exp(-dt * 4.5);
        it.vx *= fr;
        it.vz *= fr;
        it.spinY *= fr;
        // laat paal vlak op de grond vallen (~90° gekanteld)
        const target = Math.PI / 2;
        const d = target - it.ang;
        if (Math.abs(d) < .9 && Math.abs(it.angV) < 1.2) {
          it.ang += d * Math.min(1, dt * 10);
          it.angV *= .8;
        } else {
          it.angV *= Math.exp(-dt * 4.2);
        }
      }
    }

    it.m.position.set(it.x, it.y, it.z);
    Q_.setFromAxisAngle(it.axis, it.ang);
    QY_.setFromAxisAngle(UP_, it.yaw);
    it.m.quaternion.multiplyQuaternions(Q_, QY_);

    if (it.t > 2.2 && Math.abs(it.vy) < .05 && Math.hypot(it.vx, it.vz) < .18 && Math.abs(it.angV) < .18) {
      it.rust = true;
    }
  }

  for (let i = shards.length - 1; i >= 0; i--) {
    const sh = shards[i];
    sh.t += dt;
    if (sh.t > sh.life) { scene.remove(sh.m); shards.splice(i, 1); continue; }
    sh.vy += GRAV * dt;
    sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.z += sh.vz * dt;
    const gh = ground(sh.x, sh.z, sh.y + .8).h + .05;
    if (sh.y < gh) {
      sh.y = gh;
      if (Math.abs(sh.vy) > 1.4) { sh.vy = -sh.vy * .38; sh.vx *= .65; sh.vz *= .65; sh.rx *= .6; sh.ry *= .6; sh.rz *= .6; }
      else { sh.vy = 0; const fr = Math.exp(-dt * 6); sh.vx *= fr; sh.vz *= fr; sh.rx *= fr; sh.ry *= fr; sh.rz *= fr; }
    }
    sh.m.position.set(sh.x, sh.y, sh.z);
    sh.m.rotation.x += sh.rx * dt; sh.m.rotation.y += sh.ry * dt; sh.m.rotation.z += sh.rz * dt;
    if (sh.t > sh.life - 1.2) sh.m.scale.multiplyScalar(Math.max(.02, 1 - dt * 2.5));
  }
}

export function resetSloop() {
  for (const it of active) ruimOp(it);
  active.length = 0;
  for (const sh of shards) scene?.remove(sh.m);
  shards.length = 0;
}

export const sloopActief = () => active;
export const sloopShards = () => shards;
