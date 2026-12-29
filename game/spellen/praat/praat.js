// De stad praat terug: vaste figuren met gesprekken, voorbijgangers die iets zeggen, kleine verzoeken en verrassingen.
// Teksten staan in taal/; teksten.js (losse opmerkingen) en gesprekken.js (figuren en gesprekken) zeggen wanneer. Geen nieuwe materialen of lichten:
// figuren zijn gewone mensen van de engine en ballonnen zijn die van say().
// basis.js: geheugen en teksten; venster.js: het gesprek; omstanders.js: voorbijgangers; vondsten.js: verrassingen.
import { G, ground } from '../../engine/kern/core.js';
import { haak } from '../../engine/kern/haken.js';
import { on } from '../../engine/kern/input.js';
import { ui } from '../../engine/kern/melding.js';
import { S, save, addMoney } from '../../engine/kern/voortgang.js';
import { pl } from '../../engine/speler/player.js';
import { say, bubbles } from '../../engine/leven/actors.js';
import { things } from '../../engine/leven/life.js';
import { sfx } from '../../engine/geluid/audio.js';
import { GESPREKKEN } from './gesprekken.js';
import { figuren, bouwFiguren, stapFiguur, tekenFiguren, inUren, bankjes, haltes } from './figuren.js';
import {
  bouwVerzoek,
  stapVerzoek,
  verzoek,
  verzoekTeken,
  groetVoor,
  groetKlaar,
  voorbijganger,
  taakRegel,
  stopVerzoek,
} from './verzoek.js';
import { mem, bewaar, actief, tik } from './basis.js';
import { gesprek, maakPaneel, praat, kies, bezig, metWie, kiezend, stapVenster, klaar } from './venster.js';
import { zeg, zetPlekken, stapOmstanders, mag } from './omstanders.js';
import { t } from './taal/index.js';
import { duif, bouwVondsten, stapBank, stapDuif, stapGlim } from './vondsten.js';
export { mem, bewaar, actief, tik, vul } from './basis.js';
export { praat, kies, sluit, bezig, metWie, kiezend } from './venster.js';
export { regel, dagdeel, plek, situaties, omstander, zeg } from './omstanders.js';
export { duif, stuurDuif } from './vondsten.js';

const uur = () => G.hour % 24;
let bankL = null;

/** het geheugen van een figuur, zoals de gesprekken het gebruiken */
function geheugen(id) {
  return {
    get keer() {
      return mem.keer[id] || 0;
    },
    zet: (n, v) => {
      mem.vlag[n] = v;
      bewaar();
    },
    weet: n => (n === 'ov' ? !!mem.ov && Date.now() - mem.ov.t < 3e6 : !!mem.vlag[n]),
    geef: e => {
      addMoney(e);
      sfx.ok();
      ui.toast(t('erbij', { e }), 'praatgeld' + e);
    },
    betaal: e => {
      if (S.euro < e) {
        ui.toast(t('pof'), 'praatpof');
        return false;
      }
      addMoney(-e);
      return true;
    },
    extra: wat => {
      if (wat !== 'vaart') return;
      pl.boost = Math.max(pl.boost || 0, 60);
      ui.toast(t('vaart'), 'praatvaart');
    },
    verzoek: s =>
      verzoek(
        s,
        figuren.find(f => f.id === id)
      ),
  };
}
/** het eerste gesprek dat je nog niet had; heb je alles gehad, dan om de beurt */
export function volgend(id) {
  const L = GESPREKKEN[id] || [],
    m = geheugen(id),
    gehad = mem.gehad[id] || [],
    kan = L.filter(g => !g.als || g.als(m));
  return kan.find(g => !gehad.includes(g.id)) || kan[m.keer % Math.max(1, kan.length)] || L[0];
}
export function spreekAan(f) {
  if (gesprek && gesprek.wie === f.wie) return gesprek.keuzes.length === 1 ? kies(0) : null;
  if (f.def.vogel) sfx.kwak?.();
  const groet = groetVoor(f);
  if (groet) return praat(f.wie, groet, geheugen(f.id), groetKlaar);
  const g = volgend(f.id);
  if (!g) return;
  praat(f.wie, g, geheugen(f.id), () => {
    if (f.id === 'postbode') f.verzet = G.time + 6;
  });
  mem.keer[f.id] = (mem.keer[f.id] || 0) + 1;
  (mem.gehad[f.id] ||= []).includes(g.id) || mem.gehad[f.id].push(g.id);
  bewaar();
  if (!mem.vlag['ontmoet' + f.id]) {
    mem.vlag['ontmoet' + f.id] = 1;
    S.figuren = (S.figuren || 0) + 1;
    save();
    bewaar();
  }
}

