// Multi-voertuig bandensporen in één ringbuffer (geïnspireerd op StarKnightt/ocean-drive, MIT).
// Gebruikt tijdvervaging in de shader (60s), zachte randen, ondergrondkleur, sprongonderbreking (>2.4 m)
// en gerichte addUpdateRange()-uploads zodat ook bij veel auto's het frame-budget laag blijft.
import * as T from 'three';
import { G } from '../kern/core.js';

let NS = 1600, mesh = null, posAttr, uvAttr, colAttr, timeAttr, uT;
let head = 0, dirtyStart = -1, dirtyEnd = -1, dirtyWrap = false;
const last = new Map();
const MAX_STAP = 2.4;
const VERVAL = 60; // seconden tot een spoor helemaal vervaagt

export function buildSporen(scene) {
  NS = G.mobile ? 400 : G.qn === 'laag' ? 800 : 1600;
  head = 0;
  dirtyStart = -1;
  dirtyEnd = -1;
  dirtyWrap = false;
  last.clear();

  const geo = new T.BufferGeometry();
  const pos = new Float32Array(NS * 12);
  const uv = new Float32Array(NS * 8);
  const col = new Float32Array(NS * 16);
  const tijd = new Float32Array(NS * 4);
  const ix = new Uint32Array(NS * 6);
  for (let i = 0; i < NS; i++) {
    const v = i * 4, o = i * 6;
    ix[o] = v; ix[o + 1] = v + 2; ix[o + 2] = v + 1;
    ix[o + 3] = v + 1; ix[o + 4] = v + 2; ix[o + 5] = v + 3;
  }
  posAttr = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage);
  uvAttr = new T.BufferAttribute(uv, 2).setUsage(T.DynamicDrawUsage);
  colAttr = new T.BufferAttribute(col, 4).setUsage(T.DynamicDrawUsage);
  timeAttr = new T.BufferAttribute(tijd, 1).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aUv', uvAttr);
  geo.setAttribute('aCol', colAttr);
  geo.setAttribute('aT', timeAttr);
  geo.setIndex(new T.BufferAttribute(ix, 1));

  uT = { value: 0 };
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
    side: T.DoubleSide,
    uniforms: { uT },
    vertexShader: `
      attribute vec2 aUv;
      attribute vec4 aCol;
      attribute float aT;
      varying float vU;
      varying vec4 vC;
      varying float vT;
      void main() {
        vU = aUv.x;
        vC = aCol;
        vT = aT;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uT;
      varying float vU;
      varying vec4 vC;
      varying float vT;
      void main() {
        float age = max(0.0, uT - vT);
        float fade = clamp(1.0 - age / ${VERVAL.toFixed(1)}, 0.0, 1.0);
        float edge = 1.0 - smoothstep(0.55, 1.0, abs(vU));
        float a = vC.a * fade * fade * edge;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vC.rgb, a);
      }
    `,
  });

  mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
}

/**
 * Registreer een wielpositie voor een doorlopend bandenspoor.
 * @param {string} key unieke sleutel per voertuig+wiel (bijv. 'pl-L', 'cop3-R')
 * @param {'asfalt'|'nat'|'zacht'} soort ondergrondstijl
 */
export function spoorWiel(key, x, y, z, sterkte = .6, soort = 'asfalt') {
  if (!mesh || sterkte <= .01) {
    last.delete(key);
    return;
  }
  const prev = last.get(key);
  const nu = uT ? uT.value : G.time;
  const r = soort === 'zacht' ? .052 : soort === 'nat' ? .020 : .008;
  const g = soort === 'zacht' ? .034 : soort === 'nat' ? .024 : .008;
  const b = soort === 'zacht' ? .018 : soort === 'nat' ? .030 : .010;
  const a = soort === 'zacht' ? Math.min(.36, sterkte) : soort === 'nat' ? Math.min(.22, sterkte * .65) : Math.min(.64, sterkte);
  const breed = soort === 'zacht' ? .14 : .11;

  if (!prev) {
    last.set(key, { x, y, z, a, r, g, b, t: nu });
    return;
  }
  const d = Math.hypot(x - prev.x, z - prev.z);
  if (d < .16) return;
  if (d > MAX_STAP || Math.abs(y - prev.y) > .75) {
    // Sprong of teleportatie: breek het spoor netjes af
    last.set(key, { x, y, z, a, r, g, b, t: nu });
    return;
  }

  const nx = -(z - prev.z) / d * breed;
  const nz = (x - prev.x) / d * breed;
  const o = head;
  head = (head + 1) % NS;

  posAttr.array.set([
    prev.x - nx, prev.y, prev.z - nz,
    prev.x + nx, prev.y, prev.z + nz,
    x - nx, y, z - nz,
    x + nx, y, z + nz,
  ], o * 12);

  uvAttr.array.set([-1, 0, 1, 0, -1, 1, 1, 1], o * 8);

  colAttr.array.set([
    prev.r, prev.g, prev.b, prev.a,
    prev.r, prev.g, prev.b, prev.a,
    r, g, b, a,
    r, g, b, a,
  ], o * 16);

  timeAttr.array.set([prev.t, prev.t, nu, nu], o * 4);

  if (dirtyStart < 0) {
    dirtyStart = o;
    dirtyEnd = o + 1;
  } else if (o === dirtyEnd) {
    dirtyEnd = o + 1;
  } else if (o < dirtyStart) {
    dirtyWrap = true;
  } else {
    dirtyEnd = Math.max(dirtyEnd, o + 1);
    dirtyStart = Math.min(dirtyStart, o);
  }

  last.set(key, { x, y, z, a, r, g, b, t: nu });
}

export function wisWiel(key) {
  last.delete(key);
}

export function updateSporen(t = G.time) {
  if (uT) uT.value = t;
  if (!mesh || dirtyStart < 0) return;
  const attrs = [
    [posAttr, 12],
    [uvAttr, 8],
    [colAttr, 16],
    [timeAttr, 4],
  ];
  for (const [attr, stride] of attrs) {
    attr.clearUpdateRanges();
    if (dirtyWrap) {
      attr.addUpdateRange(0, NS * stride);
    } else {
      const start = dirtyStart * stride;
      const count = (dirtyEnd - dirtyStart) * stride;
      attr.addUpdateRange(start, count);
    }
    attr.needsUpdate = true;
  }
  dirtyStart = -1;
  dirtyEnd = -1;
  dirtyWrap = false;
}
