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

const WEG = null;
const bus = {
  id: 'bus',
  naam: 'Buschauffeur',
  k: {
    ja: ['KeyE', 'Deuren'],
    nee: ['KeyZ', 'Halterem'],
    L: ['KeyH', 'Claxon'],
    R: ['KeyR', 'Halte omroepen'],
    links: ['KeyX', 'Ruitenwisser'],
    boven: ['KeyV', 'Ander uitzicht'],
    naarlinks: WEG,
  },
};
const gewapend = {
  id: 'wapens',
  naam: 'Te voet, met wapens',
  k: {
    ZR: ['vuur', 'Schieten'],
    ZL: ['richt', 'Richten'],
    links: ['KeyR', 'Herladen'],
    L: ['wapen-', 'Vorig wapen'],
    R: ['wapen+', 'Volgend wapen'],
    boven: ['Space', 'Springen'],
  },
};
const krant = {
  id: 'krant',
  naam: 'Krantenwijk',
  k: { ja: ['KeyE', 'Krant gooien'], R: ['KeyE', 'Krant gooien'], boven: WEG, L: ['KeyH', 'Bel'] },
};
const samen = {
  id: 'samen',
  naam: 'Samen op één scherm',
  k: { ...SAMEN, boven: WEG, L: ['KeyF', 'Turbo'], links: ['KeyF', 'Turbo'], neer: WEG, naarlinks: WEG },
};

export const KNOPPEN = {
  race: {
    auto: { id: 'race', naam: 'Straatrace', k: { boven: ['KeyK', 'Terug op de baan'], neer: ['KeyE', 'Uitstappen'] } },
  },
  kart: {
    alles: {
      id: 'kart',
      naam: 'Karten',
      stick: 'stuur',
      alleen: true,
      k: {
        plus: ['Escape', 'Menu'],
        min: ['KeyM', 'Kaart'],
        ...SAMEN,
        L: ['KeyF', 'Voorwerp gebruiken'],
        links: ['KeyF', 'Voorwerp gebruiken'],
        naarrechts: ['keuzes', 'Keuzes bij het spel'],
      },
    },
  },
  split: { auto: samen },
  ov: { auto: bus },
  trein: {
    alles: {
      id: 'trein',
      naam: 'Trein',
      stick: 'loop',
      alleen: true,
      k: {
        plus: ['Escape', 'Menu'],
        naarrechts: ['KeyI', 'Keuzes bij de rit'],
        ZR: ['gas', 'Hendel naar rijden'],
        ZL: ['rem', 'Hendel naar remmen'],
        ja: ['KeyE', 'Deuren, uitstappen'],
        nee: ['Space', 'Noodrem'],
        boven: ['KeyV', 'Ander uitzicht'],
        links: ['KeyN', 'Door naar het volgende station'],
        L: ['KeyH', 'Hoorn'],
        R: ['KeyR', 'Hendel in de vrije stand'],
      },
    },
  },
  rijles: {
    auto: {
      id: 'rijles',
      naam: 'Rijles',
      k: {
        L: ['KeyQ', 'Richting links'],
        R: ['KeyE', 'Richting rechts'],
        ja: ['Space', 'Handrem'],
        nee: WEG,
        boven: WEG,
        naarlinks: WEG,
        neer: ['KeyK', 'Terug op de route'],
      },
    },
  },
  politie: {
    auto: { id: 'politie', naam: 'Politieauto', k: { L: ['KeyH', 'Sirene'], links: ['KeyX', 'Spijkermat'] } },
    lopen: { id: 'agent', naam: 'Agent te voet', k: { boven: ['KeyF', 'Halt roepen'] } },
  },
  brandweer: {
    auto: {
      id: 'brandweer',
      naam: 'Brandweerwagen',
      k: { L: ['KeyH', 'Sirene'], R: ['KeyF', 'Blussen en werken, vasthouden'] },
    },
  },
  ambulance: { auto: { id: 'ambulance', naam: 'Ambulance', k: { L: ['KeyH', 'Sirene'] } } },
  vleugelpak: {
    vliegen: {
      id: 'vleugelpak',
      naam: 'Vleugelpak',
      k: {
        ja: ['KeyE', 'Springen, parachute'],
        nee: ['ShiftLeft', 'Stuw'],
        ZR: ['ShiftLeft', 'Stuw'],
        ZL: WEG,
        links: ['KeyV', 'Beeld'],
      },
    },
  },
  sloop: { auto: { id: 'sloop', naam: 'Sloopderby', k: { neer: ['KeyK', 'Auto rechtzetten'] } } },
  buiten: { lopen: { id: 'buiten', naam: 'Buitenspelen', k: { ja: ['KeyE', 'Tikken, doen'] } } },
};

/** de knoppen van het spel dat loopt; steeds hetzelfde object, zodat de indeling maar één keer wordt uitgerekend */
export function voorSpel(vak) {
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
