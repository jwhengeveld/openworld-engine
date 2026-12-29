// Lezers voor wat de kaartdiensten sturen: vectortegels (MVT), hoogtekaarten (TIFF) en gebouwmodellen (GLB met meshopt). Zonder pakketten, voor in de hulpdraad.

// ---- vectortegel: protobuf met lagen, kenmerken en geometrie
class Pbf {
  constructor(b, o = 0, eind = b.length) {
    this.b = b;
    this.o = o;
    this.eind = eind;
  }
  getal() {
    let v = 0,
      m = 1,
      c;
    do {
      c = this.b[this.o++];
      v += (c & 127) * m;
      m *= 128;
    } while (c > 127);
    return v;
  }
  sla(t) {
    if (t === 0) this.getal();
    else if (t === 2) {
      const n = this.getal();
      this.o += n;
    } else this.o += t === 1 ? 8 : 4;
  }
  deel() {
    const n = this.getal(),
      p = new Pbf(this.b, this.o, this.o + n);
    this.o += n;
    return p;
  }
}
const tekst = new TextDecoder(),
  woord = p => {
    const n = p.getal(),
      s = tekst.decode(p.b.subarray(p.o, p.o + n));
    p.o += n;
    return s;
  };
function waarde(p) {
  let v = null;
  while (p.o < p.eind) {
    const t = p.getal(),
      k = t >> 3;
    const d = new DataView(p.b.buffer, p.b.byteOffset);
    if (k === 1) v = woord(p);
    else if (k === 2) {
      v = d.getFloat32(p.o, true);
      p.o += 4;
    } else if (k === 3) {
      v = d.getFloat64(p.o, true);
      p.o += 8;
    } else if (k === 4 || k === 5) {
      let n = 0n,
        s = 0n,
        c;
      do {
        c = p.b[p.o++];
        n |= BigInt(c & 127) << s;
        s += 7n;
      } while (c > 127);
      v = Number(BigInt.asIntN(64, n)); /* negatief past niet in een gewoon getal */
    } else if (k === 6) {
      v = p.getal();
      v = v % 2 ? -(v + 1) / 2 : v / 2;
    } else if (k === 7) v = !!p.getal();
    else p.sla(t & 7);
  }
  return v;
}
/** geeft { laag: [{ soort 1 punt 2 lijn 3 vlak, a: kenmerken, g: [[x, y, x, y, ...], ...] }] }, x en y van 0 tot 1 over de tegel (y naar beneden) */
export function mvt(b, wil) {
  const p = new Pbf(b),
    uit = {};
  while (p.o < p.eind) {
    const t = p.getal();
    if (t >> 3 !== 3) {
      p.sla(t & 7);
      continue;
    }
    const l = p.deel(),
      K = [],
      V = [],
      F = [];
    let naam = '',
      ext = 4096;
    while (l.o < l.eind) {
      const t = l.getal(),
        k = t >> 3;
      if (k === 1) naam = woord(l);
      else if (k === 2) F.push(l.deel());
      else if (k === 3) K.push(woord(l));
      else if (k === 4) V.push(waarde(l.deel()));
      else if (k === 5) ext = l.getal();
      else l.sla(t & 7);
    }
    if (wil && !wil.has(naam)) continue;
    uit[naam] = F.map(f => {
      const a = {},
        g = [];
      let soort = 0,
        x = 0,
        y = 0,
        r = null;
      while (f.o < f.eind) {
        const t = f.getal(),
          k = t >> 3;
        if (k === 2) {
          const q = f.deel();
          while (q.o < q.eind) {
            const i = q.getal(),
              j = q.getal();
            a[K[i]] = V[j];
          }
        } else if (k === 3) soort = f.getal();
        else if (k === 4) {
          const q = f.deel();
          while (q.o < q.eind) {
            const c = q.getal(),
              n = c >> 3,
              w = c & 7;
            if (w === 7) continue;
            for (let i = 0; i < n; i++) {
              const u = q.getal(),
                v = q.getal();
              x += (u >>> 1) ^ -(u & 1);
              y += (v >>> 1) ^ -(v & 1);
              if (w === 1) g.push((r = []));
              r.push(x / ext, y / ext);
            }
          }
        } else f.sla(t & 7);
      }
      return { soort, a, g };
    });
  }
  return uit;
}

// ---- hoogtekaart: TIFF met kommagetallen, in stroken of tegels, wel of niet ingepakt
const pakUit = async b =>
  new Uint8Array(
    await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()
  );
