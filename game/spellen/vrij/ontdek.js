// Plekken om te ontdekken in een stad die er zelf geen heeft (automatisch gebouwd): uit de gegevens van de kaart zelf, dus
// kunstwerken (data/kunst.json), water met een naam, winkelstraten en de hoogste gebouwen. Ze gaan in de lijst van het spel
// (PLACES), zodat ontdekken, de kaart, de kijker en het menu ze net zo behandelen als de vaste plekken van een stad.
import { STAD, heeftLaag } from '../../engine/kern/stad.js';
import { json, uitpakUrl, rand } from '../../engine/kern/core.js';
import { verUit } from '../../engine/wereld/tegel.js';
import { nearest, streetAt, CARS } from '../../engine/wereld/net.js';
import { PLACES, game } from '../game.js';
import { taal as nuTaal } from '../../engine/kern/taal/taal.js';
import { t as taalT } from './taal/index.js';

const EIGEN = !!STAD.plekken?.length; // de stad heeft zelf plekken: dan niets erbij
let klaar = null;

const hoofdletter = s => s.replace(/^./, c => c.toUpperCase());
/** een plek toevoegen, op of vlak naast een weg of pad, en niet boven op een andere */
function voeg(id, naam, x, z, straal, tekst, tussen = 90) {
  const q = nearest(x, z, () => true, 70);
  if (q) {
    x = q.x;
    z = q.z;
  }
  if (rand(x, z) < 30 || PLACES.some(p => p[0] === id || p[1] === naam || Math.hypot(p[2] - x, p[3] - z) < tussen))
    return false;
  PLACES.push([id, naam, Math.round(x), Math.round(z), straal, tekst]);
  return true;
}
const straatTekst = (x, z) => {
  const s = streetAt(x, z);
  return s ? ' ' + taalT('ontdek.teVinden', { straat: s }) : '';
};

async function kunst() {
  const d = heeftLaag('kunst') ? await json('kunst').catch(() => null) : null;
  /* een geleende kaart mag geen 404 geven */ let n = 0;
  for (const [x, z, naam, soort, qid, maker, jaar] of d?.punten || []) {
    if (n >= 14) break;
    if (
      voeg(
        `o-${qid}`,
        naam,
        x,
        z,
        22,
        taalT(maker && jaar ? 'kunst.makerJaar' : maker ? 'kunst.maker' : jaar ? 'kunst.jaar' : 'kunst.zonder', {
          // de soort staat in het Nederlands in de kaart
          wat: hoofdletter((nuTaal() === 'nl' && soort) || taalT('kunst.werk')),
          maker,
          jaar,
        }) + straatTekst(x, z),
        35
      )
    )
      n++;
  }
}
async function water() {
  const w = await json('world').catch(() => null),
    namen = new Set();
  let n = 0;
  for (const { n: naam, p } of w?.vaar || []) {
    if (n >= 3) break;
    if (!naam || namen.has(naam)) continue;
    namen.add(naam);
    // het punt van deze vaart dat het dichtst bij het midden ligt en waar een weg langs loopt
    let best = null,
      bd = 1e9;
    for (let i = 0; i < p.length; i += 3) {
      const d = Math.hypot(p[i], p[i + 1]);
      if (d < bd && rand(p[i], p[i + 1]) > 60 && nearest(p[i], p[i + 1], () => true, 60)) {
        bd = d;
        best = i;
      }
    }
    if (best !== null && voeg(`o-water-${naam}`, naam, p[best], p[best + 1], 40, taalT('ontdek.waterAanDe'))) n++;
  }
}
async function winkels() {
  const d = await json('winkels').catch(() => null),
    per = new Map();
  for (const [, , , ax, az, bx, bz] of d?.puien || []) {
    const x = (ax + bx) / 2,
      z = (az + bz) / 2,
      s = streetAt(x, z);
    if (!s) continue;
    const L = per.get(s) || per.set(s, []).get(s);
    L.push([x, z]);
  }
  let n = 0;
  for (const [s, L] of [...per].sort((a, b) => b[1].length - a[1].length)) {
    if (n >= 4 || L.length < 5) break;
    const m = L[(L.length / 2) | 0];
    if (
      voeg(
        `o-winkels-${s}`,
        taalT('ontdek.winkelsAan', { straat: s }),
        m[0],
        m[1],
        35,
        taalT('ontdek.hierZittenWinkels', { n: L.length }),
        150
      )
    )
      n++;
  }
}
/** de hoogste punten uit de verre gebouwen (per punt: x, y noord en hoogte in cm binnen de tegel; woord 6 = welke tegel) */
async function hoogbouw() {
  const w = await json('world').catch(() => null),
    vak = new Map();
  for (const [a, b] of w?.ver || []) {
    await new Promise(r => setTimeout(r, 40)); // een blok per keer: het spel loopt door
    const u = await uitpakUrl(`ver_${a}_${b}`)
      .then(verUit)
      .catch(() => null);
    if (!u) continue;
    const s = new Int16Array(u.v.buffer),
      t = new Uint8Array(u.v.buffer);
    for (let i = 0; i < u.nv; i++) {
      const h = s[i * 14 + 2] / 100;
      if (h < 17) continue;
      const x = (t[i * 28 + 24] - 127.5) * 250 + s[i * 14] / 100,
        z = -((t[i * 28 + 25] - 127.5) * 250 + s[i * 14 + 1] / 100),
        k = `${(x / 60) | 0},${(z / 60) | 0}`;
      if (!(vak.get(k)?.h >= h)) vak.set(k, { x, z, h });
    }
  }
  let n = 0;
  for (const p of [...vak.values()].sort((a, b) => b.h - a.h)) {
    if (n >= 4) break;
    const s =
      streetAt(p.x, p.z) ||
      (nearest(p.x, p.z, CARS, 150) && streetAt(nearest(p.x, p.z, CARS, 150).x, nearest(p.x, p.z, CARS, 150).z));
    if (!s) continue;
    if (
      voeg(
        `o-hoog-${s}`,
        taalT('ontdek.hoogbouwAan', { straat: s }),
        p.x,
        p.z,
        45,
        taalT('ontdek.eenVanDe', { m: Math.round(p.h / 5) * 5 }),
        220
      )
    )
      n++;
  }
}
/** is er dan nog weinig: straten die ver uit elkaar liggen (steeds dezelfde, uit de adressen) */
function straten() {
  const L = game.addr || [];
  while (PLACES.length < 10) {
    let best = null,
      bd = 150;
    for (let i = 0; i < L.length; i += 3) {
      const a = L[i],
        d = PLACES.length
          ? Math.min(...PLACES.map(p => Math.hypot(p[2] - a.x, p[3] - a.z)))
          : 1e6 - Math.hypot(a.x, a.z);
      if (d > bd && !PLACES.some(p => p[0] === `o-straat-${a.s}`)) {
        bd = d;
        best = a;
      }
    }
    if (
      !best ||
      !voeg(
        `o-straat-${best.s}`,
        taalT('ontdek.de', { straat: best.s }),
        best.x,
        best.z,
        30,
        taalT('ontdek.eenHoekVan', { stad: STAD.naam }),
        100
      )
    )
      break;
  }
}

/** een keer per keer laden; de belofte is klaar als de lijst gevuld is */
export function zorgPlekken() {
  if (EIGEN) return Promise.resolve();
  return (klaar ||= (async () => {
    for (const stap of [kunst, water, winkels, hoogbouw, straten])
      try {
        await stap();
      } catch (e) {
        console.warn('plekken', e);
      }
  })());
}
