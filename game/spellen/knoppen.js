// Wat de knoppen van een controller in elk spel doen, bij elkaar in één tabel. Wat hier niet staat, volgt de gewone indeling
// (engine/kern/invoer/indeling.js). Een spel uit een pakket geeft hetzelfde op als `knoppen` in zijn spel.js. Zie docs/BESTURING.md.
//
// spel: { vak: { id, naam, stick?, kijk?, alleen?, k: { plek: [actie, uitleg] of null } } }
//   vak     lopen, kijker, zwemmen, auto, fiets, boot, reizen, tram, vliegen of drone; 'alles' geldt altijd
//   plek    onder/rechts/links/boven, L R ZL ZR, LS RS, min plus, op neer naarlinks naarrechts, of ja/nee (volgt het merk)
//   actie   een toets van het spel ('KeyE') of analoog: gas rem op neer vuur richt zoomIn zoomUit
import { G } from '../engine/kern/core.js';
import { haak } from '../engine/kern/haken.js';
import { on } from '../engine/kern/input.js';
import { keuzes } from '../engine/scherm/hud.js';
import { SAMEN } from '../engine/kern/invoer/samen.js';
import { t } from './taal/index.js';

const WEG = null;
/** alle eigen knoppen; pas gemaakt als de taal binnen is */
function maak() {
  const bus = {
    id: 'bus',
    naam: t('knop.bus'),
    k: {
      ja: ['KeyE', t('knop.deuren')],
      nee: ['KeyZ', t('knop.halterem')],
      L: ['KeyH', t('knop.claxon')],
      R: ['KeyR', t('knop.omroepen')],
      links: ['KeyX', t('knop.wisser')],
      boven: ['KeyV', t('knop.uitzicht')],
      naarlinks: WEG,
    },
  };
  const gewapend = {
    id: 'wapens',
    naam: t('knop.wapens'),
    k: {
      ZR: ['vuur', t('knop.schieten')],
      ZL: ['richt', t('knop.richten')],
      links: ['KeyR', t('knop.herladen')],
      L: ['wapen-', t('knop.vorigWapen')],
      R: ['wapen+', t('knop.volgendWapen')],
      boven: ['Space', t('knop.springen')],
    },
  };
  const krant = {
    id: 'krant',
    naam: t('knop.krant'),
    k: { ja: ['KeyE', t('knop.gooien')], R: ['KeyE', t('knop.gooien')], boven: WEG, L: ['KeyH', t('knop.bel')] },
  };
  const samen = {
    id: 'samen',
    naam: t('knop.samen'),
    k: {
      ...SAMEN(),
      boven: WEG,
      L: ['KeyF', t('knop.turbo')],
      links: ['KeyF', t('knop.turbo')],
      neer: WEG,
      naarlinks: WEG,
    },
  };

  const KNOPPEN = {
    race: {
      auto: {
        id: 'race',
        naam: t('knop.race'),
        k: { boven: ['KeyK', t('knop.naarBaan')], neer: ['KeyE', t('knop.uitstappen')] },
      },
    },
    kart: {
      alles: {
        id: 'kart',
        naam: t('knop.kart'),
        stick: 'stuur',
        alleen: true,
        k: {
          plus: ['Escape', t('knop.menu')],
          min: ['KeyM', t('knop.kaart')],
          ...SAMEN(),
          L: ['KeyF', t('knop.voorwerp')],
          links: ['KeyF', t('knop.voorwerp')],
          naarrechts: ['keuzes', t('knop.keuzes')],
        },
      },
    },
    split: { auto: samen },
    ov: { auto: bus },
    trein: {
      alles: {
        id: 'trein',
        naam: t('knop.trein'),
        stick: 'loop',
        alleen: true,
        k: {
          plus: ['Escape', t('knop.menu')],
          naarrechts: ['KeyI', t('knop.keuzesRit')],
          ZR: ['gas', t('knop.hendelRijden')],
          ZL: ['rem', t('knop.hendelRemmen')],
          ja: ['KeyE', t('knop.deurenUit')],
          nee: ['Space', t('knop.noodremPad')],
          boven: ['KeyV', t('knop.uitzicht')],
          links: ['KeyN', t('knop.station')],
          L: ['KeyH', t('knop.hoorn')],
          R: ['KeyR', t('knop.hendelVrij')],
        },
      },
    },
    rijles: {
      auto: {
        id: 'rijles',
        naam: t('knop.rijles'),
        k: {
          L: ['KeyQ', t('knop.links')],
          R: ['KeyE', t('knop.rechts')],
          ja: ['Space', t('knop.handrem')],
          nee: WEG,
          boven: WEG,
          naarlinks: WEG,
          neer: ['KeyK', t('knop.naarRoute')],
        },
      },
    },
    politie: {
      auto: {
        id: 'politie',
        naam: t('knop.politieauto'),
        k: { L: ['KeyH', t('knop.sirene')], links: ['KeyX', t('knop.spijkermat')] },
      },
      lopen: { id: 'agent', naam: t('knop.agent'), k: { boven: ['KeyF', t('knop.haltRoepen')] } },
    },
    brandweer: {
      auto: {
        id: 'brandweer',
        naam: t('knop.brandweer'),
        k: { L: ['KeyH', t('knop.sirene')], R: ['KeyF', t('knop.blussen')] },
      },
    },
    ambulance: { auto: { id: 'ambulance', naam: t('knop.ambulance'), k: { L: ['KeyH', t('knop.sirene')] } } },
    vleugelpak: {
      vliegen: {
        id: 'vleugelpak',
        naam: t('knop.vleugelpak'),
        k: {
          ja: ['KeyE', t('knop.parachute')],
          nee: ['ShiftLeft', t('knop.stuw')],
          ZR: ['ShiftLeft', t('knop.stuw')],
          ZL: WEG,
          links: ['KeyV', t('knop.beeld')],
        },
      },
    },
    sloop: { auto: { id: 'sloop', naam: t('knop.sloop'), k: { neer: ['KeyK', t('knop.recht')] } } },
    buiten: { lopen: { id: 'buiten', naam: t('knop.buiten'), k: { ja: ['KeyE', t('knop.tikken')] } } },
  };
  return { KNOPPEN, bus, gewapend, krant };
}
let gemaakt = null;
export const knoppen = () => (gemaakt ||= maak());

/** de knoppen van het spel dat loopt; steeds hetzelfde object, zodat de indeling maar één keer wordt uitgerekend */
export function voorSpel(vak) {
  const { KNOPPEN, bus, gewapend, krant } = knoppen();
  if (vak === 'lopen' && G.combatAan?.()) return gewapend;
  const id = G.gameMode;
  if (id === 'bezorgen') return bezorg?.() === 'krant' && vak === 'fiets' ? krant : null;
  if (id === 'trein' && !document.body.classList.contains('treinrit')) return null;
  if (id === 'kart' && !G.kartActive) return null;
  if (id !== 'ov' && G.busDienst && vak === 'auto') return bus;
  if (id === 'ov' && vak === 'auto' && !G.busDienst) return null;
  const s = KNOPPEN[id] || G.spelKnoppen?.();
  return s?.alles || s?.[vak] || null;
}
let bezorg = null;
import('./bezorgen/basis.js').then(m => (bezorg = () => m.B?.dienst)).catch(() => {});
haak('knoppen', voorSpel);
on('keuzes', () => keuzes());