/** geeft { w, h, d: Float32Array } met rij 0 = noord; zonder meting = NaN */
export async function tiff(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength),
    le = b[0] === 73,
    T = {},
    o = v.getUint32(4, le),
    n = v.getUint16(o, le),
    M = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 12: 8 };
  for (let i = 0; i < n; i++) {
    const q = o + 2 + i * 12,
      t = v.getUint16(q, le),
      s = v.getUint16(q + 2, le),
      k = v.getUint32(q + 4, le),
      a = k * M[s] > 4 ? v.getUint32(q + 8, le) : q + 8;
    if (s === 3 || s === 4)
      T[t] = Array.from({ length: k }, (_, i) => (s === 3 ? v.getUint16(a + i * 2, le) : v.getUint32(a + i * 4, le)));
    else if (s === 2) T[t] = tekst.decode(b.subarray(a, a + k - 1));
  }
  const w = T[256][0],
    h = T[257][0],
    tw = T[322]?.[0] || w,
    th = T[323]?.[0] || T[278]?.[0] || h,
    B = T[324] || T[273],
    N = T[325] || T[279],
    voor = T[317]?.[0] || 1,
    comp = T[259]?.[0] || 1,
    leeg = T[42113] ? parseFloat(T[42113]) : NaN,
    kol = Math.ceil(w / tw),
    d = new Float32Array(w * h);
  if (T[258][0] !== 32 || (comp !== 1 && comp !== 8 && comp !== 32946)) throw Error('onbekende hoogtekaart');
  await Promise.all(
    B.map(async (p, i) => {
      let s = b.subarray(p, p + N[i]);
      if (comp !== 1) s = await pakUit(s);
      const x0 = (i % kol) * tw,
        y0 = Math.floor(i / kol) * th,
        rijen = Math.min(th, h - y0),
        q = new Uint8Array(tw * 4),
        kv = new DataView(q.buffer);
      for (let r = 0; r < rijen; r++) {
        const a = s.subarray(r * tw * 4, (r + 1) * tw * 4);
        if (voor === 3) {
          const c = a.slice();
          for (let i = 1; i < c.length; i++) c[i] += c[i - 1];
          for (let i = 0; i < tw; i++) for (let k = 0; k < 4; k++) q[i * 4 + k] = c[k * tw + i];
        } else q.set(a);
        for (let i = 0; i < tw && x0 + i < w; i++) {
          const z = kv.getFloat32(i * 4, voor === 3 ? false : le);
          d[(y0 + r) * w + x0 + i] = z === leeg || !(Math.abs(z) < 9000) ? NaN : z;
        }
      }
    })
  );
  return { w, h, d };
}

// ---- meshopt uitpakken; naar zeux/meshoptimizer, de leesbare decoder van Jasper St. Pierre (MIT)
const zz = v => (v >>> 1) ^ -(v & 1),
  BIT = [
    [0, 2, 4, 8],
    [0, 1, 2, 4],
    [1, 2, 4, 8],
  ];
