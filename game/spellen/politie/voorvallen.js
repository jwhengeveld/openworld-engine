// De andere voorvallen: winkeldiefstal, een vermiste, een aanrijding en een verdachte in een woning.
import { G, ground, clamp } from '../../engine/kern/core.js';
import { cars, makeCar, say } from '../../engine/leven/actors.js';
import { streetAt } from '../../engine/wereld/net.js';
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { speel } from '../../engine/geluid/klank.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff } from '../../engine/effect/fx.js';
import { wegBij, staPlek } from './meldkamer.js';
import { deuren } from '../../engine/wereld/deuren.js';
import { zetInHuis, kanIn } from '../../engine/wereld/woning/woning.js';
import { O, ctx, zetO, kies, afstand, persoon, vrijmaken, ringen, pionnen } from './opdrachtbasis.js';

// ---------- winkeldiefstal: de dief staat nog bij de winkel. Met sirene hoort hij je van ver
export function startDiefstal(plek) {
  const p = staPlek(plek.x, plek.z, 2, 10);
  zetO({ soort: 'diefstal', dief: ctx.maakDief(p), zei: 0 });
  return true;
}
export function stapDiefstal(dt, sirene) {
  const c = O.dief,
    d = afstand(c);
  c.h += Math.sin(G.time * 0.7) * dt * 0.8;
  if (!O.zei && d < 70) {
    O.zei = 1;
    ui.toast(
      sirene
        ? 'Tip: zet de sirene uit, dan merkt hij je pas laat'
        : 'Zonder sirene merkt hij je pas laat. Sluip dichterbij',
      'dief'
    );
  }
  if (d < (sirene ? 45 : pl.mode === 'car' ? 16 : 8) && Math.abs(pl.y - c.y) < 4) ctx.naarVoet(c);
}

// ---------- vermist
const VERMIST = [
  { wie: 'een jongen van zeven', s: 0.64, roep: 'Ik kan mijn moeder niet vinden', dank: 'Mag ik in de politieauto?' },
  { wie: 'een meisje van zes', s: 10.62, roep: 'Ik weet de weg niet meer', dank: 'Dank je wel' },
  { wie: 'een opa die verdwaald is', s: 0.95, roep: 'Waar was mijn huis ook alweer?', dank: 'Wat fijn dat u er bent' },
  { wie: 'een oma die niet thuiskwam', s: 10.9, roep: 'Ik ben een beetje moe', dank: 'U bent een schat' },
];
export function startZoek(plek) {
  const v = kies(VERMIST),
    p = staPlek(plek.x, plek.z, 20, 80);
  zetO({ soort: 'zoek', wie: v, mens: persoon(p, { s: v.s }), midden: { x: plek.x, z: plek.z }, t: 0, roep: 0 });
  return true;
}
export function stapZoek(dt) {
  const m = O.mens,
    d = afstand(m);
  O.t += dt;
  O.roep -= dt;
  m.h += Math.sin(G.time * 0.5) * dt;
  if (d < 22 && O.roep <= 0) {
    O.roep = 6;
    say(m, O.wie.roep, 3);
    speel('knop', 0.5);
  }
  if (O.t > 240) ctx.klaar(false, 'door collega’s gevonden');
}

