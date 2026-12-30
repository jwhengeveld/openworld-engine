// Treinen op het spoor van een zelfgemaakte plek: losse stukken spoor worden doorgaande sporen, met de perrons erlangs en de overwegen erop.
// De namen en de perrons komen uit de vaste spoorkaart; het spoor zelf uit OpenStreetMap, precies waar het getekend wordt.
import { vul, strook } from './meetkunde.js';

const INSTAP = 1.72,
  STAP = 5,
  af = v => Math.round(v * 100) / 100;
/** halve breedte van het grind: twee sporen naast elkaar (4,2 meter) liggen dan samen in één bed */
const BED = 2.6;
const sleutel = (x, y) => Math.round(x * 5) + '_' + Math.round(y * 5);

/** knipt het spoor op de punten waar wissels en aansluitingen liggen: [{ p: [x, y, …], a, b, hoofd }] */
export function stukkenSpoor(osm) {
  const W = osm.filter(
      o =>
        o.p?.length >= 4 &&
        o.tags?.railway === 'rail' &&
        (!o.tags.tunnel || o.tags.tunnel === 'no') &&
        !/^(yard|siding|spur)$/.test(o.tags.service || '')
    ),
    keer = new Map(),
    uit = [];
  for (const o of W) for (let i = 0; i < o.p.length; i += 2) { const k = sleutel(o.p[i], o.p[i + 1]); keer.set(k, (keer.get(k) || 0) + 1); } // prettier-ignore
  for (const o of W) {
    let s = 0;
    const n = o.p.length;
    for (let i = 2; i < n; i += 2) {
      const k = sleutel(o.p[i], o.p[i + 1]);
      if (i < n - 2 && keer.get(k) < 2) continue;
      uit.push({ p: o.p.slice(s, i + 2), a: sleutel(o.p[s], o.p[s + 1]), b: k, hoofd: !o.tags.service && o.tags.usage !== 'industrial' }); // prettier-ignore
      s = i;
    }
  }
  return uit;
}
/** richting aan het begin of het eind van een stuk, van het stuk af */
const uitweg = (p, eind) => {
  const n = p.length,
    [i, j] = eind ? [n - 4, n - 2] : [2, 0];
  return Math.atan2(p[j + 1] - p[i + 1], p[j] - p[i]);
};
/** vanaf een stuk zo recht mogelijk door tot er geen spoor meer is; geeft de punten en welke stukken het waren */
export function doorgaand(S, bij, start) {
  const mee = new Set([start]),
    halve = eind => {
      const uit = [];
      let e = start,
        voor = eind;
      for (;;) {
        const k = voor ? e.b : e.a,
          h = uitweg(e.p, voor);
        let b = null,
          bd = 0.5;
        for (const q of bij.get(k) || []) {
          if (mee.has(q)) continue;
          const om = q.a !== k,
            r = uitweg(q.p, om) + Math.PI,
            d = Math.abs(Math.atan2(Math.sin(r - h), Math.cos(r - h))) + (q.hoofd ? 0 : 0.2);
          if (d < bd) {
            bd = d;
            b = { q, om };
          }
        }
        if (!b) return uit;
        mee.add(b.q);
        let p = b.q.p;
        if (b.om) p = p.flatMap((_, i) => (i % 2 ? [] : [p[p.length - 2 - i], p[p.length - 1 - i]]));
        uit.push(p);
        e = b.q;
        voor = !b.om;
      }
    },
    na = halve(true),
    voor = halve(false).map(p => p.flatMap((_, i) => (i % 2 ? [] : [p[p.length - 2 - i], p[p.length - 1 - i]]))).reverse(), // prettier-ignore
    P = [];
  for (const p of [...voor, start.p, ...na])
    for (let i = P.length ? 2 : 0; i < p.length; i += 2) P.push([p[i], p[i + 1]]);
  return { P, mee };
}
const verdeel = P => {
  const uit = [P[0]];
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(l / STAP));
    if (l > 0.05)
      for (let k = 1; k <= n; k++) uit.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return uit;
};
/** het langste stuk dat binnen het venster ligt */
const langste = (P, in_) => {
  let best = [],
    nu = [];
  for (const q of [...P, null]) {
    if (q && in_(...q)) nu.push(q);
    else {
      if (nu.length > best.length) best = nu;
      nu = [];
    }
  }
  return best;
};
const naast = (p, x, y) => {
  /* dichtstbijzijnde punt op de rand van een perron */ let b = null,
    d = 1e9;
  for (let i = 0, n = p.length / 2; i < n; i++) {
    const ax = p[i * 2],
      ay = p[i * 2 + 1],
      j = (i + 1) % n,
      dx = p[j * 2] - ax,
      dy = p[j * 2 + 1] - ay,
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))),
      qx = ax + dx * t,
      qy = ay + dy * t,
      e = Math.hypot(qx - x, qy - y);
    if (e < d) {
      d = e;
      b = [qx, qy];
    }
  }
  return { b, d };
};
/** de perrons uit de spoorkaart, in meters rond het midden */
const perronsHier = (kaart, rd, in_) =>
  !kaart || !rd
    ? []
    : kaart.stations
        .filter(s => in_(s.x - rd[0], s.y - rd[1]))
        .flatMap(s => kaart.emplacement(s.i).perrons.map(q => ({ n: s.n, p: q.p.map((v, i) => v - rd[i & 1]) })));
