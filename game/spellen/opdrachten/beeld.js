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

// ---- mensen
const hoogte = (x, z) => ground(x, z).h;
/** iemand om neer te zetten; fig: vaste figuur (kind: fk01/mk01), act: 'zwaai', 'drink', 'boos' */
export function persoon(x, z, o = {}) { const f = o.fig && figInfo(o.fig) ? o.fig : kiesFig(); return { ...outfit(), fig: f, x, z, y: undefined, h: Math.random() * 6.3, ph: Math.random() * 9, v: 0, pose: 2, act: o.act || null, sp: o.sp || 2.4 }; }
export const zet = (p, x, z) => { p.x = x; p.z = z; p.y = undefined; };
/** draai naar (x, z) */
export const kijk = (p, x, z) => { if (p.v < .1) p.h = Math.atan2(-(z - p.z), x - p.x); };
/** een stap in de richting van (x, z); geeft de resterende afstand */
export function loop(p, x, z, dt, sp = p.sp) {
  const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz);
  if (l < .15) { p.v = 0; p.pose = 2; return l; }
  const s = Math.min(l / Math.max(dt, 1e-3), sp); p.x += dx / l * s * dt; p.z += dz / l * s * dt; p.y = undefined; p.v = s; p.ph += s * dt * 2.2; p.pose = 0; p.h = Math.atan2(-dz, dx); return l;
}
/** een spoor van waar je liep: wie volgt, loopt dat na en blijft zo nooit achter een muur hangen */
export class Spoor {
  constructor(x, z) { this.L = [{ x, z }]; }
  stap(x, z) { const e = this.L.at(-1); if (Math.hypot(x - e.x, z - e.z) > .6) { this.L.push({ x, z }); if (this.L.length > 900) this.L.shift(); } }
  /** het punt `a` meter terug vanaf het eind */
  terug(a) { for (let i = this.L.length - 1; i > 0; i--) { const q = this.L[i], p = this.L[i - 1], l = Math.hypot(q.x - p.x, q.z - p.z); if (a <= l) return { x: q.x + (p.x - q.x) * a / l, z: q.z + (p.z - q.z) * a / l }; a -= l; } return this.L[0]; }
}

