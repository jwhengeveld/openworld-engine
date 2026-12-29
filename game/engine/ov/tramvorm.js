// Hoe de tram eruitziet: de bak, het interieur, de materialen en de borden met lijn en bestemming.
import * as T from 'three';
import { lerp, patch, Veel, verweef } from '../kern/core.js';
import { GB } from '../bouw/geo.js';
import { NT, trams } from './tram.js';
import { NR } from './rijlijn.js';

export const MODS = [6.4, 5.5, 5.5, 5.5, 5.5, 5.5, 6.4],
  TY = [0, 1, 2, 1, 2, 1, 0],
  LEN = MODS.reduce((a, b) => a + b);
export const U0 = MODS.map((_, i) => MODS.slice(0, i).reduce((a, b) => a + b, 0)),
  FL = 0.36,
  PERRON = 0.35;
let text, tctx;
// ================= model
const ROWS = [
    [
      [-2.62, 1],
      [0.28, -1],
    ],
    [
      [-2.32, 1],
      [-1.5, 1],
      [1.5, -1],
      [2.32, -1],
    ],
    [
      [-2.25, 1],
      [-1.45, 1],
      [-0.5, -1],
      [0.5, 1],
      [1.45, -1],
      [2.25, -1],
    ],
  ],
  ZS = [-0.98, -0.54, 0.54, 0.98];
