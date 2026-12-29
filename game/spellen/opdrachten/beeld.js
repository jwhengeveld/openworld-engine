// Wat je van een opdracht ziet: mensen en dieren op straat, losse spullen (kabouter, kar, taart), en op het scherm een
// briefje, een keuzevraag, een wijzer en het logboek. Alles wordt bij het laden klaargezet en daarna alleen verplaatst.
import * as T from 'three';
import { G, ground } from '../../engine/kern/core.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { outfit, drawHuman, say } from '../../engine/leven/actors.js';
import { kiesFig, figInfo } from '../../engine/leven/mensen.js';
import { drawKit } from '../../engine/leven/life.js';
import { haak } from '../../engine/kern/haken.js';
import { input, on } from '../../engine/kern/input.js';
import { getal } from '../../engine/kern/taal/taal.js';
import { t } from './taal/index.js';

// ---- mensen
const hoogte = (x, z) => ground(x, z).h;
/** iemand om neer te zetten; fig: vaste figuur (kind: fk01/mk01), act: 'zwaai', 'drink', 'boos' */
export function persoon(x, z, o = {}) {
  const f = o.fig && figInfo(o.fig) ? o.fig : kiesFig();
  return {
    ...outfit(),
    fig: f,
    x,
    z,
    y: undefined,
    h: Math.random() * 6.3,
    ph: Math.random() * 9,
    v: 0,
    pose: 2,
    act: o.act || null,
    sp: o.sp || 2.4,
  };
}
export const zet = (p, x, z) => {
  p.x = x;
  p.z = z;
  p.y = undefined;
};
/** draai naar (x, z) */
export const kijk = (p, x, z) => {
  if (p.v < 0.1) p.h = Math.atan2(-(z - p.z), x - p.x);
};
/** een stap in de richting van (x, z); geeft de resterende afstand */
export function loop(p, x, z, dt, sp = p.sp) {
  const dx = x - p.x,
    dz = z - p.z,
    l = Math.hypot(dx, dz);
  if (l < 0.15) {
    p.v = 0;
    p.pose = 2;
    return l;
  }
  const s = Math.min(l / Math.max(dt, 1e-3), sp);
  p.x += (dx / l) * s * dt;
  p.z += (dz / l) * s * dt;
  p.y = undefined;
  p.v = s;
  p.ph += s * dt * 2.2;
  p.pose = 0;
  p.h = Math.atan2(-dz, dx);
  return l;
}
/** een spoor van waar je liep: wie volgt, loopt dat na en blijft zo nooit achter een muur hangen */
export class Spoor {
  constructor(x, z) {
    this.L = [{ x, z }];
  }
  stap(x, z) {
    const e = this.L.at(-1);
    if (Math.hypot(x - e.x, z - e.z) > 0.6) {
      this.L.push({ x, z });
      if (this.L.length > 900) this.L.shift();
    }
  }
  /** het punt `a` meter terug vanaf het eind */
  terug(a) {
    for (let i = this.L.length - 1; i > 0; i--) {
      const q = this.L[i],
        p = this.L[i - 1],
        l = Math.hypot(q.x - p.x, q.z - p.z);
      if (a <= l) return { x: q.x + ((p.x - q.x) * a) / l, z: q.z + ((p.z - q.z) * a) / l };
      a -= l;
    }
    return this.L[0];
  }
}