// ---- losse spullen: een paar van elk, allemaal met het materiaal dat er al is
const SPUL = {
  uitroep: [2, b => { b.col([.95, .55, .05]).mat(.5, 0, .5); b.at(0, .3, 0).cyl(.12, .06, .42, 8); b.at(0, -.04, 0).sph(.09, 8, 6); }],
  kabouter: [10, b => { b.col([.05, .12, .5]).mat(.7); b.at(0, .16, 0).cyl(.1, .17, .32, 10); b.col([.75, .45, .3]).at(0, .4, 0).sph(.11, 10, 8); b.col([.9, .9, .88]).at(.06, .33, 0, 0, 0, Math.PI).add(new T.ConeGeometry(.1, .2, 8)); b.col([.65, .04, .03]).at(0, .6, 0).add(new T.ConeGeometry(.12, .34, 10)); }],
  kar: [3, b => { b.col([.55, .57, .6]).mat(.3, .8); for (const z of [-.27, .27]) { b.bar(-.42, .98, z, .45, .9, z, .018).bar(.45, .9, z, .36, .5, z, .015).bar(.36, .5, z, -.3, .46, z, .015).bar(-.3, .46, z, -.42, .98, z, .015).bar(-.3, .46, z, -.34, .12, z, .015).bar(.36, .5, z, .36, .12, z, .015); for (let k = 1; k < 4; k++) b.bar(-.3 + k * .19, .48, z, -.3 + k * .2, .92, z, .008); } b.bar(-.42, .98, -.27, -.42, .98, .27, .026).bar(.45, .9, -.27, .45, .9, .27).bar(.36, .5, -.27, .36, .5, .27); b.col([.6, .05, .04]).mat(.6, 0).at(-.45, .99, 0).box(.06, .05, .46); b.col([.03, .03, .03]).mat(.9, 0); for (const x of [-.34, .36]) for (const z of [-.27, .27]) b.at(x, .07, z, Math.PI / 2).cyl(.07, .07, .04, 10); }],
  doos: [12, b => { b.col([.36, .23, .11]).mat(.95); b.at(0, .2, 0).box(.5, .4, .42); b.col([.55, .42, .22]).at(0, .41, 0).box(.52, .02, .08); }],
  taart: [2, b => { b.col([.75, .75, .72]).mat(.5); b.at(0, .03, 0).cyl(.3, .3, .03, 20); b.col([.85, .62, .5]).at(0, .14, 0).cyl(.24, .24, .2, 20); b.col([.93, .9, .85]).at(0, .26, 0).cyl(.25, .25, .05, 20); b.col([.6, .03, .04]); for (let a = 0; a < 6; a++) b.at(Math.cos(a * 1.05) * .16, .31, Math.sin(a * 1.05) * .16).sph(.045, 8, 6); b.col([.1, .35, .75]).at(0, .38, 0).cyl(.012, .012, .17, 6); b.col([1, .65, .1]).mat(.5, 0, 2).at(0, .5, 0).sph(.025, 6, 5); }],
  tafel: [1, b => { b.col([.3, .19, .09]).mat(.8); b.at(0, .72, 0).box(1.2, .06, .8); for (const x of [-.52, .52]) for (const z of [-.32, .32]) b.at(x, .36, z).box(.07, .72, .07); }],
  krant: [3, b => { b.col([.8, .8, .76]).mat(.9); b.at(0, 0, 0).box(.34, .06, .24); b.col([.15, .15, .15]).at(0, .035, 0).box(.28, .004, .03); }],
  kraam: [4, b => { b.col([.34, .22, .11]).mat(.85); b.at(0, .82, 0).box(2.2, .08, 1); b.at(0, .42, .46).box(2.2, .74, .05); for (const x of [-1.05, 1.05]) for (const z of [-.46, .46]) b.at(x, 1.15, z).box(.07, 2.3, .07); b.col([.85, .84, .8]).at(0, 2.34, 0).box(2.45, .08, 1.25); }],
  kaas: [6, b => { b.col([.85, .55, .06]).mat(.6); b.at(0, .1, 0).cyl(.24, .24, .18, 18); b.col([.6, .06, .04]).at(0, .1, 0).cyl(.245, .245, .08, 18, true); }],
  bloemen: [6, b => { b.col([.25, .3, .32]).mat(.5, .5); b.at(0, .14, 0).cyl(.14, .1, .28, 12); for (let a = 0; a < 7; a++) { const c = [[.75, .05, .08], [.95, .7, .05], [.85, .2, .5]][a % 3]; b.col([.04, .25, .05]).mat(.9).bar(0, .26, 0, Math.cos(a) * .15, .5, Math.sin(a) * .15, .008); b.col(c).at(Math.cos(a) * .15, .53, Math.sin(a) * .15).sph(.06, 8, 6); } }],
  vis: [6, b => { b.col([.1, .28, .45]).mat(.6); b.at(0, .1, 0).box(.56, .18, .36); b.col([.55, .62, .66]).mat(.25, .7); for (const z of [-.09, .08]) { b.at(-.02, .23, z, 0, 0, Math.PI / 2).cyl(.045, .02, .34, 8); b.at(.2, .23, z, 0, 0, -Math.PI / 2).add(new T.ConeGeometry(.06, .09, 3)); } }],
  wafels: [6, b => { b.col([.6, .34, .08]).mat(.8); for (let k = 0; k < 5; k++) b.at(0, .03 + k * .05, 0).cyl(.2, .2, .035, 16); b.col([.7, .04, .03]).at(0, .29, 0).box(.42, .015, .07); }],
  ijskar: [1, b => { b.col([.85, .86, .82]).mat(.5); b.at(0, .7, 0).box(1.3, .7, .8); b.col([.1, .4, .45]).at(0, .38, 0).box(1.34, .12, .84); b.col([.03, .03, .03]).mat(.9); for (const z of [-.44, .44]) b.at(-.35, .28, z, Math.PI / 2).cyl(.28, .28, .07, 16); b.col([.4, .4, .42]).mat(.4, .7).bar(.55, 1.05, 0, .55, 2.05, 0, .025); b.col([.7, .12, .1]).mat(.7).at(.55, 2.1, 0).add(new T.ConeGeometry(.9, .36, 12)); }],
  ijsje: [3, b => { b.col([.55, .32, .1]).mat(.8); b.at(0, 0, 0, Math.PI).add(new T.ConeGeometry(.06, .18, 10)); b.col([.9, .5, .55]).mat(.6).at(0, .12, 0).sph(.075, 10, 8); }],
};
const POOL = {};
export function bouwSpul(scene) {
  if (POOL.kar) return;
  for (const [n, [k, f]] of Object.entries(SPUL)) { const b = new GB(); f(b); const g = b.build(); POOL[n] = { n: 0, L: Array.from({ length: k }, () => { const m = new T.Mesh(g, propMat()); m.visible = false; m.castShadow = true; scene.add(m); return m; }) }; }
}

