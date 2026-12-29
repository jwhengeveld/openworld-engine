// Het straatmeubilair: prullenbak, lantaarnpaal, verkeerslicht, halte, brievenbus, glasbak, verdeelkast, kunstwerk en vlaggenmast.
import { G, plekken, angDiff } from '../../engine/kern/core.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { pl } from '../../engine/speler/player.js';
import { poles } from '../../engine/wereld/props.js';
import { lights, nearest, CARS } from '../../engine/wereld/net.js';
import { gebaar } from '../../engine/leven/mensen.js';
import { puff } from '../../engine/effect/fx.js';
import * as B from './basis.js';

/** de dichtstbijzijnde paal van een soort die nog overeind staat */
function paal(soort, r) {
  let b = null,
    bd = r;
  poles.near(pl.x, pl.z, r + 1, o => {
    if (o.breek?.soort !== soort || o.kapot) return;
    const d = Math.hypot(o.x - pl.x, o.z - pl.z);
    if (d < bd && Math.abs(o.y - pl.y) < 1.6) {
      bd = d;
      b = o;
    }
  });
  return b && { o: b, d: bd };
}

/** even bukken of reiken: de speler staat stil en doet iets met zijn handen */
function reik(q, tijd, pose = 2) {
  B.kijkNaar(q.x, q.z);
  B.begin({
    txt: 'Klaar',
    houd: { x: pl.x, z: pl.z, h: pl.h, pose },
    stap: (dt, t) => t > tijd && B.klaar(),
  });
}

// ---- prullenbak: erin kijken (iets weggooien gaat vanzelf: wat je erbij neerzet of gooit, verdwijnt erin)
const geleegd = new Set();
function bak(q) {
  reik(q, 1.2);
  B.sfx.ritsel();
  const k = (q.x | 0) + ',' + (q.z | 0);
  if (!geleegd.has(k) && Math.random() < 0.15) {
    addMoney(1);
    B.sfx.ok();
    B.zeg('bakMunt');
    B.daad('muntje', q);
  } else {
    B.zeg('bakLeeg');
    B.daad('bakkijken', q);
  }
  geleegd.add(k);
}

// ---- lantaarnpaal: ertegenaan leunen
function leun(q) {
  const d = Math.hypot(pl.x - q.x, pl.z - q.z) || 1,
    x = q.x + ((pl.x - q.x) / d) * 0.34,
    z = q.z + ((pl.z - q.z) / d) * 0.34;
  let volgende = 6;
  B.begin({
    txt: 'Niet meer leunen',
    houd: { x, z, h: Math.atan2(-(z - q.z), x - q.x), pose: 0 },
    stap(dt, t) {
      pl.lean = 0;
      if (t > volgende) {
        volgende += 9;
        gebaar(pl, Math.random() < 0.5 ? 'schouders' : 'zwaai');
        B.zeg('lamp');
      }
    },
  });
  B.zeg('lamp');
  B.daad('lamp', q);
}

// ---- verkeerslicht: de knop vraagt groen voor de overkant, langs de gewone regeling van het kruispunt
let aanvraag = null;
function knop(q) {
  reik(q, 0.7);
  B.sfx.knop();
  B.zeg('knop');
  B.daad('stoplicht', q);
  let c = null,
    bd = 40;
  lights.hash.near(q.x, q.z, 40, k => {
    const d = Math.hypot(k.x - q.x, k.z - q.z);
    if (d < bd) {
      bd = d;
      c = k;
    }
  });
  if (!c) return;
  // de weg naast de paal moet rood worden, dus vragen we groen voor de andere richting
  const w = nearest(q.x, q.z, CARS, 14),
    d = w ? Math.abs(angDiff(-w.h, c.ax)) % Math.PI : 0;
  aanvraag = { c, g: d < Math.PI / 4 || d > Math.PI * 0.75 ? 1 : 0, t: 0 };
}
/** houdt de aanvraag vast tot het groen is */
function stapKnop(dt) {
  const a = aanvraag;
  if (!a) return;
  a.t += dt;
  if (a.c.g === a.g && a.c.f === 2) {
    aanvraag = null;
    B.sfx.piep();
    B.zeg('groen');
    return;
  }
  a.c.ov = a.g;
  a.c.ovT = G.time;
  if (a.t > 25) aanvraag = null;
}

// ---- vaste dingen uit de kaart: [soort, afstand, aanwijzing, wat er gebeurt]
const gelezen = new Set();
const DINGEN = [
  [
    'brievenbus',
    1.3,
    'Iets op de post doen',
    q => {
      reik(q, 1);
      B.sfx.plof();
      B.zeg('brievenbus');
      B.daad('brievenbus', q);
    },
  ],
  [
    'container',
    1.9,
    'Fles in de glasbak doen',
    q => {
      reik(q, 1.1);
      B.sfx.klok();
      setTimeout(() => B.sfx.blikje(), 350);
      puff(3, q.x, q.y + 1.3, q.z, 0, 0.6, 0, 0.12, 0.5);
      B.zeg('container');
      B.daad('container', q);
    },
  ],
  [
    'kast',
    1.2,
    'Op het kastje kloppen',
    q => {
      reik(q, 0.9);
      B.sfx.stapje();
      setTimeout(() => B.sfx.stapje(), 220);
      B.zeg('kast');
      B.daad('kast', q);
    },
  ],
  [
    'kunst',
    2.4,
    'Het kunstwerk bekijken',
    q => {
      reik(q, 2.6, 0);
      gebaar(pl, 'schouders');
      B.zeg('kunst');
      B.daad('kunst', q);
    },
  ],
  [
    'vlag',
    1.3,
    'Aan het vlaggentouw trekken',
    q => {
      reik(q, 1.2);
      B.sfx.tring();
      B.zeg('vlag');
      B.daad('vlag', q);
    },
  ],
];

export function bouwStraat() {
  B.soort(() => {
    const k = paal('prullenbak', 1.3);
    return k && { d: k.d - 0.2, txt: 'In de prullenbak kijken', go: () => bak(k.o) };
  });
  B.soort(() => {
    const k = paal('lamp', 0.9);
    return k && { d: k.d + 0.4, txt: 'Tegen de paal leunen', go: () => leun(k.o) };
  });
  B.soort(() => {
    const k = paal('verkeerslicht', 1.3);
    return k && { d: k.d, txt: 'Op de oversteekknop drukken', go: () => knop(k.o) };
  });
  B.elkBeeld(stapKnop);
  for (const [naam, r, txt, doe] of DINGEN) {
    const H = B.rooster(plekken(naam));
    B.soort(() => {
      const k = B.dichtbij(H, r);
      return k && { d: k.d, txt, go: () => doe(k.o) };
    });
  }
  const abri = B.rooster(plekken('abri'));
  B.soort(() => {
    const k = B.dichtbij(abri, 2.2);
    if (!k) return null;
    const al = gelezen.has(k.o);
    return {
      d: k.d,
      txt: al ? 'Op de knop van de halte drukken' : 'De vertrektijden lezen',
      go() {
        reik(k.o, al ? 0.8 : 2, al ? 2 : 0);
        if (al) {
          B.sfx.knop();
          setTimeout(() => B.sfx.omroep(), 250);
          gelezen.delete(k.o);
        } else gelezen.add(k.o);
        B.zeg(al ? 'haltKnop' : 'halte');
        B.daad('halte', k.o);
      },
    };
  });
}
