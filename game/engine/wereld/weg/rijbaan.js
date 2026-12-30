// Een rijbaan opmeten: waar het asfalt links en rechts ophoudt, hoeveel stroken erop passen, en waar dus strepen en vangrails horen. Zonder beeld, dus los te proeven.

/** meters tussen twee metingen, en hoe ver er opzij wordt gezocht */
const STAP = 4,
  VER = 16,
  STROOK = 3.4,
  VLUCHT = 2.9,
  /** zoveel meter buiten het gevraagde stuk wordt meegemeten, zodat twee stukken naadloos op elkaar aansluiten */ OVER = 32,
  /** de kantstreep ligt zo ver binnen de rand van het asfalt */ INZET = 0.3,
  /** en de vangrail zo ver erbuiten */ BERM = 0.9;

/** afstand van de aslijn tot de rand van het asfalt in richting (nx, nz); VER als er geen rand is */
function totRand(isWeg, x, z, nx, nz) {
  let a = 0;
  for (; a < VER; a += 0.5) if (!isWeg(x + nx * (a + 0.5), z + nz * (a + 0.5))) break;
  if (a >= VER) return VER;
  let b = a + 0.5;
  for (let i = 0; i < 3; i++) {
    const m = (a + b) / 2;
    if (isWeg(x + nx * m, z + nz * m)) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
/** punten om de STAP meter langs de lijn p ([x, hoogte, z] per punt) tussen de meters van en tot, elk met de richting en de randen links en rechts */
export function meet(p, isWeg, van = 0, tot = Infinity) {
  const L = [];
  let rest = 0,
    s = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, ay, az] = p[i],
      [bx, by, bz] = p[i + 1],
      l = Math.hypot(bx - ax, bz - az);
    if (l < 0.01) continue;
    const dx = (bx - ax) / l,
      dz = (bz - az) / l;
    for (; rest <= l; rest += STAP) {
      if (s + rest < van || s + rest > tot) continue;
      const x = ax + dx * rest,
        z = az + dz * rest;
      L.push({ x, z, y: ay + ((by - ay) * rest) / l, dx, dz, s: s + rest, re: 0, li: 0, goed: isWeg(x, z) });
    }
    rest -= l;
    s += l;
  }
  // de richting rustig laten draaien: een knik in de lijn geeft anders een knik in de streep
  const R = L.map((q, i) => {
    const a = L[Math.max(0, i - 1)],
      b = L[Math.min(L.length - 1, i + 1)],
      l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return [(b.x - a.x) / l, (b.z - a.z) / l];
  });
  L.forEach((q, i) => {
    [q.dx, q.dz] = R[i];
    if (!q.goed) return;
    q.re = totRand(isWeg, q.x, q.z, -q.dz, q.dx);
    q.li = totRand(isWeg, q.x, q.z, q.dz, -q.dx);
    const b = q.re + q.li;
    q.goed = q.re < VER && q.li < VER && b > 4.5 && b < 24;
  });
  // bij een afslag of kruising springt de rand weg: daar stopt de streep
  const goed = L.map((q, i) => {
    const v = L[i - 1];
    return q.goed && (!v?.goed || (Math.abs(q.re - v.re) < 1.1 && Math.abs(q.li - v.li) < 1.1));
  });
  L.forEach((q, i) => (q.goed = goed[i]));
  return L;
}
const midden = L => L.sort((a, b) => a - b)[L.length >> 1];
/** haalt losse uitschieters weg en neemt dan het gemiddelde over dertig meter: het raster van de grond is een halve meter grof */
const glad = R => {
  const om = (i, n) => R.slice(Math.max(0, i - n), i + n + 1),
    M = R.map((_, i) => midden(om(i, 2)));
  return M.map((_, i) => {
    const n = Math.min(4, i, M.length - 1 - i),
      L = M.slice(i - n, i + n + 1);
    return L.reduce((a, b) => a + b, 0) / L.length;
  });
};
/** stukken achter elkaar die goed gemeten zijn, met gladde randen */
function stukken(L) {
  const U = [];
  let nu = [];
  for (const q of [...L, { goed: false }]) {
    if (q.goed) nu.push(q);
    else {
      if (nu.length > 3) U.push(nu);
      nu = [];
    }
  }
  return U.map(S => {
    const re = glad(S.map(q => q.re)),
      li = glad(S.map(q => q.li));
    return S.map((q, i) => ({ ...q, re: re[i], li: li[i] }));
  });
}
const op = (q, u) => ({ x: q.x - q.dz * u, z: q.z + q.dx * u, y: q.y, nx: -q.dz, nz: q.dx });