export const SEATS = [];
TY.forEach((ty, i) => {
  for (const [x, d] of ROWS[ty])
    for (const z of ZS) {
      const f = i === 6 ? -1 : 1,
        X = x * f;
      SEATS.push({ i, x: X, z: z * f, d: d * f, u: U0[i] + MODS[i] / 2 - X });
    }
});
/** welke stoel een stoel wordt als de tram keert en de achterkant de voorkant is */
export const KEER = SEATS.map(q => {
  let b = 0,
    bd = 9;
  SEATS.forEach((r, i) => {
    const d = Math.hypot(LEN - r.u - q.u, r.z + q.z);
    if (d < bd) {
      bd = d;
      b = i;
    }
  });
  return b;
});
export const DOORS = [U0[0] + 4.2, U0[1] + 2.75, U0[3] + 2.75, U0[5] + 2.75, U0[6] + 2.2];
/** bouwt de buitenbak en ruiten van een trambak van type ty */
export function shell(ty) {
  const b = new GB(),
    end = ty === 0,
    L = end ? 6.4 : 5.5,
    w = 1.325,
    sec = (x, k, dz = 0) => {
      const r = [],
        hw = w * k;
      for (const [y, z] of [
        [0.24, 0.93],
        [0.42, 0.975],
        [0.9, 1],
        [1.5, 1],
        [1.9, 0.998],
        [2.3, 0.985],
        [2.7, 0.955],
        [3.0, 0.895],
        [3.22, 0.79],
        [3.37, 0.6],
        [3.42, 0.3],
        [3.43, 0],
      ])
        r.push([x - (y - 0.95) * dz, y, hw * z]);
      return r;
    };
  const xs = end
    ? [
        [-L / 2 + 0.12, 1],
        [L / 2 - 1.75, 1],
        [L / 2 - 1.25, 0.985, 0.03],
        [L / 2 - 0.85, 0.955, 0.09],
        [L / 2 - 0.52, 0.9, 0.17],
        [L / 2 - 0.28, 0.8, 0.25],
        [L / 2 - 0.12, 0.64, 0.31],
        [L / 2 - 0.03, 0.42, 0.345],
        [L / 2, 0.2, 0.36],
        [L / 2 + 0.01, 0, 0.365],
      ]
    : [
        [-L / 2 + 0.12, 1],
        [0, 1],
        [L / 2 - 0.12, 1],
      ];
  const R = xs.map(q => sec(...q)),
    mir = R.map(r => r.map(q => [q[0], q[1], -q[2]]));
  b.part = 20 + ty;
  b.col([1, 1, 1]).mat(0.3);
  b.at().grid(R, false);
  b.grid(mir, true);
  const g = new GB();
  g.part = 20 + ty;
  g.col([1, 1, 1]).mat(0.05);
  g.at().grid(R, false);
  g.grid(mir, true);
  if (ty < 2) {
    const c = end ? -1 : 0;
    for (const s of [1, -1])
      for (const d of [1, -1]) {
        const lf = [];
        for (const k of [0, 1]) {
          const r = [];
          for (const [y, z] of [
            [0.37, 0.97],
            [0.9, 1.004],
            [1.9, 1.002],
            [2.3, 0.989],
            [2.5, 0.974],
          ])
            r.push([c + d * (0.005 + k * 0.675), y, s * w * z]);
          lf.push(r);
        }
        for (const q of [b, g]) {
          q.part = d > 0 ? 40 : 41;
          q.at().grid(lf, s * d < 0);
        }
      }
  }
  b.part = 0;
  if (end) {
    b.part = 50;
    b.col([1, 1, 1]).mat(0.2);
    b.at(L / 2 - 0.6, 2.86, 0, 0, 0, 0.33).box(0.05, 0.24, 1.25);
    b.part = 0;
    b.col([0.02, 0.02, 0.022]).mat(0.4);
    for (const s of [1, -1]) {
      b.at(L / 2 - 1.15, 2.45, s * 1.42).box(0.16, 0.1, 0.22);
      b.at(L / 2 - 1.12, 2.28, s * 1.5, 0, 0, 0.1).box(0.09, 0.3, 0.13);
    }
    b.col([0.05, 0.05, 0.055]).mat(0.6);
    b.at(L / 2 - 0.12, 0.4, 0).box(0.3, 0.22, 1.3);
    b.part = 37;
    b.bar(L / 2 - 0.02, 1.3, 0.12, L / 2 - 0.3, 2.1, 0.62, 0.013);
    b.bar(L / 2 - 0.02, 1.3, -0.12, L / 2 - 0.3, 2.1, -0.38, 0.013);
  }
  if (ty === 1) {
    b.part = 51;
    b.col([1, 1, 1]).mat(0.2);
    for (const s of [1, -1]) b.at(1.7, 2.62, s * 1.262, s * -0.12, 0, 0).box(1.25, 0.17, 0.03);
    b.part = 0;
  }
  b.col([0.16, 0.165, 0.17]).mat(0.6, 0.2);
  b.at(0, 0.2, 0).box(L * 0.92, 0.16, 2.2);
  b.col([0.52, 0.53, 0.54]).mat(0.5, 0.3);
  b.at(end ? -1.1 : 0, 3.5, 0).box(end ? 3 : 4.4, 0.26, 1.7);
  b.col([0.2, 0.21, 0.22]).mat(0.5, 0.4);
  for (let k = -3; k <= 3; k++) b.at((end ? -1.1 : 0) + k * 0.38, 3.64, 0).box(0.22, 0.03, 1.3);
  if (ty !== 1)
    for (const x of end ? [-2.2, 0.3, 1.6].slice(1) : [-0.95, 0.95])
      for (const z of [-0.72, 0.72]) {
        b.col([0.1, 0.1, 0.11]).mat(0.45, 0.8);
        b.at(x, 0.3, z, Math.PI / 2).cyl(0.3, 0.3, 0.12, 22);
        b.col([0.28, 0.28, 0.29])
          .at(x, 0.3, z + Math.sign(z) * 0.07, Math.PI / 2)
          .cyl(0.1, 0.12, 0.06, 14);
      }
  b.col([0.045, 0.045, 0.05]).mat(0.85);
  const bel = (x0, x1) => {
    for (let k = 0; k <= 4; k++) {
      const x = lerp(x0, x1, k / 4),
        o = k % 2 ? 0.045 : 0;
      const F = [
        [0.3, 1.12],
        [2.3, 1.16],
        [2.95, 1.05],
        [3.12, 0.8],
        [3.12, 0],
      ];
      for (const s of [1, -1])
        for (let j = 0; j < 4; j++) {
          const A = F[j],
            B = F[j + 1],
            cy = (A[0] + B[0]) / 2,
            cz = ((A[1] + B[1]) / 2) * s,
            l = Math.hypot(A[0] - B[0], A[1] - B[1]);
          b.at(x, cy, cz + s * o, Math.atan2((B[1] - A[1]) * s, B[0] - A[0])).box((x1 - x0) / 4 + 0.01, l + 0.05, 0.05);
        }
    }
    b.at((x0 + x1) / 2, 0.32, 0).box(x1 - x0 + 0.1, 0.06, 2.2);
  };
  bel(-L / 2 - 0.02, -L / 2 + 0.16);
  if (!end) bel(L / 2 - 0.16, L / 2 + 0.02);
  if (ty === 2) {
    b.col([0.08, 0.08, 0.085]).mat(0.4, 0.7);
    for (const s of [1, -1]) {
      b.bar(-0.9, 3.66, s * 0.5, 0.5, 4.6, s * 0.42, 0.028);
      b.bar(0.5, 4.6, s * 0.42, -0.35, 5.5, s * 0.55, 0.02);
    }
    b.bar(-0.35, 5.52, -0.85, -0.35, 5.52, 0.85, 0.03);
    b.bar(-0.2, 5.52, -0.85, -0.2, 5.52, 0.85, 0.03);
    b.bar(0.5, 4.6, -0.42, 0.5, 4.6, 0.42, 0.025);
  }
  return [b.build(), g.build()];
}
/** bouwt het interieur van een trambak van type ty */
export function interior(ty) {
  const b = new GB(),
    end = ty === 0,
    L = end ? 6.4 : 5.5,
    x0 = -L / 2,
    x1 = end ? 1.05 : L / 2;
  const tube = (pts, part, col, a = x0, z = x1) => {
    b.part = part;
    b.col(col).mat(0.5);
    const r = x => pts.map(q => [x, q[0], q[1]]);
    b.at().grid([r(a), r(z)], true);
    b.grid(
      [a, z].map(x => pts.map(q => [x, q[0], -q[1]])),
      false
    );
  };
  tube(
    [
      [FL, 0],
      [FL, 1.24],
    ],
    33,
    [0.17, 0.19, 0.22]
  );
  tube(
    [
      [FL, 1.235],
      [0.5, 1.248],
      [1.0, 1.252],
      [1.9, 1.248],
      [2.32, 1.22],
      [2.42, 1.18],
    ],
    30 + ty,
    [0.8, 0.81, 0.8]
  );
  tube(
    [
      [2.42, 1.18],
      [2.56, 1.02],
      [2.62, 0.8],
      [2.64, 0.5],
      [2.64, 0],
    ],
    34,
    [0.86, 0.86, 0.85]
  );
  b.part = 36;
  b.col([1, 0.97, 0.9]).mat(0.4, 0, 1.5);
  for (const s of [1, -1]) b.at((x0 + x1) / 2, 2.615, s * 0.62).box((x1 - x0) * 0.94, 0.02, 0.13);
  for (const [x, d] of ROWS[ty])
    for (const z of ZS) {
      b.part = 35;
      b.col([0.03, 0.1, 0.3]).mat(0.9);
      b.at(x, FL + 0.43, z).box(0.42, 0.09, 0.41);
      b.at(x - d * 0.22, FL + 0.8, z, 0, 0, d * 0.12).box(0.075, 0.7, 0.41);
      b.part = 34;
      b.col([0.72, 0.73, 0.74]).mat(0.4);
      b.at(x - d * 0.262, FL + 0.79, z, 0, 0, d * 0.12).box(0.035, 0.74, 0.43);
      b.at(x, FL + 0.37, z).box(0.44, 0.05, 0.42);
      b.at(x - d * 0.02, FL + 0.18, Math.sign(z) * 0.76).box(0.12, 0.36, 0.1);
      if (Math.abs(z) < 0.6) {
        b.col([0.95, 0.62, 0.02]).mat(0.35);
        b.at(x - d * 0.28, FL + 1.13, z - Math.sign(z) * 0.15).box(0.05, 0.05, 0.12);
      }
    }
  const Y = [0.95, 0.62, 0.02];
  b.part = 34;
  b.col(Y).mat(0.3);
  const pole = (x, z) => b.at(x, (FL + 2.62) / 2, z).cyl(0.017, 0.017, 2.62 - FL, 10);
  if (ty < 2) {
    const c = end ? -1 : 0;
    for (const dx of [-0.82, 0.82]) for (const z of [-0.42, 0.42]) pole(c + dx, z);
    if (!end) {
      pole(0, 0);
    }
    b.col([0.88, 0.89, 0.9]).mat(0.1);
    for (const dx of [-0.86, 0.86]) for (const s of [1, -1]) b.at(c + dx, FL + 0.62, s * 0.98).box(0.03, 1.05, 0.5);
    b.col([0.06, 0.1, 0.35]).mat(0.4);
    b.at(c + 0.82, FL + 1.05, -0.42).box(0.13, 0.24, 0.16);
    b.part = 36;
    b.col([0.1, 0.9, 0.5]).mat(0.4, 0, 1.2);
    b.at(c + 0.75, FL + 1.09, -0.42).box(0.012, 0.07, 0.1);
    b.part = 34;
    b.col([0.35, 0.36, 0.38]).mat(0.4);
    b.at(c - 0.84, FL + 0.42, 0.62).box(0.26, 0.55, 0.24);
  } else {
    for (const x of [-1.02, 1.0]) {
      pole(x, 0.32);
      pole(x, -0.32);
    }
  }
  b.col(Y).mat(0.3);
  for (const s of [1, -1]) {
    b.bar(x0 + 0.25, 2.28, s * 0.3, x1 - 0.25, 2.28, s * 0.3, 0.014, 8);
    b.col([0.05, 0.05, 0.055]);
    for (let x = x0 + 0.6; x < x1 - 0.4; x += 0.62) {
      b.at(x, 2.18, s * 0.3).box(0.03, 0.2, 0.012);
      b.at(x, 2.04, s * 0.3, 0, 0, 0).tor(0.05, 0.01, 5, 12);
    }
    b.col(Y);
  }
  if (ty === 1) {
    b.col([0.04, 0.04, 0.045]).mat(0.3);
    for (const x of [-1.25, 1.25]) {
      b.part = 34;
      b.at(x, 2.42, 0).box(0.1, 0.36, 1.04);
      b.part = 52;
      b.at(x + Math.sign(x) * -0.056, 2.4, 0).box(0.012, 0.27, 0.96);
      b.at(x + Math.sign(x) * 0.056, 2.4, 0).box(0.012, 0.27, 0.96);
    }
    b.part = 34;
  }
  if (end) {
    // cabine
    b.part = 34;
    b.col([0.3, 0.31, 0.33]).mat(0.6);
    for (const s of [1, -1]) b.at(1.05, 1.5, s * 0.87).box(0.05, 2.28, 0.76);
    b.at(1.05, 0.86, 0).box(0.05, 1.0, 0.98);
    b.at(1.05, 2.52, 0).box(0.05, 0.24, 0.98);
    b.col([0.1, 0.1, 0.11]).mat(0.8);
    b.at(2.0, 0.5, 0).box(1.9, 0.28, 2.2);
    b.part = 37;
    /* 37 en 38: de stoel en de eenvoudige tafel. Ze verdwijnen zodra de speler zelf rijdt: dan staat de echte tafel er, en zou je bij omlaag kijken tegen je eigen stoel aan kijken */ b.at(
      1.62,
      1.08,
      0
    ).box(0.46, 0.12, 0.48);
    b.at(1.4, 1.48, 0, 0, 0, 0.14).box(0.1, 0.8, 0.46);
    b.at(1.62, 0.84, 0).cyl(0.06, 0.16, 0.4, 10);
    b.col([0.13, 0.135, 0.145]).mat(0.55);
    b.at(2.42, 1.02, 0, 0, 0, -0.18).box(0.62, 0.08, 1.75);
    b.at(2.62, 0.8, 0).box(0.3, 0.46, 1.7);
    b.at(2.55, 1.13, 0, 0, 0, -0.62).box(0.26, 0.22, 1.5);
    b.part = 38;
    b.col([0.1, 0.45, 0.9]).mat(0.3, 0, 0.8);
    b.at(2.445, 1.165, -0.34, 0, 0, -0.62).box(0.012, 0.15, 0.26);
    b.col([0.05, 0.6, 0.25]).at(2.445, 1.165, 0.0, 0, 0, -0.62).box(0.012, 0.15, 0.26);
    b.col([0.9, 0.5, 0.05]).at(2.445, 1.165, 0.34, 0, 0, -0.62).box(0.012, 0.15, 0.26);
    b.part = 37;
    b.col([0.02, 0.02, 0.022]).mat(0.3);
    b.at(2.16, 1.12, 0.42).cyl(0.03, 0.035, 0.14, 10);
    b.col([0.6, 0.02, 0.015]).at(2.16, 1.2, 0.42).sph(0.042);
    b.col([0.7, 0.02, 0.015]).at(2.2, 1.09, -0.55).cyl(0.05, 0.05, 0.05, 14);
    for (let k = 0; k < 7; k++) {
      b.col(k % 3 ? [0.8, 0.8, 0.78] : [0.9, 0.6, 0.02])
        .at(2.24, 1.075, -0.3 + k * 0.085)
        .cyl(0.018, 0.018, 0.02, 8);
    }
    b.col([1, 0.72, 0.02]).mat(0.35);
    b.at(2.66, 1.32, -0.62).sph(0.055);
    b.at(2.63, 1.395, -0.62).sph(0.036);
    b.col([0.95, 0.25, 0.02]).at(2.592, 1.392, -0.62).box(0.03, 0.012, 0.03);
    b.col([0.01, 0.01, 0.01]);
    for (const s of [1, -1]) b.at(2.606, 1.408, -0.62 + s * 0.016).sph(0.006, 6, 4);
    /* badeend */ b.col([0.85, 0.85, 0.83]).mat(0.4);
    b.at(2.3, 1.14, 0.72).cyl(0.035, 0.03, 0.09, 12);
  }
  return b.build();
}
const WK = `int wK(int ty,vec3 o,float nx){ float x=o.x,y=o.y; float dc=ty==0?-1.:0.; if(ty==0&&o.x>2.1&&nx>.24){ return y>1.22&&y<2.74+.02&&abs(o.z)<1.2?1:0; } if(ty!=2&&abs(x-dc)<.69&&y>.36&&y<2.50)return 2; if(y>1.10&&y<2.40){ if(ty==0&&((x>-2.95&&x<-1.88)||(x>-.12&&x<.86)||(x>1.28&&x<2.45)))return 1; if(ty==1&&abs(x)>.86&&abs(x)<2.5)return 1; if(ty==2&&(abs(x)<.80||(abs(x)>.88&&abs(x)<2.5)))return 1; } return 0; }
bool lG(vec3 o,int ty){ float d=abs(o.x-(ty==0?-1.:0.)); return d>.05&&d<.62&&o.y>.60&&o.y<2.38; }`;
const VH =
    'attribute vec3 aRM; attribute float aP; attribute vec4 iO; varying vec3 vO,vNO,vRM; varying vec4 vI; varying float vP;',
  VB =
    'vO=position;vRM=aRM;vP=aP;vI=iO; { int dp=int(aP+.5); if((dp==37||dp==38)&&iO.w<-.5)transformed*=0.; if(dp==40||dp==41){ float op=position.z>0.?iO.x:iO.y; transformed.z+=sign(position.z)*(.012+.085*smoothstep(0.,.25,op)); transformed.x+=(dp==40?1.:-1.)*smoothstep(.12,1.,op)*.665; } }',
  FH = 'varying vec3 vO,vNO,vRM; varying vec4 vI; varying float vP; uniform sampler2D tT; float gR,gM; vec3 gE;' + WK;