function moPunten(uit, aantal, stap, s) {
  const v1 = (s[0] & 15) > 0,
    blok = Math.min((8192 / stap) & ~15, 256),
    D = new Uint8Array(blok * stap),
    staart = v1 ? stap + stap / 4 : stap,
    so = s.length - staart,
    vorig = s.slice(so, so + stap),
    kan = v1 ? s.slice(so + stap, so + staart) : null;
  let p = 1;
  for (let e0 = 0; e0 < aantal; e0 += blok) {
    const m = Math.min(aantal - e0, blok),
      gr = ((m + 15) & ~15) >>> 4,
      kop = ((gr + 3) & ~3) >>> 2,
      sturing = p;
    if (v1) p += stap / 4;
    D.fill(0);
    for (let y = 0; y < stap; y++) {
      const db = y * m,
        c = v1 ? (s[sturing + (y >>> 2)] >>> ((y & 3) << 1)) & 3 : 0;
      if (c === 2) continue;
      if (c === 3) {
        D.set(s.subarray(p, p + m), db);
        p += m;
        continue;
      }
      const hb = p;
      p += kop;
      for (let g = 0; g < gr; g++) {
        const n = BIT[v1 ? c + 1 : 0][(s[hb + (g >>> 2)] >>> ((g & 3) << 1)) & 3],
          o = db + (g << 4);
        if (!n) continue;
        if (n === 8) {
          D.set(s.subarray(p, p + 16), o);
          p += 16;
          continue;
        }
        const b = p,
          vol = (1 << n) - 1;
        p += n * 2;
        for (let i = 0; i < 16; i++) {
          let d =
            n === 1
              ? (s[b + (i >>> 3)] >>> (i & 7)) & 1
              : n === 2
                ? (s[b + (i >>> 2)] >>> (6 - ((i & 3) << 1))) & 3
                : (s[b + (i >>> 1)] >>> (4 - ((i & 1) << 2))) & 15;
          if (d === vol) d = s[p++];
          D[o + i] = d;
        }
      }
    }
    for (let e = 0; e < m; e++)
      for (let g = 0; g < stap; g += 4) {
        const q = (e0 + e) * stap + g,
          c = v1 ? kan[g >>> 2] & 3 : 0;
        if (c === 0)
          for (let y = 0; y < 4; y++) uit[q + y] = vorig[g + y] = (vorig[g + y] + zz(D[(g + y) * m + e])) & 255;
        else if (c === 1)
          for (let y = 0; y < 4; y += 2) {
            const t =
              ((vorig[g + y] | (vorig[g + y + 1] << 8)) + zz(D[(g + y) * m + e] | (D[(g + y + 1) * m + e] << 8))) &
              65535;
            uit[q + y] = vorig[g + y] = t & 255;
            uit[q + y + 1] = vorig[g + y + 1] = t >>> 8;
          }
        else {
          const d = D[g * m + e] | (D[(g + 1) * m + e] << 8) | (D[(g + 2) * m + e] << 16) | (D[(g + 3) * m + e] << 24),
            r = kan[g >>> 2] >>> 4;
          let t = vorig[g] | (vorig[g + 1] << 8) | (vorig[g + 2] << 16) | (vorig[g + 3] << 24);
          t ^= r ? (d >>> r) | (d << (32 - r)) : d;
          for (let y = 0; y < 4; y++) uit[q + y] = vorig[g + y] = (t >>> (y * 8)) & 255;
        }
      }
  }
}
function moDriehoeken(n, s) {
  const uit = new Uint32Array(n),
    E = new Uint32Array(32),
    V = new Uint32Array(16);
  let eo = 0,
    vo = 0,
    c = 1,
    p = 1 + n / 3,
    w = 0,
    nieuw = 0,
    laatst = 0;
  const aux = s.length - 16;
  const e = i => E[(eo - 1 - i) & 31],
    v = i => V[(vo - 1 - i) & 15],
    pe = x => {
      E[eo] = x;
      eo = (eo + 1) & 31;
    },
    pv = x => {
      V[vo] = x;
      vo = (vo + 1) & 15;
    },
    leb = () => {
      let r = 0;
      for (let i = 0; ; i += 7) {
        const b = s[p++];
        r |= (b & 127) << i;
        if (b < 128) return r >>> 0;
      }
    },
    vrij = () => (laatst += zz(leb()));
  for (let i = 0; i < n / 3; i++) {
    const k = s[c++],
      b0 = k >>> 4,
      b1 = k & 15;
    let a, b, d;
    if (b0 < 15) {
      a = e(b0 << 1);
      b = e((b0 << 1) + 1);
      if (b1 === 0) pv((d = nieuw++));
      else if (b1 < 13) d = v(b1);
      else {
        d = b1 === 13 ? --laatst : b1 === 14 ? ++laatst : vrij();
        pv(d);
      }
      pe(b);
      pe(d);
      pe(d);
      pe(a);
    } else {
      const los = b1 >= 14,
        q = los ? s[p++] : s[aux + b1],
        y = q >>> 4,
        z = q & 15;
      if (los && q === 0) nieuw = 0;
      a = b1 === 15 ? vrij() : nieuw++;
      b = y === 0 ? nieuw++ : los && y === 15 ? vrij() : v(y - 1);
      d = z === 0 ? nieuw++ : los && z === 15 ? vrij() : v(z - 1);
      pv(a);
      if (y === 0 || (los && y === 15)) pv(b);
      if (z === 0 || (los && z === 15)) pv(d);
      pe(a);
      pe(b);
      pe(b);
      pe(d);
      pe(d);
      pe(a);
    }
    uit[w++] = a;
    uit[w++] = b;
    uit[w++] = d;
  }
  return uit;
}
const SOORT = {
    5120: Int8Array,
    5121: Uint8Array,
    5122: Int16Array,
    5123: Uint16Array,
    5125: Uint32Array,
    5126: Float32Array,
  },
  KOL = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
