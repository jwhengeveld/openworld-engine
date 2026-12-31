// Pakt de trams, de treinen, de karts en de kartbanen in die opnemen.mjs met --rij ja heeft opgenomen: rij.bin met de sporen en haltes, en in de map rij/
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
  if (R.trein) schrijfTreinen(R.trein, { bewaar, laag, dingen });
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
/** switch/source/treinstel.c leest dit */
function schrijfTreinen(T, { bewaar, laag, dingen }) {
  const w = new Schrijf(),
    namen = Object.keys(T.maten),
    P = ['iM0', 'iO'];
  w.u32(VORM, T.spoor.length);
  for (const s of T.spoor) {
    w.u32(s.p.length).rij(Float32Array.from(s.p.flat()), 16).u32(s.st.length);
    for (const [n, a, b, kant, w0, w1] of s.st) w.tekst(n).f32((a + b) / 2, a, b, kant, w0, w1, 0);
    w.u32(s.dicht.length).f32(...s.dicht.flat());
  }
  w.u32(namen.length);
  for (const [i, n] of namen.entries()) {
    const m = T.maten[n];
    w.f32(m.kop, m.mid, ...m.draai, +m.deelt, m.hoog || 0, m.diep || 0);
    for (const d of T.types[i]) laag(w, d, P);
  }
  for (const d of T.stel) laag(w, d, P);
  w.u32(T.diensten.length);
  for (const d of T.diensten) {
    w.u32(namen.indexOf(d.type), d.n).f32(d.regel, d.ronde, d.fase).u32(d.ritten.length);
    for (const r of d.ritten) w.u32(r.spoor, r.V.length).f32(...r.V.flat());
  }
  w.u32(T.ritten.length);
  for (const r of T.ritten) w.tekst(r.naam).u32(r.spoor, namen.indexOf(r.type), r.n).f32(r.regel).u32(r.stop.length, ...r.stop);
  w.u32(T.over.length);
  for (const q of T.over) {
    w.f32(...q.wat).u32(q.punten.length);
    for (const [i, s] of q.punten) w.u32(i).f32(s);
    w.u32(q.bomen.length);
    for (const [p] of q.bomen) w.f32(...p);
    dingen(w, q.bomen.map(b => b[1]));
    dingen(w, q.lamp);
  }
  dingen(w, T.cabine);
  bewaar('rij/trein.bin', w);
}
