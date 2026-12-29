// Hulpverlening zonder vuur: een kat in de boom (ladder uitschuiven), een boom over de weg (doorzagen) en wateroverlast (leegpompen).
// De bomen komen uit de bomenkaart van de stad en de plek op de weg uit het wegennet, dus het werkt in elke stad. Alles wordt één keer gebouwd en daarna verplaatst.
import * as T from 'three';
import { G, ground, cls, clamp, hash2 } from '../../engine/kern/core.js';
import { CLS } from '../../engine/kern/staat.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { treeHash } from '../../engine/wereld/nature.js';
import { poles } from '../../engine/wereld/props.js';
import { pl } from '../../engine/speler/player.js';
import { speel } from '../../engine/geluid/klank.js';
import { puff } from '../../engine/effect/fx.js';
import { t as tekst } from './taal/index.js';

export const KLUSSEN = ['Kat in de boom', 'Boom over de weg', 'Wateroverlast'];
/** een boom langs dit punt waar een kat in kan zitten: hoog genoeg en niet te ver van de weg */
export function boomBij(x, z) {
  let b = null,
    bs = 1e9;
  treeHash.near(x, z, 14, t => {
    const d = Math.hypot(t.x - x, t.z - z);
    if (t.kapot || t.h < 5 || t.h > 16 || d < 3 || d > 13 || cls(t.x, t.z) === CLS.water) return;
    if (d < bs) {
      bs = d;
      b = t;
    }
  });
  return b;
}

let kat = null,
  tak = null,
  ladder = [],
  stukken = [],
  plas = null,
  cur = null;
const LANG = 4.4,
  R = () => Math.random() - 0.5;

