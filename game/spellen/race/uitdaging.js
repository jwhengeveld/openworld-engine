// Een vriend uitdagen in de straatrace: zijn auto in de race, het verschil in beeld en de knop op de uitslag.
// Wat de kartbaan ook gebruikt (link, venster, naambordje, standregel) staat in duel.js.
import { G } from '../../engine/kern/core.js';
import { STAD_ID } from '../../engine/kern/stad.js';
import { S } from '../../engine/kern/voortgang.js';
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { loadRaceGhost } from '../../engine/samen/records.js';
import { opTijd, tijdBij, volgAfstand } from './uitdaagcode.js';
import { hoogteLijn } from './racelijn.js';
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
} from './duel.js';

let banen = null, // de banen van deze stad (race.js)
  auto = null, // de auto van de ander
  naambord = null,
  uitdaging = null, // wat er uit de link kwam
  melding = '', // de regel op het startscherm
  gekozen = false, // baan en auto van de uitdaging zijn al voorgezet
  rijdt = null, // de uitdaging in de race die nu loopt
  stand = null,
  laatsteBaan = '';

/** bij het bouwen van de race: de tweede schim en het naambordje staan meteen klaar (geen nieuwe materialen onderweg) */
export function bouwUitdaging(scene, routes, mesh) {
  banen = routes;
  auto = mesh;
  naambord = maakNaambord();
  scene.add(auto, naambord.bord);
}

/** kijkt of het adres een uitdaging draagt; zo ja, dan na het laden meteen naar het startscherm van de race */
export async function leesAdres(autos) {
  const link = await leesLink();
  if (link?.soort !== 'race') return;
  const u = link.u;
  await geladen();
  const baan = u && u.stad === STAD_ID && autos.includes(u.auto) && banen?.find(r => r.id === u.baan);
  if (!baan) melding = NIET;
  else if (Math.abs(u.len - baan.wegLen) > Math.max(60, baan.wegLen * 0.05))
    melding = 'De baan is sinds deze uitdaging veranderd, dus die gaat niet door';
  else {
    uitdaging = u;
    melding = `${u.naam} daagt je uit: ${tijdTekst(u.tijd)} op ${baan.naam}`;
  }
  if (!banen?.length) return void ui.toast(NIET, 'mode'); // een stad zonder races heeft ook geen startscherm
  if (!G.speelt?.()) G.kiesSpel('race');
}

/** het startscherm van de race tekent (opnieuw): de regel van de uitdaging erbij, en de eerste keer zijn baan en auto voor */
export function opStartscherm(w) {
  laatsteBaan = w.baan;
  if (!melding) return;
  opScherm(melding, uitdaging, () => {
    if (!uitdaging || gekozen) return [];
    gekozen = true;
    return [
      ['baan', uitdaging.baan],
      ['auto', uitdaging.auto],
    ];
  });
}

/** een race begint: hoort de uitdaging bij deze baan, zet dan zijn auto klaar */
export function startDuel(a) {
  stopDuel();
  if (uitdaging?.baan !== a.r.id) return;
  const u = uitdaging,
    l = a.l,
    d = (rijdt = { u, verschil: null, t: 0, ik: null });
  if (u.rit) {
    // per punt van zijn rit: waar op de racelijn, en hoeveel meter hij dan gereden heeft
    d.M = [];
    d.Y = [];
    let s = null,
      y = 98;
    u.rit.P.forEach(([x, z], k) => {
      s = volgAfstand(l, s, x, z);
      d.M.push(Math.max(k ? d.M[k - 1] : -1e9, s.m));
      y = hoogteLijn(l, s.i, x, z, y);
      d.Y.push(y);
    });
    d.h = a.r.h0;
    naambord.zet(u.naam);
  }
  stand ||= maakStand(document.getElementById('hud'));
  stand.p.hidden = false;
  stand.toon(u.rit ? 0 : null, u.naam, `${u.naam}: ${tijdTekst(u.tijd)}`);
}