/** maakt de materialen van de tram en de textuur voor de bestemmingsborden */
export const mats = () => {
  text = document.createElement('canvas');
  text.width = 512;
  text.height = 32 * NT * 2;
  tctx = text.getContext('2d');
  const tx = new T.CanvasTexture(text);
  tx.flipY = false;
  tx.colorSpace = T.NoColorSpace;
  text.tx = tx;
  const u = { tT: { value: tx } };
  const ext = patch(
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      clearcoat: 0.7,
      clearcoatRoughness: 0.05,
      roughness: 0.4,
      side: T.DoubleSide,
    }),
    {
      refl: '1.',
      key: 'tramx',
      snow: '.6',
      vHead: VH,
      vNormal: 'vNO=normal;',
      vBegin: VB,
      fHead: FH,
      uniforms: u,
      fColor: `gE=vec3(0.);gR=vRM.x;gM=vRM.y; int pt=int(vP+.5); vec3 o=vO; float az=abs(o.z); vec3 yel=vec3(.86,.50,.008),wht=vec3(.78,.79,.78),blk=vec3(.012,.013,.015); 
 if(pt>=20&&pt<23){ int ty=pt-20; int k=wK(ty,o,vNO.x); if(k>0)discard; bool front=ty==0&&o.x>1.2; float fr=ty==0?smoothstep(.12,.3,vNO.x):0.; vec3 c=o.y<1.06?yel:o.y<2.52?blk:wht; if(ty!=2&&o.y<1.06){ float s=ty==1?abs(o.x)-1.5-(o.y-.3)*.7:o.x-.35-(o.y-.3)*.9; if(s>0.&&ty==1)c=wht; if(ty==1&&abs(s+.05)<.035)c=vec3(.62,.02,.015);} if(o.y<.40)c=vec3(.06); if(o.y<1.06&&o.y>1.035)c=blk; gR=c.r<.05?.12:.3;
  if(front){ if(o.y>1.06&&(fr>.4||o.x>1.2))c=blk; if(o.y>=2.52)c=mix(blk,wht,step(o.x+(o.y-2.5)*1.2,1.25)); float yb=.62+.30*smoothstep(.95,.2,az); if(fr>.4&&o.y>.40&&o.y<1.06)c=o.y>yb+.36-.25*fr?blk:yel; vec2 q=vec2(az-.70,o.y-.86-(az-.70)*.18); float lamp=smoothstep(.26,.25,abs(q.x))*smoothstep(.036,.030,abs(q.y)); if(lamp>.0&&vNO.x>.15){ c=mix(c,vec3(.6),lamp); gE+=(vI.z>0.?vec3(1.,.97,.92)*(2.2+uNight*7.):vec3(1.5,.03,.01)*1.6)*lamp; } vec2 q2=vec2(az-.86,o.y-.68); if(length(q2)<.055&&vNO.x>.1){ c=vec3(.3); gE+=vI.z>0.?vec3(1.,.95,.85)*(.4+uNight*4.):vec3(.9,.02,.01); } }
  if(ty==1&&o.y>2.70&&o.y<2.98&&abs(o.x)<.9){} if(!gl_FrontFacing){c=vec3(.05);gR=.8;} diffuseColor.rgb=c; }
 else if(pt==40||pt==41){ bool e0=o.x<-.29&&o.x>-1.71; int ty=vI.w<.5?0:1; float d=abs(o.x-(ty==0?-1.:0.)); if(lG(o,ty))discard; vec3 c=yel; if(d<.05||d>.62||o.y>2.38||(o.y>1.06&&o.y<2.5))c=blk; if(o.y<.60)c=yel; if(!gl_FrontFacing)c=vec3(.55); diffuseColor.rgb=c; gR=.25; if(d<.02)gE+=vec3(.1,.9,.3)*.0; }
 else if(pt==50||pt==51){ vec2 q=pt==50?vec2(.5-o.z/1.18,(2.86+.11-o.y)/.22):vec2((o.z>0.?1.:-1.)*(1.7-o.x)/1.2*-1.+.5,(2.62+.075-o.y)/.15); vec2 cell=vec2(pt==50?210.:240.,pt==50?25.:26.); vec2 g=(floor(q*cell)+.5)/cell,f=fract(q*cell)-.5; float a=0.; if(q.x>.0&&q.x<1.&&q.y>0.&&q.y<1.)a=step(.42,texture(tT,vec2(g.x,(floor(fract(abs(vI.z))*32.)+g.y)/float(${NT * 2}))).r); float fw=fwidth(q.x*cell.x); a*=mix(smoothstep(.50,.36,length(f)),.62,clamp(fw*1.4-.4,0.,1.)); diffuseColor.rgb=vec3(.006); gR=.15; gE+=vec3(1.,.50,.05)*a*(1.6+uNight*.8); }
 else diffuseColor.rgb=vColor.rgb;`,
      fRough: 'roughnessFactor=gR;',
      fEmis: 'metalnessFactor=gM; totalEmissiveRadiance+=gE+diffuseColor.rgb*lampLight(vW,.6);',
    }
  );
  const inn = patch(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }), {
    key: 'trami',
    snow: '0.',
    vHead: VH,
    vNormal: 'vNO=normal;',
    vBegin: VB,
    fHead: FH,
    uniforms: u,
    fColor: `gE=vec3(0.);gR=vRM.x;gM=0.; int pt=int(vP+.5); vec3 o=vO; vec3 c=vColor.rgb; float am=.34; if(pt>=30&&pt<33){ int k=wK(pt-30,o,0.); if(k>0)discard; if(o.y>1.02&&o.y<1.08)c=vec3(.95,.62,.02); else if(o.y<1.02)c=vec3(.42,.44,.47); if(o.y>1.08&&o.y<2.42)c=vec3(.16,.17,.18); } else if(pt==33){ float sp=h21(floor(vec2(o.x,o.z)*160.)); c*=.75+.7*step(.86,sp); gR=.55; } else if(pt==35){ vec2 q=fract(vec2(o.x+o.y*1.0,o.z)*9.)-.5; float s=h21(floor(vec2(o.x+o.y,o.z)*9.)); c=mix(c,s<.33?vec3(.95,.55,.02):s<.66?vec3(.10,.35,.62):vec3(.02,.05,.16),smoothstep(.13,.10,abs(q.x+q.y*.5))*step(abs(q.y),.32)); } else if(pt==36||pt==38){ gE+=c*vRM.z*(o.y>2.5?1.6:1.); am=0.; }
 else if(pt==52){ float sd=sign(vNO.x); vec2 q=vec2(sd>0.?.5-o.z/.92:.5+o.z/.92,(2.40+.125-o.y)/.25); float row=floor(fract(abs(vI.z))*32.)+float(${NT}); float a=0.; if(q.x>0.&&q.x<1.&&q.y>.0&&q.y<1.)a=texture(tT,vec2(q.x,(row+clamp((q.y-.28)*1.35,.02,.98))/float(${NT * 2}))).r*step(.26,q.y); c=vec3(.01); am=0.; vec3 bg=q.y<.24?vec3(.86,.50,.01):vec3(.02,.05,.16); gE+=abs(vNO.x)>.5?mix(bg,vec3(.95),a)*.9:vec3(0.); }
 vec3 L=vec3(1.,.96,.88); float dn=.55+.45*vNO.y; diffuseColor.rgb=c; gE+=c*L*am*(.75+.35*smoothstep(.3,2.4,o.y))*(1.-.25*dn);`,
    fRough: 'roughnessFactor=gR;',
    fEmis: 'totalEmissiveRadiance+=gE;',
  });
  const gl = patch(
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
    }),
    {
      refl: '1.',
      key: 'tramg',
      snow: '0.',
      envK: '1.',
      vHead: VH,
      vNormal: 'vNO=normal;',
      vBegin: VB,
      fHead: FH,
      uniforms: u,
      fColor: `int pt=int(vP+.5); if(pt>=20&&pt<23){ if(wK(pt-20,vO,vNO.x)!=1)discard; } else { if(!lG(vO,vI.w<.5?0:1))discard; } diffuseColor.rgb=vec3(.012,.016,.018);
 { float f=pow(1.-abs(dot(normalize(cameraPosition-vW),normalize((vec4(vNormal,0.)*viewMatrix).xyz))),4.); diffuseColor.a=gl_FrontFacing?mix(.34,.9,f):.05+.25*f; diffuseColor.rgb*=diffuseColor.a; }`,
      fRough: 'roughnessFactor=.04;',
    }
  );
  return [ext, gl, inn];
};
/** maakt een veelvoudig model voor maximaal cap stuks en zet het in de scène */
export function inst(scene, g, m, cap, sh, deel) {
  const v = new Veel(verweef(g, ['color', 'aRM', 'aP']), m, cap, deel ? { deel } : { vorig: true, extra: { iO: 4 } });
  v.castShadow = sh;
  v.receiveShadow = true;
  v.n = 0;
  scene.add(v);
  return v;
}
/** tekent lijnnummer, bestemming en infotekst van alle trams op de bordtextuur */
export function label() {
  const g = tctx;
  if (!g) return;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 512, text.height);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const t of trams) {
    g.font = '700 25px Overpass,Arial';
    g.fillText(`${t.leeg ? '' : NR[t.k] + '  '}${t.sign || t.dest}`, 256, t.id * 32 + 18, 500);
    g.font = '700 27px Overpass,Arial';
    g.fillText(t.info || '', 256, (NT + t.id) * 32 + 18, 500);
  }
  text.tx.needsUpdate = true;
}
/** zet op alle trams dezelfde bordtekst en tekent de borden opnieuw */
export const setSign = s => {
  for (const t of trams) t.sign = s;
  label();
};
/** wijzigt de infotekst van tram t en tekent de borden opnieuw als die verandert */
export const info = (t, s) => {
  if (t.info !== s) {
    t.info = s;
    label();
  }
};
