import { t } from '../../taal/index.js';
// De gewone indeling van een controller, per manier van bewegen. Een spel kan er per knop van afwijken (haak 'knoppen', docs/BESTURING.md).
// Links staat de knop: een plek uit padtabel.js, of 'ja' en 'nee' voor de knop die op dat merk bevestigt of teruggaat.
// Rechts [actie, uitleg]. Een actie is een vaste toets uit het spel ('KeyE') of een van de analoge acties hieronder.

/** acties met een sterkte van 0 tot 1; de rest is een toets die je indrukt en vasthoudt */
export const ANALOOG = new Set(['gas', 'rem', 'op', 'neer', 'vuur', 'richt', 'zoomIn', 'zoomUit', 'kijkL', 'kijkR']);
/** welke toets op het toetsenbord bij een analoge actie hoort, voor de plaatjes in beeld */
export const ALS_TOETS = { gas: 'KeyW', rem: 'KeyS', op: 'Space', neer: 'KeyC', vuur: 'KeyF' };

let basis = null;
/** de gewone indelingen; pas gemaakt als de taal binnen is. stick: 'loop' (vooruit is vooruit), 'stuur' (alleen links en rechts) of 'vlieg' */
export const BASIS = () => (basis ||= maakBasis());
function maakBasis() {
  const OVERAL = {
    plus: ['Escape', t('knop.menu')],
    min: ['KeyM', t('knop.kaart')],
    op: ['Tab', t('knop.beeld')],
    naarrechts: ['KeyI', t('knop.keuzes')],
    RS: ['KeyV', t('knop.ogen')],
  };
  const RIJDEN = { ZR: ['gas', t('knop.gas')], ZL: ['rem', t('knop.remAchteruit')] };

  return {
    lopen: {
      naam: t('knop.vak.lopen'),
      stick: 'loop',
      k: {
        ...OVERAL,
        ja: ['KeyE', t('knop.doenAlles')],
        nee: ['ShiftLeft', t('knop.rennen')],
        links: ['Space', t('knop.springen')],
        boven: ['KeyF', t('knop.schoppen')],
        L: ['KeyH', t('knop.groeten')],
        neer: ['KeyZ', t('knop.hurken')],
        ZL: ['KeyB', t('knop.kijker')],
        ZR: ['ShiftLeft', t('knop.rennen')],
        LS: ['ShiftLeft', t('knop.rennen')],
      },
    },
    kijker: {
      naam: t('knop.kijker'),
      stick: 'loop',
      k: {
        ...OVERAL,
        nee: ['KeyB', t('knop.kijkerWeg')],
        ZL: ['KeyB', t('knop.kijkerWeg')],
        L: ['zoomUit', t('knop.verderWeg')],
        R: ['zoomIn', t('knop.dichterbij')],
        ja: ['KeyE', t('knop.doen')],
      },
    },
    zwemmen: {
      naam: t('knop.vak.zwemmen'),
      stick: 'loop',
      k: { ...OVERAL, links: ['Space', t('knop.kant')], ja: ['KeyE', t('knop.doen')], nee: ['ShiftLeft', t('knop.borstcrawl')], ZR: ['ShiftLeft', t('knop.borstcrawl')] }, // prettier-ignore
    },
    auto: {
      naam: t('knop.vak.auto'),
      stick: 'stuur',
      k: {
        ...OVERAL,
        ...RIJDEN,
        ja: ['Space', t('knop.driften')],
        R: ['Space', t('knop.driften')],
        nee: ['ShiftLeft', t('knop.nitro')],
        boven: ['KeyE', t('knop.uitstappen')],
        links: ['KeyV', t('knop.ogen')],
        L: ['KeyH', t('knop.claxon')],
        neer: ['KeyK', t('knop.opWeg')],
        naarlinks: ['KeyQ', t('knop.radio')],
      },
    },
    fiets: {
      naam: t('knop.vak.fiets'),
      stick: 'loop',
      k: { ...OVERAL, ...RIJDEN, ZR: ['gas', t('knop.trappen')], ZL: ['rem', t('knop.remmen')], nee: ['ShiftLeft', t('knop.harder')], boven: ['KeyE', t('knop.afstappen')], L: ['KeyH', t('knop.bel')] }, // prettier-ignore
    },
    boot: {
      naam: t('knop.vak.boot'),
      stick: 'loop',
      k: { ...OVERAL, ...RIJDEN, ZR: ['gas', t('knop.vooruit')], ZL: ['rem', t('knop.achteruit')], nee: ['ShiftLeft', t('knop.volGas')], ja: ['Space', t('knop.zeil')], boven: ['KeyE', t('knop.vanBoord')] }, // prettier-ignore
    },
    reizen: {
      naam: t('knop.vak.reizen'),
      stick: 'loop',
      k: { ...OVERAL, ja: ['KeyE', t('knop.zitten')], nee: ['ShiftLeft', t('knop.doorlopen')], L: ['KeyH', t('knop.stop')], links: ['KeyV', t('knop.buiten')] }, // prettier-ignore
    },
    tram: {
      naam: t('knop.vak.tram'),
      stick: 'stuur',
      k: {
        ...OVERAL,
        ZR: ['gas', t('knop.rijden')],
        ZL: ['rem', t('knop.remmen')],
        ja: ['KeyE', t('knop.deuren')],
        nee: ['Space', t('knop.noodrem')],
        L: ['KeyH', t('knop.bel')],
        links: ['KeyX', t('knop.wisser')],
        naarlinks: ['KeyZ', t('knop.zand')],
        neer: ['KeyR', t('knop.achteruitRijden')],
      },
    },
    vliegen: {
      naam: t('knop.vak.vliegen'),
      stick: 'vlieg',
      k: {
        ...OVERAL,
        ZR: ['gas', t('knop.meerGas')],
        ZL: ['rem', t('knop.minderGas')],
        ja: ['Space', t('knop.rook')],
        nee: ['ShiftLeft', t('knop.snel')],
        links: ['KeyV', t('knop.cockpit')],
      },
    },
    drone: {
      naam: t('knop.vak.drone'),
      stick: 'loop',
      k: {
        plus: OVERAL.plus,
        min: OVERAL.min,
        ZR: ['op', t('knop.omhoog')],
        ZL: ['neer', t('knop.omlaag')],
        ja: ['KeyF', t('knop.foto')],
        nee: ['ShiftLeft', t('knop.sneller')],
        LS: ['ShiftLeft', t('knop.sneller')],
        L: ['zoomUit', t('knop.uitzoomen')],
        R: ['zoomIn', t('knop.inzoomen')],
        naarrechts: OVERAL.naarrechts,
        boven: ['KeyP', t('knop.droneWeg')],
      },
    },
  };
}

