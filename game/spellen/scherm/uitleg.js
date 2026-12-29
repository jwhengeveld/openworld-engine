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
/** onderaan altijd het beeld: 1 2 3 kiest op straat, bovenaf of miniatuur (de gekozen is gemarkeerd), en daaronder wat je binnen dat beeld nog kunt */
const BEELDEN = [
  ['3d', 'Op straat'],
  ['top', 'Bovenaf'],
  ['iso', 'Miniatuur'],
];
function beeldRegels(e, m) {
  if (G.gameMode === 'drone' || pl.mode === 'drone') return;
  const nu = G.kijkNu || '3d',
    heeft = k => m.some(r => r[1].split(' ').includes(k));
  const rij = el('div', { className: 'beeld' }, BEELDEN.find(b => b[0] === nu)[1]);
  BEELDEN.forEach(([n], i) => {
    const k = el('kbd', { textContent: String(i + 1) });
    if (n === nu) k.className = 'aan';
    rij.append(k);
  });
  e.append(rij);
  if (nu !== '3d')
    e.append(
      el(
        'div',
        {},
        'Draaien',
        el('kbd', { textContent: uitlegToets('Z') }),
        el('kbd', { textContent: uitlegToets('X') })
      )
    );
  else if (!heeft('V'))
    e.append(
      el('div', {}, pl.fp ? 'Van buiten kijken' : 'Uit eigen ogen', el('kbd', { textContent: uitlegToets('V') }))
    );
}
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
  beeldRegels(e, m);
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
    G.kijkNu || '3d',
    !!pl.fp,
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
