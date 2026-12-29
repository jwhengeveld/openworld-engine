// De meubels van een woning neerzetten: elke kamer krijgt wat erin hoort, tegen de muur of in het midden, en nooit zo dat je ergens niet meer kunt komen.
import { PI, HP } from '../kamer/vormen.js';
import { CEL, celBij, midden } from './omtrek.js';
import { loopveld, bereik } from './lopen.js';
import { HOOG } from './schil.js';

const KANT = [0, HP, PI, -HP];
/** richt de woning in; Z krijgt de zitplekken, L de ramen uit schil() */
export function* inrichten(kamer, P, st, ramen) {
  const { K, r, j, op, k, bx, b, bots, plantV, hlamp, bed_, plantje, kies, ac, af } = kamer,
    { R, id, kamers, deuren, doorgangen } = P,
    muren = [...P.buiten, ...P.muren],
    Z = (K.zit = []),
    // voor deuren en doorgangen blijft het vrij
    dicht = [
      ...deuren.map(q => ({ x: q.a + q.na * 0.6, z: q.b + q.nb * 0.6, w: 1.3, d: 1.3 })),
      ...doorgangen.map(g =>
        g.dwars ? { x: g.mid, z: g.lijn, w: g.breed, d: 1.5 } : { x: g.lijn, z: g.mid, w: 1.5, d: g.breed }
      ),
    ],
    start = [deuren[0].a + deuren[0].na * 0.7, deuren[0].b + deuren[0].nb * 0.7],
    doelen = [
      ...deuren.slice(1).map(q => [q.a + q.na * 0.7, q.b + q.nb * 0.7]),
      ...doorgangen.flatMap(g => [-0.6, 0.6].map(e => (g.dwars ? [g.mid, g.lijn + e] : [g.lijn + e, g.mid]))),
    ];
  const leeg = loopveld(R, muren, []),
    alles = () => {
      const v = leeg.slice();
      for (const q of K.box) {
        if (q.dun) continue;
        const i0 = Math.max(0, Math.ceil((q.x - q.w / 2 - 0.2 - R.a0) / CEL - 0.5)),
          i1 = Math.min(R.nx - 1, Math.floor((q.x + q.w / 2 + 0.2 - R.a0) / CEL - 0.5)),
          j0 = Math.max(0, Math.ceil((q.z - q.d / 2 - 0.2 - R.b0) / CEL - 0.5)),
          j1 = Math.min(R.ny - 1, Math.floor((q.z + q.d / 2 + 0.2 - R.b0) / CEL - 0.5));
        for (let y = j0; y <= j1; y++) for (let x = i0; x <= i1; x++) v[y * R.nx + x] = 0;
      }
      const af_ = bereik(R, v, ...start);
      return doelen.every(([a, c]) => {
        for (let x = -1; x <= 1; x++)
          for (let y = -1; y <= 1; y++) if (af_[celBij(R, a + x * CEL, c + y * CEL)] >= 0) return true;
        return false;
      });
    };
  const raakt = (p, q) => Math.abs(p.x - q.x) < (p.w + q.w) / 2 - 0.02 && Math.abs(p.z - q.z) < (p.d + q.d) / 2 - 0.02;
  /** ligt vak v helemaal in kamer nr? */
  const past = (v, nr) => {
    for (let x = v.x - v.w / 2 + 0.06; ; x += 0.24) {
      const X = Math.min(x, v.x + v.w / 2 - 0.06);
      for (let z = v.z - v.d / 2 + 0.06; ; z += 0.24) {
        const Q = Math.min(z, v.z + v.d / 2 - 0.06),
          c = celBij(R, X, Q);
        if (c < 0 || id[c] !== nr) return false;
        if (z >= v.z + v.d / 2 - 0.06) break;
      }
      if (x >= v.x + v.w / 2 - 0.06) break;
    }
    return true;
  };
  const vak = (x, z, h, w, d, voor = 0) => {
    // het vak van een meubel met de rug op (x, z), w breed, d diep, met `voor` meter vrije ruimte ervoor
    const s = Math.round(Math.sin(h)),
      c = Math.round(Math.cos(h)),
      m = (d + voor) / 2;
    return {
      x: x + s * m,
      z: z + c * m,
      w: Math.abs(c) * w + Math.abs(s) * (d + voor),
      d: Math.abs(s) * w + Math.abs(c) * (d + voor),
    };
  };
  const plaatsen = q => {
    const L = [];
    for (const c of q.cellen) {
      const [a, z] = midden(R, c);
      for (const h of KANT) {
        const s = Math.round(Math.sin(h)),
          k_ = Math.round(Math.cos(h));
        if (id[celBij(R, a - s * CEL, z - k_ * CEL)] === q.nr) continue;
        L.push([a - s * (CEL / 2 - 0.06), z - k_ * (CEL / 2 - 0.06), h]);
      }
    }
    return L;
  };
  /** Een meubel kan net iets groter uitvallen dan zijn vak. Sluit het zo een kamer af, dan loop je er liever langs dan dat je vastzit: de botsvakken vanaf n tellen niet mee */
  const vrijhouden = n => {
    if (K.box.length > n && !alles()) for (let i = n; i < K.box.length; i++) K.box[i].dun = 1;
  };
  /** zet een meubel tegen een muur van kamer q; o: { voor: vrije ruimte, hoog: niet voor een raam, bij: [x, z] liefst hier dichtbij }. Geeft de plek of null */
  const tegen = (q, w, d, f, o = {}) => {
    const L = (q.plek ||= plaatsen(q))
      .map(p => [p, o.bij ? Math.hypot(p[0] - o.bij[0], p[1] - o.bij[1]) + r() * 0.3 : r()])
      .sort((x, y) => x[1] - y[1]);
    let poging = 0;
    for (const [[x, z, h]] of L) {
      const v = vak(x, z, h, w, d),
        ruim = o.voor ? vak(x, z, h, w, d, o.voor) : v;
      if (dicht.some(p => raakt(v, p)) || K.box.some(p => raakt(ruim, p)) || !past(ruim, q.nr)) continue;
      if (o.hoog && ramen.some(p => Math.hypot(p.x - x, p.z - z) < (p.w + w) / 2)) continue;
      if (o.ok && !o.ok(x, z, h)) continue;
      const n = K.box.length;
      K.box.push({ ...v, proef: 1 });
      const goed = o.vrij || alles();
      K.box.length = n;
      if (!goed) {
        if (++poging > 6) return null;
        continue;
      }
      let S;
      op(x, z, h, () => (S = f()));
      if (!o.vrij) vrijhouden(n);
      if (Array.isArray(S)) zit(S, x, z, h);
      return { x, z, h };
    }
    return null;
  };
  const zit = (S, x, z, h) => {
    const c = Math.cos(h),
      q = Math.sin(h);
    for (const p of S) Z.push({ a: x + p.x * c + p.z * q, b: z - p.x * q + p.z * c, y: p.y || 0, f: h + (p.f || 0) });
  };
  /** zet een meubel vrij in kamer q, zo dicht mogelijk bij (x, z) */
  const los = (q, w, d, x, z, f, h = 0) => {
    const L = q.cellen
      .map(c => midden(R, c))
      .sort((p, s) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(s[0] - x, s[1] - z));
    for (const [a, c] of L.slice(0, 60)) {
      const dw = Math.abs(Math.sin(h)) > 0.5,
        v = { x: a, z: c, w: dw ? d : w, d: dw ? w : d };
      if (dicht.some(p => raakt(v, p)) || K.box.some(p => raakt(v, p)) || !past(v, q.nr)) continue;
      const n = K.box.length;
      K.box.push({ ...v });
      const goed = alles();
      K.box.length = n;
      if (!goed) continue;
      let S;
      op(a, c, h, () => (S = f()));
      vrijhouden(n);
      if (Array.isArray(S)) zit(S, a, c, h);
      return { x: a, z: c };
    }
    return null;
  };
  const hart = q => {
    let a = 0,
      c = 0;
    for (const i of q.cellen) {
      const [x, z] = midden(R, i);
      a += x;
      c += z;
    }
    return [a / q.cellen.length, c / q.cellen.length];
  };
  /** iets aan de muur, nooit over iets anders heen dat er al hangt */
  const hangt = [];
  const muurding = (q, w, f) => {
      const p = tegen(q, w, 0.06, f, {
        hoog: 1,
        vrij: 1,
        ok: (x, z) => hangt.every(m => Math.hypot(m.x - x, m.z - z) > (m.w + w) / 2 + 0.1),
      });
      if (p) hangt.push({ ...p, w });
      return p;
    },
    B = [10, 7, 6, 8]; // koffie en reisplaten: reclame voor een bril of een telefoon hangt niemand thuis op
  const keuken = q => {
    const w = q.m2 > 14 ? 2.7 : q.m2 > 8 ? 2.1 : 1.5,
      p =
        tegen(q, w, 0.64, () => kamer.keukenblok(w, st.keuken, st.rommel > 0.6), { voor: 0.8, hoog: 1 }) ||
        tegen(q, w, 0.64, () => kamer.keukenblok(w, st.keuken, st.rommel > 0.6, 0), { voor: 0.7 }) ||
        tegen(q, 1.3, 0.64, () => kamer.keukenblok(1.3, st.keuken, 0, 0), { voor: 0.6 });
    tegen(q, 0.64, 0.66, () => kamer.koelkast_(), { voor: 0.6, hoog: 1, bij: p ? [p.x, p.z] : hart(q) });
  };
  const eten = (q, bij) => {
    const n = q.m2 > 18 ? 6 : 4,
      w = n > 4 ? 1.8 : 1.25,
      p =
        los(q, w, 2.05, ...bij, () => kamer.eettafel(w, 0.85, n, st.oud ? 0 : r() < 0.5 ? 1 : 2), r() < 0.5 ? 0 : HP) ||
        los(q, 0.95, 1.75, ...bij, () => kamer.eettafel(0.85, 0.75, 2, 0));
    if (p) hlamp(p.x, p.z, 1.95, st.oud ? 2 : (r() * 4) | 0);
  };
  const zitten = q => {
    const i = (r() * 6) | 0,
      kl = st.bank;
    // eerst de televisie, dan de bank er recht tegenover
    let bank = null;
    for (const [bw, dist] of [
      [2.1, [2.6, 3, 3.4, 2.2]],
      [1.5, [2.2, 2.6, 1.9]],
    ]) {
      if (bank) break;
      const s = { p: null };
      const t = tegen(q, 1.4, 0.42, () => kamer.tvkast(1.4, i, st.oud), {
        hoog: 1,
        ok: (x, z, h) =>
          dist.some(D => {
            const X = x + Math.sin(h) * D,
              Q = z + Math.cos(h) * D,
              m = vak(X, Q, h, bw, 0.9),
              pad = vak(x, z, h, 1.2, D);
            // de bank kijkt terug naar de televisie: zijn rug ligt een halve bank verder
            if (
              !past(m, q.nr) ||
              !past(pad, q.nr) ||
              dicht.some(p => raakt(m, p)) ||
              K.box.some(p => raakt(m, p) || raakt(pad, p))
            )
              return false;
            const n = K.box.length;
            K.box.push({ ...m }, vak(x, z, h, 1.4, 0.42));
            const goed = alles();
            K.box.length = n;
            if (goed) s.p = [X + Math.sin(h) * 0.9, Q + Math.cos(h) * 0.9, h + PI, D];
            return goed;
          }),
      });
      if (!t || !s.p) continue;
      const [x, z, h, D] = s.p;
      let S;
      op(x, z, h, () => {
        S = kamer.zitbank(bw, kl, st.oud);
        if (st.rommel < 0.9)
          for (const e of [-1, 1]) kamer.kussen(e * (bw / 2 - 0.36), 0.66, 0.36, ac, 0, e * 0.2, 0.38);
      });
      zit(S, x, z, h);
      const mx = (x + t.x) / 2 - Math.sin(t.h) * 0.25,
        mz = (z + t.z) / 2 - Math.cos(t.h) * 0.25;
      const voor = K.box.length,
        plat = Math.abs(Math.sin(t.h)) > 0.5,
        tafel = { x: mx, z: mz, w: plat ? 0.5 : 0.95, d: plat ? 0.95 : 0.5 },
        tafelPast = D > 2 && !dicht.some(p => raakt(tafel, p));
      op(mx, mz, t.h, () => {
        kamer.kleedje(
          2.1,
          Math.min(1.7, D - 0.7),
          ac.map(q => q * 0.6 + 0.08),
          st.oud ? 5 : 0
        );
        if (tafelPast) kamer.salontafel(0.95, 0.5, st.rommel > 0.6);
      });
      vrijhouden(voor);
      bank = s.p;
    }
    if (!bank) tegen(q, 1.5, 0.92, () => kamer.zitbank(1.5, kl, st.oud), { voor: 0.6 });
    tegen(q, 1, 0.32, () => kamer.boekenkast(1, 2), { hoog: 1, voor: 0.5 });
    if (q.m2 > 16)
      tegen(
        q,
        0.8,
        0.9,
        () =>
          kamer.zitbank(
            0.8,
            ac.map(q => q * 0.8 + 0.03),
            st.oud
          ),
        { voor: 0.5 }
      );
    tegen(q, 0.4, 0.4, () => kamer.staanlamp());
    tegen(q, 0.55, 0.55, () => plantV(0, 0.28));
    if (st.rommel > 0.8) tegen(q, 0.45, 0.36, () => kamer.kratten(3));
    if (st.kind) los(q, 1.5, 1.4, ...hart(q), () => kamer.speelhoek());
  };
  // ---- eerst de gang of de hal: trap, toilet of lift, en wat er aan de muur hangt
  const gang = kamers.find(q => q.soort === 'gang' || q.soort === 'hal'),
    hal = gang?.soort === 'hal',
    q_ = P.dienst;
  // blijft alles bereikbaar met de trap erin? Zo niet, dan maar een gang zonder trap
  let trap = !!q_;
  if (q_) {
    const n = K.box.length;
    K.box.push({ x: (q_.a0 + q_.a1) / 2, z: (q_.b0 + q_.b1) / 2, w: q_.a1 - q_.a0, d: q_.b1 - q_.b0 });
    trap = alles();
    K.box.length = n;
    K.trap = trap;
  }
  if (trap) {
    // de trap begint bij de voordeur, achterin zit het toilet (of de lift)
    const h = q_.zij < 0 ? HP : -HP,
      rug = q_.zij < 0 ? q_.a0 : q_.a1,
      w = q_.a1 - q_.a0 - 0.08,
      l = q_.b1 - q_.b0,
      t = l - 1;
    op(rug, q_.b0 + t / 2, h, () => kamer.trap(w, t - 0.05, HOOG, q_.zij < 0));
    op(rug, q_.b1 - 0.5, h, () => kamer.hokje(1, w, HOOG, hal, st.oud ? [0.35, 0.22, 0.12] : [0.6, 0.6, 0.58]));
  }
  if (hal) {
    muurding(gang, 1.2, () => kamer.brievenbussen(4, 4));
    // de deuren van de buren blijven dicht; woning.js laat je er wel aanbellen
    K.buren = [];
    for (let i = 0; i < 2; i++) {
      const p = muurding(gang, 1.1, () =>
        kamer.dichtdeur(
          ac.map(v => v * 0.5 + 0.05),
          1
        )
      );
      if (p) {
        K.buren.push({ a: p.x + Math.sin(p.h) * 0.5, b: p.z + Math.cos(p.h) * 0.5 });
        dicht.push({ x: p.x, z: p.z, w: 1.2, d: 1.2 });
      }
    }
    tegen(gang, 0.55, 0.55, () => plantV(0, 0.28));
  } else if (gang) {
    const voor = [deuren[0].a, deuren[0].b];
    tegen(gang, 0.74, 0.36, () => kamer.meterkast(HOOG), { hoog: 1, bij: voor });
    muurding(gang, 1, () => kamer.kapstok(st.leeg ? 0 : 2 + ((r() * 3) | 0)));
    if (!st.leeg) {
      tegen(gang, 0.74, 0.3, () => kamer.schoenenrek(4 + ((r() * 5) | 0)), { bij: voor });
      muurding(gang, 0.5, () => kamer.schilderij(0.42, kies(B)));
    }
  }
  if (af()) yield;
  for (const q of kamers) {
    if (q === gang) continue;
    const m = hart(q);
    if (st.leeg) {
      if (/keuken|alles/.test(q.soort)) keuken(q);
      los(q, 1.2, 1, ...m, () => op(0, -0.45, 0, () => kamer.klus()));
      for (let i = 0; i < 3; i++) tegen(q, 0.55, 0.55, () => kamer.doos(0.4 + r() * 0.12, 0.3 + r() * 0.15));
    } else {
      if (q.soort === 'woonkamer') {
        zitten(q);
        if (q.m2 > 24) eten(q, m);
      } else if (q.soort === 'alles') {
        keuken(q);
        zitten(q);
        eten(q, m);
      } else if (q.soort === 'keuken') {
        keuken(q);
        eten(q, m);
        if (q.m2 > 12) tegen(q, 0.9, 0.32, () => kamer.boekenkast(0.9, 1.8, 0.3), { hoog: 1, voor: 0.5 });
      } else if (q.soort === 'werkkamer') {
        tegen(q, 1.3, 1.1, () => kamer.bureau((r() * 6) | 0));
        tegen(q, 1, 0.32, () => kamer.boekenkast(1, 2.1), { hoog: 1, voor: 0.5 });
        tegen(q, 0.55, 0.55, () => plantV(0, 0.28));
      } else if (q.soort === 'slaapkamer') {
        const w = q.m2 > 11 ? 1.5 : 0.95;
        tegen(q, w + 0.1, 2.06, () => op(0, 1.03, 0, () => bed_(w, 2)), { voor: 0.3 }) ||
          tegen(q, 1.05, 2.06, () => op(0, 1.03, 0, () => bed_(0.95, 2)));
        tegen(q, 1, 0.32, () => kamer.boekenkast(1, 2, 0.5), { hoog: 1, voor: 0.5 });
      } else if (q.soort === 'speelkamer') {
        los(q, 1.5, 1.4, ...m, () => kamer.speelhoek());
        tegen(q, 1, 0.32, () => kamer.boekenkast(1, 1.1, 0.3), { voor: 0.5 });
      } else if (q.soort === 'bijkeuken') {
        tegen(q, 0.64, 0.64, () => kamer.wasmachine(), { voor: 0.5 });
        tegen(q, 0.45, 0.36, () => kamer.kratten(2));
        tegen(q, 0.9, 0.32, () => kamer.boekenkast(0.9, 1.8, 0.1), { hoog: 1 });
      }
      for (let i = 0; i < (q.m2 > 15 ? 2 : 1); i++) muurding(q, 0.62, () => kamer.schilderij(0.5, kies(B)));
      if (st.rommel > 0.6) tegen(q, 0.45, 0.45, () => kamer.doos(0.38, 0.3));
      if (st.rommel > 0.4)
        for (let i = 0; i < 5; i++) {
          const [a, c] = midden(R, q.cellen[(r() * q.cellen.length) | 0]);
          k(kies([ac, [0.6, 0.58, 0.55], [0.1, 0.13, 0.25]]), 0.95);
          if (!K.box.some(p => raakt({ x: a, z: c, w: 0.4, d: 0.4 }, p)))
            b.at(a, 0.012, c, 0, r() * 3).rbox(0.3 + j(0.08), 0.024, 0.2, 0.01, 1);
        }
    }
    if (af()) yield;
  }
  // ---- ramen: gordijnen en iets op de vensterbank
  if (!st.leeg)
    for (const q of ramen)
      op(q.x, q.z, q.h, () => {
        k(st.oud ? [0.5, 0.42, 0.3] : r() < 0.5 ? ac.map(v => v * 0.7 + 0.1) : [0.6, 0.58, 0.54], 0.95);
        b.part = 10;
        for (const e of [-1, 1])
          for (let i = 0; i < 4; i++)
            b.at(e * (q.w / 2 + 0.16 - i * 0.075), (q.y1 + 0.32) / 2, 0.1 + (i % 2) * 0.025).rbox(
              0.085,
              q.y1 - 0.1,
              0.05,
              0.02,
              1
            );
        b.part = 0;
        k([0.1, 0.1, 0.1], 0.4, 0.5);
        bx(0, q.y1 + 0.13, 0.11, q.w + 0.6, 0.025, 0.025);
        if (r() < 0.75) plantje(j(q.w * 0.3), q.y0, 0.06, 0.7);
        if (r() < 0.35) plantje(j(q.w * 0.3), q.y0, 0.06, 0.55);
      });
  // ---- lampen aan het plafond
  for (const q of kamers) {
    const [a, c] = hart(q);
    if (id[celBij(R, a, c)] !== q.nr) continue;
    k([0.75, 0.74, 0.7], 0.5);
    kamer.cy(a, HOOG - 0.09, c, 0.17, 0.17, 0.09, 22);
    k([1, 0.9, 0.72]);
    b.part = 7;
    b.at(a, HOOG - 0.095, c).cyl(0.15, 0.15, 0.012, 22);
    b.part = 0;
  }
  void [bots];
}
