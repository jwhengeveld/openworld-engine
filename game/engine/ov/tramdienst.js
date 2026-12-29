// Welke tram welke rit rijdt: de echte dienstregeling, de remise, keren aan het eindpunt en ruimte houden.
import { rand, G, clamp, lerp } from '../kern/core.js';
import { voorrang } from '../wereld/net.js';
import { pl } from '../speler/player.js';
import { ui } from '../kern/melding.js';
import { live, stand as ritStand, vertrek, totVertrek } from '../kern/live.js';
import { TR, DEST, NR, tracks, nieuw, HEEN, TERUG, BLOK, op, tp, lim, kort, kop } from './rijlijn.js';
import { pick, pose, trams, PER } from './tram.js';
import { LEN, SEATS, KEER, label, info } from './tramvorm.js';
import { movers, openDoors, instap, busy, guest } from './tramreizigers.js';
import { t as tekst } from '../taal/index.js';

/** kiest een eindtekst voor richting w, of een standaardzin over het einde */
export const einde = w => pick(TR.einde?.[w] || [tekst('ov.eindeWereld')]);
/** kop maken op het eindpunt: de achterkant wordt de voorkant, iedereen blijft staan waar die staat */
export function keer(t) {
  const o = tracks[t.k],
    n = tracks[t.k ^ 1],
    mijn = pl.tram === t && pl.mode === 'tram',
    pax = SEATS.map(() => null);
  t.pax.forEach((h, i) => {
    if (h) pax[KEER[i]] = h;
  });
  for (const h of movers) if (h.tram === t && h.end === 'zit') h.slot = KEER[h.slot];
  Object.assign(t, {
    k: n.k,
    p: n.p,
    L: n.L,
    st: n.st,
    s:
      nieuw && Math.hypot(o.p.at(-1).x - n.p[0].x, o.p.at(-1).z - n.p[0].z) > 1
        ? n.st[0].s /* geen wissel in de bron: hij vertrekt van het andere spoor */
        : o.L - (t.s - LEN),
    pax,
    dest: DEST[n.k],
    last: null,
    gong: null,
    v: 0,
    kant: -t.kant,
    at: t.at ? n.st[0] : null,
  });
  pose(t);
  info(t, `Lijn ${NR[t.k]} richting ${t.dest}`);
  label();
  if (mijn) {
    if (pl.sit) {
      pl.slot = KEER[pl.slot];
      pl.sit = SEATS[pl.slot];
    }
    pl.tu = LEN - pl.tu;
    pl.tw = -pl.tw;
    pl.tr0 = 0;
  }
}
/** geeft aan of tram t meer dan 260 meter van de speler is */
export const verWeg = t => Math.hypot(t.m[3].x - pl.x, t.m[3].z - pl.z) > 260;
/** aan de rand van de kaart keert de tram: naar het andere spoor, andere kant op */
export function flip(t) {
  const rim = c => {
    for (const q of c.p) if (rand(q.x, q.z) > -2) return q.s + 4;
    return 100;
  };
  const to = tracks[t.k ^ 1],
    s = rim(to);
  for (const o of trams)
    if (o !== t && !o.uit && (nieuw ? o.k === to.k : !(o.k & 1) === !(to.k & 1)) && Math.abs(o.s - s) < 95)
      echt() ? naarStal(o) : put(o, tracks[t.k], tracks[t.k].L - 30);
  los(t);
  t.leeg = 0;
  put(t, to, s);
}
/** zet tram t op spoor c op afstand s en werkt bestemming en borden bij */
export const put = (t, c, s) => {
  Object.assign(t, {
    k: c.k,
    p: c.p,
    L: c.L,
    st: c.st,
    s,
    last: null,
    at: null,
    dwell: 0,
    open: 0,
    opening: false,
    dest: DEST[c.k],
    gong: null,
  });
  pose(t);
  t.info = `Lijn ${NR[c.k]} richting ${t.dest}`;
  label();
};
/** vrije ruimte voor de tram: voorligger, samenvoegend spoor en het eindpunt waar er maar een tegelijk in mag */
export function ruimte(t) {
  let r = 1e9;
  for (const o of trams) {
    if (o === t || o.uit) continue;
    if (o.k === t.k) {
      if (o.s > t.s) r = Math.min(r, o.s - LEN - t.s);
    } else if ((o.k ^ t.k) === 2) {
      if (t.k & 1) {
        const u = t.s - t.L,
          v = o.s - o.L;
        if (v > -TERUG - 70 && u > -TERUG - 260 && (v > u || (v === u && o.id < t.id))) r = Math.min(r, v - LEN - u);
      } else if (o.s > t.s && t.s < HEEN && o.s - LEN < HEEN + 8) r = Math.min(r, o.s - LEN - t.s);
    } else if (nieuw && (o.k ^ t.k) !== 1)
      for (let u = 0; u <= LEN; u += LEN / 4) {
        const v = op(t.k, o.k, o.s - u);
        if (v > t.s) r = Math.min(r, v - t.s);
      }
    if (tracks[t.k].eind) {
      const B = BLOK[t.k];
      if (t.s < B.voor + 3 && ((o.k === t.k && o.s > B.voor + 3) || (o.k === (t.k ^ 1) && o.s < B.uit)))
        r = Math.min(r, B.voor - t.s + 6);
    }
  }
  return r;
}
export let fadeT = 0;
/** dooft het beeld, voert f uit en laat het beeld terugkomen */
export const fade = f => {
  const e = document.getElementById('fade');
  e.classList.add('on');
  fadeT = 1;
  const g = () => {
    f();
    e.classList.remove('on');
    fadeT = 0;
  };
  G.debug ? g() : setTimeout(g, 480);
};
/** laat een tram zelf rijden, stoppen, instappen en keren aan het eindpunt */
export function auto(t, dt, nx, ahead, p) {
  let vt = lim(t, t.s);
  if (t.v > 0.6 && (t.lt = (t.lt || 0) - dt) < 0) {
    t.lt = 0.5;
    const m = t.m[0];
    voorrang(m.x, m.z, Math.cos(m.h), -Math.sin(m.h), 130);
  }
  if (t.dwell > 0) {
    t.dwell -= dt;
    vt = 0;
    t.v = 0;
    if (t.at?.eind && t.dwell < 10) {
      if (t.rit) t.rit.af = true;
      /* gereden, ook als hij een halve minuut te vroeg is: niet nog eens inzetten */ los(t);
      t.leeg = 0;
      keer(t);
      t.dwell = 24;
      if (echt() && !volgendeRit(t)) geenDienst(t);
      if (!t.leeg) instap(t, t.at, verWeg(t));
    }
    if (t.opening && t.dwell < 2 && t.dwell > 1.6 && nogWacht(t) > 2) t.dwell = 2;
    if (t.dwell <= 1.6 && t.opening) {
      if (busy(t)) t.dwell = 1.6;
      else {
        t.opening = false;
      }
    }
    if (t.dwell <= 0) {
      const st = t.at;
      t.last = st;
      t.at = null;
      if (t.rit && st && slotHalte(t.rit, st)) {
        t.rit.af = true;
        geenDienst(t);
        if (pl.tram === t && pl.mode === 'tram') ui.toast(tekst('ov.remise'));
      } else if (!t.leeg) info(t, `Lijn ${NR[t.k]} richting ${t.dest}`);
      G.tramBell?.(t);
    }
  } else {
    if (t.rit && echt()) {
      const r = t.rit,
        s = doel(r),
        e = s - t.s;
      if (!(nx && s > nx.s - 3)) vt = clamp(r.tempo + e * 0.22, e < -25 ? 1.5 : 4, vt * (e > 30 ? 1.3 : 1.06));
      else vt *= 1.12;
    }
    if (nx) {
      const d = nx.s - t.s;
      vt = Math.min(vt, Math.sqrt(Math.max(0, d) * 2 * 1.1) + 0.15);
      if (d < 0.35) {
        t.dwell = echt() ? 10 : 17;
        if (t.rit && !slotHalte(t.rit, nx) && t.dest === 'Geen dienst') {
          koppel(t, t.rit);
          label();
        }
        openDoors(t, nx);
        info(t, nx.n);
      }
    }
  }
  if (ahead < 400) vt = Math.min(vt, Math.sqrt(Math.max(0, ahead - 6) * 2));
  let blk = false;
  if (p && p.mode !== 'tram')
    for (const d of [3, 7, 12, 18]) {
      if (d > 4 + t.v * 1.6) break;
      const q = tp(t, t.s + d);
      if (Math.hypot(p.x - q[0], p.z - q[2]) < 2.6) blk = true;
    }
  if (blk) {
    vt = 0;
    if (!t.b || G.time - t.b > 3) {
      t.b = G.time;
      G.tramBell?.(t);
    }
  }
  t.v = Math.max(0, t.v + clamp(vt - t.v, -(blk ? 4 : 1.6) * dt, 1.1 * dt));
  t.s += t.v * dt;
}
// ================= de echte dienstregeling: elke tram op straat rijdt een rit die nu ook echt rijdt
/** live en de dienstregeling is binnen */
export const echt = () => live.aan && live.haltes.length > 0,
  /** deel tussen 0 en 0,85 dat aangeeft hoe druk het nu is */
  spits = () => {
    const h = G.hour,
      b = (m, s) => Math.exp(-(((h - m) / s) ** 2));
    return h > 1 && h < 5
      ? 0
      : clamp(0.12 + 0.62 * b(8, 1.4) + 0.7 * b(16.8, 2) + 0.4 * b(12.5, 3.4) + 0.16 * b(21, 2), 0, 0.85);
  };