// ---- wat de speler net deed
addEventListener('ng-gedaan', e => {
  if (e.detail?.soort === 'praatje') return;
  mem.gedaan = Date.now();
  bewaar();
  if (actief()) setTimeout(() => zeg('gedaan', { r: 18 }), 2500);
});

// ---- opbouw en lus
export function bouwPraat() {
  maakPaneel();
  bouwFiguren();
  bankL = bankjes();
  zetPlekken(haltes(), bankL);
  bouwVondsten();
  bouwVerzoek();
  for (const f of figuren.filter(q => !q.los)) {
    f.wie = {
      h: f.h,
      get naam() {
        return f.def.naam[0].toUpperCase() + f.def.naam.slice(1);
      },
    };
    things.push({
      get x() {
        return f.h.x;
      },
      get z() {
        return f.h.z;
      },
      r: f.def.vogel ? 2.4 : 2.2,
      on: () => actief() && !f.weg && f.gezet && !kiezend(f.wie) && Math.abs(f.h.y - pl.y) < 1.8,
      txt: () => (metWie() === f.wie ? t('verder') : t('praatMet', { wie: f.def.naam })),
      go: () => spreekAan(f),
    });
  }
  on('KeyH', () => {
    if (actief() && (pl.mode === 'bike' || pl.mode === 'car') && mag('claxon', 20))
      setTimeout(() => zeg('claxon', { r: 22 }), 500);
  });
  // tijdens een gesprek zijn 1, 2 en 3 de antwoorden en doen ze verder niets
  addEventListener(
    'keydown',
    e => {
      if (!gesprek || e.repeat) return;
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (i < 0 || !gesprek.keuzes[i]) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      kies(i);
    },
    true
  );
  haak('teken', ({ bird }) => {
    if (!actief()) return;
    tekenFiguren(bird);
    if (duif.aan)
      bird('duif', duif.x, duif.y, duif.z, duif.h, duif.vlieg ? G.time * 14 : G.time * 5, duif.vlieg ? 1 : 0.9);
    verzoekTeken(bird);
  });
}
export function stapPraat(dt) {
  if (!klaar()) return;
  if (G.gameMode === 'ov' && (!mem.ov || Date.now() - mem.ov.t > 5000))
    ((mem.ov = { c: pl.tram?.comfort ?? 0.8, t: Date.now() }), bewaar());
  const aan = actief();
  for (const f of figuren) {
    if (f.los) {
      if (!aan) f.weg = true;
      continue;
    }
    stapFiguur(f, dt, aan && inUren(f.def, uur()));
    if (f.weg || !f.gezet) continue;
    const d = Math.hypot(f.h.x - pl.x, f.h.z - pl.z);
    if (f.verzet && G.time > f.verzet && d > 30) {
      f.verzet = 0;
      f.q = null;
      f.gezet = false;
      const q = voorbijganger.zoek(60, 160);
      if (q) {
        f.q = q;
        Object.assign(f.h, { x: q.x, z: q.z, y: ground(q.x, q.z).h, h: q.h });
      }
    }
    if (!f.groet && d < 11 && d > 3.5 && pl.mode === 'walk' && !bezig() && bubbles.length < 2) {
      f.groet = true;
      say(f.h, f.def.zwaai, 3.4);
      tik(0.7);
    }
  }
  stapVenster(dt, aan);
  if (!aan) {
    duif.aan = false;
    stopVerzoek();
    taakRegel('');
    return;
  }
  stapVerzoek(dt);
  stapOmstanders(dt);
  stapBank(dt, bankL);
  stapDuif(dt);
  stapGlim(dt);
}
