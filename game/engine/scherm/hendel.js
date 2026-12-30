// De rijhendel op het scherm: omhoog is rijden, omlaag is remmen, en hij blijft staan waar je hem zet. Voor trein en tram.
const el = (n, c, x) => {
  const q = document.createElement(n);
  if (c) q.className = c;
  if (x) q.textContent = x;
  return q;
};
/** t = teksten { naam, rijden, remmen, noodrem, spatie }; zet(v) krijgt de stand van -1 tot 1, nood(aan) de noodrem. Geeft { hendel, nood, toon(v) } */
export function maakHendel(t, zet, nood) {
  const h = el('div', 'hendel'),
    kant = (x, toets) => {
      const q = el('em', '', x);
      q.append(el('kbd', '', toets));
      return q;
    },
    greep = el('i');
  h.setAttribute('role', 'slider');
  h.setAttribute('aria-label', t.naam);
  h.setAttribute('aria-valuemin', '-100');
  h.setAttribute('aria-valuemax', '100');
  h.append(kant(t.rijden, 'W'), greep, kant(t.remmen, 'S'));
  let pak = null;
  const naar = ev => {
    const r = h.getBoundingClientRect(),
      v = Math.max(-1, Math.min(1, 1 - (2 * (ev.clientY - r.top - 26)) / (r.height - 52)));
    zet(Math.abs(v) < 0.09 ? 0 : v);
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
  const k = el('button', 'noodrem', t.noodrem);
  k.type = 'button';
  k.append(el('kbd', '', t.spatie));
  const druk = v => ev => {
    nood(v);
    ev.preventDefault();
  };
  k.addEventListener('pointerdown', druk(true));
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) k.addEventListener(n, druk(false));
  let was = null;
  return {
    hendel: h,
    nood: k,
    toon(v) {
      const s = Math.round(v * 100);
      if (s === was) return;
      was = s;
      greep.style.transform = `translateY(${(-v * 48).toFixed(1)}px)`;
      greep.className = v > 0.03 ? 'rij' : v < -0.03 ? 'rem' : '';
      h.setAttribute('aria-valuenow', s);
    },
  };
}