// ---- losse spullen: een paar van elk, allemaal met het materiaal dat er al is
const SPUL = {
  uitroep: [
    2,
    b => {
      b.col([0.95, 0.55, 0.05]).mat(0.5, 0, 0.5);
      b.at(0, 0.3, 0).cyl(0.12, 0.06, 0.42, 8);
      b.at(0, -0.04, 0).sph(0.09, 8, 6);
    },
  ],
  kabouter: [
    10,
    b => {
      b.col([0.05, 0.12, 0.5]).mat(0.7);
      b.at(0, 0.16, 0).cyl(0.1, 0.17, 0.32, 10);
      b.col([0.75, 0.45, 0.3]).at(0, 0.4, 0).sph(0.11, 10, 8);
      b.col([0.9, 0.9, 0.88])
        .at(0.06, 0.33, 0, 0, 0, Math.PI)
        .add(new T.ConeGeometry(0.1, 0.2, 8));
      b.col([0.65, 0.04, 0.03])
        .at(0, 0.6, 0)
        .add(new T.ConeGeometry(0.12, 0.34, 10));
    },
  ],
  kar: [
    3,
    b => {
      b.col([0.55, 0.57, 0.6]).mat(0.3, 0.8);
      for (const z of [-0.27, 0.27]) {
        b.bar(-0.42, 0.98, z, 0.45, 0.9, z, 0.018)
          .bar(0.45, 0.9, z, 0.36, 0.5, z, 0.015)
          .bar(0.36, 0.5, z, -0.3, 0.46, z, 0.015)
          .bar(-0.3, 0.46, z, -0.42, 0.98, z, 0.015)
          .bar(-0.3, 0.46, z, -0.34, 0.12, z, 0.015)
          .bar(0.36, 0.5, z, 0.36, 0.12, z, 0.015);
        for (let k = 1; k < 4; k++) b.bar(-0.3 + k * 0.19, 0.48, z, -0.3 + k * 0.2, 0.92, z, 0.008);
      }
      b.bar(-0.42, 0.98, -0.27, -0.42, 0.98, 0.27, 0.026)
        .bar(0.45, 0.9, -0.27, 0.45, 0.9, 0.27)
        .bar(0.36, 0.5, -0.27, 0.36, 0.5, 0.27);
      b.col([0.6, 0.05, 0.04]).mat(0.6, 0).at(-0.45, 0.99, 0).box(0.06, 0.05, 0.46);
      b.col([0.03, 0.03, 0.03]).mat(0.9, 0);
      for (const x of [-0.34, 0.36])
        for (const z of [-0.27, 0.27]) b.at(x, 0.07, z, Math.PI / 2).cyl(0.07, 0.07, 0.04, 10);
    },
  ],
  doos: [
    12,
    b => {
      b.col([0.36, 0.23, 0.11]).mat(0.95);
      b.at(0, 0.2, 0).box(0.5, 0.4, 0.42);
      b.col([0.55, 0.42, 0.22]).at(0, 0.41, 0).box(0.52, 0.02, 0.08);
    },
  ],
  taart: [
    2,
    b => {
      b.col([0.75, 0.75, 0.72]).mat(0.5);
      b.at(0, 0.03, 0).cyl(0.3, 0.3, 0.03, 20);
      b.col([0.85, 0.62, 0.5]).at(0, 0.14, 0).cyl(0.24, 0.24, 0.2, 20);
      b.col([0.93, 0.9, 0.85]).at(0, 0.26, 0).cyl(0.25, 0.25, 0.05, 20);
      b.col([0.6, 0.03, 0.04]);
      for (let a = 0; a < 6; a++) b.at(Math.cos(a * 1.05) * 0.16, 0.31, Math.sin(a * 1.05) * 0.16).sph(0.045, 8, 6);
      b.col([0.1, 0.35, 0.75]).at(0, 0.38, 0).cyl(0.012, 0.012, 0.17, 6);
      b.col([1, 0.65, 0.1]).mat(0.5, 0, 2).at(0, 0.5, 0).sph(0.025, 6, 5);
    },
  ],
  tafel: [
    1,
    b => {
      b.col([0.3, 0.19, 0.09]).mat(0.8);
      b.at(0, 0.72, 0).box(1.2, 0.06, 0.8);
      for (const x of [-0.52, 0.52]) for (const z of [-0.32, 0.32]) b.at(x, 0.36, z).box(0.07, 0.72, 0.07);
    },
  ],
  krant: [
    3,
    b => {
      b.col([0.8, 0.8, 0.76]).mat(0.9);
      b.at(0, 0, 0).box(0.34, 0.06, 0.24);
      b.col([0.15, 0.15, 0.15]).at(0, 0.035, 0).box(0.28, 0.004, 0.03);
    },
  ],
  kraam: [
    4,
    b => {
      b.col([0.34, 0.22, 0.11]).mat(0.85);
      b.at(0, 0.82, 0).box(2.2, 0.08, 1);
      b.at(0, 0.42, 0.46).box(2.2, 0.74, 0.05);
      for (const x of [-1.05, 1.05]) for (const z of [-0.46, 0.46]) b.at(x, 1.15, z).box(0.07, 2.3, 0.07);
      b.col([0.85, 0.84, 0.8]).at(0, 2.34, 0).box(2.45, 0.08, 1.25);
    },
  ],
  kaas: [
    6,
    b => {
      b.col([0.85, 0.55, 0.06]).mat(0.6);
      b.at(0, 0.1, 0).cyl(0.24, 0.24, 0.18, 18);
      b.col([0.6, 0.06, 0.04]).at(0, 0.1, 0).cyl(0.245, 0.245, 0.08, 18, true);
    },
  ],
  bloemen: [
    6,
    b => {
      b.col([0.25, 0.3, 0.32]).mat(0.5, 0.5);
      b.at(0, 0.14, 0).cyl(0.14, 0.1, 0.28, 12);
      for (let a = 0; a < 7; a++) {
        const c = [
          [0.75, 0.05, 0.08],
          [0.95, 0.7, 0.05],
          [0.85, 0.2, 0.5],
        ][a % 3];
        b.col([0.04, 0.25, 0.05])
          .mat(0.9)
          .bar(0, 0.26, 0, Math.cos(a) * 0.15, 0.5, Math.sin(a) * 0.15, 0.008);
        b.col(c)
          .at(Math.cos(a) * 0.15, 0.53, Math.sin(a) * 0.15)
          .sph(0.06, 8, 6);
      }
    },
  ],
  vis: [
    6,
    b => {
      b.col([0.1, 0.28, 0.45]).mat(0.6);
      b.at(0, 0.1, 0).box(0.56, 0.18, 0.36);
      b.col([0.55, 0.62, 0.66]).mat(0.25, 0.7);
      for (const z of [-0.09, 0.08]) {
        b.at(-0.02, 0.23, z, 0, 0, Math.PI / 2).cyl(0.045, 0.02, 0.34, 8);
        b.at(0.2, 0.23, z, 0, 0, -Math.PI / 2).add(new T.ConeGeometry(0.06, 0.09, 3));
      }
    },
  ],
  wafels: [
    6,
    b => {
      b.col([0.6, 0.34, 0.08]).mat(0.8);
      for (let k = 0; k < 5; k++) b.at(0, 0.03 + k * 0.05, 0).cyl(0.2, 0.2, 0.035, 16);
      b.col([0.7, 0.04, 0.03]).at(0, 0.29, 0).box(0.42, 0.015, 0.07);
    },
  ],
  ijskar: [
    1,
    b => {
      b.col([0.85, 0.86, 0.82]).mat(0.5);
      b.at(0, 0.7, 0).box(1.3, 0.7, 0.8);
      b.col([0.1, 0.4, 0.45]).at(0, 0.38, 0).box(1.34, 0.12, 0.84);
      b.col([0.03, 0.03, 0.03]).mat(0.9);
      for (const z of [-0.44, 0.44]) b.at(-0.35, 0.28, z, Math.PI / 2).cyl(0.28, 0.28, 0.07, 16);
      b.col([0.4, 0.4, 0.42]).mat(0.4, 0.7).bar(0.55, 1.05, 0, 0.55, 2.05, 0, 0.025);
      b.col([0.7, 0.12, 0.1])
        .mat(0.7)
        .at(0.55, 2.1, 0)
        .add(new T.ConeGeometry(0.9, 0.36, 12));
    },
  ],
  ijsje: [
    3,
    b => {
      b.col([0.55, 0.32, 0.1]).mat(0.8);
      b.at(0, 0, 0, Math.PI).add(new T.ConeGeometry(0.06, 0.18, 10));
      b.col([0.9, 0.5, 0.55]).mat(0.6).at(0, 0.12, 0).sph(0.075, 10, 8);
    },
  ],
};
const POOL = {};
export function bouwSpul(scene) {
  if (POOL.kar) return;
  for (const [n, [k, f]] of Object.entries(SPUL)) {
    const b = new GB();
    f(b);
    const g = b.build();
    POOL[n] = {
      n: 0,
      L: Array.from({ length: k }, () => {
        const m = new T.Mesh(g, propMat());
        m.visible = false;
        m.castShadow = true;
        scene.add(m);
        return m;
      }),
    };
  }
}