/** hoe de speler nu beweegt, als sleutel van BASIS */
export const vakVan = (pl, kijker = false) =>
  !pl
    ? 'lopen'
    : pl.mode === 'car'
      ? 'auto'
      : pl.mode === 'bike'
        ? 'fiets'
        : pl.mode === 'boat'
          ? 'boot'
          : pl.mode === 'plane'
            ? 'vliegen'
            : pl.mode === 'drone'
              ? 'drone'
              : pl.mode === 'tram'
                ? pl.tram?.drv
                  ? 'tram'
                  : 'reizen'
                : pl.swim
                  ? 'zwemmen'
                  : kijker
                    ? 'kijker'
                    : 'lopen';

/** een spel geeft { id, naam, stick, k }; k gaat per knop voor de gewone indeling, null haalt een knop weg */
export function voeg(basis, eigen) {
  if (!eigen) return basis;
  const k = eigen.alleen ? { ...eigen.k } : { ...basis.k, ...eigen.k };
  for (const p in k) if (!k[p]) delete k[p];
  return { ...basis, ...eigen, k };
}
/** een losse Joy-Con heeft geen tweede stick, geen trekkers en geen kruisje: gas en rem gaan naar de ronde knoppen, de rest schuift op */
export function voorLos(I) {
  const o = I.k,
    k = { ja: o.ja, nee: o.nee, links: o.links, boven: o.boven, L: o.L, R: o.R, min: o.min, plus: o.plus, LS: o.RS };
  const op = o.ZR?.[0] === 'gas' || o.ZR?.[0] === 'op';
  if (op) {
    const vrij = q => q && q[0] !== o.ZR[0] && q[0] !== o.ZL?.[0] && q;
    Object.assign(k, { ja: o.ZR, nee: o.ZL, R: vrij(o.ja) || o.R, links: vrij(o.nee) || o.links });
  } else if (I.stick === 'loop') {
    k.L = ['kijkL', t('knop.kijkLinks')];
    k.R = ['kijkR', t('knop.kijkRechts')];
    k.ZL = k.ZR = o.L;
  }
  for (const p in k) if (!k[p]) delete k[p];
  return { ...I, k };
}
/** ruilt knoppen zoals de speler dat zelf heeft ingesteld: { plek: plek waar de actie vandaan komt } */
export function ruil(k, eigen) {
  if (!eigen) return k;
  const uit = {};
  for (const p of new Set([...Object.keys(k), ...Object.keys(eigen)])) {
    const q = k[eigen[p] || p];
    if (q) uit[p] = q;
  }
  return uit;
}
/** zet de actie van knop `van` op knop `naar`; de twee ruilen, dus er valt nooit iets weg */
export function wisselKnop(eigen, van, naar) {
  const E = { ...eigen },
    a = E[van] || van,
    b = E[naar] || naar;
  E[van] = b;
  E[naar] = a;
  for (const p in E) if (E[p] === p) delete E[p];
  return Object.keys(E).length ? E : undefined;
}