/** rit op ons spoor: de rijlijn en per halte [meters in de dienstregeling, plek van de kop op het spoor, volgnummer in de rit, halte] */
function opSpoor(p) {
  if (p.sp !== undefined) return p.sp;
  let best = null;
  for (const t of tracks) {
    if (NR[t.k] !== p.L[1]) continue;
    const K = [];
    let m = 0;
    for (const q of t.st)
      for (let j = m; j < p.h.length; j++) {
        const h = p.h[j] >= 0 && live.haltes[p.h[j]];
        if (h && Math.hypot(h.x - q.P.x, h.z - q.P.z) < 70) {
          K.push([p.d[j], q.s, j, q]);
          m = j + 1;
          break;
        }
      }
    if (!best || K.length > best.K.length) best = { k: t.k, K };
  }
  return (p.sp = best && best.K.length > 1 ? best : null);
}
const naarS = (K, d) => {
  const n = K.length;
  if (d <= K[0][0]) return K[0][1] + d - K[0][0];
  for (let i = 1; i < n; i++)
    if (d <= K[i][0]) return lerp(K[i - 1][1], K[i][1], (d - K[i - 1][0]) / (K[i][0] - K[i - 1][0]));
  return K[n - 1][1] + d - K[n - 1][0];
};
/** afstand op het spoor waar rit r volgens de dienstregeling nu hoort te zijn */
export const doel = r => {
    ritStand(r);
    return naarS(opSpoor(r.p).K, r.d);
  },
  /** volgnummer in rit r van halte st, of -1 als die ontbreekt */
  haltNr = (r, st) => opSpoor(r.p).K.find(k => k[3] === st)?.[2] ?? -1,
  /** geeft aan of halte st de laatste halte van rit r is */
  slotHalte = (r, st) => haltNr(r, st) === r.p.h.length - 1;