/** geeft { json, prim: [{ punt, ix, id, m }], tabel } : punten als kommagetallen vóór de matrix m, id = nummer van het pand per punt, tabel(naam) = kolom met kenmerken */
export function glb(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength),
    n = dv.getUint32(12, true),
    j = JSON.parse(tekst.decode(b.subarray(20, 20 + n))),
    bin = b.subarray(28 + n),
    klaar = new Map();
  const blok = i => {
    if (klaar.has(i)) return klaar.get(i);
    const v = j.bufferViews[i],
      x = v.extensions?.EXT_meshopt_compression || v.extensions?.KHR_meshopt_compression;
    let u;
    if (!x) u = bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
    else {
      const s = bin.subarray(x.byteOffset || 0, (x.byteOffset || 0) + x.byteLength);
      if (x.mode === 'ATTRIBUTES') moPunten((u = new Uint8Array(x.count * x.byteStride)), x.count, x.byteStride, s);
      else if (x.mode === 'TRIANGLES') u = new Uint8Array(moDriehoeken(x.count, s).buffer);
      else throw Error('onbekend model');
      u.ix32 = x.mode === 'TRIANGLES';
    }
    klaar.set(i, u);
    return u;
  };
  const lees = i => {
    const a = j.accessors[i],
      u = blok(a.bufferView),
      S = SOORT[a.componentType],
      k = KOL[a.type];
    if (u.ix32) return new Uint32Array(u.buffer, 0, a.count);
    const v = j.bufferViews[a.bufferView],
      st =
        v.byteStride ||
        v.extensions?.EXT_meshopt_compression?.byteStride ||
        v.extensions?.KHR_meshopt_compression?.byteStride ||
        k * S.BYTES_PER_ELEMENT,
      uit = new S(a.count * k),
      alles = new S(u.buffer, 0, (u.byteLength / S.BYTES_PER_ELEMENT) | 0),
      q = st / S.BYTES_PER_ELEMENT,
      o = (a.byteOffset || 0) / S.BYTES_PER_ELEMENT;
    for (let i = 0; i < a.count; i++) for (let c = 0; c < k; c++) uit[i * k + c] = alles[o + i * q + c];
    return uit;
  };
  const prim = [],
    loop = (i, m) => {
      const k = j.nodes[i],
        l = maal(m, k.matrix || trs(k));
      if (k.mesh !== undefined)
        for (const p of j.meshes[k.mesh].primitives)
          prim.push({
            punt: lees(p.attributes.POSITION),
            ix: lees(p.indices),
            id: lees(p.attributes._FEATURE_ID_0),
            m: l,
            tabel: p.extensions?.EXT_mesh_features?.featureIds?.[0]?.propertyTable ?? 0,
          });
      for (const c of k.children || []) loop(c, l);
    };
  for (const i of j.scenes[j.scene || 0].nodes) loop(i, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const md = j.extensions?.EXT_structural_metadata,
    tabel = (naam, nr = 0) => {
      const t = md?.propertyTables?.[nr],
        p = t?.properties?.[naam];
      if (!p) return null;
      const vorm = md.schema.classes[t.class].properties[naam],
        u = blok(p.values),
        d = new DataView(u.buffer);
      if (vorm.type === 'STRING') {
        const S =
            p.stringOffsetType === 'UINT8' ? Uint8Array : p.stringOffsetType === 'UINT16' ? Uint16Array : Uint32Array,
          o = new S(blok(p.stringOffsets).buffer);
        return Array.from({ length: t.count }, (_, i) => tekst.decode(u.subarray(o[i], o[i + 1])));
      }
      const f = {
        INT8: [1, 'getInt8'],
        UINT8: [1, 'getUint8'],
        INT16: [2, 'getInt16'],
        UINT16: [2, 'getUint16'],
        INT32: [4, 'getInt32'],
        UINT32: [4, 'getUint32'],
        FLOAT32: [4, 'getFloat32'],
        FLOAT64: [8, 'getFloat64'],
        INT64: [8, 'getBigInt64'],
        UINT64: [8, 'getBigUint64'],
      }[vorm.componentType];
      return f ? Array.from({ length: t.count }, (_, i) => Number(d[f[1]](i * f[0], true))) : null;
    };
  return { j, prim, tabel };
}
/** vermenigvuldigt twee matrices van vier bij vier */
export const maal = (a, b) => {
  const o = new Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
const trs = k => {
  const [x, y, z, w] = k.rotation || [0, 0, 0, 1],
    [a, b, c] = k.scale || [1, 1, 1],
    t = k.translation || [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * a,
    2 * (x * y + z * w) * a,
    2 * (x * z - y * w) * a,
    0,
    2 * (x * y - z * w) * b,
    (1 - 2 * (x * x + z * z)) * b,
    2 * (y * z + x * w) * b,
    0,
    2 * (x * z + y * w) * c,
    2 * (y * z - x * w) * c,
    (1 - 2 * (x * x + y * y)) * c,
    0,
    ...t,
    1,
  ];
};
