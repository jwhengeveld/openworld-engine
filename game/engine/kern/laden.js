// Bestanden binnenhalen: van internet, uit de opslag van de browser of uit een stadspakket, met de voortgang voor het laadscherm.
import { STAD, STAD_ID, stadsbestand } from './stad.js';
import { G } from './staat.js';
import { uitpak, Pak } from '../wereld/tegel.js';
import { cacheGet, cachePut, cityPackGet, haalNet, cacheDel, geenPagina } from './cache.js';
import { t } from '../taal/index.js';

// ---- laden met echte voortgang
/** wat er binnen is: got = alles, net = opgehaald van internet, total = schatting vooraf */
export { prog as stand };
const prog = { got: 0, net: 0, eind: 0, total: 61.2e6 };
/** zet de voortgang van het laadscherm vast op wat nu binnen is */
export const klaarMetLaden = () => {
  prog.eind = prog.got;
};
/** wat er straks nodig is alvast ophalen, zodat het laden niet telkens op het volgende bestand hoeft te wachten: de volgorde blijft, met een paar tegelijk */
const VOOR = new Map();
let lopend = 0;
const rij = [],
  volgende = () => {
    while (lopend < 8 && rij.length) {
      const u = rij.shift();
      if (VOOR.get(u) !== 0) continue;
      lopend++;
      const p = haal(u, 'low');
      p.catch(() => {}).finally(() => {
        lopend--;
        volgende();
      });
      VOOR.set(u, p);
    }
  };
/** zet adressen in de rij om alvast op de achtergrond op te halen */
export function vooruit(urls) {
  if (window.PAK) return;
  for (const u of urls)
    if (!VOOR.has(u)) {
      VOOR.set(u, 0);
      rij.push(u);
    }
  volgende();
}
async function haal(url, priority = 'auto') {
  const isBin = url.endsWith('.bin');
  const prefix = `steden/${STAD_ID}/`; // een los geïnstalleerde stad staat in de browser zelf
  if (STAD._uitPakket && url.startsWith(prefix)) {
    const pHit = await cityPackGet(STAD_ID, url.slice(prefix.length));
    if (pHit) {
      G.cacheHits = (G.cacheHits || 0) + 1;
      if (!prog.eind) prog.got += pHit.byteLength;
      return pHit;
    }
  }
  if (isBin) {
    const hit = await cacheGet(url);
    if (hit) {
      G.cacheHits = (G.cacheHits || 0) + 1;
      if (!prog.eind) prog.got += hit.byteLength;
      return hit;
    }
  }
  const o = await haalNet(
    url,
    { priority },
    (n, bewaard) => {
      if (bewaard) G.cacheHits = (G.cacheHits || 0) + 1;
      if (!prog.eind) {
        prog.got += n;
        if (!bewaard) prog.net += n;
      }
    },
    30000
  );
  if (isBin) {
    if (url.startsWith('pak/')) cachePut(url, o);
    else NIEUW.add(url);
  }
  return o;
}
const NIEUW = new Set(); // van het net: pas bewaren als het uit te pakken blijkt
/** ophalen en uitpakken. Is het bestand kapot (ook een eerder bewaard), dan uit de opslag gooien en nog een keer van het net */
async function uit(url) {
  for (let weer = 0; ; weer++) {
    const raw = await bytes(url);
    try {
      if (!geenPagina(raw)) throw new Error(`${url} ${t('kijk.webpagina')}`);
      const b = await uitpak(raw);
      if (NIEUW.delete(url)) cachePut(url, raw);
      return b;
    } catch (e) {
      NIEUW.delete(url);
      if (weer || window.PAK?.[url]) throw e;
      await cacheDel(url);
    }
  }
}
const pakken = {};
/** pakketten loslaten zodra het spel draait, dat scheelt geheugen */
export const losPak = () => {
  for (const k in pakken) delete pakken[k];
};
/** geeft de inhoud van een bestand, uit een stadspakket, vooraf opgehaald of vers */
export async function bytes(url) {
  const p = window.PAK?.[url];
  if (!p) {
    const v = VOOR.get(url);
    VOOR.delete(url);
    return v ? v.catch(() => haal(url)) : haal(url);
  }
  const u = await (pakken[p[0]] ||= haal('pak/' + p[0] + '.bin'));
  return u.slice(p[1], p[1] + p[2]);
}
/** gedeeld bestand uit game/data: modellen, mensen, bewegingen */
export async function bin(name) {
  return uit('data/' + name + '.bin');
}
/** kaartbestand ophalen en uitpakken zonder hulpdraad */
export const uitpakUrl = async name => uit(stadsbestand(name + '.bin'));
/** kaartbestand van de stad: vlakken en punten */
export const pak = async name => new Pak(await uit(stadsbestand(name + '.bin')));
/** gegevens van de stad */
export async function json(name) {
  return JSON.parse(new TextDecoder().decode(await bytes(stadsbestand(name + '.json'))));
}