// wat er dit beeld te zien is: de spellen vullen dit in via `toon`, de tekenhaak van de engine zet het neer
const tekenaars = [];
export const toon = f => tekenaars.push(f);
export const pen = {
  mens(p) { if (p.y === undefined) p.y = hoogte(p.x, p.z); drawHuman(p, p.x, p.y, p.z, p.h, p.v ? p.ph : p.ph + G.time * 1.5, p.pose, p.v); },
  /** een hond (of met s .55 een kat) op (d.x, d.z); d.c is de vachtkleur */
  dier(d) { if (d.y === undefined) d.y = hoogte(d.x, d.z); const a = d.h || 0, c = Math.cos(a), q = -Math.sin(a); d.k ||= { s: 1, dog: { s: d.s || 1, c: d.c || [.3, .18, .08], p: 0 } }; d.k.v = d.v || 0; d.k.ph = d.v ? d.ph = (d.ph || 0) + .12 : 0; drawKit(d.k, d.x - c * .75 + q * .55, d.y, d.z - q * .75 - c * .55, a, 0, d.v || 0); },
  vogel(bird, d, s = 1.25) { const y = hoogte(d.x, d.z); d.ph = (d.ph || 0) + (d.v ? .25 : .015); bird('eend', d.x, y + .02, d.z, d.h || 0, d.ph, s); },
  ding(n, x, z, h = 0, op = 0, s = 1) { const P = POOL[n]; if (!P || P.n >= P.L.length) return; const m = P.L[P.n++]; m.visible = true; m.position.set(x, hoogte(x, z) + op, z); m.rotation.y = h; m.scale.setScalar(s); },
};
haak('teken', ({ bird }) => {
  for (const n in POOL) POOL[n].n = 0;
  if (G.gameMode === 'vrij') for (const f of tekenaars) f(pen, bird);
  for (const n in POOL) { const P = POOL[n]; for (let i = P.n; i < P.L.length; i++) P.L[i].visible = false; }
});
export const zeg = (p, t, s) => { if (p.y === undefined) p.y = hoogte(p.x, p.z); say(p, t, s); };

