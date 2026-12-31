// Welke treinen er op de Switch door de stad rijden: per spoor een trein die vaak genoeg komt, zo ingedeeld dat er nooit twee op dezelfde rails
// staan. En welke ritten je zelf kunt maken. Alles komt uit world.json (sporen en perrons) en ov.json (welke lijn over welk spoor gaat).
import fs from 'node:fs';
import path from 'node:path';

const RONDE = 240, // na zoveel seconden komt dezelfde trein weer
  STAAT = 34,
  AAN = 14; // seconden optrekken en remmen
const lengte = (t, n) => t.kop * 2 + t.mid * (n - 2);

function op(P, s) {
  let a = 0,
    b = P.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    P[m][3] <= s ? (a = m) : (b = m);
  }
  const t = (s - P[a][3]) / (P[b][3] - P[a][3] || 1);
  return [0, 1, 2].map(i => P[a][i] + (P[b][i] - P[a][i]) * t);
}
/** waar de kop is, u seconden na het begin van deze stukken [van, duur, s, d, ta]; net zo gerekend als in switch/source/treinen.c */
export function kopOp(V, u) {
  for (const [van, duur, s, d, ta] of V) {
    if (u < van) return s;
    const t = u - van;
    if (t >= duur) continue;
    const m = d / (duur - ta),
      r = duur - t;
    return t < ta ? s + ((0.5 * m) / ta) * t * t : r < ta ? s + d - ((0.5 * m) / ta) * r * r : s + m * (t - ta / 2);
  }
  const l = V.at(-1);
  return l[2] + l[3];
}
/** T: de maten van de types (TYPE in engine/spoor/soorten.js) */
export function treindienst(stadmap, T) {
  const lees = n => (fs.existsSync(path.join(stadmap, 'data', n)) ? JSON.parse(fs.readFileSync(path.join(stadmap, 'data', n), 'utf8')) : null),
    W = lees('world.json'),
    ov = lees('ov.json'),
    spoor = (W?.treinen || []).map(q => {
      const p = [];
      for (let i = 0; i < q.r.length; i += 3) {
        const o = p.at(-1),
          x = q.r[i],
          z = -q.r[i + 1];
        p.push([x, q.r[i + 2], z, o ? o[3] + Math.hypot(x - o[0], z - o[2]) : 0]);
      }
      return { p, L: p.at(-1)[3], st: q.p, dicht: q.dicht || [], ritten: [] };
    });
  if (!spoor.length) return null;
  for (const [l, naar, h, , plek] of ov?.patronen || [])
    if (ov.lijnen[l][2] === 'trein' && plek && spoor[plek[0]])
      spoor[plek[0]].ritten.push({ ic: ov.lijnen[l][1] === 'IC' && !/SPR/.test(ov.lijnen[l][0]), naar, h: h.filter((_, i) => i % 2 === 0).map(i => ov.haltes[i]?.[0] || '') });
  // per spoor: het type dat er het meest rijdt, waar die trein heen gaat en waar hij stopt
  const plan = spoor.map((s, i) => {
    const ic = s.ritten.length ? s.ritten.filter(r => r.ic).length * 2 >= s.ritten.length : i % 2 === 1,
      type = ic ? 'dubbeldekker' : 'sprinter',
      n = 4,
      lang = lengte(T[type], n),
      R = s.ritten.filter(r => r.ic === ic),
      hier = new Set(s.st.map(q => q[0])),
      tel = new Map();
    for (const r of R) if (!hier.has(r.naar) || s.st.at(-1)?.[2] > s.L - 20) tel.set(r.naar, (tel.get(r.naar) || 0) + 1);
    const naar = [...tel].sort((a, b) => b[1] - a[1])[0]?.[0] || s.st.at(-1)?.[0] || '',
      namen = new Set(R.flatMap(r => r.h)),
      stop = [];
    for (const q of s.st) {
      const past = q[2] - q[1] + 12 >= lang,
        bekend = [...hier].some(k => namen.has(k));
      if (past && (!bekend || namen.has(q[0])) && !stop.some(o => o[0] === q[0])) stop.push(q);
    }
    return { i, type, n, lang, naar, stop, gewicht: s.ritten.length, begint: s.st[0]?.[1] < 20, eindigt: s.st.at(-1)?.[2] > s.L - 20 };
  });
  const staat = (q, lang) => (q[1] + q[2]) / 2 + lang / 2;
  function stukken(q, u, laatste) {
    const L = spoor[q.i].L,
      H = [...(q.begint ? [] : [0]), ...q.stop.map(s => Math.min(staat(s, q.lang), L)), ...(laatste ? [L + q.lang + 20] : [])],
      V = [];
    for (let j = 1; j < H.length; j++) {
      const d = H[j] - H[j - 1],
        duur = Math.max(d / 24 + AAN, AAN * 2.2);
      V.push([u, duur, H[j - 1], d, AAN]);
      u += duur + STAAT;
    }
    return { V, u };
  }
  const regels = [],
    regel = (naar, type) => {
      const k = regels.findIndex(r => r[0] === naar);
      return k >= 0 ? k : regels.length < 16 ? regels.push([naar, String((T[type].nr || 1000) + 1 + ((regels.length * 37) % 89))]) - 1 : 0;
    },
    zelfde = (a, b) => {
      let n = 0;
      for (let s = 0; s < a.L; s += 40) {
        const q = op(a.p, s);
        if (b.p.some(p => Math.hypot(p[0] - q[0], p[2] - q[2]) < 12) && afstand(b, q) < 2.5) n++;
      }
      return (n * 40) / a.L;
    },
    afstand = (b, q) => {
      let d = 1e9;
      for (let i = 1; i < b.p.length; i++) {
        const [x0, , z0] = b.p[i - 1],
          x = b.p[i][0] - x0,
          z = b.p[i][2] - z0,
          t = Math.max(0, Math.min(1, ((q[0] - x0) * x + (q[2] - z0) * z) / (x * x + z * z || 1)));
        d = Math.min(d, Math.hypot(q[0] - x0 - x * t, q[2] - z0 - z * t));
      }
      return d;
    };
  // ---- de treinen die vanzelf rijden
  const diensten = [];
  for (const q of [...plan].sort((a, b) => b.gewicht - a.gewicht)) {
    if (q.begint || (!q.gewicht && ov) || diensten.length >= 8) continue;
    if (diensten.some(d => d.ritten.some(r => zelfde(spoor[q.i], spoor[r.spoor]) > 0.6))) continue;
    const L = [];
    let e = stukken(q, 0, !q.eindigt);
    L.push({ spoor: q.i, V: e.V });
    if (q.eindigt) {
      // een kopspoor: hij keert en gaat over hetzelfde spoor terug
      const b = spoor[q.i].p.at(-1),
        t = plan.find(o => o.begint && Math.hypot(spoor[o.i].p[0][0] - b[0], spoor[o.i].p[0][2] - b[2]) < 10 && zelfde(spoor[o.i], spoor[q.i]) > 0.6);
      if (!t || !t.stop.length || !q.stop.length) continue;
      e = stukken({ ...t, lang: q.lang }, e.u + 12, true);
      L.push({ spoor: t.i, V: e.V });
    }
    const duur = e.u,
      ronde = Math.ceil(Math.max(RONDE, duur + 30) / RONDE) * RONDE;
    diensten.push({ type: q.type, n: q.n, lang: q.lang, regel: regel(q.naar, q.type), naar: q.naar, ronde, fase: 0, duur, ritten: L });
  }
  // wanneer elke trein vertrekt: het eerste moment waarop hij niemand in de weg zit
  const LANG = Math.max(RONDE, ...diensten.map(d => d.ronde)),
    beeld = (d, t) => {
      const u = (t + d.fase) % d.ronde,
        r = d.ritten.findLast(r => u >= r.V[0][0] - (r === d.ritten[0] ? 0 : STAAT)) || d.ritten[0];
      if (u > d.duur) return [];
      const s = kopOp(r.V, u),
        S = spoor[r.spoor],
        uit = [];
      for (let o = -35; o <= d.lang + 10; o += 9) if (s - o > 0 && s - o < S.L) uit.push(op(S.p, s - o));
      return uit;
    },
    vast = [];
  for (const [i, d] of diensten.entries()) {
    let beste = null;
    for (let k = 0; k < d.ronde; k += 8) {
      const f = (i * 0.382 * d.ronde + k) % d.ronde; // gespreid over de ronde
      d.fase = f;
      let n = 0;
      for (let t = 0; t < LANG && (!beste || n < beste[0]); t += 1.5) {
        const A = beeld(d, t);
        if (A.length && vast.some(o => beeld(o, t).some(b => A.some(a => Math.hypot(a[0] - b[0], a[2] - b[2]) < 3.1 && Math.abs(a[1] - b[1]) < 3.5)))) n++;
      }
      if (!beste || n < beste[0]) beste = [n, f];
      if (!n) break;
    }
    d.fase = beste[1];
    d.raakt = beste[0];
    if (!beste[0]) vast.push(d);
  }
  // ---- de ritten die je zelf rijdt: het liefst van station naar station
  const ritten = [];
  for (const q of [...plan].sort((a, b) => b.stop.length - a.stop.length || b.gewicht - a.gewicht)) {
    if (!q.stop.length || (ov && !q.gewicht) || ritten.length >= 6) continue;
    if (q.stop.length < 2 && staat(q.stop[0], q.lang) < 1300) continue;
    const naam = `${q.type === 'sprinter' ? 'Sprinter' : 'Intercity'} naar ${q.naar}`,
      rij = q.stop.map(s => s[0]).join();
    if (ritten.some(r => r.naam === naam || (r.rij === rij && q.stop.length > 1))) continue;
    ritten.push({ spoor: q.i, type: q.type, n: q.n, regel: regel(q.naar, q.type), naam, rij, stop: q.stop.map(s => spoor[q.i].st.indexOf(s)) });
  }
  return { spoor, diensten: vast, ritten, regels, weg: diensten.length - vast.length };
}
