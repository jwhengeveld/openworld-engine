// Hoe de regen klinkt waar je bent: buiten vol, onder een dak dof met getik, binnen bijna weg. Alleen rekenwerk, zonder geluid.

/** per plek: hoeveel van de open regen, hoeveel getik op dak of glas, en tot hoe hoog (Hz) je het hoort */
export const PLEK = {
  buiten: { open: 1, tik: 0, hz: 14000 },
  voertuig: { open: 0.21, tik: 0.92, hz: 9000 },
  onderdak: { open: 0.14, tik: 0.7, hz: 3200 },
  binnen: { open: 0.03, tik: 0.08, hz: 2400 },
};

/** kamer = winkel of huis, garage = onder de grond, dak = onder een afdak, brug of in de passage */
export function regenPlek({ mode, kamer = false, garage = false, dak = false } = {}) {
  if (kamer || garage) return 'binnen';
  if (mode === 'car' || mode === 'tram') return 'voertuig';
  return dak ? 'onderdak' : 'buiten';
}

/** versterking van de open regen en het getik bij regen nat (0..1); schuil (0..1) trekt buiten naar onder een dak */
export function regenKlank(plek, nat, schuil = 0) {
  let p = PLEK[plek];
  if (plek === 'buiten' && schuil > 0) {
    const k = Math.min(1, schuil),
      q = PLEK.onderdak,
      m = (a, b) => a + (b - a) * k;
    p = { open: m(p.open, q.open), tik: m(p.tik, q.tik), hz: m(p.hz, q.hz) };
  }
  return { open: nat * 0.11 * p.open, tik: nat * 0.055 * p.tik, hz: p.hz };
}
