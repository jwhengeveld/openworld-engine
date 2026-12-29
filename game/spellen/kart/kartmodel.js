// De karts, de coureurs en de voorwerpen: gebouwd met de modellenbouwer, zo veel mogelijk in één keer getekend.
import * as T from 'three';
import { G, U, clamp, lerp, Veel } from '../../engine/kern/core.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { zetMens } from '../../engine/leven/mensen.js';
import { baan } from './kartbaan.js';
import { puff } from '../../engine/effect/fx.js';
const PI = Math.PI,
  MAX = 8,
  M = new T.Matrix4(),
  M2 = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  P = new T.Vector3(),
  S = new T.Vector3(1, 1, 1);
export const KLEUREN = [
    [0.72, 0.02, 0.02],
    [0.02, 0.16, 0.62],
    [0.03, 0.4, 0.12],
    [0.9, 0.52, 0.02],
    [0.4, 0.05, 0.52],
    [0.02, 0.42, 0.48],
    [0.85, 0.2, 0.02],
    [0.78, 0.79, 0.8],
  ],
  HEX = ['#e02020', '#2f6fe0', '#25a244', '#f2b200', '#9b45c4', '#19a7b5', '#f0641e', '#e4e6e8'];
/** steekvlam uit de uitlaat: blauwe kern, oranje punt */
const mVlam = () =>
  new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { t: U.uTime },
    vertexShader:
      'varying vec3 p; varying float rand; void main(){ p=position; vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.); vec3 n=normalize((modelViewMatrix*instanceMatrix*vec4(normal,0.)).xyz); rand=abs(dot(n,normalize(-m.xyz))); gl_Position=projectionMatrix*m; }',
    fragmentShader:
      'uniform float t; varying vec3 p; varying float rand; void main(){ float u=clamp(-p.x,0.,1.),h=atan(p.y,p.z),w=.72+.28*sin(u*23.+t*52.+sin(h*3.+t*31.)*1.4); float a=pow(1.-u,1.5)*smoothstep(.05,.75,rand)*w; vec3 c=mix(vec3(.35,.85,3.2),vec3(3.6,1.15,.14),smoothstep(.05,.36,u)); gl_FragColor=vec4(c*a,1.); }',
  });
let vlamV,
  scene,
  mats,
  rompen = [],
  wV,
  wA,
  stuurV,
  V = {},
  groep;
const cijfer = n => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(64, 64, 62, 0, 7);
  g.fill();
  g.fillStyle = '#10141c';
  g.font = '900 92px Overpass,Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(n, 64, 71);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
