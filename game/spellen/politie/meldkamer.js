// Meldkamer: waar de meldingen spelen (uit de gegevens van de stad zelf, dus in elke stad), welke soorten er zijn en de aanrijtijd.
import { STAD } from '../../engine/kern/stad.js';
import { G, CLS, ground, collide, kaartKlas } from '../../engine/kern/core.js';
import { net, nearSegs, streetAt } from '../../engine/wereld/net.js';
import { pl } from '../../engine/speler/player.js';
import { haak } from '../../engine/kern/haken.js';
import { t } from './taal/index.js';

/** prio 1 = spoed (snel en met sirene), 2 = vlot, 3 = rustig aan */
export const SOORTEN = {
  vlucht: { prio: 1, tempo: 12, extra: 18 },
  ongeval: {
    prio: 1,
    tempo: 12,
    extra: 18,
    get titel() {
      return t('melding.aanrijding');
    },
  },
  diefstal: {
    prio: 2,
    tempo: 10,
    extra: 25,
    get titel() {
      return t('zaak.winkeldiefstal');
    },
  },
  zoek: {
    prio: 2,
    tempo: 10,
    extra: 25,
    get titel() {
      return t('melding.vermist');
    },
  },
  huis: {
    prio: 2,
    tempo: 10,
    extra: 45,
    get titel() {
      return t('melding.verdachteInEen');
    },
  },
  controle: {
    prio: 3,
    tempo: 8,
    extra: 35,
    get titel() {
      return t('melding.verkeerscontrole');
    },
  },
};
export const PRIO = () => ['', t('melding.spoed'), t('melding.vlot'), t('melding.rustig')];
/** seconden die je krijgt om op afstand d te zijn: omwegen tellen mee */
export const aanrijtijd = (soort, d) => Math.round((d * 1.35) / SOORTEN[soort].tempo + SOORTEN[soort].extra);

/** het soort plek waar een melding graag speelt */
const WENS = {
  vlucht: ['bekend', 'winkel', 'kruising'],
  ongeval: ['kruising'],
  diefstal: ['winkel', 'bekend'],
  zoek: ['park', 'water', 'bekend'],
  huis: ['weg', 'kruising'],
  controle: ['kruising', 'weg'],
};

const rijweg = e => e.k >= 2 && e.k <= 5 && e.L >= 18,
  midden = e => e.p[e.p.length >> 1];
let vast = null;
haak('taal', () => (vast = null)); // de namen staan in de taal van de speler
/** kruispunten, water, groen en gewone straten: een keer uit het wegennet en de kaart gehaald */
function zoekPlekken() {
  if (vast) return vast;
  const L = (vast = []);
  for (const p of STAD.plekken || [])
    if (typeof p[2] === 'number' && !['toren', 'windmolens', 'plofsluis', 'galecopperbrug'].includes(p[0]))
      L.push({ s: 'bekend', x: p[2], z: p[3], naam: t('melding.bij', { plek: p[1] }) });
  for (let n = 0; n < net.out.length; n++) {
    const C = net.out[n].filter(q => q[0].k >= 2 && q[0].k <= 5);
    if (C.length < 3) continue;
    const namen = [...new Set(C.map(q => net.names[q[0].n]).filter(Boolean))];
    if (namen.length < 2) continue;
    const q = net.pos[n];
    L.push({ s: 'kruising', x: q[0], z: q[2], naam: t('melding.opDeKruising', { a: namen[0], b: namen[1] }) });
  }
  let stap = 0;
  for (const e of net.E) {
    if (!e || !rijweg(e) || stap++ % 3) continue;
    const m = midden(e),
      straat = net.names[e.n];
    if (!straat) continue;
    let water = 0,
      groen = 0;
    for (let i = 0; i < 8; i++) {
      const c = kaartKlas(m[0] + Math.cos(i * 0.785) * 18, m[2] + Math.sin(i * 0.785) * 18);
      if (c === CLS.water) water++;
      else if (c >= CLS.grass && c <= CLS.forest) groen++;
    }
    L.push({
      s: water >= 2 ? 'water' : groen >= 5 ? 'park' : 'weg',
      x: m[0],
      z: m[2],
      naam:
        water >= 2
          ? t('melding.bijHetWater', { straat })
          : groen >= 5
            ? t('melding.inHetGroen', { straat })
            : t('melding.aan', { straat }),
    });
  }
  return L;
}
const ZAAK = {
  get Supermarkt() {
    return t('melding.deSupermarkt');
  },
  get Bakkerij() {
    return t('melding.deBakkerij');
  },
  get Café() {
    return t('melding.hetCafe');
  },
  get Kapper() {
    return t('melding.deKapper');
  },
  get Drogisterij() {
    return t('melding.deDrogisterij');
  },
  get Restaurant() {
    return t('melding.hetRestaurant');
  },
  get Warenhuis() {
    return t('melding.hetWarenhuis');
  },
  get Opticien() {
    return t('melding.deOpticien');
  },
  get Bloemen() {
    return t('melding.deBloemenwinkel');
  },
};
/** winkels uit de stad, zonder de naam van de zaak */
const winkels = () =>
  (G.shops || [])
    .filter((S, i) => !S.leeg && !(i % 2))
    .map(S => {
      const straat = streetAt(S.x, S.z);
      return {
        s: 'winkel',
        x: S.x,
        z: S.z,
        naam: t(straat ? 'melding.bijZaak' : 'melding.bij', { plek: ZAAK[S.soort] || t('melding.winkel'), straat }),
      };
    });