export function buildKlus(scene) {
  const mesh = (b, o) => {
    const m = new T.Mesh(b.build(), propMat());
    m.castShadow = true;
    m.visible = false;
    o?.add(m);
    if (!o) scene.add(m);
    return m;
  };
  // de kat: rood met witte snuit
  let b = new GB().mat(0.85);
  const ORANJE = [0.55, 0.2, 0.03],
    LICHT = [0.8, 0.72, 0.62];
  const bol = (x, y, z, r, c, sx = 1, sy = 1, sz = 1) => {
    const g = new T.SphereGeometry(r, 10, 8);
    g.scale(sx, sy, sz);
    b.col(c).at(x, y, z).add(g);
  };
  bol(0, 0.16, 0, 0.17, ORANJE, 1.5, 1, 1);
  bol(0.27, 0.31, 0, 0.125, ORANJE);
  bol(0.37, 0.27, 0, 0.055, LICHT);
  bol(0.16, 0.11, 0, 0.1, LICHT);
  for (const z of [-0.075, 0.075]) {
    b.col(ORANJE)
      .at(0.27, 0.44, z)
      .add(new T.ConeGeometry(0.045, 0.1, 6));
    b.col([0.02, 0.1, 0.02])
      .at(0.38, 0.335, z * 0.65)
      .box(0.012, 0.03, 0.03);
  }
  for (const x of [-0.14, 0.16]) for (const z of [-0.08, 0.08]) b.col(ORANJE).at(x, 0.03, z).cyl(0.032, 0.032, 0.12, 6);
  b.col(ORANJE).bar(-0.22, 0.18, 0, -0.36, 0.3, 0, 0.035).bar(-0.36, 0.3, 0, -0.34, 0.55, 0, 0.028);
  kat = mesh(b);
  kat.scale.setScalar(1.4);
  b = new GB().mat(0.9).col([0.09, 0.055, 0.03]);
  b.bar(0, 0, 0, 1, 0, 0, 0.09, 8);
  tak = mesh(b);
  // de ladder in drie delen die over elkaar uitschuiven
  b = new GB().mat(0.4, 0.7).col([0.8, 0.8, 0.82]);
  for (const z of [-0.34, 0.34]) b.bar(0, 0, z, LANG, 0, z, 0.065, 6);
  for (let x = 0.2; x < LANG; x += 0.34) b.bar(x, 0, -0.34, x, 0, 0.34, 0.032, 5);
  const lg = b.build();
  ladder = [0, 1, 2].map(() => {
    const m = new T.Mesh(lg, propMat());
    m.castShadow = true;
    m.visible = false;
    m.rotation.order = 'YZX';
    scene.add(m);
    return m;
  });
  // de omgewaaide boom: vier stukken stam, met takken en losse blaadjes aan het ene eind
  const blad = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.8 }),
    GROEN = [
      [0.045, 0.11, 0.02],
      [0.07, 0.15, 0.028],
      [0.1, 0.19, 0.035],
    ];
  stukken = [0, 1, 2, 3].map(i => {
    const q = new GB().mat(0.95).col([0.075, 0.048, 0.028]);
    q.bar(-0.95, 0, 0, 0.95, 0, 0, 0.34 - i * 0.045, 10);
    q.col([0.5, 0.34, 0.16]);
    for (const s of [-1, 1]) q.bar(s * 0.95, 0, 0, s * 0.97, 0, 0, 0.31 - i * 0.045, 10);
    const lof = new GB().mat(0.8);
    let n = 0;
    const H = k => hash2(i * 97 + k, 13);
    if (i > 0)
      for (let k = 0; k < 2 + i; k++) {
        const x = -0.8 + H(k) * 1.6,
          hy = 0.35 + H(k + 9) * 1.1,
          hz = (H(k + 19) - 0.5) * 2.6;
        q.col([0.075, 0.048, 0.028]).bar(x, 0, 0, x + 0.35, hy, hz, 0.055, 5);
        q.bar(x + 0.2, hy * 0.6, hz * 0.6, x + 0.75, hy * 0.9, hz * 0.5, 0.025, 4);
        for (let j = 0; j < 70; j++) {
          const J = k * 80 + j,
            r = Math.cbrt(H(J + 100)) * 0.62,
            a = H(J + 200) * 6.283,
            c = H(J + 300) * 2 - 1,
            v = Math.sqrt(1 - c * c);
          lof
            .col(GROEN[j % 3])
            .blad(
              [x + 0.4 + Math.cos(a) * v * r, hy + c * r * 0.6, hz + Math.sin(a) * v * r],
              H(J + 400) * 6.283,
              H(J + 500) * 1.6 - 0.5,
              0.22,
              0.14,
              0.5,
              0.2,
              3
            );
          n++;
        }
      }
    const m = mesh(q);
    if (n) {
      const l = new T.Mesh(lof.build(), blad);
      l.castShadow = true;
      m.add(l);
    }
    return m;
  });
  // de plas: een schijf die de straat volgt
  const g = new T.CircleGeometry(1, 40);
  g.rotateX(-Math.PI / 2);
  plas = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      color: 0x263139,
      roughness: 0.04,
      metalness: 0.1,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    })
  );
  plas.visible = false;
  plas.frustumCulled = false;
  plas.renderOrder = 1;
  scene.add(plas);
}

function plasMaat(r) {
  const P = plas.geometry.attributes.position,
    { x, z, h } = cur;
  for (let i = 0; i < P.count; i++) {
    const a = i ? (((i - 1) % 40) / 40) * 6.283 : 0,
      q = i ? r * (0.82 + 0.12 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 5)) : 0,
      px = x + Math.cos(a) * q,
      pz = z - Math.sin(a) * q;
    /* zelfde draairichting als de schijf, anders ligt de plas ondersteboven */ P.setXYZ(
      i,
      px - x,
      ground(px, pz, h + 1.5).h - h + 0.035,
      pz - z
    );
  }
  P.needsUpdate = true;
  plas.geometry.computeVertexNormals();
}

