// De uitlegkaart met toetsen: wat je nu kunt doen, voor toetsenbord, controller of aanraakscherm.
import { uitlegToets } from '../../engine/kern/toetsen.js';
import { G } from '../../engine/kern/core.js';
import { rustig } from '../../engine/kern/rustig.js';
import { pl } from '../../engine/speler/player.js';
import { opTwee } from '../../engine/speler/doen.js';
import { $, el } from './basis.js';
import { saveSet } from './menu.js';
import { actief, apparaat, stelNr } from '../../engine/kern/invoer/pad.js';
import { indelingNu } from '../../engine/kern/invoer/acties.js';
import { zetKnop } from '../../engine/kern/invoer/knopbeeld.js';
import { t as tekst } from '../taal/index.js';

const VOLGORDE = 'ZR ZL onder rechts links boven L R op naarrechts neer naarlinks'.split(' ');
/** met een controller: dezelfde kaart, uit de tabel met knoppen van dit spel; twee knoppen voor hetzelfde staan op één regel */
function padRegels(e, p) {
  const I = indelingNu(p),
    R = [];
  for (const q of VOLGORDE) {
    const a = I.k[q];
    if (!a) continue;
    const r = R.find(r => r.a === a[0]);
    if (r) r.q.push(q);
    else R.push({ a: a[0], t: a[1], q: [q] });
  }
  /* meer regels zouden over het geld en de rondetijd rechtsboven vallen; het menu toont ze allemaal */
  for (const r of R.slice(0, document.body.dataset.hud === 'race' ? 7 : 8)) {
    const d = el('div', {}, r.t);
    for (const q of r.q) {
      const k = zetKnop(el('kbd'), q, p);
      k.dataset.vast = '';
      d.append(k);
    }
    e.append(d);
  }
}