function romp(k) {
  const b = new GB(),
    donker = [0.028, 0.03, 0.034],
    staal = [0.5, 0.52, 0.55];
  b.mat(0.35, 0.85).col(staal);
  for (const s of [-1, 1]) {
    b.bar(-0.82, 0.16, s * 0.3, 0.52, 0.16, s * 0.34, 0.024)
      .bar(0.52, 0.16, s * 0.34, 0.86, 0.17, s * 0.16, 0.022)
      .bar(-0.42, 0.17, s * 0.34, -0.36, 0.18, s * 0.62, 0.018)
      .bar(0.34, 0.17, s * 0.34, 0.3, 0.18, s * 0.62, 0.018)
      .bar(-0.36, 0.18, s * 0.62, 0.3, 0.18, s * 0.62, 0.02);
  }
  b.bar(-0.62, 0.2, -0.6, -0.62, 0.2, 0.6, 0.022)
    .bar(0.62, 0.17, -0.5, 0.62, 0.17, 0.5, 0.018)
    .bar(-0.82, 0.16, -0.3, -0.82, 0.16, 0.3, 0.022);
  b.mat(0.7, 0.1).col([0.1, 0.105, 0.11]).at(-0.05, 0.135, 0).box(1.24, 0.02, 0.62);
  // zijkasten en neus in de kleur van de coureur
  b.mat(0.24, 0.05).col(k);
  for (const s of [-1, 1]) {
    const R = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        x = -0.4 + 0.8 * t,
        w = 0.11 + 0.02 * Math.sin(t * PI),
        h = 0.1 + 0.035 * Math.sin(t * PI),
        r = [];
      for (let j = 0; j <= 10; j++) {
        const a = (j / 10) * 2 * PI;
        r.push([x, 0.23 + Math.sin(a) * h, s * (0.56 + Math.cos(a) * w * s)]);
      }
      R.push(r);
    }
    b.at().grid(R, 0);
    b.at(-0.4, 0.23, s * 0.56)
      .sph(0.105, 10, 8)
      .at(0.4, 0.23, s * 0.56)
      .sph(0.105, 10, 8);
  }
  {
    const R = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10,
        x = 0.56 + 0.44 * t,
        w = lerp(0.4, 0.2, t * t),
        h = lerp(0.115, 0.035, t),
        y = 0.235 - 0.045 * t,
        r = [];
      for (let j = 0; j <= 14; j++) {
        const a = (j / 14) * 2 * PI,
          c = Math.cos(a),
          s = Math.sin(a);
        r.push([x, y + Math.sign(s) * Math.abs(s) ** 0.7 * h, Math.sign(c) * Math.abs(c) ** 0.7 * w]);
      }
      R.push(r);
    }
    b.at().grid(R, 1);
    b.at(1.0, 0.19, 0, 0, 0, 0).sph(0.04, 8, 6);
  }
  b.col([0.86, 0.87, 0.88]).mat(0.3).at(0.8, 0.325, 0, 0, 0, -0.18).box(0.34, 0.012, 0.1);
  for (const s of [-1, 1]) b.at(0, 0.345, s * 0.56).box(0.52, 0.01, 0.06);
  b.mat(0.45, 0.5)
    .col(donker)
    .bar(0.98, 0.2, -0.52, 0.98, 0.2, 0.52, 0.028)
    .bar(0.98, 0.2, -0.52, 0.66, 0.19, -0.52, 0.024)
    .bar(0.98, 0.2, 0.52, 0.66, 0.19, 0.52, 0.024)
    .bar(-0.98, 0.24, -0.5, -0.98, 0.24, 0.5, 0.03)
    .bar(-0.98, 0.24, -0.42, -0.8, 0.18, -0.3, 0.02)
    .bar(-0.98, 0.24, 0.42, -0.8, 0.18, 0.3, 0.02);
  // stoel, tank, stuurkolom, pedalen
  b.mat(0.5).col([0.045, 0.047, 0.052]);
  {
    const R = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        x = -0.06 - 0.3 * t - 0.1 * t * t,
        y = 0.2 + 0.62 * Math.max(0, t - 0.32) ** 1.1 * 1.1,
        r = [];
      for (let j = 0; j <= 8; j++) {
        const u = j / 4 - 1;
        r.push([x + 0.07 * u * u, y + 0.1 * u * u * (1 - t * 0.5), u * 0.235]);
      }
      R.push(r);
    }
    b.at().grid(R, 0).grid(R, 1);
  }
  b.mat(0.35, 0).col([0.8, 0.81, 0.82]).at(0.18, 0.27, 0).rbox(0.17, 0.2, 0.19, 0.04, 2);
  b.col(k).at(0.18, 0.38, 0).cyl(0.03, 0.03, 0.03, 10);
  b.mat(0.4, 0.8).col(staal).bar(0.52, 0.16, 0, 0.2, 0.6, 0, 0.014);
  for (const s of [-1, 1])
    b.mat(0.4, 0.7)
      .col([0.62, 0.1, 0.06])
      .at(0.66, 0.25, s * 0.17, 0, 0, 0.35)
      .box(0.02, 0.15, 0.07);
  // motor rechts achterin, uitlaat links
  b.mat(0.42, 0.75).col([0.36, 0.37, 0.39]).at(-0.5, 0.28, 0.4).rbox(0.24, 0.2, 0.22, 0.03, 2);
  for (let i = 0; i < 6; i++)
    b.col([0.44, 0.45, 0.47])
      .at(-0.5, 0.4 + i * 0.027, 0.4)
      .box(0.17 - i * 0.006, 0.012, 0.19);
  b.col([0.06, 0.06, 0.065]).mat(0.55, 0.2).at(-0.5, 0.585, 0.4).cyl(0.05, 0.06, 0.05, 12);
  b.mat(0.4, 0.6)
    .col([0.62, 0.1, 0.06])
    .at(-0.33, 0.33, 0.4, 0, 0, PI / 2)
    .cyl(0.06, 0.06, 0.1, 14);
  b.mat(0.28, 0.95)
    .col([0.6, 0.59, 0.56])
    .bar(-0.62, 0.3, 0.33, -0.78, 0.4, 0.2, 0.03, 10)
    .bar(-0.78, 0.4, 0.2, -0.8, 0.42, -0.1, 0.034, 10);
  for (const s of [-0.2, 0.2]) {
    b.at(-0.98, 0.46, s, 0, 0, PI / 2 - 0.12)
      .cyl(0.052, 0.04, 0.36, 12, true)
      .col([0.03, 0.02, 0.02])
      .at(-1.13, 0.478, s, 0, 0, PI / 2 - 0.12)
      .cyl(0.04, 0.04, 0.02, 12)
      .col([0.6, 0.59, 0.56]);
  }
  b.mat(0.4, 0, 2.6).col([0.75, 0.02, 0.01]).at(-1.0, 0.3, 0).box(0.02, 0.035, 0.24);
  return b.build();
}
const wiel = (r, w) => {
  const b = new GB().mat(0.92).col([0.02, 0.021, 0.023]).at(0, 0, 0, 0, 0, 0);
  b.tor(r - 0.055, 0.055, 10, 26);
  for (const s of [-1, 1]) b.at(0, 0, s * (w / 2 - 0.055)).tor(r - 0.055, 0.055, 10, 26);
  b.at(0, 0, 0, PI / 2).cyl(r - 0.004, r - 0.004, w - 0.1, 26, true);
  b.mat(0.3, 0.85)
    .col([0.74, 0.75, 0.77])
    .at(0, 0, 0, PI / 2)
    .cyl(r - 0.07, r - 0.07, w - 0.03, 20, true);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 2 * PI;
      b.bar(
        Math.cos(a) * 0.025,
        Math.sin(a) * 0.025,
        s * (w / 2 - 0.03),
        Math.cos(a) * (r - 0.07),
        Math.sin(a) * (r - 0.07),
        s * (w / 2 - 0.03),
        0.013
      );
    }
    b.at(0, 0, s * (w / 2 - 0.02), PI / 2).cyl(0.032, 0.032, 0.03, 12);
  }
  return b.build();
};
const stuurtje = () =>
  new GB()
    .mat(0.6)
    .col([0.03, 0.032, 0.036])
    .at(0, 0, 0, 0, PI / 2)
    .tor(0.145, 0.017, 8, 24)
    .col([0.55, 0.56, 0.58])
    .mat(0.35, 0.8)
    .at(0, 0, 0)
    .box(0.012, 0.035, 0.27)
    .at(0, -0.06, 0)
    .box(0.012, 0.12, 0.035)
    .col([0.75, 0.04, 0.03])
    .mat(0.5)
    .at(-0.014, 0, 0, 0, 0, PI / 2)
    .cyl(0.03, 0.03, 0.012, 14)
    .build();

