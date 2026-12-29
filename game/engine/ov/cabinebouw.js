// De bouwdoos voor een cabine: panelen, knoppen, hendels en stoelen.
// Tafel, hendel en schermen zijn overgenomen en aangepast uit Ratikka van Emilia (github.com/emiliarepo/ratikka: vehicles/artic/cab.ts, dashboard.ts en vehicles/desk).
// Eigen maten van de tafel: de neus staat op z = 0, vooruit is -z en rechts is +x. De groep wordt een kwartslag gedraaid in de cabine gezet.
import * as T from 'three';
import { patch } from '../kern/core.js';
import { cabLicht } from './cabine.js';
import { t as tekst } from '../taal/index.js';

export const V = T.Vector3,
  Y = new V(0, 1, 0),
  TAFEL = { h: 1.393, d: 0.66, a: 0.49, stap: 0.39 },
  DOOS = new T.BoxGeometry(),
  BUIS = new Map();
let mt;
/** kunststof en metaal binnen: geen regen, geen vuil, en in het donker schijnt alleen wat licht geeft */
const cabMat = () =>
  (mt ||= patch(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }), {
    key: 'cabine',
    snow: '0.',
    vHead: 'attribute vec3 aRM; varying vec3 vRM;',
    vBegin: 'vRM=aRM;',
    fHead: 'varying vec3 vRM; uniform float uCab;',
    uniforms: { uCab: cabLicht },
    fRough: 'roughnessFactor=vRM.x;',
    fEmis: 'metalnessFactor=vRM.y; totalEmissiveRadiance+=diffuseColor.rgb*(mix(.26,.045,uNight)+uCab*.3+vRM.z);',
  }));
/** verzamelt vormen tot één mesh */
export class Bak {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.r = [];
    this.i = [];
    this.rm = [0.62, 0, 0];
    this.m = new T.Matrix4();
    this.q = new T.Quaternion();
    this.k = new T.Color();
  }
  stof(r, m = 0, e = 0) {
    this.rm = [r, m, e];
    return this;
  }
  vorm(g, kleur, e) {
    const o = this.p.length / 3,
      P = g.attributes.position,
      N = g.attributes.normal,
      v = new V(),
      nm = new T.Matrix3().getNormalMatrix(this.m),
      c = this.k.set(kleur).toArray(),
      r = e ? [0.4, 0, e] : this.rm;
    for (let j = 0; j < P.count; j++) {
      v.fromBufferAttribute(P, j).applyMatrix4(this.m);
      this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, j).applyMatrix3(nm).normalize();
      this.n.push(v.x, v.y, v.z);
      this.c.push(...c);
      this.r.push(...r);
    }
    for (const j of g.index.array) this.i.push(j + o);
    return this;
  }
  box(kleur, x, y, z, w, h, d, { licht = 0, rx = 0, ry = 0, rz = 0 } = {}) {
    this.m.compose(new V(x, y, z), this.q.setFromEuler(new T.Euler(rx, ry, rz)), new V(w, h, d));
    return this.vorm(DOOS, kleur, licht);
  }
  staaf(kleur, a, b, r, licht = 0, n = 10) {
    let g = BUIS.get(n);
    if (!g) BUIS.set(n, (g = new T.CylinderGeometry(1, 1, 1, n)));
    const s = new V(...a),
      d = new V(...b).sub(s),
      L = d.length();
    this.m.compose(s.addScaledVector(d, 0.5), this.q.setFromUnitVectors(Y, d.normalize()), new V(r, L, r));
    return this.vorm(g, kleur, licht);
  }
  bol(kleur, x, y, z, r, licht = 0) {
    this.m.makeScale(r, r, r).setPosition(x, y, z);
    return this.vorm(new T.SphereGeometry(1, 14, 10), kleur, licht);
  }
  ring(kleur, x, y, z, R, r, { rx = 0, ry = 0, boog = Math.PI * 2, licht = 0 } = {}) {
    this.m.compose(new V(x, y, z), this.q.setFromEuler(new T.Euler(rx, ry, 0)), new V(1, 1, 1));
    return this.vorm(new T.TorusGeometry(R, r, 10, 40, boog), kleur, licht);
  }
  /** gebogen vlak uit punten [x, y, z, tint]; rond = de laatste kolom sluit aan op de eerste */
  net(kleur, kol, rij, f, rond) {
    const g = new T.BufferGeometry(),
      p = [],
      s = [],
      ix = [],
      o = this.p.length / 3;
    for (let j = 0; j < rij; j++)
      for (let i = 0; i < kol; i++) {
        const [x, y, z, t = 1] = f(i, j);
        p.push(x, y, z);
        s.push(t);
        if (!j || (!i && !rond)) continue;
        const e = j * kol + i,
          a = i ? e - 1 : e + kol - 1;
        ix.push(a - kol, e - kol, a, a, e - kol, e);
      }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    this.m.identity();
    this.vorm(g, kleur);
    s.forEach((t, j) => {
      for (let k = 0; k < 3; k++) this.c[(o + j) * 3 + k] *= t;
    });
    return this;
  }
  mesh() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aRM', new T.Float32BufferAttribute(this.r, 3));
    g.setIndex(this.i);
    const m = new T.Mesh(g, cabMat());
    m.castShadow = false;
    m.receiveShadow = true;
    return m;
  }
}
export const donker = 0x101923,
  rubber = 0x080f16,
  staal = 0x8996a3,
  zilver = 0xd4dfe2;
/** wat een knop doet, en hoe het heet als je hem aanwijst */
export const NAAM = {
  get haltrem() {
    return tekst('tafel.haltrem');
  },
  get omroep() {
    return tekst('tafel.omroep');
  },
  get alarm() {
    return tekst('tafel.alarm');
  },
  get power() {
    return tekst('tafel.power');
  },
  get brake() {
    return tekst('tafel.brake');
  },
  get emergency() {
    return tekst('tafel.emergency');
  },
  get deur() {
    return tekst('tafel.deur');
  },
  get bel() {
    return tekst('tafel.bel');
  },
  get richting() {
    return tekst('tafel.richting');
  },
  get zand() {
    return tekst('tafel.zand');
  },
  get ruit() {
    return tekst('tafel.ruit');
  },
  get licht() {
    return tekst('tafel.licht');
  },
  get hendel() {
    return tekst('tafel.hendel');
  },
};
/** groep met vaste delen, losse knoppen per handeling en een draaibaar stuk (hendel of stuur) */
export function maakBediening() {
  const groep = new T.Group(),
    D = new Map(),
    vast = new Bak();
  return {
    groep,
    vast,
    D,
    deel(n) {
      let b = D.get(n);
      if (!b) D.set(n, (b = new Bak()));
      return b;
    },
    klaar() {
      const v = vast.mesh();
      groep.add(v);
      const k = new Map();
      for (const [n, b] of D) {
        const m = b.mesh();
        m.userData.actie = n;
        m.userData.kleur = m.geometry.attributes.color.array.slice();
        m.userData.stand = 0;
        groep.add(m);
        k.set(n, m);
      }
      this.knop = k;
      this.doel = [v, ...k.values()];
      groep.visible = false;
      return this;
    },
  };
}
