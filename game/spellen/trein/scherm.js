// Wat er tijdens een treinrit op het scherm staat: de volgende halte met de rit als streep, de knoppen en voor de machinist de hendel.
import { G, clamp } from '../../engine/kern/core.js';
import { klok } from '../../engine/spoor/rit.js';

let e = null,
  K = {},
  F = {},
  t = 0,
  vorm = '';
const el = (n, c, x) => {
    const q = document.createElement(n);
    if (c) q.className = c;
    if (x) q.textContent = x;
    return q;
  },
  set = (q, x) => {
    if (q.textContent !== x) q.textContent = x;
  };
export function bouwScherm(f) {
  F = f;
  e = el('section');
  e.id = 'trein';
  e.hidden = true;
  e.setAttribute('aria-label', 'Treinrit');
  const bord = el('div', 'tr-bord');
  K = {
    kop: el('small'),
    naam: el('b'),
    sub: el('span'),
    lijn: el('div', 'tr-lijn'),
    punt: el('i'),
    voet: el('div', 'tr-voet'),
  };
  bord.append(K.kop, K.naam, K.sub, K.lijn, K.voet);
  const knop = (x, toets, doe) => {
    const b = el('button');
    b.type = 'button';
    b.append(el('span', '', x), el('kbd', '', toets));
    b.onclick = () => {
      doe();
      b.blur();
    };
    return b;
  };
  K.door = knop('Door naar volgend station', 'N', () => F.door());
  K.zicht = knop('Ander uitzicht', 'V', () => F.zicht());
  K.voet.append(K.zicht, K.door);
  // ---- de hendel: verticaal schuiven, met de vinger of de muis
  const h = (K.hendel = el('div', 'tr-hendel'));
  h.setAttribute('role', 'slider');
  h.setAttribute('aria-label', 'Hendel: omhoog is rijden, omlaag is remmen');
  h.setAttribute('aria-valuemin', '-100');
  h.setAttribute('aria-valuemax', '100');
  const kant = (x, toets) => {
    const q = el('em', '', x);
    q.append(el('kbd', '', toets));
    return q;
  };
  h.append(kant('Rijden', 'W'), (K.greep = el('i')), kant('Remmen', 'S'));
  let pak = null;
  const naar = ev => {
    const r = h.getBoundingClientRect(),
      v = clamp(1 - (2 * (ev.clientY - r.top - 26)) / (r.height - 52), -1, 1);
    F.hendel(Math.abs(v) < 0.09 ? 0 : v);
  };
  h.addEventListener('pointerdown', ev => {
    pak = ev.pointerId;
    h.setPointerCapture(pak);
    naar(ev);
    ev.preventDefault();
    ev.stopPropagation();
  });
  h.addEventListener('pointermove', ev => ev.pointerId === pak && naar(ev));
  for (const n of ['pointerup', 'pointercancel']) h.addEventListener(n, () => (pak = null));
  K.nood = el('button', 'tr-nood', 'Noodrem');
  K.nood.type = 'button';
  K.nood.append(el('kbd', '', 'Spatie'));
  const nood = v => ev => {
    F.nood(v);
    ev.preventDefault();
  };
  K.nood.addEventListener('pointerdown', nood(true));
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) K.nood.addEventListener(n, nood(false));
  K.wacht = el('div', 'tr-wacht');
  K.wacht.append(el('b'), el('span', '', 'Het land langs het spoor wordt neergezet'));
  e.append(bord, h, K.nood, K.wacht);
  document.getElementById('hud').append(e);
}
/** elk beeld aangeroepen, maar schrijft hooguit vijf keer per tel */
export function toonScherm(rit, nu, tip) {
  if (!e) return;
  const open = !!rit?.open;
  if (e.hidden === open) e.hidden = !open;
  document.body.classList.toggle('treinrit', open);
  document.body.classList.toggle('treinzelf', open && !!nu?.zelf);
  document.body.classList.toggle('treintip', open && !!tip);
  if (!open) return;
  const h = rit.hendel || 0;
  K.greep.style.transform = `translateY(${(-h * 48).toFixed(1)}px)`;
  K.greep.className = h > 0.03 ? 'rij' : h < -0.03 ? 'rem' : '';
  if (G.time - t < 0.2 && G.time >= t) return;
  t = G.time;
  const L = rit.loop,
    bij = L.bij >= 0 ? L.haltes[L.bij] : null,
    v = L.volgende,
    eind = L.bij === L.haltes.length - 1;
  K.wacht.hidden = rit.gereed;
  if (!rit.gereed) set(K.wacht.firstChild, L.bij >= 0 ? `Instappen in ${bij.naam}` : `U nadert ${v?.naam || ''}`);
  const laat = Math.round(L.laat / 60);
  set(
    K.kop,
    eind ? 'Eindpunt' : bij ? 'Nu in' : `Volgend station${nu.zelf && laat > 0 ? `, ${laat} min te laat` : ''}`
  );
  set(K.naam, (bij || v)?.naam || '');
  const rest = v ? Math.max(0, v.kop - L.s) : 0;
  set(
    K.sub,
    eind
      ? `Aangekomen om ${klok(rit.nu)}`
      : bij
        ? `Vertrek ${klok(rit.minuut + bij.af / 60)}`
        : `Aankomst ${klok(rit.minuut + v.aan / 60)}, nog ${rest > 950 ? (rest / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(rest / 10) * 10 + ' m'}`
  );
  // ---- de rit als streep met een stip per halte
  const nr = L.haltes.map(q => q.st).join();
  if (vorm !== nr) {
    vorm = nr;
    const a = L.haltes[0].s,
      b = L.haltes.at(-1).s;
    K.lijn.replaceChildren(
      ...L.haltes.map(q => {
        const p = el('u');
        p.style.left = ((q.s - a) / (b - a)) * 100 + '%';
        p.title = q.naam;
        return p;
      }),
      K.punt
    );
  }
  const a = L.haltes[0].s,
    b = L.haltes.at(-1).s;
  K.punt.style.left = clamp((L.s - L.lang / 2 - a) / (b - a), 0, 1) * 100 + '%';
  K.hendel.hidden = K.nood.hidden = !nu.zelf;
  K.hendel.setAttribute('aria-valuenow', Math.round(h * 100));
  K.door.hidden = nu.zelf || eind;
}
