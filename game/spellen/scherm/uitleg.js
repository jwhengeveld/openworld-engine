// De uitlegkaart met toetsen: wat je nu kunt doen, voor toetsenbord, controller of aanraakscherm.
import { uitlegToets } from '../../engine/kern/toetsen.js';
import { G } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { $, el } from './basis.js';
import { saveSet } from './menu.js';

/** alleen de kern: wat je in dit spel met deze auto of te voet echt nodig hebt. De volledige lijst staat in het menu bij Besturing */
const helpRegels = () => {
  const M = G.gameMode,
    m = pl.mode,
    eigen = G.spelHulp?.(m);
  /* het spel dat loopt mag zijn eigen regels geven (hulp in spel.js) */ if (eigen) return eigen;
  if (m === 'boat')
    return [
      ['Varen', '← ↑ ↓ →'],
      ['Vol gas', 'Shift'],
      ['Zeil', 'Spatie'],
      ['Van boord', 'E'],
    ];
  if (m === 'walk')
    return G.combatAan?.()
      ? [
          ['Schieten en richten', 'Muisknoppen'],
          ['Herladen', 'R'],
          ['Ander wapen', '4 – 0'],
          ['Rennen', 'Shift'],
        ]
      : pl.swim
        ? [
            ['Zwemmen', '← ↑ ↓ →'],
            ['Borstcrawl', 'Shift'],
            ['Op de kant klimmen', 'Spatie'],
          ]
        : [
            ['Lopen', '← ↑ ↓ →'],
            ['Rennen', 'Shift'],
            ['Instappen, winkel in', 'E'],
            ['Oppakken, neerzetten, gooien', 'E'],
            ['Schoppen', 'F'],
            ['Man of vrouw', 'Y'],
          ];
  if (m === 'plane')
    return [
      ['Sturen', '← ↑ ↓ → of Muis'],
      ['Meer of minder gas', 'W S'],
      ['Extra snel', 'Shift'],
      ['Rook', 'Spatie'],
      ['Cockpit', 'V'],
      ['Ander toestel', 'I'],
    ];
  if (m === 'drone')
    return [
      ['Foto maken', 'F'],
      ['Vliegen', '← ↑ ↓ →'],
      ['Omhoog en omlaag', 'Spatie C'],
      ['Sneller', 'Shift'],
      ['Zoomen', 'Muiswiel'],
      M === 'drone' ? ['Album en licht', 'I'] : ['Drone weg', 'P'],
    ];
  if (m === 'tram')
    return pl.tram?.drv
      ? [
          ['Rijden en remmen', '↑ ↓'],
          ['Deuren', 'E'],
          ['Bel', 'H'],
          ['Noodrem', 'Spatie'],
          ['Andere lijn', 'I'],
        ]
      : [
          ['Zitten, uitstappen', 'E'],
          ['Stop', 'H'],
          ['Van buiten kijken', 'V'],
        ];
  if (m === 'bike')
    return [
      ['Harder trappen', 'Shift'],
      ['Bel', 'H'],
      ['Afstappen', 'E'],
    ];
  if (m !== 'car') return null;
  if (G.busDienst)
    return [
      ['Deuren', 'E'],
      ['Halterem', 'Z'],
      ['Omroepen', 'R'],
      ['Claxon', 'H'],
      ['Andere lijn', 'I'],
    ];
  return [
    [pl.car?.bel === 9 || pl.car?.kit === 'balk' ? 'Sirene' : 'Claxon', 'H'],
    ['Driften', 'Spatie'],
    ['Nitro', 'Shift'],
    ['Uitstappen', 'E'],
  ];
};
export const help = (t = 14) => {
  const m = helpRegels(),
    e = $('help');
  e.replaceChildren();
  if (!m) return;
  for (const [a, k] of m)
    e.append(
      el(
        'div',
        {},
        a,
        ...k
          .split(' ')
          .filter(Boolean)
          .map(q => (q === 'of' ? el('i', { textContent: 'of' }) : el('kbd', { textContent: uitlegToets(q) })))
      )
    );
  helpK = helpStand();
  clearTimeout(help.t);
  e.style.opacity = 1;
  if (G.set.toetsen === false) help.t = setTimeout(() => (e.style.opacity = 0), t * 1000);
};
/** de sneltoetsen blijven in beeld en wisselen mee met wat je doet; F1 haalt ze weg */
let helpK = '';
const helpStand = () =>
  [
    pl.mode,
    !!pl.swim,
    !!pl.tram?.drv,
    G.busDienst,
    G.gameMode,
    G.combatAan?.(),
    G.keuzes?.().length,
    (G.kijkNu || '3d') === '3d',
    G.kartActive,
    G.dienstFase?.(),
    pl.car?.bel,
    pl.car?.kit,
  ].join();
export const helpMee = () => {
  if (helpK !== helpStand()) help(8);
};
export const helpWissel = () => {
  G.set.toetsen = G.set.toetsen === false;
  saveSet();
  const c = $('s-toetsen');
  if (c) c.checked = G.set.toetsen;
  help(0);
};
