// De hele stad als één geheel aflezen, terwijl elk vak zijn eigen rasters heeft. Zo kan alles wat over de naden heen gaat (wegennet, bus en tram, treinen, races) gewoon met K.op, K.land en K.wie werken.
const LEEG = -32768,
  klein = R => {
    if (!R) return null;
    const A = new Int16Array(R.A.length);
    for (let i = 0; i < A.length; i++) A[i] = R.A[i] === R.A[i] ? Math.max(-32767, Math.min(32767, Math.round(R.A[i] * 100))) : LEEG; // prettier-ignore
    return { A, w: R.w, h: R.h, x0: R.x0, y1: R.y1 };
  };
/** de rasters van een vak, zo klein mogelijk: gebouwen als bit 128 in de klassen, hoogtes in centimeters */
export function stroken(K) {
  const { kl, pid } = K;
  for (let i = 0; i < kl.length; i++) if (pid[i]) kl[i] |= 128;
  return {
    kl,
    top: K.top.some(v => v) ? K.top : null,
    W2: K.W2,
    land: klein(K.land),
    peil: K.peilen.some(v => v === v) ? klein(K.peil) : null,
    dek: klein(K.dek),
  };
}
const op = (R, x, y) => {
    const { A, w, h } = R,
      c = Math.max(0, Math.min(w - 1.001, x - R.x0 - 0.5)),
      r = Math.max(0, Math.min(h - 1.001, R.y1 - y - 0.5)),
      i = c | 0,
      j = r | 0,
      u = c - i,
      v = r - j,
      k = j * w + i;
    if (A[k] === LEEG || A[k + 1] === LEEG || A[k + w] === LEEG || A[k + w + 1] === LEEG) return NaN;
    return ((A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + w] * (1 - u) + A[k + w + 1] * u) * v) / 100;
  },
  bij = (R, x, y) => {
    const c = Math.floor(x - R.x0),
      r = Math.floor(R.y1 - y),
      z = c < 0 || r < 0 || c >= R.w || r >= R.h ? LEEG : R.A[r * R.w + c];
    return z === LEEG ? NaN : z / 100;
  };
/** V: het venster; L: de uitkomsten van de vakken; grof(x, y): hoogte buiten de vakken; IN: alle tegels van de plaats als 'ix_iy', ook die nog gemaakt moeten worden; schets(x, y): grondsoort daar */
export function geheel(V, L, grof, IN, schets) {
  const M = new Map();
  for (const q of L) for (const t of q.T) M.set(t[0] * 4096 + t[1], q);
  let kx = NaN,
    ky = NaN,
    kq;
  const wie = (x, y) => {
      const a = Math.floor(x / 250),
        b = Math.floor(y / 250);
      if (a !== kx || b !== ky) {
        kx = a;
        ky = b;
        kq = M.get(a * 4096 + b);
      }
      return kq;
    },
    klas = (q, A, x, y) => A[(((-q.V.z - y) * 2) | 0) * q.W2 + (((x - q.V.x) * 2) | 0)],
    voeg = n => L.flatMap(q => q[n]),
    ding = {};
  for (const q of L) for (const n in q.ding) (ding[n] ??= []).push(...q.ding[n]);
  return {
    V,
    hek: [],
    ding,
    auto: voeg('auto'),
    boom: voeg('boom'),
    zee: L.some(q => q.zee),
    schets,
    gemaakt: (x, y) => !!wie(x, y),
    binnen: IN
      ? (x, y) => !!wie(x, y) || IN.has(Math.floor(x / 250) + '_' + Math.floor(y / 250))
      : (x, y) => !!wie(x, y),
    op: (x, y) => {
      const q = wie(x, y);
      return q ? klas(q, q.kl, x, y) & 127 : schets ? schets(x, y) : 0;
    },
    opTop: (x, y) => {
      const q = wie(x, y);
      return q?.top ? klas(q, q.top, x, y) : 0;
    },
    wie: (x, y) => {
      const q = wie(x, y);
      return q ? klas(q, q.kl, x, y) >> 7 : 0;
    },
    land: {
      op: (x, y) => {
        const q = wie(x, y);
        return q ? op(q.land, x, y) : grof(x, y);
      },
    },
    peil: {
      op: (x, y) => {
        const q = wie(x, y);
        return q?.peil ? op(q.peil, x, y) : grof(x, y);
      },
    },
    dek: L.some(q => q.dek)
      ? {
          op: (x, y) => {
            const q = wie(x, y);
            return q?.dek ? op(q.dek, x, y) : NaN;
          },
          bij: (x, y) => {
            const q = wie(x, y);
            return q?.dek ? bij(q.dek, x, y) : NaN;
          },
        }
      : null,
  };
}
