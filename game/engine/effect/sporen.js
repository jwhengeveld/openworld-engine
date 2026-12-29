// Multi-voertuig bandensporen in één ringbuffer (geïnspireerd op StarKnightt/ocean-drive, MIT).
// Gebruikt tijdvervaging in de shader (60s), zachte randen, ondergrondkleur, sprongonderbreking (>2.4 m)
// en gerichte addUpdateRange()-uploads zodat ook bij veel auto's het frame-budget laag blijft.
import * as T from 'three';
import { G, U } from '../kern/core.js';

let NS = 1600,
  mesh = null,
  posAttr,
  uvAttr,
  colAttr,
  timeAttr,
  uT,
  uL;
let head = 0,
  dirtyStart = -1,
  dirtyEnd = -1,
  dirtyWrap = false;
const last = new Map();
const MAX_STAP = 2.4;
const VERVAL = 60; // seconden tot een spoor helemaal vervaagt

/** maakt de lege ringbuffer en het model voor bandensporen in de scène */
export function buildSporen(scene) {
  NS = G.mobile ? 500 : G.qn === 'laag' ? 1000 : 2400;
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
    const v = i * 4,
      o = i * 6;
    ix[o] = v;
    ix[o + 1] = v + 2;
    ix[o + 2] = v + 1;
    ix[o + 3] = v + 1;
    ix[o + 4] = v + 2;
    ix[o + 5] = v + 3;
  }
  /* bewust geen DynamicDrawUsage: daarmee gaan alle vier de rijen elk beeld in hun geheel naar de videokaart, ook zonder sporen. Nu alleen de stukken die veranderen (addUpdateRange) */
  posAttr = new T.BufferAttribute(pos, 3);
  uvAttr = new T.BufferAttribute(uv, 2);
  colAttr = new T.BufferAttribute(col, 4);
  timeAttr = new T.BufferAttribute(tijd, 1);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aUv', uvAttr);
  geo.setAttribute('aCol', colAttr);
  geo.setAttribute('aT', timeAttr);
  geo.setIndex(new T.BufferAttribute(ix, 1));

  uT = { value: 0 };
  uL = { value: 1 }; // hoeveel licht er op de grond valt, anders gloeit een modderspoor in het donker
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
    side: T.DoubleSide,
    uniforms: { uT, uL },
    vertexShader: `
      attribute vec2 aUv;
      attribute vec4 aCol;
      attribute float aT;
      varying float vU;
      varying float vL;
      varying vec4 vC;
      varying float vT;
      void main() {
        vU = aUv.x;
        vL = aUv.y;
        vC = aCol;
        vT = aT;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uT;
      uniform float uL;
      varying float vU;
      varying float vL;
      varying vec4 vC;
      varying float vT;
      void main() {
        float age = max(0.0, uT - vT);
        float fade = clamp(1.0 - age / ${VERVAL.toFixed(1)}, 0.0, 1.0);
        float edge = 1.0 - smoothstep(0.66, 1.0, abs(vU) + (vn(vec2(vL * 9.0, vU * 2.0)) - 0.5) * 0.22);
        float dik = fwidth(vU);
        float groef = smoothstep(0.07 + dik, 0.07, abs(abs(vU) - 0.36)) * clamp(1.4 - dik * 3.0, 0.0, 1.0);
        float korrel = vn(vec2(vU * 13.0, vL * 5.0));
        float streep = vn(vec2(vU * 7.0, vL * 0.55));
        float vlek = vn(vec2(vU * 1.3, vL * 1.7));
        float a = vC.a * fade * fade * edge * (1.0 - groef * 0.3) * (0.62 + 0.3 * vlek + 0.3 * korrel) * (0.78 + 0.44 * streep);
        if (a < 0.01) discard;
        gl_FragColor = vec4(vC.rgb * uL * (0.8 + 0.4 * korrel), min(a, 0.85));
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
export function spoorWiel(key, x, y, z, sterkte = 0.6, soort = 'asfalt') {
  if (!mesh || sterkte <= 0.01) {
    last.delete(key);
    return;
  }
  const prev = last.get(key);
  const nu = uT ? uT.value : G.time;
  const r = soort === 'zacht' ? 0.052 : soort === 'nat' ? 0.02 : 0.008;
  const g = soort === 'zacht' ? 0.034 : soort === 'nat' ? 0.024 : 0.008;
  const b = soort === 'zacht' ? 0.018 : soort === 'nat' ? 0.03 : 0.01;
  const a =
    soort === 'zacht'
      ? Math.min(0.36, sterkte)
      : soort === 'nat'
        ? Math.min(0.22, sterkte * 0.65)
        : Math.min(0.64, sterkte);
  const breed = soort === 'zacht' ? 0.14 : 0.11;

  if (!prev) {
    last.set(key, { x, y, z, a: 0, r, g, b, t: nu, l: 0 }); // het begin loopt zacht in
    return;
  }
  const d = Math.hypot(x - prev.x, z - prev.z);
  if (d < 0.16) return;
  if (d > MAX_STAP || Math.abs(y - prev.y) > 0.75) {
    // Sprong of teleportatie: breek het spoor netjes af
    last.set(key, { x, y, z, a: 0, r, g, b, t: nu, l: 0 });
    return;
  }

  const nx = (-(z - prev.z) / d) * breed;
  const nz = ((x - prev.x) / d) * breed;
  // het begin van dit stukje neemt de dwarsrichting van het vorige over, zodat er in de bocht geen kieren vallen
  const sluit = prev.nx !== undefined && prev.nx * nx + prev.nz * nz > 0,
    px = sluit ? prev.nx : nx,
    pz = sluit ? prev.nz : nz,
    l = (prev.l + d) % 1000;

  const o = head;
  head = (head + 1) % NS;

  posAttr.array.set(
    [prev.x - px, prev.y, prev.z - pz, prev.x + px, prev.y, prev.z + pz, x - nx, y, z - nz, x + nx, y, z + nz],
    o * 12
  );

  uvAttr.array.set([-1, prev.l, 1, prev.l, -1, prev.l + d, 1, prev.l + d], o * 8);

  colAttr.array.set([prev.r, prev.g, prev.b, prev.a, prev.r, prev.g, prev.b, prev.a, r, g, b, a, r, g, b, a], o * 16);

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

  last.set(key, { x, y, z, a, r, g, b, t: nu, l, nx, nz });
}

/** vergeet het laatste punt van een wiel, zodat zijn spoor daar stopt */
export function wisWiel(key) {
  last.delete(key);
}

/** zet tijd en licht van de sporen en stuurt alleen gewijzigde stukken door */
export function updateSporen(t = G.time) {
  if (uT) uT.value = t;
  if (uL)
    uL.value = Math.min(
      1.1,
      0.12 + (U.uAmb.value.r + U.uAmb.value.g + U.uAmb.value.b) * 0.3 + (U.uSunCol.value.r + U.uSunCol.value.g) * 0.12
    );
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