let gehad = [];
export function vergeetPlekken() {
  gehad = [];
}
/** een plek voor dit soort melding, tussen van en tot meter van je af en niet waar je net al was */
export function kiesPlek(soort, van, tot) {
  const alle = zoekPlekken().concat(winkels()),
    d = p => Math.hypot(p.x - pl.x, p.z - pl.z),
    nieuw = p => gehad.every(q => Math.hypot(p.x - q.x, p.z - q.z) > 90);
  const goed = p => d(p) > van && d(p) < tot && nieuw(p);
  let L = [];
  for (const s of WENS[soort]) {
    const K = alle.filter(p => p.s === s && goed(p));
    if (K.length) {
      L = K;
      if (Math.random() < 0.65) break;
    }
  }
  if (!L.length) L = alle.filter(goed);
  if (!L.length) L = [...alle].sort((a, b) => Math.abs(d(a) - tot) - Math.abs(d(b) - tot)).slice(0, 4);
  const p = L[(Math.random() * L.length) | 0];
  if (p) gehad.push(p);
  return p || null;
}

/** een flink stuk rijweg zo dicht mogelijk bij (x, z) */
export function wegBij(x, z) {
  let beste = null,
    w = 1e9;
  nearSegs(x, z, 260, e => {
    if (!rijweg(e)) return;
    const m = midden(e),
      d = Math.hypot(m[0] - x, m[2] - z);
    if (d < w) {
      w = d;
      beste = e;
    }
  });
  return beste;
}

/** een plek om te voet te staan, a tot b meter van (x, z): geen water, geen muur, niet op een dak */
export function staPlek(x, z, a, b) {
  const y0 = ground(x, z).h;
  for (let i = 0; i < 60; i++) {
    const w = Math.random() * 6.283,
      r = a + Math.random() * (b - a),
      p = { x: x + Math.cos(w) * r, z: z + Math.sin(w) * r },
      c = kaartKlas(p.x, p.z);
    if (c === CLS.water || c === CLS.building) continue;
    const g = ground(p.x, p.z, y0 + 2);
    if (g.c === CLS.water && !g.deck) continue;
    const q = { x: p.x, z: p.z };
    collide(q, 0.7, g.h, 1.6);
    if (Math.hypot(q.x - p.x, q.z - p.z) > 0.05) continue;
    return { x: p.x, y: g.h, z: p.z };
  }
  const e = wegBij(x, z);
  if (!e) return { x, y: y0, z };
  const m = midden(e);
  return { x: m[0], y: m[1], z: m[2] };
}
