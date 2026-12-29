// De gewone indeling van een controller, per manier van bewegen. Een spel kan er per knop van afwijken (haak 'knoppen', docs/BESTURING.md).
// Links staat de knop: een plek uit padtabel.js, of 'ja' en 'nee' voor de knop die op dat merk bevestigt of teruggaat.
// Rechts [actie, uitleg]. Een actie is een vaste toets uit het spel ('KeyE') of een van de analoge acties hieronder.

/** acties met een sterkte van 0 tot 1; de rest is een toets die je indrukt en vasthoudt */
export const ANALOOG = new Set(['gas', 'rem', 'op', 'neer', 'vuur', 'richt', 'zoomIn', 'zoomUit', 'kijkL', 'kijkR']);
/** welke toets op het toetsenbord bij een analoge actie hoort, voor de plaatjes in beeld */
export const ALS_TOETS = { gas: 'KeyW', rem: 'KeyS', op: 'Space', neer: 'KeyC', vuur: 'KeyF' };

const OVERAL = {
  plus: ['Escape', 'Menu'],
  min: ['KeyM', 'Kaart'],
  op: ['Tab', 'Beeld: straat, bovenaf, miniatuur'],
  naarrechts: ['KeyI', 'Keuzes bij het spel'],
  RS: ['KeyV', 'Van buiten of uit eigen ogen'],
};
const RIJDEN = { ZR: ['gas', 'Gas'], ZL: ['rem', 'Remmen, achteruit'] };

/** stick: 'loop' (vooruit is vooruit), 'stuur' (alleen links en rechts) of 'vlieg' */
export const BASIS = {
  lopen: {
    naam: 'Te voet',
    stick: 'loop',
    k: {
      ...OVERAL,
      ja: ['KeyE', 'Doen: instappen, oppakken, praten'],
      nee: ['ShiftLeft', 'Rennen'],
      links: ['Space', 'Springen'],
      boven: ['KeyF', 'Schoppen'],
      L: ['KeyH', 'Groeten'],
      ZL: ['KeyB', 'Verrekijker'],
      ZR: ['ShiftLeft', 'Rennen'],
      LS: ['ShiftLeft', 'Rennen'],
    },
  },
  kijker: {
    naam: 'Verrekijker',
    stick: 'loop',
    k: {
      ...OVERAL,
      nee: ['KeyB', 'Verrekijker weg'],
      ZL: ['KeyB', 'Verrekijker weg'],
      L: ['zoomUit', 'Verder weg'],
      R: ['zoomIn', 'Dichterbij'],
      ja: ['KeyE', 'Doen'],
    },
  },
  zwemmen: {
    naam: 'In het water',
    stick: 'loop',
    k: { ...OVERAL, links: ['Space', 'Op de kant klimmen'], ja: ['KeyE', 'Doen'], nee: ['ShiftLeft', 'Borstcrawl'], ZR: ['ShiftLeft', 'Borstcrawl'] }, // prettier-ignore
  },
  auto: {
    naam: 'In de auto',
    stick: 'stuur',
    k: {
      ...OVERAL,
      ...RIJDEN,
      ja: ['Space', 'Handrem, driften'],
      R: ['Space', 'Handrem, driften'],
      nee: ['ShiftLeft', 'Nitro'],
      boven: ['KeyE', 'Uitstappen'],
      links: ['KeyV', 'Van buiten of uit eigen ogen'],
      L: ['KeyH', 'Claxon'],
      neer: ['KeyK', 'Terug op de weg'],
      naarlinks: ['KeyQ', 'Andere radiozender'],
    },
  },
  fiets: {
    naam: 'Op de fiets',
    stick: 'loop',
    k: { ...OVERAL, ...RIJDEN, ZR: ['gas', 'Trappen'], ZL: ['rem', 'Remmen'], nee: ['ShiftLeft', 'Harder trappen'], boven: ['KeyE', 'Afstappen'], L: ['KeyH', 'Bel'] }, // prettier-ignore
  },
  boot: {
    naam: 'In de boot',
    stick: 'loop',
    k: { ...OVERAL, ...RIJDEN, ZR: ['gas', 'Vooruit'], ZL: ['rem', 'Achteruit'], nee: ['ShiftLeft', 'Vol gas'], ja: ['Space', 'Zeil'], boven: ['KeyE', 'Van boord'] }, // prettier-ignore
  },
  reizen: {
    naam: 'Meerijden',
    stick: 'loop',
    k: { ...OVERAL, ja: ['KeyE', 'Zitten, uitstappen'], nee: ['ShiftLeft', 'Doorlopen'], L: ['KeyH', 'Op stop drukken'], links: ['KeyV', 'Van buiten kijken'] }, // prettier-ignore
  },
  tram: {
    naam: 'Trambestuurder',
    stick: 'stuur',
    k: {
      ...OVERAL,
      ZR: ['gas', 'Rijden'],
      ZL: ['rem', 'Remmen'],
      ja: ['KeyE', 'Deuren'],
      nee: ['Space', 'Noodrem'],
      L: ['KeyH', 'Bel'],
      links: ['KeyX', 'Ruitenwisser'],
      naarlinks: ['KeyZ', 'Zand strooien'],
      neer: ['KeyR', 'Achteruit rijden'],
    },
  },
  vliegen: {
    naam: 'Vliegen',
    stick: 'vlieg',
    k: {
      ...OVERAL,
      ZR: ['gas', 'Meer gas'],
      ZL: ['rem', 'Minder gas'],
      ja: ['Space', 'Rook'],
      nee: ['ShiftLeft', 'Extra snel'],
      links: ['KeyV', 'Cockpit'],
    },
  },
  drone: {
    naam: 'Drone',
    stick: 'loop',
    k: {
      plus: OVERAL.plus,
      min: OVERAL.min,
      ZR: ['op', 'Omhoog'],
      ZL: ['neer', 'Omlaag'],
      ja: ['KeyF', 'Foto maken'],
      nee: ['ShiftLeft', 'Sneller'],
      LS: ['ShiftLeft', 'Sneller'],
      L: ['zoomUit', 'Uitzoomen'],
      R: ['zoomIn', 'Inzoomen'],
      naarrechts: OVERAL.naarrechts,
      boven: ['KeyP', 'Drone weg'],
    },
  },
};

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
    k.L = ['kijkL', 'Naar links kijken'];
    k.R = ['kijkR', 'Naar rechts kijken'];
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