/** hoeveel stroken er op een rijbaan van b meter passen, en of er een vluchtstrook naast ligt */
export function stroken(b, snel) {
  const vlucht = snel && b > 10 ? VLUCHT : 0;
  return { vlucht, n: Math.max(1, Math.round((b - INZET * 2 - vlucht) / STROOK)) };
}
/** Strepen en vangrails van een rijbaan.
 *  @param p de aslijn; @param o { isWeg, isBerm, snel, een: eenrichting, rechts: er wordt rechts gereden, van, tot: alleen dit stuk, in meters }
 *  @returns { strepen: [{ breed, punten }], rails: [punten], rij: [[s, u]] }, elk punt { x, y, z, nx, nz }; rij = hoe ver rechts van de aslijn het midden van de buitenste rijstrook ligt */
export function rijbaan(p, { isWeg, isBerm, snel = false, een = true, rechts = true, van = 0, tot = Infinity }) {
  const strepen = [],
    rails = [],
    rij = [];
  for (const heel of stukken(meet(p, isWeg, van - OVER, tot + OVER))) {
    const S = heel.filter(q => q.s >= van && q.s < tot + STAP);
    if (S.length < 2) continue;
    for (const k of [1, -1]) {
      strepen.push({ breed: snel ? 0.2 : 0.14, punten: S.map(q => op(q, k * ((k > 0 ? q.re : q.li) - INZET))) });
      if (!snel) continue;
      let R = [];
      for (const q of [...S, null]) {
        const e = q && op(q, k * ((k > 0 ? q.re : q.li) + BERM)),
          v = q && op(q, k * ((k > 0 ? q.re : q.li) + BERM + 0.6));
        if (e && isBerm(e.x, e.z) && isBerm(v.x, v.z))
          R.push({ ...e, k, door: (q === S[0] && q !== heel[0]) || (q === S.at(-1) && q !== heel.at(-1)) });
        else {
          /* loopt de rail door in het volgende stuk, dan zakt het eind niet in de grond */
          if (R.length > 4 || (R.length > 1 && (R[0].door || !q))) rails.push(R);
          R = [];
        }
      }
    }
    if (!een) continue;
    // de breedte van het hele stuk telt: zo springt het aantal stroken niet heen en weer
    const breed = midden(heel.map(q => q.re + q.li)),
      { n, vlucht } = stroken(breed, snel);
    const plek = (q, i) => {
      const a = -q.li + INZET + (rechts ? 0 : vlucht),
        b = q.re - INZET - (rechts ? vlucht : 0);
      return a + ((b - a) * i) / n;
    };
    for (const q of S) rij.push([q.s, plek(q, rechts ? n - 0.5 : 0.5)]);
    for (let i = 1; i < n; i++)
      // drie meter streep, negen meter niets; elke derde meting is een streep
      for (let j = 0; j < S.length - 1; j++)
        if (Math.round(S[j].s / STAP) % 3 === 0 && S[j].s < tot) {
          const a = op(S[j], plek(S[j], i)),
            c = op(S[j + 1], plek(S[j + 1], i)),
            f = 0.75;
          strepen.push({
            breed: 0.15,
            deel: 1,
            punten: [a, { ...a, x: a.x + (c.x - a.x) * f, z: a.z + (c.z - a.z) * f, y: a.y + (c.y - a.y) * f }],
          });
        }
    if (vlucht) strepen.push({ breed: 0.2, punten: S.map(q => op(q, plek(q, rechts ? n : 0))) });
  }
  return { strepen, rails, rij };
}