/** haalt tram t uit dienst en zet hem ver buiten de wereld */
export function naarStal(t) {
  los(t);
  Object.assign(t, { uit: true, leeg: 0, at: null, last: null, v: 0, dwell: 0, open: 0, opening: false });
  for (const m of t.m) {
    m.on = false;
    m.x = m.z = 1e6;
    m.y = -99;
  }
}
/** maakt tram t los van zijn rit */
export function los(t) {
  if (t.rit) {
    if (t.rit.tram === t) t.rit.tram = null;
    t.rit = null;
  }
}
const koppel = (t, r) => {
  los(t);
  t.rit = r;
  r.tram = t;
  t.leeg = 0;
  t.dest = kort(r.p.naar);
};
/** leeg: 1 = naar de remise, het spoor uit; 2 = leeg naar het eindpunt om daar een rit te beginnen */
const geenDienst = (t, n = 1) => {
  los(t);
  t.leeg = n;
  t.dest = 'Geen dienst';
  info(t, 'Geen dienst');
  label();
};
const verVan = (c, s) => {
    const a = tp(c, s),
      b = tp(c, s - LEN);
    return Math.min(Math.hypot(a[0] - pl.x, a[2] - pl.z), Math.hypot(b[0] - pl.x, b[2] - pl.z));
  },
  plekVrij = (k, s) =>
    trams.every(
      o =>
        o.uit ||
        (o.k !== k &&
          ((o.k ^ k) !== 2 || (k & 1 ? s - tracks[k].L < -TERUG || o.s - o.L < -TERUG : s > HEEN || o.s > HEEN))) ||
        Math.abs(k & 1 ? s - tracks[k].L - o.s + o.L : s - o.s) > LEN + 12
    ) &&
    (!nieuw || trams.every(o => o.uit || o.k === k || !(Math.abs(op(k, o.k, o.s) - s) < LEN + 12)));