/** alleen de kern: wat je in dit spel met deze auto of te voet echt nodig hebt. De volledige lijst staat in het menu bij Besturing */
const helpRegels = () => {
  const M = G.gameMode,
    m = pl.mode,
    eigen = G.spelHulp?.(m);
  /* het spel dat loopt mag zijn eigen regels geven (hulp in spel.js) */ if (eigen) return eigen;
  if (m === 'boat')
    return [
      [tekst('hulp.varen'), '← ↑ ↓ →'],
      [tekst('hulp.volGas'), 'Shift'],
      [tekst('hulp.zeil'), 'Spatie'],
      [tekst('hulp.vanBoord'), 'E'],
    ];
  if (m === 'walk')
    return G.combatAan?.()
      ? [
          [tekst('hulp.schieten'), 'Muisknoppen'],
          [tekst('hulp.herladen'), 'R'],
          [tekst('hulp.wapen'), '4 – 0'],
          [tekst('hulp.rennen'), 'Shift'],
        ]
      : pl.swim
        ? [
            [tekst('hulp.zwemmen'), '← ↑ ↓ →'],
            [tekst('hulp.borstcrawl'), 'Shift'],
            [tekst('hulp.kant'), 'Spatie'],
          ]
        : pl.fp
          ? [
              /* uit eigen ogen: zes regels, meer valt over het geld rechtsboven */
              [tekst('hulp.lopen'), 'W A S D Muis'],
              [tekst('hulp.springen'), 'Spatie'],
              [tekst('hulp.hurken'), 'Z'],
              [tekst('hulp.rennen'), 'Shift'],
              [tekst('hulp.instappen'), 'E'],
              [tekst('hulp.schoppen'), 'F'],
            ]
          : [
              [tekst('hulp.lopen'), '← ↑ ↓ →'],
              [tekst('hulp.rennen'), 'Shift'],
              [tekst('hulp.instappen'), 'E'],
              [tekst('hulp.oppakken'), 'E'],
              [tekst('hulp.schoppen'), 'F'],
              [tekst('hulp.manVrouw'), 'Y'],
            ];
  if (m === 'plane')
    return [
      [tekst('hulp.sturen'), '← ↑ ↓ → of Muis'],
      [tekst('hulp.gas'), 'W S'],
      [tekst('hulp.snel'), 'Shift'],
      [tekst('hulp.rook'), 'Spatie'],
      [tekst('hulp.cockpit'), 'V'],
      [tekst('hulp.toestel'), 'I'],
    ];
  if (m === 'drone')
    return [
      [tekst('hulp.foto'), 'F'],
      [tekst('hulp.vliegen'), '← ↑ ↓ →'],
      [tekst('hulp.hoogte'), 'Spatie C'],
      [tekst('hulp.sneller'), 'Shift'],
      [tekst('hulp.zoomen'), 'Muiswiel'],
      M === 'drone' ? [tekst('hulp.album'), 'I'] : [tekst('hulp.droneWeg'), 'P'],
    ];
  if (m === 'tram')
    return pl.tram?.drv
      ? [
          [tekst('hulp.rijdenRemmen'), '↑ ↓'],
          [tekst('hulp.deuren'), 'E'],
          [tekst('hulp.bel'), 'H'],
          [tekst('hulp.noodrem'), 'Spatie'],
          [tekst('hulp.lijn'), 'I'],
        ]
      : [
          [tekst('hulp.zitten'), 'E'],
          [tekst('hulp.stop'), 'H'],
          [tekst('hulp.buiten'), 'V'],
        ];
  if (m === 'bike')
    return [
      [tekst('hulp.trappen'), 'Shift'],
      [tekst('hulp.bel'), 'H'],
      [tekst('hulp.afstappen'), 'E'],
    ];
  if (m !== 'car') return null;
  if (G.busDienst)
    return [
      [tekst('hulp.deuren'), 'E'],
      [tekst('hulp.halterem'), 'Z'],
      [tekst('hulp.omroepen'), 'R'],
      [tekst('hulp.claxon'), 'H'],
      [tekst('hulp.lijn'), 'I'],
    ];
  return [
    [pl.car?.bel === 9 || pl.car?.kit === 'balk' ? tekst('hulp.sirene') : tekst('hulp.claxon'), 'H'],
    [tekst('hulp.driften'), 'Spatie'],
    [tekst('hulp.nitro'), 'Shift'],
    [tekst(opTwee() ? 'hulp.afstappen' : 'hulp.uitstappen'), 'E'],
  ];
};
/** onderaan altijd het beeld: 1 2 3 kiest op straat, bovenaf of miniatuur (de gekozen is gemarkeerd), en daaronder wat je binnen dat beeld nog kunt */
const BEELDEN = ['3d', 'top', 'iso'];
function beeldRegels(e, m) {
  if (G.gameMode === 'drone' || pl.mode === 'drone' || G.kijkVast?.()) return;
  const nu = G.kijkNu || '3d',
    heeft = k => m.some(r => r[1].split(' ').includes(k));
  const rij = el('div', { className: 'beeld' }, tekst('hulp.beeld.' + nu));
  BEELDEN.forEach((n, i) => {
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
        tekst('hulp.draaien'),
        el('kbd', { textContent: uitlegToets('Z') }),
        el('kbd', { textContent: uitlegToets('X') })
      )
    );
  else if (!heeft('V'))
    e.append(
      el(
        'div',
        {},
        pl.mode === 'walk' ? tekst('hulp.camera') : pl.fp ? tekst('hulp.buiten') : tekst('hulp.ogen'),
        el('kbd', { textContent: uitlegToets('V') })
      )
    );
}
export const help = (t = 14) => {
  const m = helpRegels(),
    e = $('help');
  e.replaceChildren();
  const pad = apparaat === 'pad' && actief();
  if (!m && !pad) return;
  if (pad) padRegels(e, pad);
  else
    for (const [a, k] of m)
      e.append(
        el(
          'div',
          {},
          a,
          ...k
            .split(' ')
            .filter(Boolean)
            .map(q =>
              q === 'of' ? el('i', { textContent: uitlegToets(q) }) : el('kbd', { textContent: uitlegToets(q) })
            )
        )
      );
  if (!pad) beeldRegels(e, m);
  helpK = helpStand();
  clearTimeout(help.t);
  e.style.opacity = 1;
  e.style.display = '';
  // eerst vervagen, dan echt weg: ook iets onzichtbaars kost op een zwak apparaat tekentijd
  if (G.set.toetsen === false)
    help.t = setTimeout(() => {
      e.style.opacity = 0;
      help.t = setTimeout(() => (e.style.display = 'none'), 600);
    }, t * 1000);
};
/** de sneltoetsen blijven in beeld en wisselen mee met wat je doet; F1 haalt ze weg */
let helpK = '';
const helpStand = () =>
  [
    apparaat,
    apparaat === 'pad' && actief()?.op + stelNr + indelingNu().id,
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
const gezien = new Set();
export const helpMee = () => {
  if (helpK === helpStand()) return;
  /* rustig beeld: de toetsen van elk vervoermiddel één keer per spel; daarna op F1 en in het menu */ const k = `${G.gameMode}|${pl.mode}`;
  if (rustig() && G.set.toetsen === false && gezien.has(k)) {
    helpK = helpStand();
    return;
  }
  gezien.add(k);
  help(8);
};
export const helpWissel = () => {
  G.set.toetsen = G.set.toetsen === false;
  saveSet();
  const c = $('s-toetsen');
  if (c) c.checked = G.set.toetsen;
  help(0);
};
