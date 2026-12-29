// Fotoplekken voor een stad zonder eigen lijst: de hoogste gebouwen, groot water, pleinen, sportvelden en groen,
// uit de hoogtekaart en de klassenkaart van de stad. Elke keer dezelfde plekken, zodat de sterren blijven staan.
import { cls, terrain, rand, CLS, GEB } from '../../engine/kern/core.js';
import { STAD } from '../../engine/kern/stad.js';
import { streetAt } from '../../engine/wereld/net.js';
import { laadKaart, top } from '../vleugelpak/hoogte.js';
import { t as tekst } from './taal/index.js';

const [BX, BZ] = STAD.start || STAD.startWeg || [0, 0];
const rond = (x, z, r, f) => {
  let n = 0;
  for (let i = 0; i < 8; i++) if (f(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r)) n++;
  return n;
};
/** soort: hoeveel plekken, hoe groot in beeld, en de waarde van een punt (0 = niet geschikt) */
const SOORTEN = [
  {
    n: 4,
    ver: 260,
    r: 34,
    get naam() {
      return tekst.lijst('plek.hoog');
    },
    get tekst() {
      return tekst('plek.vanBovenafZie');
    },
    waarde: (x, z) => {
      if (cls(x, z) !== CLS.building) return 0;
      const h = top(x, z) - terrain(x, z);
      return h > 7 ? h : 0;
    },
  },
  {
    n: 2,
    ver: 400,
    r: 55,
    get naam() {
      return tekst.lijst('plek.water');
    },
    get tekst() {
      return tekst('plek.vanuitDeLucht');
    },
    waarde: (x, z) =>
      cls(x, z) === CLS.water && rond(x, z, 14, (a, b) => cls(a, b) === CLS.water) > 5
        ? 1 + rond(x, z, 40, (a, b) => cls(a, b) === CLS.water)
        : 0,
  },
  {
    n: 1,
    ver: 250,
    r: 45,
    get naam() {
      return tekst.lijst('plek.plein');
    },
    get tekst() {
      return tekst('plek.eenOpenPlek');
    },
    waarde: (x, z) => {
      const open = k => k === CLS.plaza || k === CLS.tiles || k === CLS.paved;
      if (!open(cls(x, z))) return 0;
      const n = rond(x, z, 12, (a, b) => open(cls(a, b)));
      return n > 4 ? n : 0;
    },
  },
  {
    n: 1,
    ver: 250,
    r: 55,
    get naam() {
      return tekst.lijst('plek.sport');
    },
    get tekst() {
      return tekst('plek.deLijnenOp');
    },
    waarde: (x, z) => (cls(x, z) === CLS.sport ? 1 + rond(x, z, 25, (a, b) => cls(a, b) === CLS.sport) : 0),
  },
  {
    n: 2,
    ver: 400,
    r: 60,
    get naam() {
      return tekst.lijst('plek.groen');
    },
    get tekst() {
      return tekst('plek.zoveelBomenBij');
    },
    waarde: (x, z) => {
      const k = cls(x, z);
      if (k !== CLS.forest && k !== CLS.shrub && k !== CLS.grass) return 0;
      const n = rond(x, z, 30, (a, b) => {
        const q = cls(a, b);
        return q === CLS.forest || q === CLS.grass || q === CLS.shrub;
      });
      return n > 6 ? n + (k === CLS.forest ? 2 : 0) : 0;
    },
  },
];

let bezig = null;
/** [{ id, naam, x, z, r, tekst }], dichtste bij het begin eerst */
export function zoekPlekken() {
  return (bezig ||= (async () => {
    await laadKaart();
    const C = SOORTEN.map(() => []);
    let t = performance.now();
    for (let z = GEB.z + 40; z < GEB.z + GEB.h - 40; z += 10) {
      for (let x = GEB.x + 40; x < GEB.x + GEB.w - 40; x += 10) {
        if (rand(x, z) < 60) continue;
        const ver = Math.hypot(x - BX, z - BZ);
        SOORTEN.forEach((s, i) => {
          const w = s.waarde(x, z);
          if (w) C[i].push([w / (1 + ver / 1500), x, z]);
        });
      } // wat dichtbij is telt zwaarder
      if (performance.now() - t > 12) {
        await new Promise(f => setTimeout(f));
        t = performance.now();
      }
    }
    const uit = [],
      namen = new Map();
    SOORTEN.forEach((s, i) => {
      let n = 0;
      C[i].sort((a, b) => b[0] - a[0]);
      for (const [, x, z] of C[i]) {
        if (n >= s.n) break;
        if (uit.some(p => Math.hypot(p.x - x, p.z - z) < s.ver)) continue;
        const straat = streetAt(x, z);
        let naam = straat ? tekst('plek.bij', { wat: s.naam[n ? 1 : 0], straat }) : s.naam[n ? 1 : 0];
        const k = namen.get(naam) || 0;
        namen.set(naam, k + 1);
        if (k) naam += ` ${k + 1}`;
        uit.push({ id: `auto-${x | 0}-${z | 0}`, naam, x, z, r: s.r, tekst: s.tekst });
        n++;
      }
    });
    return uit.sort((a, b) => Math.hypot(a.x - BX, a.z - BZ) - Math.hypot(b.x - BX, b.z - BZ));
  })().catch(e => {
    bezig = null;
    console.warn('fotoplekken zoeken lukte niet', e);
    return [];
  }));
}
