// Pakt de trams, de karts en de kartbanen in die opnemen.mjs met --rij ja heeft opgenomen: rij.bin met de sporen en haltes, en in de map rij/
// de modellen en elke baan apart. switch/source/rijtuig.c leest het.
import { Schrijf } from './schrijf.mjs';

const VORM = 1;
export function schrijfRij(R, { bewaar, laag, schrijfDing }) {
  const w = new Schrijf(),
    S = R.tram?.spoor || [];
  w.u32(VORM, S.length);
  S.forEach(s => {
    w.tekst(s.nr || '').tekst(s.naar || '').u32(s.p.length).rij(Float32Array.from(s.p.flat()), 16).u32(s.st.length);
    for (const [n, ...v] of s.st) w.tekst(n).f32(...v);
  });
  const B = R.kart?.banen || [];
  w.u32(B.length);
  bewaar('rij.bin', w);
  if (S.length) {
    const u = new Schrijf();
    for (const L of R.tram.soorten) {
      const goed = L.filter(q => q.d);
      u.u32(goed.length);
      for (const q of goed) laag(u.u32(q.glas), q.d, ['iM0', 'iO']);
    }
    bewaar('rij/tram.bin', u);
  }
  const dingen = (o, L) => {
    const goed = L.filter(Boolean);
    o.u32(goed.length);
    for (const d of goed) schrijfDing(o, d);
  };
  if (R.tram?.cabine?.every(Boolean)) {
    const u = new Schrijf();
    dingen(u, R.tram.cabine);
    bewaar('rij/cabine.bin', u);
  }
  if (!B.length) return;
  const u = new Schrijf();
  u.u32(R.kart.romp.length);
  for (const L of R.kart.romp) dingen(u, L);
  const B0 = B.find(b => b.vMunt && b.vKist) || B[0],
    los = [...R.kart.los, B0.vMunt, B0.vKist];
  u.u32(los.length);
  for (const d of los) laag(u, d, ['iM0', 'iO']);
  bewaar('rij/kart.bin', u);
  B.forEach((b, i) => {
    const o = new Schrijf(),
      punten = L => o.u32(L.length).rij(Float32Array.from(L.flat()), 4 * (L[0]?.length || 1));
    o.tekst(b.naam).f32(b.L).u32(b.rij.length, b.rij[0].length).rij(Float32Array.from(b.rij.flat()), 4 * b.rij[0].length);
    punten(b.munt), punten(b.kist), punten(b.plaat), punten(b.schans);
    dingen(o, b.dingen);
    bewaar(`rij/baan${i}.bin`, o);
  });
}