// ---------- aanrijding: twee auto's op de weg, jij zet de plek af
export function startOngeval(plek) {
  const e = wegBij(plek.x, plek.z);
  if (!e) return false;
  const n = e.p.length >> 1,
    a = e.p[n - 1],
    m = e.p[n],
    h = Math.atan2(-(m[2] - a[2]), m[0] - a[0]),
    mx = (a[0] + m[0]) / 2,
    mz = (a[2] + m[2]) / 2,
    fx = Math.cos(h),
    fz = -Math.sin(h);
  const auto = (u, hh, type, col) => {
    const x = mx + fx * u,
      z = mz + fz * u,
      c = makeCar({ type, col, x, z, y: ground(x, z, m[1] + 2).h, h: hh, state: 'park', gestolen: true });
    cars.add(c);
    return c;
  };
  vrijmaken(mx, mz, 16);
  const autos = [auto(1.6, h + 0.55, 'tt', [0.7, 0.04, 0.03]), auto(-1.6, h + 2.3, 'mini21', [0.04, 0.1, 0.34])];
  // drie pionnen op een rij, aan de kant waar jij niet vandaan komt maakt niet uit: kies de kant het dichtst bij jou
  const k = (pl.x - mx) * fx + (pl.z - mz) * fz > 0 ? 1 : -1;
  const spots = [-2.2, 0, 2.2].map((z, i) => {
    const x = mx + fx * k * (10 + Math.abs(z) * -0.8) - fz * z,
      zz = mz + fz * k * (10 + Math.abs(z) * -0.8) + fx * z,
      y = ground(x, zz, m[1] + 2).h;
    ringen[i].position.set(x, y + 0.06, zz);
    pionnen[i].position.set(x, y, zz);
    return { x, z: zz, y, vol: false };
  });
  const p = staPlek(mx, mz, 5, 9);
  zetO({ soort: 'ongeval', autos, spots, x: mx, z: mz, y: m[1], getuige: persoon(p), t: 0, zei: 0 });
  return true;
}
export function stapOngeval(dt) {
  const c = O.autos[0];
  O.t += dt;
  if (Math.random() < dt * 5 && !c.hide)
    puff(
      0,
      c.x + Math.cos(c.h) * 1.4,
      c.y + 1,
      c.z - Math.sin(c.h) * 1.4,
      0.1,
      1.1,
      0.1,
      0.3,
      2,
      [0.5, 0.5, 0.52],
      0.45
    );
  const d = afstand(O);
  if (!O.zei && d < 35) {
    O.zei = 1;
    say(O.getuige, 'Niemand is gewond, maar ze staan midden op de weg', 4);
    ui.toast('Stap uit en zet drie pionnen neer voor de botsing', 'ongeval');
    O.spots.forEach((s, i) => (ringen[i].visible = !s.vol));
  }
}
export const spot = () => O.spots.findIndex(s => !s.vol && Math.hypot(s.x - pl.x, s.z - pl.z) < 2.6);

// ---------- verdachte in een woning: aanbellen, naar binnen en hem vinden. Hij gaat rustig mee
const SMOES = [
  'Goed dan. Ik zat hier toch niet lekker.',
  'Hoe wist je dat ik achter de plant stond?',
  'Ik ga mee. Mag ik eerst mijn thee op?',
  'Ik woon hier. Nou ja, sinds vanmiddag.',
  'Oké, oké. Dit was geen goede schuilplek.',
];
export function startHuis(plek) {
  const mag = d => d.kant === 'voor' && d.open && kanIn(d),
    ver = d => Math.hypot(d.x - pl.x, d.z - pl.z) > 60;
  // liefst bij de plek van de melding; is de stad daar nog niet geladen, dan een huis dichterbij
  const L = deuren(plek.x, plek.z, 120, mag).filter(ver),
    d = kies(L.length ? L.slice(0, 25) : deuren(pl.x, pl.z, 350, mag).filter(ver));
  if (!d) return false;
  const dief = persoon(d),
    straat = streetAt(d.x, d.z);
  zetO({
    soort: 'huis',
    deur: d,
    x: d.x + d.nx,
    y: d.y,
    z: d.z + d.nz,
    dief,
    t: 0,
    zei: 0,
    binnen: false,
    naam: straat && `aan ${straat}`,
  });
  O.gast = zetInHuis(d, dief, {
    tekst: 'Aanhouden',
    binnen() {
      if (!O || O.dief !== dief) return;
      if (!O.binnen) ui.toast('Hij is hier ergens. Kijk in alle kamers', 'huis');
      O.binnen = true;
    },
    aangesproken() {
      if (!O || O.dief !== dief || O.mee) return;
      O.mee = 1.8;
      say(dief, kies(SMOES), 4);
      sfx.piep?.();
    },
  });
  return true;
}
export function stapHuis(dt) {
  O.t += dt;
  if (O.mee) {
    // even laten uitpraten, dan is de zaak rond
    if ((O.mee -= dt) <= 0)
      ctx.klaar(true, 'rustig aangehouden in de woning', Math.round(clamp((200 - O.t) * 0.6, 0, 90)));
    return;
  }
  if (!O.zei && afstand(O) < 30) {
    O.zei = 1;
    ui.toast('Hij zit in dit huis. Bel aan bij de voordeur', 'huis');
  }
  if (O.t > 360) ctx.klaar(false, 'door collega’s aangehouden');
}
