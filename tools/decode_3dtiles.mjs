// decode PDOK 3D tiles (meshopt) -> flat arrays + properties
import fs from 'fs';
import { createRequire } from 'module';
import { pathToFileURL, fileURLToPath } from 'url';
// NG_DATA = map met brongegevens (anders work/data, of work/data-<stad>, zoals in stad.py), NG_NPM = map waarin `npm i meshoptimizer` is gedaan (anders de huidige map)
const ST = process.env.STAD || 'nieuwegein',
  DD =
    process.env.NG_DATA ||
    fileURLToPath(new URL('../work/data' + (ST === 'nieuwegein' ? '' : '-' + ST), import.meta.url)),
  D = DD + '/t3d/',
  { MeshoptDecoder: M } = await import(
    pathToFileURL(createRequire((process.env.NG_NPM || process.cwd()) + '/').resolve('meshoptimizer')).href
  );
await M.ready;
const idx = JSON.parse(fs.readFileSync(D + 'index.json'));
const T = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const all = [];
const seen = new Set();
for (let i = 0; i < idx.length; i++) {
  const b = fs.readFileSync(D + i + '.glb');
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n));
  const bin = b.subarray(28 + n);
  const view = k => {
    const v = j.bufferViews[k];
    const e = v.extensions?.EXT_meshopt_compression;
    if (!e) return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
    const o = new Uint8Array(e.count * e.byteStride);
    M.decodeGltfBuffer(
      o,
      e.count,
      e.byteStride,
      bin.subarray(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength),
      e.mode,
      e.filter
    );
    return o;
  };
  const acc = k => {
    const a = j.accessors[k],
      v = j.bufferViews[a.bufferView],
      u = view(a.bufferView),
      C = T[a.componentType],
      nc = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type],
      st = v.byteStride || v.extensions?.EXT_meshopt_compression?.byteStride || nc * C.BYTES_PER_ELEMENT;
    const dv = new DataView(u.buffer, u.byteOffset);
    const o = new Float64Array(a.count * nc);
    const g = {
      5120: 'getInt8',
      5121: 'getUint8',
      5122: 'getInt16',
      5123: 'getUint16',
      5125: 'getUint32',
      5126: 'getFloat32',
    }[a.componentType];
    const nm = a.normalized ? { 5120: 127, 5122: 32767, 5121: 255, 5123: 65535 }[a.componentType] : 1;
    for (let q = 0; q < a.count; q++)
      for (let c = 0; c < nc; c++)
        o[q * nc + c] = dv[g]((a.byteOffset || 0) + q * st + c * C.BYTES_PER_ELEMENT, true) / nm;
    return o;
  };
  const sm = j.extensions.EXT_structural_metadata,
    pt = sm.propertyTables[0],
    cls = sm.schema.classes.building.properties;
  if (i == 0) console.log(JSON.stringify(cls).slice(0, 3000));
  const props = {};
  for (const [k, p] of Object.entries(pt.properties)) {
    const c = cls[k];
    const v = view(p.values);
    if (c.type == 'STRING') {
      const o = view(p.stringOffsets);
      const od = new DataView(o.buffer, o.byteOffset);
      props[k] = [...Array(pt.count)].map((_, q) =>
        Buffer.from(v.subarray(od.getUint32(q * 4, true), od.getUint32(q * 4 + 4, true))).toString()
      );
    } else if (c.type == 'BOOLEAN') props[k] = [...Array(pt.count)].map((_, q) => (v[q >> 3] >> (q & 7)) & 1);
    else {
      const dv = new DataView(v.buffer, v.byteOffset);
      const m = {
        INT8: ['getInt8', 1],
        UINT8: ['getUint8', 1],
        INT16: ['getInt16', 2],
        UINT16: ['getUint16', 2],
        INT32: ['getInt32', 4],
        UINT32: ['getUint32', 4],
        FLOAT32: ['getFloat32', 4],
        FLOAT64: ['getFloat64', 8],
        INT64: ['getBigInt64', 8],
      }[c.componentType];
      props[k] = [...Array(pt.count)].map((_, q) => Number(dv[m[0]](q * m[1], true)));
    }
  }
  const node = j.nodes[0].matrix;
  const mats = idx[i].m;
  const mul = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
  for (const [pi, pr] of j.meshes[0].primitives.entries()) {
    const P = acc(pr.attributes.POSITION),
      F = acc(pr.attributes._FEATURE_ID_0),
      I = acc(pr.indices);
    const ptb = pr.extensions.EXT_mesh_features.featureIds[0];
    const by = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const f = F[I[t]];
      if (!by.has(f)) by.set(f, []);
      for (let c = 0; c < 3; c++) {
        const q = I[t + c];
        let p = mul(node, [P[q * 3], P[q * 3 + 1], P[q * 3 + 2]]);
        p = [p[0], -p[2], p[1]];
        for (let z = mats.length - 1; z >= 0; z--) p = mul(mats[z], p);
        by.get(f).push(...p);
      }
    }
    for (const [f, v] of by) {
      const o = { prim: pi, pt: ptb.propertyTable, f };
      for (const k in props) o[k] = props[k][f];
      o.v = v;
      all.push(o);
    }
  }
}
const key = {};
for (const o of all) {
  const k = o.identificatie + '|' + o.prim;
  key[k] = (key[k] || 0) + 1;
}
console.log(
  all.length,
  Object.keys(key).length,
  sum(all.map(o => o.v.length / 9)),
  JSON.stringify({ ...all[5], v: 0 }),
  JSON.stringify({ ...all[all.length - 5], v: 0 })
);
function sum(a) {
  return a.reduce((x, y) => x + y, 0);
}
// in stukken schrijven: een hele stad past niet in een enkele tekst. Pas als alles er staat krijgt het bestand zijn echte naam
const uit = DD + '/bld.ndjson',
  fd = fs.openSync(uit + '.deel', 'w');
let buf = [];
const weg = () => {
  fs.appendFileSync(fd, buf.join(''));
  buf = [];
};
all.forEach((o, i) => {
  o.v = o.v.map(x => +x.toFixed(3));
  buf.push((i ? '\n' : '') + JSON.stringify(o));
  if (buf.length > 500) weg();
});
weg();
fs.closeSync(fd);
fs.renameSync(uit + '.deel', uit);
