// Treinen tekenen: elk type één keer gebouwd en daarna overal gebruikt, in de stad en tijdens een rit. Per soort bak is er één tekenopdracht, met verder weg een lichte uitvoering.
import * as T from 'three';
import { G, Veel, verweef } from '../kern/core.js';
import { TYPE } from './soorten.js';
import { reizigersbak, draaistel, bakStof } from './bak.js';

const vormen = new Map(),
  vorm = (naam, maak) => {
    if (!vormen.has(naam)) vormen.set(naam, verweef(maak(), ['color', 'aRM', 'aP']));
    return vormen.get(naam);
  };
const M4 = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(0, 0, 0, 'YZX'),
  P = new T.Vector3(),
  EEN = new T.Vector3(1, 1, 1),
  A = {},
  B = {};
export class Bakken {
  /** treinen: hoeveel er hoogstens tegelijk te zien zijn */
  constructor(groep, treinen = 3) {
    this.groep = groep;
    this.treinen = treinen;
    this.v = new Map();
    this.ver = G.q?.simpel ? 45 : 110;
    this.cam = { x: 0, y: -99, z: 0 };
  }
  veel(naam, maak, cap) {
    let v = this.v.get(naam);
    if (!v) {
      v = new Veel(vorm(naam, maak), bakStof(), cap, { vorig: true, extra: { iO: 4 } });
      v.castShadow = v.receiveShadow = true;
      v.nu = 0;
      this.groep.add(v);
      this.v.set(naam, v);
    }
    return v;
  }
  bak(type, kop, licht) {
    const cap = this.treinen * (kop ? 2 : Math.max(1, TYPE[type].n.at(-1) - 2));
    return this.veel(type + (kop ? 'K' : 'M') + (licht ? 'L' : ''), () => reizigersbak(type, kop, licht), cap);
  }
  stel(licht) {
    return this.veel('stel' + (licht ? 'L' : ''), () => draaistel(licht), this.treinen * 13);
  }
  /** alvast bouwen, zodat dat niet pas gebeurt als de trein in beeld komt */
  klaarzetten(type) {
    for (const licht of [false, true]) {
      this.bak(type, true, licht);
      this.bak(type, false, licht);
      this.stel(licht);
    }
  }
  /** cam: waar je kijkt; daar hangt van af welke bakken de lichte uitvoering krijgen */
  begin(cam) {
    if (cam) this.cam = cam;
    for (const v of this.v.values()) v.nu = 0;
  }
  licht(x, z, ver) {
    return Math.hypot(x - this.cam.x, z - this.cam.z) > ver;
  }
  leg(v, x, y, z, h, hel, a = 0, b = 0, c = 1, d = 0) {
    if (v.nu >= v.cap) return;
    M4.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, h, hel)), EEN);
    v.leg(v.nu, M4);
    v.X.iO.set([a, b, c, d], v.nu * 4);
    v.nu++;
  }
  /** Eén trein: kop op s, rijrichting k (1 met de lijn mee, -1 ertegenin). plek(s, uit) geeft { x, y, z } in de wereld.
   *  sla: bak die niet getekend wordt; open: hoe ver de deuren open zijn, rechts als het getal positief is en anders links; regel: de tekst op de borden (bak.js); mag(s): ligt daar zichtbaar spoor?
   *  Geeft de stand van de overgeslagen bak terug */
  zet(type, n, s, k, plek, { sla = -1, open = 0, regel = 0, mag = null } = {}) {
    const t = TYPE[type],
      ds = this.ver * 0.55,
      stel = o => {
        const m = s - k * o;
        if (mag && !mag(m)) return;
        plek(m + 1.3, A);
        plek(m - 1.3, B);
        const x = (A.x + B.x) / 2,
          z = (A.z + B.z) / 2;
        this.leg(this.stel(this.licht(x, z, ds)), x, (A.y + B.y) / 2, z, Math.atan2(B.z - A.z, A.x - B.x), Math.atan2(A.y - B.y, 2.6)); // prettier-ignore
      };
    let uit = null,
      o = 0;
    for (let i = 0; i < n; i++) {
      const eind = i === n - 1 && i > 0,
        kop = !i || eind,
        L = kop ? t.kop : t.mid,
        /* de achterste bak staat omgekeerd: zijn neus wijst naar achteren */ d = eind ? -1 : 1,
        a = (kop ? t.draai[0] : t.draai[2]) || L / 2,
        b = (kop ? t.draai[1] : -t.draai[2]) || -L / 2,
        c = o + L / 2;
      if (kop) stel(c - d * a);
      if (!t.deelt) {
        if (!kop) stel(c - a);
        stel(c - d * b);
      } else if (!eind) stel(o + L);
      o += L;
      const m = s - k * c;
      if (mag && !mag(m)) continue;
      plek(m + k * d * a, A);
      plek(m + k * d * b, B);
      const u = a / (a - b),
        x = A.x + (B.x - A.x) * u,
        y = A.y + (B.y - A.y) * u,
        z = A.z + (B.z - A.z) * u,
        h = Math.atan2(B.z - A.z, A.x - B.x),
        hel = Math.atan2(A.y - B.y, a - b);
      if (i === sla) {
        uit = { x, y, z, h, hel, L };
        continue;
      }
      /* sta je met de camera ín deze bak, dan zou je alleen zijn binnenwand zien */ const qx = this.cam.x - x,
        qz = this.cam.z - z,
        cx = Math.cos(h),
        cz = Math.sin(h);
      if (
        Math.abs(qx * cx - qz * cz) < L / 2 &&
        Math.abs(qx * cz + qz * cx) < 1.75 &&
        this.cam.y > y &&
        this.cam.y < y + 4.7
      )
        continue;
      /* rechts van de rijrichting is bij de achterste bak de andere zijkant */ const r = open * d;
      this.leg(this.bak(type, kop, this.licht(x, z, this.ver)), x, y, z, h, hel, Math.max(0, r), Math.max(0, -r), d, regel); // prettier-ignore
    }
    return uit;
  }
  klaar() {
    for (const v of this.v.values()) v.klaar(v.nu);
  }
}
