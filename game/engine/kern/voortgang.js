// Voortgang en geld van de speler. Blijft in deze browser, per stad.
import { G } from './staat.js'; import { STAD } from './stad.js'; import { ui } from './melding.js';
const KEY = STAD.id || 'nieuwegein', LEEG = () => ({ found: [], art: [], euro: 0, jobs: 0, best: 0, best2: 0, km: 0, fiets: 0, haltes: 0, perfect: 0, trams: 0, eggs: [], gold: [], klus: {} }), sv = LEEG(); try { const o = localStorage.getItem(KEY); Object.assign(sv, JSON.parse(o || localStorage.getItem('nieuwegein-1km') || '{}')); if (!o) sv.art = []; } catch {} export const S = sv; G.stats = sv; let dirty = 0; export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
export const reset = () => { Object.assign(sv, LEEG()); save(); };
/** geld erbij (of eraf) */ export const addMoney = n => { sv.euro += n; dirty = 1; ui.money(sv.euro, n); };
/** af en toe vanzelf bewaren */ export const bewaarTik = dt => { dirty += dt; if (dirty > 8) { dirty = 0; save(); } };
/** tijd als 1:05 */ export const fmt = t => `${t / 60 | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
