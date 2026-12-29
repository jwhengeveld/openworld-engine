// Zero-dependency pure-JS GLB 2.0-lader voor Three.js (zonder externe GLTFLoader).
// Ondersteunt: POSITION, NORMAL, TEXCOORD_0, COLOR_0, indices, PBR basis/ruwheid/metaal,
// ingebedde afbeeldingen via createImageBitmap en node-transformaties (matrix of T/R/S).
import * as T from 'three';

const COMP_TYPE = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const NUM_COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/**
 * Parse een binaire GLB 2.0 ArrayBuffer naar een Three.js Group.
 */
export async function parseGlb(buffer) {
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67) throw new Error('Ongeldig GLB-bestand (header mist glTF)');
  const version = view.getUint32(4, true);
  if (version !== 2) throw new Error(`Niet-ondersteunde GLB-versie: ${version}`);

  let offset = 12,
    json = null,
    bin = null;
  while (offset + 8 <= buffer.byteLength) {
    const chunkLen = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (chunkType === 0x4e4f534a) {
      // JSON
      json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, start, chunkLen)));
    } else if (chunkType === 0x004e4942) {
      // BIN
      bin = buffer.slice(start, start + chunkLen);
    }
    offset = start + chunkLen;
  }
  if (!json) throw new Error('GLB bevat geen JSON-chunk');

  // Waarschuw als meshopt/draco gebruikt wordt (niet ondersteund in deze lichte lader)
  const ext = json.extensionsRequired || [];
  if (ext.some(e => /draco|meshopt/i.test(e))) {
    throw new Error(`GLB vereist externe decoder: ${ext.join(', ')}`);
  }

  const getSlice = bvIdx => {
    const bv = json.bufferViews[bvIdx];
    const start = bv.byteOffset || 0;
    return { buf: bin, byteOffset: start, byteLength: bv.byteLength, byteStride: bv.byteStride || 0 };
  };

  const readAccessor = idx => {
    const acc = json.accessors[idx];
    const Arr = COMP_TYPE[acc.componentType];
    if (!Arr) return null;
    const n = NUM_COMP[acc.type] || 1;
    const count = acc.count;
    const bv = json.bufferViews[acc.bufferView];
    const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const stride = bv.byteStride || 0;
    const elemSize = Arr.BYTES_PER_ELEMENT;
    if (!stride || stride === n * elemSize) {
      const out = new Arr(count * n);
      const byteLen = count * n * elemSize;
      const src = base % elemSize === 0 ? new Arr(bin, base, count * n) : new Arr(bin.slice(base, base + byteLen));
      out.set(src);
      return { array: out, itemSize: n, normalized: !!acc.normalized };
    }
    // Interleaved bufferView: netjes uitpakken naar strakke array
    const out = new Arr(count * n);
    const dv = new DataView(bin);
    for (let i = 0; i < count; i++) {
      const o = base + i * stride;
      for (let j = 0; j < n; j++) {
        const p = o + j * elemSize;
        out[i * n + j] =
          elemSize === 4
            ? Arr === Float32Array
              ? dv.getFloat32(p, true)
              : dv.getUint32(p, true)
            : elemSize === 2
              ? Arr === Uint16Array
                ? dv.getUint16(p, true)
                : dv.getInt16(p, true)
              : Arr === Uint8Array
                ? dv.getUint8(p)
                : dv.getInt8(p);
      }
    }
    return { array: out, itemSize: n, normalized: !!acc.normalized };
  };

  // Ingebedde textures inladen via createImageBitmap
  const textures = [];
  if (json.textures && json.images) {
    for (const tex of json.textures) {
      const img = json.images[tex.source];
      if (!img || img.bufferView === undefined) {
        textures.push(null);
        continue;
      }
      try {
        const s = getSlice(img.bufferView);
        const blob = new Blob([new Uint8Array(s.buf, s.byteOffset, s.byteLength)], {
          type: img.mimeType || 'image/png',
        });
        const bmp = await createImageBitmap(blob);
        const t = new T.Texture(bmp);
        t.flipY = false; // glTF-conventie
        t.colorSpace = T.SRGBColorSpace;
        t.needsUpdate = true;
        textures.push(t);
      } catch {
        textures.push(null);
      }
    }
  }

  // PBR-materialen
  const mats = (json.materials || []).map(m => {
    const pbr = m.pbrMetallicRoughness || {};
    const bf = pbr.baseColorFactor || [1, 1, 1, 1];
    const mat = new T.MeshStandardMaterial({
      color: new T.Color(bf[0], bf[1], bf[2]),
      roughness: pbr.roughnessFactor ?? 0.72,
      metalness: pbr.metallicFactor ?? 0,
      opacity: bf[3] ?? 1,
      transparent: (bf[3] ?? 1) < 0.99 || m.alphaMode === 'BLEND',
      side: m.doubleSided ? T.DoubleSide : T.FrontSide,
    });
    const bi = pbr.baseColorTexture?.index;
    if (bi !== undefined && textures[bi]) {
      mat.map = textures[bi];
      mat.needsUpdate = true;
    }
    const ni = m.normalTexture?.index;
    if (ni !== undefined && textures[ni]) {
      const nt = textures[ni].clone();
      nt.colorSpace = T.NoColorSpace;
      nt.needsUpdate = true;
      mat.normalMap = nt;
    }
    if (m.emissiveFactor) {
      mat.emissive = new T.Color(m.emissiveFactor[0], m.emissiveFactor[1], m.emissiveFactor[2]);
    }
    return mat;
  });
  const defaultMat = new T.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.7, metalness: 0 });

  const buildMesh = meshDef => {
    const g = new T.Group();
    if (meshDef.name) g.name = meshDef.name;
    for (const prim of meshDef.primitives || []) {
      const geo = new T.BufferGeometry();
      const attr = prim.attributes || {};
      const mapAttr = [
        ['POSITION', 'position'],
        ['NORMAL', 'normal'],
        ['TEXCOORD_0', 'uv'],
        ['COLOR_0', 'color'],
      ];
      for (const [gk, tk] of mapAttr) {
        if (attr[gk] === undefined) continue;
        const a = readAccessor(attr[gk]);
        if (!a) continue;
        let arr = a.array;
        if (gk === 'COLOR_0' && a.normalized && arr instanceof Uint8Array) {
          const f = new Float32Array(arr.length);
          for (let i = 0; i < arr.length; i++) f[i] = arr[i] / 255;
          arr = f;
        } else if (gk === 'COLOR_0' && a.normalized && arr instanceof Uint16Array) {
          const f = new Float32Array(arr.length);
          for (let i = 0; i < arr.length; i++) f[i] = arr[i] / 65535;
          arr = f;
        }
        geo.setAttribute(tk, new T.BufferAttribute(arr, a.itemSize));
      }
      if (prim.indices !== undefined) {
        const idx = readAccessor(prim.indices);
        if (idx) geo.setIndex(new T.BufferAttribute(idx.array, 1));
      }
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const mat = prim.material !== undefined ? mats[prim.material] || defaultMat : defaultMat;
      if (geo.attributes.color) mat.vertexColors = true;
      const m = new T.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    return g;
  };

  const nodes = json.nodes || [];
  const buildNode = idx => {
    const n = nodes[idx];
    const obj = n.mesh !== undefined && json.meshes?.[n.mesh] ? buildMesh(json.meshes[n.mesh]) : new T.Group();
    if (n.name) obj.name = n.name;
    if (n.matrix) {
      const m = new T.Matrix4().fromArray(n.matrix);
      m.decompose(obj.position, obj.quaternion, obj.scale);
    } else {
      if (n.translation) obj.position.fromArray(n.translation);
      if (n.rotation) obj.quaternion.fromArray(n.rotation);
      if (n.scale) obj.scale.fromArray(n.scale);
    }
    if (n.children) {
      for (const ch of n.children) obj.add(buildNode(ch));
    }
    return obj;
  };

  const root = new T.Group();
  const sceneIdx = json.scene ?? 0;
  const sc = json.scenes?.[sceneIdx];
  if (sc?.nodes) {
    for (const ni of sc.nodes) root.add(buildNode(ni));
  } else {
    for (let i = 0; i < (json.meshes || []).length; i++) root.add(buildMesh(json.meshes[i]));
  }
  return root;
}

/**
 * Laad een .glb vanaf een URL en geef de Three.js Group terug.
 */
export async function laadGlb(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} bij laden van ${url}`);
  return parseGlb(await res.arrayBuffer());
}