/** de klus neerzetten: weg = { q, tx, tz, w } uit de melding. Geeft terug waar het werk is */
export function zetKlus(soort, weg) {
  ruimKlus();
  const { q, tx, tz, w } = weg,
    h = ground(q.x, q.z, 2.5).h;
  cur = { soort, p: 0, t: 0, x: q.x, z: q.z, h, fx: 0, fz: 0, blok: null, klaar: false, miauwT: 2, geluidT: 0, weg };
  if (soort === 'Kat in de boom') {
    const boom = boomBij(q.x, q.z);
    if (!boom) {
      ruimKlus();
      return null;
    }
    const d = Math.hypot(q.x - boom.x, q.z - boom.z) || 1,
      nx = (q.x - boom.x) / d,
      nz = (q.z - boom.z) / d,
      uit = clamp((boom.kr || 2) * 0.9, 1.3, 3),
      y0 = ground(boom.x, boom.z, h + 2).h,
      hoog = clamp(boom.h * 0.42, 3, 5.6);
    Object.assign(cur, {
      x: boom.x,
      z: boom.z,
      h: y0,
      nx,
      nz,
      kx: boom.x + nx * uit,
      ky: y0 + hoog,
      kz: boom.z + nz * uit,
    });
    tak.position.set(boom.x, cur.ky - 0.12, boom.z);
    tak.rotation.set(0, Math.atan2(-nz, nx), 0);
    tak.scale.set(uit + 0.3, 1, 1);
    tak.visible = true;
    kat.position.set(cur.kx, cur.ky, cur.kz);
    kat.rotation.set(0, Math.atan2(-nz, nx), 0);
    kat.visible = true;
    cur.fx = q.x;
    cur.fz = q.z;
  } else if (soort === 'Boom over de weg') {
    const a = Math.atan2(-tx, -tz); /* dwars over de weg */
    cur.blok = [];
    const br = Math.max(3.4, w + 0.8);
    stukken.forEach((m, i) => {
      const l = ((i - 1.5) * br) / 2,
        x = q.x - tz * l,
        z = q.z + tx * l,
        y = ground(x, z, h + 1.5).h;
      m.position.set(x, y + 0.34, z);
      m.rotation.set(0, a, 0);
      m.scale.set(br / 3.8, 1, 1);
      m.visible = true;
      const paal = { x, z, y, r: 0.8 };
      poles.add(paal);
      cur.blok.push({ m, x, z, y, paal, weg: false });
    });
  } else {
    Object.assign(cur, { r: clamp(w * 2, 6.5, 10) });
    plas.position.set(q.x, h, q.z);
    plasMaat(cur.r);
    plas.visible = true;
  }
  return cur;
}

export function ruimKlus() {
  if (cur?.blok) for (const b of cur.blok) if (!b.weg) poles.del(b.paal);
  cur = null;
  for (const m of [kat, tak, plas, ...ladder, ...stukken]) if (m) m.visible = false;
}
/** waar het verkeer voor moet stoppen */ export const klusBlok = () =>
  cur && !cur.klaar && cur.soort !== 'Kat in de boom' ? cur : null;

/** de ladder van het dak van de wagen naar de kat, deel p uitgeschoven */
function zetLadder(car, p) {
  const bx = car.x - Math.cos(car.h) * 1.6,
    by = car.y + 3.3,
    bz = car.z + Math.sin(car.h) * 1.6,
    dx = cur.kx - bx,
    dy = cur.ky - by,
    dz = cur.kz - bz,
    L = Math.hypot(dx, dy, dz) || 1,
    uit = Math.max(LANG, L * p),
    a = Math.atan2(-dz, dx),
    k = Math.asin(clamp(dy / L, -1, 1));
  cur.voet = [bx, by, bz];
  ladder.forEach((m, i) => {
    const s = ((uit - LANG) * i) / 2;
    m.position.set(bx + (dx / L) * s, by + (dy / L) * s + i * 0.05, bz + (dz / L) * s);
    m.rotation.set(0, a, k);
    m.scale.set(Math.min(1, L / LANG), 1, 1 - i * 0.14);
    m.visible = true;
  });
}