// wat er dit beeld te zien is: de spellen vullen dit in via `toon`, de tekenhaak van de engine zet het neer
const tekenaars = [];
export const toon = f => tekenaars.push(f);
export const pen = {
  mens(p) {
    if (p.y === undefined) p.y = hoogte(p.x, p.z);
    drawHuman(p, p.x, p.y, p.z, p.h, p.v ? p.ph : p.ph + G.time * 1.5, p.pose, p.v);
  },
  /** een hond (of met s .55 een kat) op (d.x, d.z); d.c is de vachtkleur */
  dier(d) {
    if (d.y === undefined) d.y = hoogte(d.x, d.z);
    const a = d.h || 0,
      c = Math.cos(a),
      q = -Math.sin(a);
    d.k ||= { s: 1, dog: { s: d.s || 1, c: d.c || [0.3, 0.18, 0.08], p: 0 } };
    d.k.v = d.v || 0;
    d.k.ph = d.v ? (d.ph = (d.ph || 0) + 0.12) : 0;
    drawKit(d.k, d.x - c * 0.75 + q * 0.55, d.y, d.z - q * 0.75 - c * 0.55, a, 0, d.v || 0);
  },
  vogel(bird, d, s = 1.25) {
    const y = hoogte(d.x, d.z);
    d.ph = (d.ph || 0) + (d.v ? 0.25 : 0.015);
    bird('eend', d.x, y + 0.02, d.z, d.h || 0, d.ph, s);
  },
  ding(n, x, z, h = 0, op = 0, s = 1) {
    const P = POOL[n];
    if (!P || P.n >= P.L.length) return;
    const m = P.L[P.n++];
    m.visible = true;
    m.position.set(x, hoogte(x, z) + op, z);
    m.rotation.y = h;
    m.scale.setScalar(s);
  },
};
haak('teken', ({ bird }) => {
  for (const n in POOL) POOL[n].n = 0;
  if (G.gameMode === 'vrij') for (const f of tekenaars) f(pen, bird);
  for (const n in POOL) {
    const P = POOL[n];
    for (let i = P.n; i < P.L.length; i++) P.L[i].visible = false;
  }
});
export const zeg = (p, t, s) => {
  if (p.y === undefined) p.y = hoogte(p.x, p.z);
  say(p, t, s);
};

