// Het lijnkaartje onder in beeld: lijn en bestemming, de haltes om je heen met waar je bent, het lampje "stopt" en de stopknop.
import { $, el, set, show } from '../scherm/basis.js';
import { reis, drukStop } from '../../engine/ov/reis.js';
import { uitlegToets } from '../../engine/kern/toetsen.js';

const N = 5;
let K = null,
  sleutel = '';
const hex = c =>
  '#' +
  c
    .slice(0, 3)
    .map(v =>
      Math.round(Math.pow(Math.min(1, Math.max(0, v)), 1 / 2.2) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('');
/** donkere of lichte letters op deze kleur */
const inkt = c => (0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2] > 0.18 ? '#14202b' : '#fff');

function bouw() {
  const lijn = el('b', { className: 'rz-lijn' }),
    naar = el('span', { className: 'rz-naar' }),
    wat = el('strong', { className: 'rz-wat' }),
    pop = el('i'),
    haltes = Array.from({ length: N }, () => el('li', {}, el('s'), el('span'))),
    baan = el('ol', { className: 'rz-baan' }, ...haltes, pop),
    kbd = el('kbd'),
    tekst = el('span', { textContent: 'Stop' }),
    knop = el('button', { type: 'button', className: 'rz-stop' }, tekst, kbd),
    e = el(
      'section',
      { id: 'reis', hidden: true, ariaLabel: 'Meerijden' },
      el('div', { className: 'rz-info' }, el('p', { className: 'rz-kop' }, lijn, naar, wat), baan),
      knop
    );
  knop.addEventListener('pointerdown', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    drukStop();
  });
  // met de tabtoets en Enter kan het ook
  knop.addEventListener('keydown', ev => {
    if (ev.code === 'Enter' || ev.code === 'Space') drukStop();
  });
  $('hud').append(e);
  return { e, lijn, naar, wat, pop, haltes, baan, kbd, tekst, knop };
}
/** een paar keer per seconde; `aan` is false als het kaartje weg moet */
export function toonKaartje(aan) {
  if (!aan) {
    if (K) show(K.e, false);
    return;
  }
  K ||= bouw();
  show(K.e, true);
  const { st, i } = reis,
    van = Math.max(0, Math.min(st.length - N, i - 1)),
    eind = i === st.length - 1,
    k = [reis.lijn, reis.naar, van, i, st.length, reis.soort].join('|');
  if (k !== sleutel) {
    sleutel = k;
    set(K.lijn, reis.lijn);
    K.lijn.style.background = hex(reis.kleur);
    K.lijn.style.color = inkt(reis.kleur);
    set(K.naar, `naar ${reis.naar}`);
    K.haltes.forEach((h, j) => {
      const n = st[van + j];
      show(h, n !== undefined);
      /* na een schuine streep mag de naam afbreken */ set(h.lastChild, (n || '').replaceAll('/', '/\u200b'));
      h.className = van + j < i ? 'was' : van + j === i ? 'nu' : '';
    });
  }
  set(K.wat, reis.staat ? `Halte ${st[i]}` : `${reis.stop ? 'Stopt bij' : eind ? 'Eindpunt' : 'Volgende'}: ${st[i]}`);
  const n = Math.min(N, st.length);
  K.baan.style.setProperty('--n', n);
  K.pop.style.left = `${(((reis.staat || !i ? i : i - 1 + reis.f) - van + 0.5) / n) * 100}%`;
  K.e.classList.toggle('stopt', reis.stop && !reis.staat);
  set(K.tekst, reis.stop && !reis.staat ? 'Stopt' : 'Stop');
  set(K.kbd, uitlegToets('H'));
  K.knop.disabled = reis.staat;
}