/** K: de plek in de maak; rails: de getekende sporen; kaart: de spoorkaart of null. Geeft { treinen, overwegen } voor world.json */
export function treinen(K, osm, rails, kaart, rd) {
  const { V } = K,
    in_ = (x, y) => x > V.x + 3 && x < V.x + V.w - 3 && -y > V.z + 3 && -y < V.z + V.h - 3,
    S = stukkenSpoor(osm),
    bij = new Map(),
    vak = new Map(),
    uit = [];
  if (!S.length) return { treinen: [], overwegen: [] };
  for (const s of S) for (const k of [s.a, s.b]) bij.get(k)?.push(s) || bij.set(k, [s]);
  for (const r of rails)
    for (let i = 0; i < r.length; i += 3) {
      const k = Math.floor(r[i] / 6) + '_' + Math.floor(r[i + 1] / 6);
      vak.get(k)?.push(r, i) || vak.set(k, [r, i]);
    }
  const hoogte = (x, y) => {
    let h = null,
      d = 7;
    for (let a = -1; a < 2; a++)
      for (let b = -1; b < 2; b++) {
        const L = vak.get(Math.floor(x / 6) + a + '_' + (Math.floor(y / 6) + b)) || [];
        for (let i = 0; i < L.length; i += 2) {
          const q = Math.hypot(L[i][L[i + 1]] - x, L[i][L[i + 1] + 1] - y);
          if (q < d) {
            d = q;
            h = L[i][L[i + 1] + 2];
          }
        }
      }
    return h;
  };
  // ---- perrons uit de spoorkaart, in meters rond het midden
  const perrons = perronsHier(kaart, rd, in_);
  const langsPerron = (x, y) => perrons.some(q => naast(q.p, x, y).d < 3.2);
  // ---- eerst de sporen langs een perron, dan de langste doorgaande
  const punt = s => {
      const i = ((s.p.length / 2 - 1) >> 1) * 2;
      return [(s.p[i] + s.p[i + 2]) / 2, (s.p[i + 1] + s.p[i + 3]) / 2];
    },
    maat = s => Math.hypot(s.p.at(-2) - s.p[0], s.p.at(-1) - s.p[1]),
    rij = S.filter(s => s.hoofd && in_(...punt(s)))
      .map(s => ({ s, w: maat(s) + (langsPerron(...punt(s)) ? 1e4 : 0) }))
      .sort((a, b) => b.w - a.w),
    gehad = new Set();
  for (const { s, w } of rij) {
    if (gehad.has(s) || uit.length >= 8) continue;
    const { P, mee } = doorgaand(S, bij, s),
      q = langste(verdeel(P), in_);
    for (const m of mee) if (m.hoofd) gehad.add(m);
    if (q.length * STAP < (w > 1e4 ? 160 : 200)) continue;
    uit.push(q);
  }
  // ---- treinen rijden rechts: het spoor van de andere kant op ligt links
  const T = uit.map(P => {
    const m = P.length >> 1,
      [x, y] = P[m],
      h = Math.atan2(P[m + 1]?.[1] - P[m - 1][1], P[m + 1]?.[0] - P[m - 1][0]);
    let links = 0;
    for (const Q of uit)
      if (Q !== P)
        for (const [a, b] of Q) {
          const v = -(a - x) * Math.sin(h) + (b - y) * Math.cos(h),
            u = (a - x) * Math.cos(h) + (b - y) * Math.sin(h);
          if (Math.abs(u) < 4 && Math.abs(v) > 3 && Math.abs(v) < 60) {
            links += Math.sign(v) / Math.abs(v);
            break;
          }
        }
    return links < 0 ? [...P].reverse() : P;
  });
  const treinen = T.map((P, i) => {
    let vorig = 0;
    const r = P.flatMap(([x, y]) => [af(x), af(y), af((vorig = hoogte(x, y) ?? vorig))]),
      st = new Map();
    let s = 0;
    P.forEach(([x, y], j) => {
      const o = P[Math.max(0, j - 1)],
        n = P[Math.min(P.length - 1, j + 1)],
        l = Math.hypot(n[0] - o[0], n[1] - o[1]) || 1,
        dx = (n[0] - o[0]) / l,
        dy = (n[1] - o[1]) / l;
      if (j) s += Math.hypot(x - o[0], y - o[1]);
      for (const q of perrons) {
        const { b, d } = naast(q.p, x, y);
        if (d > 3) continue;
        const kant = (b[0] - x) * dy - (b[1] - y) * dx > 0 ? 1 : -1,
          k = q.n + kant,
          e = st.get(k);
        /* breedte: tot waar je er aan de achterkant weer af valt */ let w = 3;
        while (w < 14 && binnen(q.p, x + dy * kant * (w + 0.5), y - dx * kant * (w + 0.5))) w += 0.5;
        if (e) {
          e[2] = s;
          e.b.push(w);
        } else st.set(k, Object.assign([q.n, s, s, kant], { b: [w] }));
      }
    });
    const p = [...st.values()]
      .filter(q => q[2] - q[1] > 45)
      .sort((a, b) => a[1] - b[1])
      .filter((q, k, L) => !k || L[k - 1][0] !== q[0])
      .map(q => [q[0], af(q[1]), af(q[2]), q[3], INSTAP, af(q.b.sort((a, b) => a - b)[q.b.length >> 1])]);
    return { n: '', soort: 'trein', naar: '', r, p, dicht: [], i };
  });
  return { treinen: treinen.map(({ i, ...t }) => t), overwegen: overwegen(K, treinen) };
}
const binnen = (p, x, y) => {
  let in_ = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i])
      in_ = !in_;
  return in_;
};
/** waar een straat het spoor op gelijke hoogte kruist: [x, y, hoogte, richting weg, halve breedte, halve lengte, slagboom] */
export function overwegen(K, treinen) {
  // de stukken spoor in vakjes van 60 m: in een grote stad is elk stuk weg tegen elk stuk spoor leggen veel te traag
  const M = new Map(),
    cel = v => Math.floor(v / 60);
  let nr = 0;
  for (const t of treinen)
    for (let j = 0; j + 5 < t.r.length; j += 3) {
      const [ax, ay, ah, bx, by] = t.r.slice(j, j + 5),
        k = cel(ax) + ',' + cel(ay);
      (M.get(k) || M.set(k, []).get(k)).push({ ax, ay, ah, bx, by, nr: nr++ });
    }
  const Q = [];
  for (const e of K.edges) {
    if (e.k > 10) continue;
    const p = e.p,
      n = p.length / 3,
      hier = [];
    for (let i = 0; i < n - 1; i++) {
      const cx = p[i * 3],
        cy = p[i * 3 + 1],
        dx = p[i * 3 + 3] - cx,
        dy = p[i * 3 + 4] - cy;
      for (let x = cel(cx) - 1; x <= cel(cx) + 1; x++)
        for (let y = cel(cy) - 1; y <= cel(cy) + 1; y++)
          for (const { ax, ay, ah, bx, by, nr } of M.get(x + ',' + y) || []) {
            if (Math.abs(cx - ax) > 60 || Math.abs(cy - ay) > 60) continue;
            const N = (bx - ax) * dy - (by - ay) * dx;
            if (Math.abs(N) < 1e-6) continue;
            const u = ((cx - ax) * dy - (cy - ay) * dx) / N,
              v = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / N;
            if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
            const wh = p[i * 3 + 2] + (p[i * 3 + 5] - p[i * 3 + 2]) * v,
              l = Math.hypot(dx, dy) || 1;
            if (Math.abs(wh - ah) > 1.1 || Math.abs(N) / l / (Math.hypot(bx - ax, by - ay) || 1) < 0.35) continue;
            hier.push({ x: ax + (bx - ax) * u, y: ay + (by - ay) * u, h: ah, dx: dx / l, dy: dy / l, k: e.k, o: nr * n + i }); // prettier-ignore
          }
    }
    Q.push(...hier.sort((a, b) => a.o - b.o));
  }
  Q.sort((a, b) => a.k - b.k);
  const uit = [];
  while (Q.length) {
    const q = Q[0],
      zelf = Q.filter(o => Math.abs(-(o.x - q.x) * q.dy + (o.y - q.y) * q.dx) < 7 && Math.abs((o.x - q.x) * q.dx + (o.y - q.y) * q.dy) < 45), // prettier-ignore
      d = zelf.map(o => (o.x - q.x) * q.dx + (o.y - q.y) * q.dy),
      a = Math.min(...d),
      b = Math.max(...d);
    uit.push([af(q.x + (q.dx * (a + b)) / 2), af(q.y + (q.dy * (a + b)) / 2), af(q.h), Math.round(Math.atan2(q.dy, q.dx) * 1000) / 1000, q.k <= 6 ? 3.6 : 1.6, af((b - a) / 2 + 4), 1]); // prettier-ignore
    for (const o of zelf) Q.splice(Q.indexOf(o), 1);
  }
  return uit;
}
/** perrontegels op de perrons en grind onder de rails, waar de kaart er gras, stoep of een plein tekent; straten en water blijven wat ze zijn */
export function grind(K, osm, kaart, rd) {
  const { V } = K,
    perron = new Uint8Array(K.kl.length),
    mag = new Set([5, 10, 11, 12, 13, 14, 15, 16, 20, 22, 23]);
  /* het bed is breder dan de rails, maar perrontegels naast het spoor blijven tegels */ const naastSpoor = k =>
    mag.has(k) && k !== 20;
  for (const { p } of perronsHier(kaart, rd, (x, y) => x > V.x && x < V.x + V.w && -y > V.z && -y < V.z + V.h))
    vul(perron, K.W2, K.H2, V.x, -V.z, 0.5, [p], 1);
  K.perron = perron;
  for (let i = 0; i < perron.length; i++) {
    if (!perron[i]) continue;
    const L = K.top?.[i] ? K.top : K.kl;
    if (mag.has(L[i]) || L[i] === 7) L[i] = 20;
  }
  for (const o of osm) {
    const t = o.tags || {};
    if (!o.p || t.railway !== 'rail' || (t.tunnel && t.tunnel !== 'no')) continue;
    /* op een viaduct ligt het grind op het dek */ const brug = t.bridge && t.bridge !== 'no';
    const P = [];
    for (let i = 0; i < o.p.length; i += 2) P.push([o.p[i], o.p[i + 1]]);
    for (let i = 1; i < P.length; i++) {
      const [a, b] = [P[i - 1], P[i]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.ceil(l / 0.3);
      /* fijner dan het raster van een halve meter, ook schuin: anders blijven er losse tegels tussen de rails over */ for (
        let k = 0;
        k <= n && l > 0;
        k++
      )
        for (let v = -BED + 0.1; v < BED; v += 0.3) {
          const x = a[0] + ((b[0] - a[0]) * k) / n - ((b[1] - a[1]) / l) * v,
            y = a[1] + ((b[1] - a[1]) * k) / n + ((b[0] - a[0]) / l) * v,
            c = ((x - V.x) * 2) | 0,
            r = ((-V.z - y) * 2) | 0;
          if (x < V.x || y > -V.z || c >= K.W2 || r >= K.H2) continue;
          const q = r * K.W2 + c;
          if (K.top?.[q]) {
            if (K.top[q] !== 19 && (Math.abs(v) < 1.8 ? brug || mag.has(K.top[q]) : naastSpoor(K.top[q]))) K.top[q] = 19; // prettier-ignore
          } else if (mag.has(K.kl[q]) && (Math.abs(v) < 1.8 || naastSpoor(K.kl[q]))) K.kl[q] = 19;
        }
    }
    /* de grond wordt per vlak getekend: leg er overal een strook grind op, dan is het bed één kleur */ if (!K.vl)
      continue;
    let R = [];
    const af = () => {
        const D = R.filter((_, i) => i < 2 || i >= R.length - 2 || (i >> 1) % 6 === 0);
        if (R.length >= 4) for (const S of strook(D, BED)) K.vl.push({ R: S, k: 19, n: dekt, vast: 1 });
        R = [];
      },
      op = [];
    let dekt = 0;
    for (let i = 1; i < P.length; i++) {
      const [a, b] = [P[i - 1], P[i]],
        n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
      for (let k = i > 1 ? 1 : 0; k <= n; k++) op.push(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n);
    }
    for (let i = 0; i < op.length; i += 2) {
      const [x, y] = [op[i], op[i + 1]],
        c = ((x - V.x) * 2) | 0,
        r = ((-V.z - y) * 2) | 0,
        q = r * K.W2 + c,
        in_ = x >= V.x && y <= -V.z && c < K.W2 && r < K.H2,
        n = in_ && K.top?.[q] ? 1 : 0,
        hier = in_ && (n ? K.top : K.kl)[q] === 19;
      if (!hier || n !== dekt) af();
      dekt = n;
      if (hier) R.push(x, y);
    }
    af();
  }
}
/** zoveel liggen de staven boven de gemeten hoogte: anders verdwijnen ze waar de grond een beetje scheef ligt (inrichting.js: lijnen) */
export const RAILHOOG = 0.08;
/** Maakt de grond onder het spoor dwars vlak. De gemeten hoogte bevat ook het echte perron al, maar het spel zet er zelf een neer (spoor/stad.js): daar blijft de grond eronder.
 *  Na `hoogtes` aanroepen; geeft het aantal vakjes perron */
export function perrongrond(K, osm) {
  const { V, perron, W2, H2 } = K,
    A = K.land?.A;
  if (!A) return 0;
  const { w, h, x0, y1 } = K.land,
    er = !!perron?.includes(1),
    /* perron binnen anderhalve meter, op het raster van een halve meter */ bij = (x, y) => {
      const c = ((x - V.x) * 2) | 0,
        r = ((-V.z - y) * 2) | 0;
      for (const [i, j] of [
        [0, 0],
        [3, 0],
        [-3, 0],
        [0, 3],
        [0, -3],
        [2, 2],
        [-2, 2],
        [2, -2],
        [-2, -2],
      ])
        // prettier-ignore
        if (c + i >= 0 && r + j >= 0 && c + i < W2 && r + j < H2 && perron[(r + j) * W2 + c + i]) return true;
      return false;
    },
    grindig = (x, y) => {
      const q = (((-V.z - y) * 2) | 0) * W2 + (((x - V.x) * 2) | 0);
      return (K.top?.[q] || K.kl[q]) === 19;
    },
    top = new Map(); /* vakje → [afstand tot het spoor, hoogte, ook ophogen] */
  for (const o of osm) {
    const t = o.tags || {};
    if (!o.p || t.railway !== 'rail' || (t.tunnel && t.tunnel !== 'no')) continue;
    for (let i = 2; i < o.p.length; i += 2) {
      const [ax, ay, bx, by] = o.p.slice(i - 2, i + 2),
        l = Math.hypot(bx - ax, by - ay),
        n = Math.ceil(l);
      for (let k = 0; k <= n && l > 0; k++) {
        const x = ax + ((bx - ax) * k) / n,
          y = ay + ((by - ay) * k) / n;
        if (x < V.x || y > -V.z || x > V.x + V.w || y < -V.z - V.h) continue;
        const d = K.dek?.bij(x, y),
          z = d === d && d !== undefined ? d : K.land.op(x, y);
        for (let v = er ? -14 : -2.1; v <= (er ? 14 : 2.1); v += 0.7) {
          const a = Math.abs(v),
            px = x - ((by - ay) / l) * v,
            py = y + ((bx - ax) / l) * v,
            c = Math.floor(px - x0),
            r = Math.floor(y1 - py);
          if (c < 0 || r < 0 || c >= w || r >= h) continue;
          const onder = a < 1.9 && px > V.x && -py > V.z && px < V.x + V.w && -py < V.z + V.h && grindig(px, py);
          if (!onder && (!er || a < 1.3 || !bij(px, py))) continue;
          const q = r * w + c,
            /* het dichtste spoor bepaalt de hoogte */ was = top.get(q);
          if (!was || a < was[0]) top.set(q, [a, onder ? z : z + 0.2, onder]);
        }
      }
    }
  }
  let m = 0;
  for (const [q, [, z, onder]] of top) {
    if (!onder) m++;
    if (onder && Math.abs(A[q] - z) < 1.2) A[q] = z;
    else A[q] = Math.min(A[q], z);
    /* op een viaduct is het dek de grond */ if (K.dek?.A[q] > z) K.dek.A[q] = z;
  }
  return m;
}