function uitStal(k, s, vol) {
  const t = trams.find(t => t.uit);
  if (!t || !plekVrij(k, s)) return null;
  const c = tracks[k];
  t.uit = false;
  t.leeg = 0;
  t.comfort = 1;
  t.pax = SEATS.map(() => (Math.random() < vol ? guest() : null));
  put(t, c, s);
  return t;
}
/** eerstvolgende rit vanaf het eindpunt */
let zuid = [];
/** koppelt de tram aan een volgende rit vanaf zijn beginhalte, als die er is */
export function volgendeRit(t) {
  const P0 = tracks[t.k].st[0].P;
  const H = (zuid[t.k] ||= live.haltes.filter(h => Math.hypot(h.x - P0.x, h.z - P0.z) < 70));
  const v = vertrek(H, nieuw ? 24 : 6, 1500).find(
    v => v.r.p.L[2] === 'tram' && !v.uit && !v.r.tram && v.t > -90 && opSpoor(v.r.p)?.k === t.k
  );
  if (!v) return false;
  koppel(t, v.r);
  info(t, `Lijn ${NR[t.k]} richting ${t.dest}`);
  label();
  return true;
}
/** nog te wachten aan de halte volgens de echte rit */
const nogWacht = t => {
  const r = t.rit;
  if (!r || !t.at) return 0;
  const m = haltNr(r, t.at);
  return m < 0 || m === r.p.h.length - 1 ? 0 : clamp(totVertrek(r, m), 0, 1500);
};
let dienstT = 0;
/** verdeelt twee keer per seconde de ritten over de trams en de remise */
export function dienst(dt) {
  if ((dienstT -= dt) > 0) return;
  dienstT = 0.5;
  const zicht = Math.max(420, (G.vr || 0) * 1.25),
    mijn = t => pl.mode === 'tram' && pl.tram === t;
  for (const t of trams) {
    if (t.uit || mijn(t)) continue;
    const r = t.rit,
      d = Math.hypot(t.m[3].x - pl.x, t.m[3].z - pl.z);
    if (r && r.uit && !t.at) geenDienst(t);
    if (t.rit) {
      if (t.at && kop(t.k) && t.at === tracks[t.k].st[0]) continue;
      const s = doel(r),
        e = s - t.s;
      if (Math.abs(e) > 380 && !r.op && d > zicht && verVan(tracks[t.k], s) > zicht) {
        t.uit = true;
        if (plekVrij(t.k, s)) {
          put(t, tracks[t.k], s);
          t.v = r.tempo;
          koppel(t, r);
          label();
        }
        t.uit = false;
      }
    } else if (d > zicht && !(t.at && kop(t.k)) && t.leeg !== 2) naarStal(t);
  }
  // de tram van de speler neemt een echte rit over als er een in de buurt is
  if (pl.mode === 'tram' && pl.tram && !pl.tram.rit && !pl.tram.leeg) {
    const t = pl.tram;
    let b = 700,
      r = null;
    for (const q of live.ritten) {
      if (q.tram || q.af || q.op || q.uit || q.p.L[2] !== 'tram') continue;
      const sp = opSpoor(q.p),
        e = sp && sp.k === t.k ? Math.abs(naarS(sp.K, q.d) - t.s) : 9e9;
      if (e < b) {
        b = e;
        r = q;
      }
    }
    if (r) {
      koppel(t, r);
      label();
    }
  }
  // het eindpunt vrijmaken voor wie eraan komt
  for (let k = 0; k < tracks.length; k++) {
    if (!kop(k)) continue;
    const w = trams.find(t => !t.uit && t.k === k && t.at && t.at === tracks[k].st[0]),
      voor = BLOK[k ^ 1].voor;
    if (
      w &&
      !mijn(w) &&
      nogWacht(w) > 75 &&
      trams.some(o => !o.uit && o.k === (k ^ 1) && o.s > voor - 40 && o.s < voor + 3 && o.v < 0.4)
    ) {
      geenDienst(w);
      w.dwell = Math.min(w.dwell, 2);
    }
  }
  for (const r of live.ritten) {
    if (r.tram || r.af || r.uit || r.op || r.p.L[2] !== 'tram') continue;
    const sp = opSpoor(r.p);
    if (!sp) continue;
    const c = tracks[sp.k],
      s = naarS(sp.K, r.d);
    if (s < -14 || s > c.L + 30) continue;
    if (kop(sp.k) && sp.K[0][2] === 0 && s < sp.K[0][1] + 20) {
      const A = tracks[sp.k ^ 1],
        q = trams.find(t => !t.uit && t.k === sp.k && !t.rit && !t.leeg && t.at === c.st[0]);
      if (q) {
        koppel(q, r);
        label();
        continue;
      }
      if (
        trams.some(
          t =>
            !t.uit &&
            ((t.k === sp.k && t.at === c.st[0]) || (t.k === A.k && t.s > A.L - 900 && (t.leeg === 2 || t.rit)))
        )
      )
        continue;
      if (live.klaar && verVan(c, sp.K[0][1]) < zicht) {
        /* de speler staat erbij: een lege tram komt van het noorden aanrijden */ let u = A.L - 500;
        while (u > 0 && verVan(A, u) < zicht) u -= 60;
        const q = uitStal(A.k, Math.max(0, u), 0);
        if (q) {
          geenDienst(q, 2);
          q.v = 10;
        }
        continue;
      }
      const q2 = uitStal(sp.k, sp.K[0][1], spits());
      if (q2) {
        koppel(q2, r);
        label();
      }
      continue;
    }
    if (live.klaar && s > 5 && verVan(c, s) < zicht) continue;
    const q = uitStal(sp.k, s, spits());
    if (q) {
      koppel(q, r);
      q.v = r.tempo;
      if (r.d < r.p.d[0]) {
        q.dest = 'Geen dienst';
        q.pax.fill(null);
      }
      label();
    }
  }
}
/** trams herverdelen als de speler de stand Nu aan- of uitzet */
export function omschakelen(aan) {
  zuid = [];
  for (const t of trams) {
    const mijn = pl.mode === 'tram' && pl.tram === t;
    los(t);
    t.leeg = 0;
    if (aan && live.haltes.length) {
      if (!mijn) naarStal(t);
    } else if (!mijn) {
      const nl = tracks.length / 2,
        l = t.id % nl,
        A = tracks[l * 2],
        B = tracks[l * 2 + 1];
      let s = ((((t.id / nl) | 0) + l * 0.5 + 0.13) / PER) * (A.L + B.L),
        c = A;
      if (s > A.L) {
        s -= A.L;
        c = B;
      }
      t.uit = false;
      put(t, c, clamp(s, 60, c.L - 60));
      t.v = 9;
    }
  }
  dienstT = 0;
  if (aan) dienst(1);
}
/** verschil met de echte tram, voor wie zelf rijdt */
export function verschil(t) {
  const r = t.rit;
  if (!r || !echt() || r.op) return '';
  const e = doel(r) - t.s,
    live = r.live && r.wagen,
    wie = live ? tekst('ov.verschil.tram', { n: r.wagen }) : tekst('ov.verschil.dienst'),
    T_ = n => (n < 90 ? `${Math.round(n)} s` : `${Math.round(n / 60)} min`);
  if (t.at) {
    const w = nogWacht(t);
    return w > 3 ? tekst('ov.verschil.over', { wie, tijd: T_(w) }) : tekst('ov.verschil.weg', { wie });
  }
  const s = Math.abs(e) / Math.max(r.tempo, 9);
  return s < 4
    ? live
      ? tekst('ov.verschil.gelijkTram', { n: r.wagen })
      : tekst('ov.verschil.gelijk')
    : tekst(e > 0 ? 'ov.verschil.voor' : 'ov.verschil.achter', { wie, tijd: T_(s) });
}