// ---- op het scherm
const el = (tag, id, html = '') => {
  const e = document.createElement(tag);
  if (id) e.id = id;
  e.innerHTML = html;
  return e;
};
const hud = () => document.getElementById('hud') || document.body;
const tekst = (e, t) => {
  e.textContent = t;
};
let brief, briefT, vraagEl, wijzer, boek;
/** een briefje onder in beeld: wie het zegt, wat hij zegt en wat het oplevert; tikken haalt het weg */
export function briefje(wie, zin, onder = '') {
  if (!brief) {
    brief = el('button', 'opd-brief', '<small></small><p></p><b></b>');
    brief.type = 'button';
    brief.onclick = () => {
      brief.hidden = true;
    };
    hud().append(brief);
  }
  const [a, b, c] = brief.children;
  tekst(a, wie);
  tekst(b, zin);
  tekst(c, onder);
  c.hidden = !onder;
  brief.hidden = false;
  clearTimeout(briefT);
  briefT = setTimeout(
    () => {
      brief.hidden = true;
    },
    Math.min(14000, 4000 + (zin.length + onder.length) * 55)
  );
}
export const briefWeg = () => {
  if (brief) brief.hidden = true;
};
/** een vraag met een paar antwoorden: klikken, tikken of 7, 8, 9 */
let antwoorden = null;
export function vraag(wie, zin, opties, klaar) {
  if (!vraagEl) {
    vraagEl = el('div', 'opd-vraag', '<small></small><p></p><div></div>');
    hud().append(vraagEl);
    ['Digit7', 'Digit8', 'Digit9'].forEach((k, i) => on(k, () => antwoorden?.(i)));
  }
  const [a, b, c] = vraagEl.children;
  tekst(a, wie);
  tekst(b, zin);
  antwoorden = i => {
    if (i >= opties.length || vraagEl.hidden) return;
    vraagWeg();
    klaar(i);
  };
  c.replaceChildren(
    ...opties.map((t, i) => {
      const k = el('button', '', `<kbd>${i + 7}</kbd>`);
      k.type = 'button';
      k.append(t);
      k.onclick = () => antwoorden?.(i);
      return k;
    })
  );
  vraagEl.hidden = false;
  briefWeg();
  document.exitPointerLock?.();
  input.keep = true;
}
export const vraagWeg = () => {
  if (vraagEl) vraagEl.hidden = true;
  antwoorden = null;
};
/** een pijl bovenin naar het doel, ten opzichte van waar de camera kijkt */
const F = new T.Vector3();
export function wijs(doel, pl) {
  if (!wijzer) {
    wijzer = el('div', 'opd-wijzer', '<i></i><span></span>');
    hud().append(wijzer);
  }
  const d = doel && Math.hypot(doel.x - pl.x, doel.z - pl.z);
  if (!doel || d < 6 || !G.R?.cam) {
    wijzer.hidden = true;
    return;
  }
  G.R.cam.getWorldDirection(F);
  let fx = F.x,
    fz = F.z;
  if (Math.hypot(fx, fz) < 0.25) {
    fx = Math.cos(pl.h);
    fz = -Math.sin(pl.h);
  }
  const a = Math.atan2(fx * (doel.z - pl.z) - fz * (doel.x - pl.x), fx * (doel.x - pl.x) + fz * (doel.z - pl.z));
  wijzer.hidden = false;
  wijzer.firstChild.style.transform = `rotate(${a.toFixed(3)}rad)`;
  wijzer.lastChild.textContent = d < 950 ? `${Math.round(d)} m` : `${getal(d / 1000, 1)} km`;
}
/** een witte flits: de foto is genomen */
export function flits() {
  const f = el('div', 'opd-flits');
  hud().append(f);
  setTimeout(() => f.remove(), 450);
}
/** het logboek: wat je deed, nieuwste bovenaan */
export function logboek(regels, kop) {
  if (!boek) {
    boek = el('div', 'opd-boek', '<h3></h3><ul></ul><button type="button"></button>');
    boek.lastChild.onclick = () => {
      boek.hidden = true;
    };
    hud().append(boek);
  }
  tekst(boek.firstChild, kop);
  tekst(boek.lastChild, t('logboek.sluiten'));
  boek.children[1].replaceChildren(
    ...(regels.length ? regels : [[t('logboek.leeg'), '']]).map(([a, b]) => {
      const li = el('li', '', '<span></span><b></b>');
      tekst(li.firstChild, a);
      tekst(li.lastChild, b);
      return li;
    })
  );
  boek.hidden = false;
  document.exitPointerLock?.();
}
export function schermWeg() {
  briefWeg();
  vraagWeg();
  if (wijzer) wijzer.hidden = true;
  if (boek) boek.hidden = true;
}