// ---- op het scherm
const el = (tag, id, html = '') => { const e = document.createElement(tag); if (id) e.id = id; e.innerHTML = html; return e; };
const hud = () => document.getElementById('hud') || document.body;
const tekst = (e, t) => { e.textContent = t; };
let brief, briefT, vraagEl, wijzer, boek;
/** een briefje onder in beeld: wie het zegt, wat hij zegt en wat het oplevert; tikken haalt het weg */
export function briefje(wie, zin, onder = '') {
  if (!brief) { brief = el('button', 'opd-brief', '<small></small><p></p><b></b>'); brief.type = 'button'; brief.onclick = () => { brief.hidden = true; }; hud().append(brief); }
  const [a, b, c] = brief.children; tekst(a, wie); tekst(b, zin); tekst(c, onder); c.hidden = !onder; brief.hidden = false;
  clearTimeout(briefT); briefT = setTimeout(() => { brief.hidden = true; }, Math.min(14000, 4000 + (zin.length + onder.length) * 55));
}
export const briefWeg = () => { if (brief) brief.hidden = true; };
/** een vraag met een paar antwoorden: klikken, tikken of 7, 8, 9 */
let antwoorden = null;
export function vraag(wie, zin, opties, klaar) {
  if (!vraagEl) { vraagEl = el('div', 'opd-vraag', '<small></small><p></p><div></div>'); hud().append(vraagEl); ['Digit7', 'Digit8', 'Digit9'].forEach((k, i) => on(k, () => antwoorden?.(i))); }
  const [a, b, c] = vraagEl.children; tekst(a, wie); tekst(b, zin);
  antwoorden = i => { if (i >= opties.length || vraagEl.hidden) return; vraagWeg(); klaar(i); };
  c.replaceChildren(...opties.map((t, i) => { const k = el('button', '', `<kbd>${i + 7}</kbd>`); k.type = 'button'; k.append(t); k.onclick = () => antwoorden?.(i); return k; }));
  vraagEl.hidden = false; briefWeg(); document.exitPointerLock?.(); input.keep = true;
}
export const vraagWeg = () => { if (vraagEl) vraagEl.hidden = true; antwoorden = null; };
/** een pijl bovenin naar het doel, ten opzichte van waar de camera kijkt */
const F = new T.Vector3();
export function wijs(doel, pl) {
  if (!wijzer) { wijzer = el('div', 'opd-wijzer', '<i></i><span></span>'); hud().append(wijzer); }
  const d = doel && Math.hypot(doel.x - pl.x, doel.z - pl.z);
  if (!doel || d < 6 || !G.R?.cam) { wijzer.hidden = true; return; }
  G.R.cam.getWorldDirection(F); let fx = F.x, fz = F.z; if (Math.hypot(fx, fz) < .25) { fx = Math.cos(pl.h); fz = -Math.sin(pl.h); }
  const a = Math.atan2(fx * (doel.z - pl.z) - fz * (doel.x - pl.x), fx * (doel.x - pl.x) + fz * (doel.z - pl.z));
  wijzer.hidden = false; wijzer.firstChild.style.transform = `rotate(${a.toFixed(3)}rad)`; wijzer.lastChild.textContent = d < 950 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`;
}
/** een witte flits: de foto is genomen */
export function flits() { const f = el('div', 'opd-flits'); hud().append(f); setTimeout(() => f.remove(), 450); }
/** het logboek: wat je deed, nieuwste bovenaan */
export function logboek(regels, kop) {
  if (!boek) { boek = el('div', 'opd-boek', '<h3></h3><ul></ul><button type="button">Sluiten</button>'); boek.lastChild.onclick = () => { boek.hidden = true; }; hud().append(boek); }
  tekst(boek.firstChild, kop);
  boek.children[1].replaceChildren(...(regels.length ? regels : [['Nog niets. Iemand met een uitroepteken boven zijn hoofd helpt je op weg.', '']]).map(([a, b]) => { const li = el('li', '', '<span></span><b></b>'); tekst(li.firstChild, a); tekst(li.lastChild, b); return li; }));
  boek.hidden = false; document.exitPointerLock?.();
}
export function schermWeg() { briefWeg(); vraagWeg(); if (wijzer) wijzer.hidden = true; if (boek) boek.hidden = true; }
