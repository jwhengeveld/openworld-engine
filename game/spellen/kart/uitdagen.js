// Een vriend uitdagen op de kartbaan: je eigen rit opnemen en bewaren, zijn spookkart in de race, het verschil in beeld en de uitslag.
import { G } from '../../engine/kern/core.js';
import { STAD_ID, sleutel } from '../../engine/kern/stad.js';
import { ui } from '../../engine/kern/melding.js';
import { opTijd, tijdBij, volgAfstand } from '../race/uitdaagcode.js';
import {
  NIET,
  tijdTekst,
  leesLink,
  geladen,
  opScherm,
  maakNaambord,
  maakStand,
  uitkomst,
  uitkomstRegel,
  uitdaagKnop,
  deelScherm,
} from '../race/duel.js';
import { BANEN, baan, lijn, hoogteOp } from './kartbaan.js';
import { KLASSEN } from './kartrijden.js';
import { maakSchim } from './kartmodel.js';

let schim = null, // de kart van de ander: { g, mat }
  naambord = null,
  uitdaging = null, // wat er uit de link kwam
  melding = '',
  gekozen = false, // baan en snelheid van de uitdaging zijn al voorgezet
  keus = null, // wat er nu op het startscherm staat
  opname = null, // de rit die nu gereden wordt: { samples, volgende }
  rijdt = null, // de uitdaging in de race die nu loopt
  stand = null,
  klaar = null; // na de finish: { rit, uit }

const ritSleutel = (b, k) => sleutel(`kart-rit-${b}-${k}`);
const leesRit = (b, k) => {
  try {
    const r = JSON.parse(localStorage.getItem(ritSleutel(b, k)));
    return r?.samples?.length > 2 ? r : null;
  } catch {
    return null;
  }
};
export const heeftRit = () => BANEN.some(b => KLASSEN.some(k => leesRit(b.id, k.id)));
const lengte = b => Math.round(lijn(b).L * b.ronden);

/** bij het bouwen van de karts: spookkart en naambordje staan meteen klaar (geen nieuwe materialen onderweg) */
export function bouwKartDuel(scene) {
  if (!schim) {
    schim = maakSchim();
    naambord = maakNaambord();
    scene.add(schim.g, naambord.bord);
  }
  leesAdres();
}
async function leesAdres() {
  const link = await leesLink();
  if (link?.soort !== 'kart') return;
  const u = link.u;
  await geladen();
  const b = u && u.stad === STAD_ID && KLASSEN.some(k => k.id === u.auto) && BANEN.find(q => q.id === u.baan);
  if (!b) melding = NIET();
  else if (Math.abs(u.len - lengte(b)) > Math.max(60, lengte(b) * 0.05))
    melding = 'De baan is sinds deze uitdaging veranderd, dus die gaat niet door';
  else {
    uitdaging = u;
    melding = `${u.naam} daagt je uit: ${tijdTekst(u.tijd)} op ${b.naam}`;
  }
  if (!G.speelt?.()) G.kiesSpel('kart');
}

/** het startscherm van het karten tekent (opnieuw) */
export function opKartStart(w) {
  keus = w;
  if (!melding) return;
  opScherm(melding, uitdaging, () => {
    if (!uitdaging || gekozen) return [];
    gekozen = true;
    return [
      ['baan', uitdaging.baan],
      ['vorm', 'race'],
      ['klas', uitdaging.auto],
      ['spelers', 1],
    ];
  });
}

export function stopKartDuel() {
  rijdt = opname = klaar = null;
  if (schim) schim.g.visible = naambord.bord.visible = false;
  if (stand) stand.p.hidden = true;
}

/** bij de start: alleen met een speler wordt er opgenomen; een uitdaging rijdt mee op zijn baan en snelheid */
export function startKartDuel(st) {
  stopKartDuel();
  if (st.spelers !== 1) return;
  opname = { samples: [], volgende: 0 };
  const u = uitdaging;
  if (!u || st.beker || u.baan !== st.baan || u.auto !== st.klas) return;
  const l = { n: baan.N, len: baan.L, rond: true, x: baan.P.map(p => p.x), z: baan.P.map(p => p.z) },
    d = (rijdt = { u, l, ik: null, t: 0, verschil: null, h: baan.P[0].h });
  if (u.rit) {
    // per punt van zijn rit: waar op de baan, en hoeveel meter hij dan gereden heeft
    d.I = [];
    d.M = [];
    let s = null;
    u.rit.P.forEach(([x, z], k) => {
      s = volgAfstand(l, s, x, z);
      d.I.push(s.i);
      d.M.push(Math.max(k ? d.M[k - 1] : -1e9, s.m));
    });
    naambord.zet(u.naam);
  }
  stand ||= maakStand(document.body, 'kart-duel');
  stand.p.hidden = false;
  stand.toon(u.rit ? 0 : null, u.naam, `${u.naam}: ${tijdTekst(u.tijd)}`);
}