/** elk beeld tijdens de race */
export function stapDuel(a, dt) {
  if (!rijdt) return;
  const d = rijdt,
    u = d.u;
  if (!u.rit) {
    // zonder rit: per tussenpunt, met zijn tussentijd
    const k = a.tussen.length - 1;
    if (k >= 0 && u.tussen[k] !== undefined) stand.toon((d.verschil = a.tussen[k] - u.tussen[k]), u.naam);
    return;
  }
  // hoe ver jij bent meten we zelf, langs de baan: een gemiste poort of ronde telt de race niet, de meters wel
  d.ik = volgAfstand(a.l, d.ik, pl.x, pl.z);
  const p = a.cd > 0 ? opTijd(u.rit, 0) : opTijd(u.rit, a.t);
  if (p) {
    const [x, z, i] = p,
      f = Math.min(1, (a.cd > 0 ? 0 : a.t - u.rit.T[i]) / (u.rit.T[i + 1] - u.rit.T[i])),
      dx = x - (d.x ?? x),
      dz = z - (d.z ?? z);
    if (Math.hypot(dx, dz) > 0.05) d.h = Math.atan2(-dz, dx);
    d.x = x;
    d.z = z;
    auto.position.set(x, d.Y[i] + (d.Y[i + 1] - d.Y[i]) * f, z);
    auto.rotation.y = d.h;
    // vlak bij je vervaagt hij, net als je eigen schim
    const ver = Math.hypot(x - pl.x, z - pl.z),
      k = Math.max(0, Math.min(1, (ver - 4) / 8));
    auto.children[0].material.opacity = 0.55 * k;
    auto.children[2].material.opacity = 0.9 * k;
    auto.visible = k > 0.02;
    naambord.volg(x, auto.position.y + 0.5, z, ver, k);
  } else auto.visible = naambord.bord.visible = false;
  if (a.cd > 0 || (d.t -= dt) > 0) return;
  d.t = 0.1;
  // zijn tijd op de meters waar jij nu bent; verder dan zijn laatste punt is hij al binnen
  d.verschil = a.t - (tijdBij(d.M, u.rit.T, d.ik.m) ?? u.tijd);
  stand.toon(d.verschil, u.naam);
}

export function stopDuel() {
  rijdt = null;
  if (auto) auto.visible = false;
  if (naambord) naambord.bord.visible = false;
  if (stand) stand.p.hidden = true;
}

/** aan de finish (vóór stopDuel): wie won, of null als er geen uitdaging reed */
export const eindDuel = a => (rijdt ? uitkomst(rijdt.u, a.t) : null);

/** onder de uitslag: gewonnen of verloren, en de knop om (terug) uit te dagen. `rit` is deze race */
export function naUitslag(res, rit) {
  const e = document.getElementById('race-uit');
  if (!e) return;
  if (res) e.querySelector('ol').before(uitkomstRegel(res));
  const b = uitdaagKnop(!!res, { ...rit, baanNaam: banen.find(q => q.id === rit.baan)?.naam });
  // onder de tekst, niet bij de knoppen onderaan: die rij is op een tablet al vol
  (e.querySelector('.uitleg') || e.querySelector('ol')).after(b);
}

/** vanaf het startscherm: je beste tijd op de baan die daar gekozen is */
export async function daagUitMetBeste() {
  const id = laatsteBaan,
    r = banen?.find(q => q.id === id),
    tijd = S.sr?.[id],
    terug = () => (!G.speelt?.() || G.gameMode === 'race' ? G.kiesSpel('race') : null);
  if (!r || !tijd) {
    ui.toast('Rijd eerst een tijd op deze baan, dan kun je iemand uitdagen', 'mode');
    return terug();
  }
  const g = await loadRaceGhost(id).catch(() => null);
  deelScherm(
    {
      baan: id,
      baanNaam: r.naam,
      auto: S.sra?.[id] || 'mustang',
      tijd,
      len: Math.round(r.wegLen),
      tussen: S.srt?.[id] || [],
      samples: g && Math.abs(g.time - tijd) < 0.2 ? g.samples : null,
    },
    terug
  );
}