/**
 * Eén beeld van de klus. knop = de speler houdt de knop vast, car = de brandweerwagen.
 * Geeft { p, hint, bezig, gedaan } terug; hint 'raak' betekent: je kunt aan het werk.
 */
export function stapKlus(dt, knop, car) {
  if (!cur) return { p: 0, hint: '', bezig: false };
  const stil = !!car && Math.abs(car.v || 0) < 1.2,
    wd = car ? Math.hypot(car.x - cur.x, car.z - cur.z) : 1e9,
    ik = Math.hypot(pl.x - cur.x, pl.z - cur.z);
  let hint = '',
    bezig = false;
  if (cur.soort === 'Kat in de boom') {
    if (!cur.klaar) {
      if ((cur.miauwT -= dt) <= 0) {
        cur.miauwT = 3.5 + Math.random() * 3;
        const d = Math.hypot(pl.x - cur.kx, pl.z - cur.kz);
        if (d < 70) speel('brandweerkat', clamp(1 - d / 80, 0.15, 0.8), { p: 0.9 + Math.random() * 0.25 });
      }
      kat.position.y = cur.ky + Math.max(0, Math.sin(G.time * 2.3) - 0.9) * 0.5;
      kat.rotation.y = Math.atan2(-cur.nz, cur.nx) + Math.sin(G.time * 0.8) * 0.6;
      hint =
        wd < 19 && stil
          ? 'raak'
          : ik < 60
            ? wd < 19
              ? tekst('klus.zetDeWagen')
              : tekst('klus.zetDeWagenDichter')
            : '';
      bezig = knop && hint === 'raak';
      if (bezig) {
        cur.p = Math.min(1, cur.p + dt / 4.5);
        if ((cur.geluidT -= dt) <= 0) {
          cur.geluidT = 0.5;
          speel('brandweerpomp', 0.3, { p: 1.7 });
        }
      } else if (wd > 24 || !stil) cur.p = Math.max(0, cur.p - dt);
      if (cur.p > 0 && car) zetLadder(car, cur.p);
      else for (const m of ladder) m.visible = false;
      if (cur.p >= 1) {
        cur.klaar = true;
        cur.t = 0;
        speel('brandweerkat', 0.7);
      }
    } else if ((cur.t += dt) < 2.6) {
      // langs de ladder naar beneden
      const u = cur.t / 2.6,
        [bx, by, bz] = cur.voet;
      kat.position.set(
        cur.kx + (bx - cur.kx) * u,
        cur.ky + (by - cur.ky) * u + 0.06 + Math.abs(Math.sin(cur.t * 9)) * 0.05,
        cur.kz + (bz - cur.kz) * u
      );
      kat.rotation.set(0, Math.atan2(-(bz - cur.kz), bx - cur.kx), 0);
    } else if (!cur.beneden && car) {
      cur.beneden = true;
      for (const m of ladder) m.visible = false;
      const x = car.x + Math.sin(car.h) * 2.4,
        z = car.z + Math.cos(car.h) * 2.4;
      kat.position.set(x, ground(x, z, car.y + 2).h, z);
      speel('brandweerkat', 0.8, { p: 1.15 });
    }
  } else if (cur.soort === 'Boom over de weg') {
    const over = cur.blok.filter(b => !b.weg);
    let b = null,
      bd = 1e9;
    for (const q of over) {
      const d = Math.hypot(q.x - pl.x, q.z - pl.z);
      if (d < bd) {
        bd = d;
        b = q;
      }
    }
    // te voet zaag je zelf, met de wagen ernaast doet de ploeg het
    const kan = b && (pl.mode === 'walk' ? bd < 4.5 : stil && wd < 15);
    hint = !b
      ? ''
      : kan
        ? 'raak'
        : ik < 60
          ? pl.mode === 'walk'
            ? tekst('klus.loopNaarDe')
            : tekst('klus.zetDeWagenVlak')
          : '';
    bezig = knop && !!kan;
    if (bezig) {
      if (cur.doel !== b) {
        cur.doel = b;
        cur.t = 0;
      }
      cur.t += dt;
      b.m.position.y = b.y + 0.34 + Math.random() * 0.025;
      for (let i = 0; i < 4; i++)
        puff(
          1,
          b.x + R() * 0.5,
          b.y + 0.6,
          b.z + R() * 0.5,
          R() * 3,
          1 + Math.random() * 2.5,
          R() * 3,
          0.05 + Math.random() * 0.06,
          0.5,
          [0.55, 0.38, 0.18],
          0.9
        );
      if ((cur.geluidT -= dt) <= 0) {
        cur.geluidT = 0.52;
        speel('brandweerzaag', 0.55, { p: 0.94 + Math.random() * 0.12 });
      }
      if (cur.t > 2.4) {
        // het stuk gaat naar de berm
        const { tx, tz, w } = cur.weg,
          l = (b.x - cur.x) * -tz + (b.z - cur.z) * tx,
          s = l < 0 ? -1 : 1,
          uit = w + 1.6 + Math.abs(l) * 0.12,
          lang = (cur.blok.indexOf(b) - 1.5) * 0.75;
        const x = cur.x + tx * lang - tz * s * uit,
          z = cur.z + tz * lang + tx * s * uit;
        poles.del(b.paal);
        b.weg = true;
        b.m.position.set(x, ground(x, z, cur.h + 2).h + 0.3, z);
        b.m.rotation.y += 1.35 + R() * 0.5;
        speel('hout', 0.8);
        cur.doel = null;
      }
    } else cur.doel = null;
    cur.p = (4 - cur.blok.filter(q => !q.weg).length + (cur.doel ? Math.min(0.99, cur.t / 2.4) : 0)) / 4;
    cur.klaar = cur.blok.every(q => q.weg);
  } else {
    hint = cur.klaar
      ? ''
      : wd < 16 && stil
        ? 'raak'
        : ik < 60
          ? wd < 16
            ? tekst('klus.zetDeWagen')
            : tekst('klus.zetDeWagenBij')
          : '';
    bezig = knop && hint === 'raak';
    if (bezig) {
      cur.p = Math.min(1, cur.p + dt / 9);
      if ((cur.geluidT -= dt) <= 0) {
        cur.geluidT = 0.5;
        speel('brandweerpomp', 0.6);
        plasMaat(cur.r * (1 - cur.p * 0.93));
      }
      // het water gaat met een boog de berm in
      const { tz, tx, w } = cur.weg,
        s = (car.x - cur.x) * -tz + (car.z - cur.z) * tx < 0 ? -1 : 1,
        ux = -tz * s,
        uz = tx * s;
      for (let i = 0; i < 5; i++)
        puff(
          3,
          car.x + ux * 1.2,
          car.y + 1.3,
          car.z + uz * 1.2,
          ux * (w * 0.7 + 2.5) + R(),
          2.5 + R(),
          uz * (w * 0.7 + 2.5) + R(),
          0.1 + Math.random() * 0.08,
          0.8,
          [0.55, 0.6, 0.62],
          0.7
        );
    }
    if (cur.p >= 1) {
      cur.klaar = true;
      plas.visible = false;
    }
    // wie erdoorheen rijdt, spat
    if (!cur.klaar && pl.mode === 'car' && ik < cur.r * (1 - cur.p * 0.9) && Math.hypot(pl.vx || 0, pl.vz || 0) > 4)
      for (let i = 0; i < 6; i++)
        puff(
          3,
          pl.x + R() * 2.4,
          pl.y + 0.15,
          pl.z + R() * 2.4,
          R() * 5,
          1.5 + Math.random() * 2.5,
          R() * 5,
          0.08 + Math.random() * 0.1,
          0.6,
          [0.6, 0.68, 0.72],
          0.7
        );
  }
  return { p: cur.p, hint, bezig, gedaan: cur.klaar };
}
