// De andere meldingen van de dienst: verkeerscontrole (controle.js), winkeldiefstal, een vermiste, een aanrijding en een
// verdachte in een woning (voorvallen.js). Hier staat wat de dienst van buiten aanroept. De achtervolging staat in politiedienst.js.
import { clamp } from '../../engine/kern/core.js';
import { say } from '../../engine/leven/actors.js';
import { pl } from '../../engine/speler/player.js';
import { speel } from '../../engine/geluid/klank.js';
import { inHuis } from '../../engine/wereld/woning/woning.js';
import { O, ctx, zetCtx, afstand, ringen, pionnen, ruimOpdracht } from './opdrachtbasis.js';
import { startControle, stapControle, doeControle, rij, raam } from './controle.js';
import {
  startDiefstal,
  stapDiefstal,
  startZoek,
  stapZoek,
  startOngeval,
  stapOngeval,
  startHuis,
  stapHuis,
  spot,
} from './voorvallen.js';
import { t } from './taal/index.js';
export { bouwOpdrachten, ruimOpdracht, persoon } from './opdrachtbasis.js';

// ---------- wat de dienst van buiten aanroept
const START = {
  controle: startControle,
  diefstal: startDiefstal,
  zoek: startZoek,
  ongeval: startOngeval,
  huis: startHuis,
};
export function startOpdracht(soort, plek, dienst) {
  ruimOpdracht();
  zetCtx(dienst);
  return START[soort](plek);
}
export function stapOpdracht(dt, sirene) {
  if (!O) return;
  ({ controle: stapControle, diefstal: stapDiefstal, zoek: stapZoek, ongeval: stapOngeval, huis: stapHuis })[O.soort](
    dt,
    sirene
  );
}

/** na het besluit rijdt de gecontroleerde auto weer weg */
export function naloopOpdracht(dt) {
  if (O?.soort === 'controle' && O.fase === 'weg') rij(dt, 8);
}

/** waar de routelijn heen wijst; bij zoeken is dat de plek van de melding, niet de vermiste zelf */
export function doelOpdracht() {
  if (!O) return null;
  return O.soort === 'controle' ? O.c : O.soort === 'diefstal' ? O.dief : O.soort === 'zoek' ? O.midden : O;
}
/** ben je ter plaatse (voor de aanrijtijd) */
export function terPlaatse() {
  const q = doelOpdracht();
  return !!q && afstand(q) < (O.soort === 'zoek' ? 60 : 45);
}

function actie() {
  if (!O || pl.mode !== 'walk') return null;
  if (O.soort === 'controle' && O.fase === 'staat') {
    const r = raam(O.c);
    if (Math.hypot(r.x - pl.x, r.z - pl.z) < 3 || afstand(O.c) < 3.6)
      return { txt: t('opdracht.controleDoen'), f: doeControle };
  }
  if (O.soort === 'zoek' && afstand(O.mens) < 4)
    return {
      txt: t('opdracht.brengNaarHuis'),
      f: () => {
        say(O.mens, O.wie.dank, 3);
        ctx.klaar(true, t('opdracht.gevondenEnThuisgebracht'), Math.round(clamp((150 - O.t) * 0.8, 0, 90)));
      },
    };
  if (O.soort === 'ongeval') {
    const i = spot();
    if (i >= 0)
      return {
        txt: t('opdracht.zetEenPion'),
        f: () => {
          O.spots[i].vol = true;
          ringen[i].visible = false;
          pionnen[i].visible = true;
          speel('klik', 0.9);
          if (O.spots.every(s => s.vol)) {
            say(O.getuige, t('opdracht.mooiNuRijdt'), 3);
            ctx.klaar(true, t('opdracht.wegVeiligAfgezet'), Math.round(clamp((60 - O.t) * 1.2, 0, 60)), null, 3);
          }
        },
      };
  }
  return null;
}
export const actieOpdracht = () => {
  const a = actie();
  if (!a) return false;
  a.f();
  return true;
};
export const promptOpdracht = () => {
  const a = actie();
  return a ? { t: 'dienst', txt: a.txt } : null;
};

/** wat er linksboven bij de melding staat */
export function standOpdracht() {
  if (!O) return {};
  const uit = pl.mode === 'car';
  if (O.soort === 'controle') {
    if (O.fase === 'rijdt')
      return {
        balk: { naam: t('opdracht.stoptekenGeven'), p: clamp(O.zien / 1.2, 0, 1), kl: '#4d8dff' },
        toets: ['H', t('opdracht.zwaailichtVlakErachter')],
      };
    if (O.fase === 'staat') return { toets: uit ? ['E', t('opdracht.stapUit')] : ['E', t('opdracht.controleBijHet')] };
    return {};
  }
  if (O.soort === 'zoek') {
    const d = afstand(O.mens),
      near = d < 70;
    return {
      s: `${O.wie.wie[0].toUpperCase()}${O.wie.wie.slice(1)}`,
      balk: {
        naam: d < 8 ? t('opdracht.heet') : d < 25 ? t('opdracht.warm') : near ? t('opdracht.lauw') : t('opdracht.koud'),
        p: clamp(1 - d / 110, 0.03, 1),
        kl: d < 25 ? '#f97316' : '#4d8dff',
      },
      toets: !uit && d < 4 ? ['E', t('opdracht.brengNaarHuis')] : uit && d < 30 ? ['E', t('opdracht.stapUitEn')] : null,
    };
  }
  if (O.soort === 'ongeval') {
    const n = O.spots.filter(s => s.vol).length;
    return {
      s: t('opdracht.pionnenVan', { n }),
      toets: afstand(O) < 35 ? ['E', uit ? t('opdracht.stapUit') : t('opdracht.pionNeerzetten')] : null,
    };
  }
  if (O.soort === 'huis') {
    const in_ = inHuis() === O.deur.gebouw;
    return {
      s: in_ ? t('opdracht.zoekInAlle') : t('opdracht.hijZitBinnen'),
      toets: in_
        ? ['E', t('opdracht.aanhouden')]
        : afstand(O) < 35
          ? ['E', uit ? t('opdracht.stapUit') : t('opdracht.aanbellen')]
          : null,
    };
  }
  return { toets: afstand(O.dief) < 90 ? ['H', t('opdracht.sireneUitIs')] : null };
}
export const personenOpdracht = () =>
  !O
    ? []
    : O.soort === 'diefstal'
      ? [O.dief]
      : O.soort === 'zoek'
        ? [O.mens]
        : O.soort === 'ongeval'
          ? [O.getuige]
          : [];
export function markersOpdracht() {
  if (!O) return [];
  if (O.soort === 'zoek') {
    const m = O.mens;
    return [
      { x: O.midden.x, z: O.midden.z, r: 13, c: '#2563eb', s: '#fff', tx: '?' },
      ...(afstand(m) < 30 ? [{ x: m.x, z: m.z, r: 7, c: '#f97316', s: '#fff', tx: '!' }] : []),
    ];
  }
  if (O.soort === 'ongeval')
    return [
      { x: O.x, z: O.z, r: 9.5, c: '#dc2626', s: '#fff', tx: '!' },
      ...(O.zei
        ? O.spots.filter(s => !s.vol).map(s => ({ x: s.x, z: s.z, r: 4, c: '#2563eb', s: '#fff', tx: '' }))
        : []),
    ];
  const q = doelOpdracht();
  return [{ x: q.x, z: q.z, r: 9.5, c: '#2563eb', s: '#fff', tx: '!' }];
}
