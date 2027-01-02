// Speelplekken uit het wegennet: rondjes voor de races en de kartbaan, sterren, ringen, het ziekenhuis en het begin. Zelfde regels als tools/spelplekken.py; de sleutels staan in docs/NIEUWE-STAD.md.
import { toeval } from './meetkunde.js';
import { t as tekst } from '../taal/index.js';
/** kiest uit het wegennet racerondjes, kartbanen, sterren, ringen, ziekenhuis en begin */
export function plekken(K, naam, ziek, zaad) {
  const { V } = K,
    r = toeval(zaad),
    buur = new Map(),
    plek = new Map(),
    bij_ = (a, x) => {
      const l = buur.get(a);
      if (l) l.push(x);
      else buur.set(a, [x]);
    }; // hier is z = -noord
  for (const e of K.edges) {
    if (e.k > 5 || e.snel) continue; // geen race of ster op de snelweg
    const p = [];
    for (let i = 0; i < e.q.length; i += 2) p.push([e.q[i], -e.q[i + 1]]);
    let L = 0;
    for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    plek.set(e.a, p[0]);
    plek.set(e.b, p.at(-1));
    bij_(e.a, [e.b, L, p, e.k]);
    bij_(e.b, [e.a, L, [...p].reverse(), e.k]);
  }
  let best = [];
  const gehad = new Set();
  for (const s of buur.keys()) {
    if (gehad.has(s)) continue;
    const d = [s];
    gehad.add(s);
    for (let i = 0; i < d.length; i++)
      for (const q of buur.get(d[i]))
        if (!gehad.has(q[0])) {
          gehad.add(q[0]);
          d.push(q[0]);
        }
    if (d.length > best.length) best = d;
  }
  /** een stuk stad dat nog gemaakt moet worden is geen plek om te beginnen: het laden zou erop wachten */
  const af = (x, y) => !K.af || K.af(x, y),
    verVan0 = ([x, z]) => Math.hypot(x, z) + (af(x, -z) ? 0 : 1e5);
  const rand = ([x, z]) => Math.min(x - V.x, V.x + V.w - x, z - V.z, V.z + V.h - z),
    voet = K.edges.filter(e => e.k === 8 || e.k === 9 || e.k === 5);
  let begin = null;
  {
    const krap = (x, y) => {
      for (let a = 0; a < 8; a++)
        for (const s of [2, 4]) if (K.wie(x + Math.cos(a * 0.7854) * s, y + Math.sin(a * 0.7854) * s)) return 60;
      return 0;
    };
    let m = 1e9;
    for (const e of voet)
      for (let i = 0; i < e.q.length; i += 2) {
        let d = Math.hypot(e.q[i], e.q[i + 1]) + (af(e.q[i], e.q[i + 1]) ? 0 : 1e5);
        if (d < m) d += krap(e.q[i], e.q[i + 1]);
        if (d < m && !K.opTop(e.q[i], e.q[i + 1]) && ![1, 17, 18].includes(K.op(e.q[i], e.q[i + 1]))) {
          m = d;
          begin = [Math.round(e.q[i] * 10) / 10, Math.round(-e.q[i + 1] * 10) / 10];
        }
      }
  }
  const uit = {};
  if (begin) uit.start = begin;
  if (best.length < 8) {
    const q =
      begin || (plek.size ? [...plek.values()].sort((a, b) => verVan0(a) - verVan0(b))[0].map(Math.round) : [0, 0]);
    uit.startWeg = q;
    uit.start ??= q;
    return uit;
  }
  let kn = best;
  for (const m of [160, 80, 30, -1e9]) {
    const l = best.filter(k => rand(plek.get(k)) > m);
    if (l.length >= Math.min(30, best.length)) {
      kn = l;
      break;
    }
  }
  const bij = (x, z) => {
      let b = kn[0],
        m = 1e9;
      for (const k of kn) {
        const p = plek.get(k),
          d = Math.hypot(p[0] - x, p[1] - z);
        if (d < m) {
          m = d;
          b = k;
        }
      }
      return b;
    },
    sleutel = (a, b) => (a < b ? a * 1e7 + b : b * 1e7 + a);
  const route = (a, b, dicht) => {
    const D = new Map([[a, 0]]),
      van = new Map(),
      Q = [[0, a]],
      op = x => {
        Q.push(x);
        let i = Q.length - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (Q[p][0] <= Q[i][0]) break;
          [Q[p], Q[i]] = [Q[i], Q[p]];
          i = p;
        }
      },
      af = () => {
        const t = Q[0],
          l = Q.pop();
        if (Q.length) {
          Q[0] = l;
          let i = 0;
          for (;;) {
            let c = i * 2 + 1;
            if (c >= Q.length) break;
            if (c + 1 < Q.length && Q[c + 1][0] < Q[c][0]) c++;
            if (Q[i][0] <= Q[c][0]) break;
            [Q[c], Q[i]] = [Q[i], Q[c]];
            i = c;
          }
        }
        return t;
      };
    while (Q.length) {
      const [d, q] = af();
      if (q === b) break;
      if (d > D.get(q)) continue;
      for (const [m, L, p, k] of buur.get(q)) {
        const e = d + L * (1 + 0.12 * k) * (dicht.has(sleutel(q, m)) ? 6 : 1);
        if (e < (D.get(m) ?? 1e18)) {
          D.set(m, e);
          van.set(m, [q, p]);
          op([e, m]);
        }
      }
    }
    if (!van.has(b) && a !== b) return null;
    const u = [];
    for (let q = b; q !== a;) {
      const [v, p] = van.get(q);
      u.push([v, q, p]);
      q = v;
    }
    return u.reverse();
  };
  const rondje = (cx, cz, s, n, draai) => {
    const H = Array.from({ length: n }, (_, i) =>
      bij(cx + Math.cos(draai + (i * 2 * Math.PI) / n) * s, cz + Math.sin(draai + (i * 2 * Math.PI) / n) * s)
    );
    if (new Set(H).size < n) return null;
    const dicht = new Set(),
      P = [];
    let dub = 0,
      L = 0;
    for (let i = 0; i < n; i++) {
      const R = route(H[i], H[(i + 1) % n], dicht);
      if (!R) return null;
      for (const [v, q, p] of R) {
        const k = sleutel(v, q);
        if (dicht.has(k)) dub++;
        dicht.add(k);
        P.push(...p);
      }
    }
    for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    return { wp: [...H, H[0]].map(k => plek.get(k).map(Math.round)), P, L, dub };
  };
  const beste = (cx, cz, s, n = 5) => {
    let b = null;
    for (let t = 0; t < 6; t++)
      for (const f of [0.8, 1, 1.2]) {
        const q = rondje(cx, cz, s * f, n, t * 0.2);
        if (q && (!b || q.dub < b.dub || (q.dub === b.dub && Math.abs(q.L - s * 8) < Math.abs(b.L - s * 8)))) b = q;
      }
    return b;
  };
  const baan = P => {
    const S = [0],
      p = [P[0]];
    for (const q of P) {
      const d = Math.hypot(q[0] - p.at(-1)[0], q[1] - p.at(-1)[1]);
      if (d > 1e-3) {
        S.push(S.at(-1) + d);
        p.push(q);
      }
    }
    let q = [],
      j = 0;
    for (let t = 0; t < S.at(-1) - 4; t += 8) {
      while (S[j + 1] < t) j++;
      const f = (t - S[j]) / (S[j + 1] - S[j]);
      q.push([p[j][0] + (p[j + 1][0] - p[j][0]) * f, p[j][1] + (p[j + 1][1] - p[j][1]) * f]);
    }
    for (let k = 0; k < 4; k++)
      q = q.map((v, i) => {
        const a = q[(i || q.length) - 1],
          b = q[(i + 1) % q.length];
        return [(a[0] + 2 * v[0] + b[0]) / 4, (a[1] + 2 * v[1] + b[1]) / 4];
      });
    return q.map(v => `${Math.round(v[0] * 10)},${Math.round(v[1] * 10)},60`).join(' ');
  };
  const straat = (x, z) => {
      const w = K.dichtst(x, -z, e => e.n && e.k <= 5, 60);
      return w ? K.names[w.e.n] : naam;
    },
    rx = Math.max(V.w / 2 - 600, V.w * 0.3),
    rz = Math.max(V.h / 2 - 600, V.h * 0.3),
    kl = Math.min(1, Math.min(V.w, V.h) / 2000),
    heel = a => a.map(Math.round);
  const s0 = K.af
    ? best.map(k => plek.get(k)).reduce((a, b) => (verVan0(b) < verVan0(a) ? b : a))
    : plek.get(bij(0, 0));
  uit.startWeg = heel(s0);
  uit.start ??= uit.startWeg;
  uit.races = [];
  const kop = new Set();
  [
    ['centrum', 0, 0, 300, 2],
    ...[1, 2, 3].map(i => ['ronde' + i, Math.cos(i * 2.1) * rx * 0.45, Math.sin(i * 2.1) * rz * 0.45, 420, 1]),
  ].forEach(([id, x, z, s, n], i) => {
    const q = beste(x, z, s * Math.max(0.6, kl));
    if (!q) return;
    let nm = i ? null : tekst('bouw.rondje', { naam });
    if (i)
      for (const p of q.wp) {
        const k = tekst('bouw.ronde', { naam: straat(...p) });
        if (!kop.has(k)) {
          nm = k;
          break;
        }
      }
    nm ||= tekst('bouw.ronde', { naam: i });
    kop.add(nm);
    uit.races.push({ id, naam: nm, rondes: n, prijs: [60, 35, 20, 10], wp: q.wp });
  });
  uit.kartbanen = [];
  [
    [0, 0],
    [rx * 0.4, rz * 0.3],
    [-rx * 0.3, -rz * 0.4],
  ].forEach(([x, z], i) => {
    const q = beste(x, z, 130, 4);
    if (q && q.L > 200)
      uit.kartbanen.push({
        id: 'baan' + i,
        naam: tekst('bouw.baan', { naam: straat(...q.wp[0]) }),
        tekst: tekst('bouw.baanTekst', { m: Math.round(q.L / 10) * 10 }),
        ronden: 3,
        uur: [13.5, 19.5, 10][i],
        weer: 'helder',
        sz: 'zomer',
        p: baan(q.P),
      });
  });
  uit.ringen = Array.from({ length: 12 }, (_, i) =>
    heel([Math.cos((i * Math.PI) / 6) * rx * 0.6, 62 + (i % 3) * 6, Math.sin((i * Math.PI) / 6) * rz * 0.6])
  );
  uit.vliegstart = [uit.ringen[0][0], 84, Math.round(Math.min(uit.ringen[0][2] + 400, V.z + V.h * 0.85))];
  const T = [],
    M = [...kn];
  for (let i = M.length - 1; i > 0; i--) {
    const j = (r() * (i + 1)) | 0;
    [M[i], M[j]] = [M[j], M[i]];
  }
  for (const k of M) {
    const p = plek.get(k);
    if (
      T.length < 10 &&
      Math.hypot(p[0] - uit.start[0], p[1] - uit.start[1]) > 25 &&
      T.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 220 * kl) &&
      Math.hypot(...p) < 300 + T.length * 220
    )
      T.push(heel(p));
  }
  uit.sterren = T;
  const zk = plek.get(ziek ? bij(ziek.x, ziek.z) : bij(450 * kl, 300 * kl));
  uit.ziekenhuis = { x: Math.round(zk[0]), z: Math.round(zk[1]), naam: tekst('bouw.ziekenhuis'), adres: straat(...zk) };
  uit.boeven = [
    [tekst('bouw.overval'), 'Rico V.', 'mustang', [0.78, 0.04, 0.03]],
    [tekst('bouw.autodief'), 'Karel B.', 'tt', [0.92, 0.56, 0.02]],
    [tekst('bouw.doorrijder'), 'Dirk de W.', 'merc', [0.05, 0.12, 0.4]],
  ].map(([title, suspect, car, col]) => ({ title, suspect, car, col }));
  const dp = kn
    .map(k => plek.get(k))
    .filter(p => Math.hypot(p[0] - uit.start[0], p[1] - uit.start[1]) > 45)
    .sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
  uit.depots = [[tekst('bouw.centrum'), ...(dp ? heel(dp) : uit.startWeg)]]; // niet op de plek waar je begint, anders sta je in de ophaalcirkel
  for (const k of ['races', 'kartbanen']) if (!uit[k].length) delete uit[k];
  return uit;
}