const punt = (t, k) => [+t.toFixed(2), +k.x.toFixed(2), +k.y.toFixed(1), +k.z.toFixed(2), +k.h.toFixed(2)];

/** elk beeld tijdens aftellen en race */
export function stapKartDuel(st, dt) {
  const k = st.karts[0];
  if (!k) return;
  const gaat = st.fase !== 'aftellen',
    t = gaat ? st.tijd : 0;
  if (opname && gaat && !k.klaar && t >= opname.volgende && opname.samples.length < 4000) {
    opname.volgende = t + 0.15;
    opname.samples.push(punt(t, k));
  }
  if (!rijdt) return;
  if (st.fase === 'klaar') return void (schim.g.visible = naambord.bord.visible = false);
  const d = rijdt,
    u = d.u;
  if (!u.rit) {
    // zonder rit: per ronde, met zijn rondetijden
    const n = k.rondes.length - 1;
    if (n >= 0 && u.tussen[n] !== undefined) stand.toon((d.verschil = k.rondeT - u.tussen[n]), u.naam);
    return;
  }
  d.ik = volgAfstand(d.l, d.ik, k.x, k.z);
  const p = opTijd(u.rit, t);
  if (p) {
    const [x, z, i] = p,
      dx = x - (d.x ?? x),
      dz = z - (d.z ?? z);
    if (Math.hypot(dx, dz) > 0.05) d.h = Math.atan2(-dz, dx);
    d.x = x;
    d.z = z;
    const y = hoogteOp(x, z, d.I[i], d.y),
      // vlak bij je vervaagt hij, zodat je er niet in zit
      ver = Math.hypot(x - k.x, z - k.z),
      helder = Math.max(0, Math.min(1, (ver - 1.5) / 5));
    d.y = y;
    schim.g.position.set(x, y, z);
    schim.g.rotation.y = d.h;
    schim.mat.opacity = 0.6 * helder;
    schim.g.visible = helder > 0.02;
    naambord.volg(x, y, z, ver, helder);
  } else schim.g.visible = naambord.bord.visible = false;
  if (!gaat || k.klaar || (d.t -= dt) > 0) return;
  d.t = 0.1;
  // zijn tijd op de meters waar jij nu bent; verder dan zijn laatste punt is hij al binnen
  d.verschil = t - (tijdBij(d.M, u.rit.T, d.ik.m) ?? u.tijd);
  stand.toon(d.verschil, u.naam);
}

/** de speler is over de streep: de beste rit bewaren en de uitdaging afrekenen */
export function eindKartDuel(st, k) {
  if (!opname || k.nr !== 0) return;
  opname.samples.push(punt(st.tijd, k));
  let som = 0;
  const b = BANEN.find(q => q.id === st.baan),
    rit = {
      soort: 'kart',
      baan: st.baan,
      baanNaam: b.naam,
      auto: st.klas,
      tijd: Math.round(k.tijd * 10) / 10,
      len: lengte(b),
      tussen: k.rondes.map(r => Math.round((som += r) * 10) / 10),
      samples: opname.samples,
    },
    oud = leesRit(st.baan, st.klas);
  if (!oud || rit.tijd < oud.tijd)
    try {
      localStorage.setItem(ritSleutel(st.baan, st.klas), JSON.stringify(rit));
    } catch {}
  klaar = { rit, uit: rijdt ? uitkomst(rijdt.u, k.tijd) : null };
  if (stand) stand.p.hidden = true;
}

/** onder de uitslag: gewonnen of verloren, en de knop om (terug) uit te dagen */
export function naKartUitslag(st) {
  const rij = document.querySelector('#kart-kies .knop');
  if (!rij || !klaar || st.beker) return;
  const b = uitdaagKnop(!!klaar.uit, klaar.rit);
  if (klaar.uit) rij.before(uitkomstRegel(klaar.uit));
  rij.before(b);
}

/** vanaf het startscherm: je beste rit op de baan en snelheid die daar gekozen zijn */
export function daagUitKart() {
  const rit = keus && leesRit(keus.baan, keus.klas),
    terug = () =>
      !G.speelt?.() || G.gameMode === 'kart'
        ? G.kiesSpel('kart', G.speelt?.() ? () => G.switchMode('vrij') : undefined)
        : null;
  if (!rit) {
    ui.toast('Rijd eerst een race op deze baan en snelheid, dan kun je iemand uitdagen', 'mode');
    return terug();
  }
  deelScherm(rit, terug);
}