const VORM = {
  frikandel() {
    const b = new GB().mat(0.42).col([0.3, 0.115, 0.045]);
    const R = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12 - 0.5,
        r = 0.075 * Math.sqrt(Math.max(0, 1 - (t * 2) ** 6)) + 0.002,
        c = [];
      for (let j = 0; j <= 10; j++) {
        const a = (j / 10) * 2 * PI;
        c.push([t * 0.62, 0.16 + Math.cos(a) * r - t * t * 0.14, Math.sin(a) * r]);
      }
      R.push(c);
    }
    b.at().grid(R, 1);
    b.mat(0.6).col([0.92, 0.92, 0.9]).at(0, 0.035, 0).box(0.7, 0.02, 0.26);
    for (const s of [-1, 1]) b.at(0, 0.075, s * 0.135, s * -0.35).box(0.7, 0.1, 0.014);
    b.mat(0.3).col([0.62, 0.03, 0.015]);
    for (let i = 0; i < 7; i++)
      b.at(-0.22 + i * 0.075, 0.238 - (i - 3) ** 2 * 0.003, (i & 1 ? 1 : -1) * 0.022).sph(0.024, 8, 6);
    b.col([0.9, 0.84, 0.62]);
    for (let i = 0; i < 6; i++) b.at(-0.18 + i * 0.075, 0.236, (i & 1 ? 1 : -1) * -0.028).sph(0.02, 8, 6);
    return b.build();
  },
  banaan() {
    const b = new GB().mat(0.45);
    b.col([0.9, 0.66, 0.05])
      .at(0, 0.3, 0)
      .cyl(0.03, 0.07, 0.28, 8)
      .col([0.12, 0.07, 0.03])
      .at(0, 0.46, 0)
      .cyl(0.022, 0.03, 0.06, 7);
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + 0.4,
        R = [];
      for (let j = 0; j <= 7; j++) {
        const t = j / 7,
          r = 0.04 + 0.34 * t,
          y = 0.24 - 0.22 * Math.sin(t * PI * 0.55) + 0.02,
          w = 0.085 * Math.sin(Math.min(1, 0.35 + t * 0.72) * PI * 0.95) + 0.006;
        R.push(
          [-1, 0, 1].map(s => [
            Math.cos(a) * r - Math.sin(a) * w * s,
            y + (s ? 0 : 0.02),
            Math.sin(a) * r + Math.cos(a) * w * s,
          ])
        );
      }
      b.at().col([0.93, 0.69, 0.06]).grid(R, 0).col([0.93, 0.86, 0.62]).grid(R, 1);
    }
    return b.build();
  },
  bal() {
    const g = new T.IcosahedronGeometry(0.3, 1),
      b = new GB().mat(0.38).col([0.86, 0.87, 0.88]).at(0, 0.3, 0).sph(0.3, 22, 16);
    const D = new T.IcosahedronGeometry(1, 0).attributes.position,
      gz = new Set();
    for (let i = 0; i < D.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(D, i).normalize(),
        k = v
          .toArray()
          .map(q => q.toFixed(2))
          .join();
      if (gz.has(k)) continue;
      gz.add(k);
      const q = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v));
      b.col([0.02, 0.1, 0.42])
        .at(v.x * 0.285, 0.3 + v.y * 0.285, v.z * 0.285, q.x, q.y, q.z)
        .cyl(0.085, 0.1, 0.034, 5);
    }
    g.dispose();
    return b.build();
  },
  gans() {
    const b = new GB().mat(0.75).col([0.86, 0.86, 0.84]);
    const lijf = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12,
        x = -0.42 + 0.78 * t,
        r = 0.19 * Math.sin(Math.min(1, t * 1.02 + 0.03) * PI) ** 0.62 + 0.004,
        y = 0.36 + 0.05 * t - (t < 0.2 ? -0.1 * (1 - t / 0.2) : 0),
        c = [];
      for (let j = 0; j <= 12; j++) {
        const a = (j / 12) * 2 * PI;
        c.push([x, y + Math.cos(a) * r, Math.sin(a) * r * 0.92]);
      }
      lijf.push(c);
    }
    b.at().grid(lijf, 1);
    b.bar(0.24, 0.44, 0, 0.44, 0.7, 0, 0.055, 10)
      .bar(0.44, 0.7, 0, 0.52, 0.84, 0, 0.045, 10)
      .at(0.54, 0.87, 0)
      .sph(0.075, 12, 9);
    b.mat(0.45)
      .col([0.9, 0.34, 0.03])
      .at(0.665, 0.855, 0, 0, 0, -PI / 2 - 0.12)
      .cyl(0.012, 0.042, 0.15, 9);
    b.col([0.02, 0.02, 0.02]).mat(0.2);
    for (const s of [-1, 1]) b.at(0.575, 0.895, s * 0.062).sph(0.013, 7, 5);
    b.col([0.3, 0.02, 0.02]).mat(0.7);
    for (const s of [-1, 1]) b.at(0.585, 0.925, s * 0.052, s * 0.4, 0, -0.45).box(0.06, 0.012, 0.018);
    b.col([0.72, 0.72, 0.7]).mat(0.8);
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++)
        b.at(-0.12 - i * 0.07, 0.47 + i * 0.045, s * (0.22 + i * 0.07), s * -0.55, 0, 0.25).rbox(
          0.34 - i * 0.04,
          0.018,
          0.12,
          0.008,
          1
        );
    b.col([0.9, 0.34, 0.03]).mat(0.6);
    for (const s of [-1, 1]) {
      b.bar(-0.02, 0.24, s * 0.08, 0.02, 0.04, s * 0.1, 0.016)
        .at(0.06, 0.02, s * 0.1)
        .box(0.14, 0.014, 0.1);
    }
    return b.build();
  },
  kroon() {
    const b = new GB().mat(0.22, 0.95).col([0.95, 0.6, 0.08]);
    b.at(0, 0.09, 0).cyl(0.23, 0.21, 0.12, 28, true).at(0, 0.09, 0).cyl(0.225, 0.205, 0.12, 28, true);
    b.at(0, 0.035, 0, PI / 2)
      .tor(0.212, 0.018, 6, 28)
      .at(0, 0.15, 0, PI / 2)
      .tor(0.232, 0.014, 6, 28);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 2 * PI,
        c = Math.cos(a),
        s = Math.sin(a);
      b.mat(0.22, 0.95)
        .col([0.95, 0.6, 0.08])
        .bar(c * 0.225, 0.14, s * 0.225, c * 0.27, 0.34, s * 0.27, 0.022, 5)
        .at(c * 0.272, 0.355, s * 0.272)
        .sph(0.03, 9, 7);
      b.mat(0.1, 0.1)
        .col(i & 1 ? [0.55, 0.01, 0.03] : [0.01, 0.12, 0.5])
        .at(c * 0.226, 0.09, s * 0.226)
        .sph(0.026, 8, 6);
    }
    return b.build();
  },
  onweer() {
    const b = new GB().mat(0.85).col([0.2, 0.22, 0.27]);
    for (const [x, y, z, r] of [
      [-0.22, 0.44, 0, 0.17],
      [0, 0.5, 0.03, 0.22],
      [0.22, 0.45, -0.02, 0.17],
      [0.02, 0.42, -0.12, 0.16],
      [-0.06, 0.42, 0.13, 0.15],
    ])
      b.at(x, y, z).sph(r, 14, 10);
    b.mat(0.3, 0, 2).col([0.3, 0.22, 0.02]);
    for (const s of [-0.012, 0.012]) {
      b.at(0.03, 0.24, s, 0, 0, -0.45)
        .box(0.075, 0.22, 0.02)
        .at(0.0, 0.15, s, 0, 0, PI / 2 - 0.2)
        .box(0.055, 0.17, 0.02)
        .at(-0.02, 0.04, s, 0, 0, -0.4)
        .box(0.05, 0.2, 0.02);
    }
    return b.build();
  },
  oliebol() {
    const g = new T.IcosahedronGeometry(0.3, 5),
      A = g.attributes.position;
    for (let i = 0; i < A.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(A, i),
        n = Math.sin(v.x * 17 + v.y * 9) * Math.sin(v.y * 15 - v.z * 11) * Math.sin(v.z * 14 + v.x * 7);
      v.multiplyScalar(1 + n * 0.13);
      A.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const b = new GB().mat(0.72).col([0.36, 0.16, 0.045]).at(0, 0.3, 0).add(g);
    for (let i = 0; i < 90; i++) {
      const y = 0.15 + 0.85 * ((i * 0.618) % 1),
        a = i * 2.4,
        r = Math.sqrt(1 - y * y);
      b.col([0.86, 0.85, 0.83])
        .mat(0.9)
        .at(Math.cos(a) * r * 0.305, 0.3 + y * 0.305, Math.sin(a) * r * 0.305)
        .sph(0.012 + (i % 5) * 0.004, 5, 4);
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 1.9,
        y = Math.sin(i * 2.7) * 0.6,
        r = Math.sqrt(1 - y * y);
      b.col([0.05, 0.015, 0.02])
        .mat(0.5)
        .at(Math.cos(a) * r * 0.3, 0.3 + y * 0.3, Math.sin(a) * r * 0.3)
        .sph(0.026, 7, 5);
    }
    b.mat(0.5, 0, 2).col([0.45, 0.1, 0.01]).at(0, 0.64, 0).cyl(0.012, 0.018, 0.09, 6);
    return b.build();
  },
};
export const SOORTEN = Object.keys(VORM);
export function bouwKarts(sc) {
  if (groep) {
    groep.visible = true;
    return;
  }
  scene = sc;
  groep = new T.Group();
  scene.add(groep);
  {
    const g = new T.CylinderGeometry(0.105, 0.012, 1, 14, 6, true).rotateZ(-PI / 2).translate(-0.5, 0, 0);
    vlamV = new Veel(g, mVlam(), 16);
    vlamV.castShadow = false;
    groep.add(vlamV);
  }
  const m = propMat();
  for (let i = 0; i < MAX; i++) {
    const r = new T.Mesh(romp(KLEUREN[i]), m);
    r.castShadow = r.receiveShadow = true;
    r.matrixAutoUpdate = false;
    r.frustumCulled = false;
    const t = cijfer(i + 1),
      cm = new T.MeshStandardMaterial({ map: t, roughness: 0.4 });
    for (const s of [-1, 1]) {
      const d = new T.Mesh(new T.CircleGeometry(0.085, 24), cm);
      d.position.set(0, 0.235, s * 0.688);
      if (s < 0) d.rotation.y = PI;
      r.add(d);
    }
    groep.add(r);
    rompen.push(r);
  }
  wV = new Veel(wiel(0.155, 0.15), m, MAX * 2);
  wA = new Veel(wiel(0.19, 0.22), m, MAX * 2);
  stuurV = new Veel(stuurtje(), m, MAX);
  groep.add(wV, wA, stuurV);
  for (const s of SOORTEN) {
    V[s] = new Veel(VORM[s](), m, 24);
    groep.add(V[s]);
  }
}
/** de doorzichtige oranje kart van wie je uitdaagt (uitdagen.js) */
export function maakSchim() {
  const g = new T.Group(),
    mat = new T.MeshLambertMaterial({ color: 0xff9a3c, emissive: 0x5a2c08, transparent: true, depthWrite: false });
  g.add(new T.Mesh(romp(KLEUREN[3]), mat));
  for (const [x, r, b, z] of [
    [0.62, 0.155, 0.15, 0.545],
    [-0.62, 0.19, 0.22, 0.6],
  ]) {
    const geo = wiel(r, b);
    for (const kant of [-1, 1]) {
      const w = new T.Mesh(geo, mat);
      w.position.set(x, r, kant * z);
      g.add(w);
    }
  }
  g.visible = false;
  return { g, mat };
}
export function verbergKarts() {
  if (groep) {
    groep.visible = false;
    vlamV.klaar(0);
    for (const s in V) V[s].klaar(0);
  }
}
export const beginDingen = () => {
    for (const s in V) V[s].n = 0;
  },
  eindDingen = () => {
    for (const s in V) V[s].klaar(V[s].n);
  };
export function zetDing(s, x, y, z, h, r = 0, sc = 1) {
  const v = V[s];
  if (!v || v.n >= 24) return;
  E.set(0, h, r, 'YZX');
  Q.setFromEuler(E);
  P.set(x, y, z);
  S.setScalar(sc);
  M.compose(P, Q, S);
  v.leg(v.n++, M);
}
const K = [];
export function tekenKarts(L, dt) {
  K.length = 0;
  let nv = 0,
    na = 0,
    ns = 0,
    nvl = 0;
  for (let i = 0; i < MAX; i++) {
    const k = L[i],
      r = rompen[i];
    r.visible =
      !!k &&
      !(k.terug > 0.85 && k.terug < 1.4) &&
      !(k.rust > 0 && k.terug <= 0 && k.rust < 1.5 && ((G.time * 14) | 0) & 1 && false);
    if (!r.visible) continue;
    const s = (k.maat = lerp(k.maat ?? 1, k.klein > 0 ? 0.56 : 1, 1 - Math.exp(-dt * 7))),
      draai = k.draaiT > 0 ? k.draaiT * k.draaiT * 6.3 : 0,
      sal = k.truc > 0 ? (1 - k.truc / 0.55) * 2 * PI : 0,
      tril =
        k.v < 2 ? Math.sin(G.time * 58 + i) * 0.0035 : Math.sin(G.time * 70 + i * 2) * 0.003 * Math.min(1, k.v / 10);
    k.helling = lerp(
      k.helling || 0,
      k.lucht ? clamp(k.vy * 0.035, -0.22, 0.28) : k.gr ? Math.atan2((k.voorY ?? k.y) - (k.achterY ?? k.y), 1.8) : 0,
      1 - Math.exp(-dt * 12)
    );
    E.set(k.rol * 0.8 + sal * 0, k.h + k.hoek + draai, k.duik + k.helling, 'YZX');
    Q.setFromEuler(E);
    if (sal) Q.multiply(new T.Quaternion().setFromAxisAngle(P.set(0, 1, 0), sal));
    P.set(k.x, k.y + tril + k.rek * 0.1, k.z);
    S.set(s * (1 - k.rek * 0.15), s * (1 + k.rek * 0.5), s * (1 - k.rek * 0.15));
    M.compose(P, Q, S);
    r.matrix.copy(M);
    r.matrixWorldNeedsUpdate = true;
    k.Q = (k.Q || new T.Quaternion()).copy(Q);
    for (const z of [-1, 1]) {
      E.set(0, -k.stuur * 0.38, -(k.dist / 0.155) % (2 * PI), 'YXZ');
      M2.makeRotationFromEuler(E).setPosition(0.62, 0.155, z * 0.545);
      wV.leg(nv++, M2.premultiply(M));
      k.vlam = z < 0 ? lerp(k.vlam || 0, k.boost > 0 ? 1 : 0, 1 - Math.exp(-dt * (k.boost > 0 ? 16 : 9))) : k.vlam;
      if (k.vlam > 0.04) {
        const l = k.vlam * (0.72 + 0.16 * Math.sin(G.time * 61 + z * 2) + Math.random() * 0.22),
          d = k.vlam * (0.86 + Math.random() * 0.2);
        M2.makeScale(l, d, d).setPosition(-1.13, 0.455, z * 0.2);
        vlamV.leg(nvl++, M2.premultiply(M));
      }
      E.set(0, 0, -(k.dist / 0.19) % (2 * PI));
      M2.makeRotationFromEuler(E).setPosition(-0.62, 0.19, z * 0.6);
      wA.leg(na++, M2.premultiply(M));
    }
    E.set(0, 0, 0.62, 'ZYX');
    M2.makeRotationFromEuler(E);
    M2.multiply(new T.Matrix4().makeRotationX(k.stuur * 1.1));
    M2.setPosition(0.185, 0.615, 0);
    stuurV.leg(ns++, M2.premultiply(M));
    K.push(k);
    if (k.ster > 0 && Math.random() < 0.7) {
      const a = Math.random() * 6.28;
      puff(
        2,
        k.x + Math.cos(a) * 0.9,
        k.y + Math.random() * 1.3,
        k.z + Math.sin(a) * 0.9,
        0,
        1.4,
        0,
        0.06,
        0.4,
        [5, 3.4, 0.5],
        1
      );
    }
    if (k.ster > 0) zetDing('kroon', k.x, k.y + 1.62 * s, k.z, G.time * 2.5, 0, 0.9);
  }
  wV.klaar(nv);
  wA.klaar(na);
  stuurV.klaar(ns);
  vlamV.klaar(nvl);
}
/** coureurs en publiek; aangeroepen terwijl de figuren van dit beeld worden verzameld */
export function tekenCoureurs(publiek, weg) {
  for (const k of K) {
    if (k === weg) continue;
    const s = k.maat;
    P.set(-0.245, 0.345, 0).multiplyScalar(s).applyQuaternion(k.Q);
    E.setFromQuaternion(k.Q, 'YZX');
    zetMens(k.fig, k.x + P.x, k.y + P.y, k.z + P.z, E.y, 3, 0, s * 0.92, {
      auto: { l: -0.12, vx: 0.82, vy: -0.1, sx: 0.47, sy: 0.3, r: 0.145 },
      stuur: k.stuur * 0.5,
      helling: E.x,
      pitch: E.z,
    });
  }
  for (const h of publiek) zetMens(h, h.x, h.y, h.z, h.h, 0, 0);
}
