// Begin van de lichte starter: leest bronnen.json en zorgt dat wat het spel zelf ophaalt (fetch) uit de bronnen komt. Alleen geladen als de pagina erom vraagt.
import { zetBronnen, uitBron, haalUitBron } from './bronnen.js';
import { bronOpslag } from '../cache.js';

const SOORT = {
  json: 'application/json',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  png: 'image/png',
  mp3: 'audio/mpeg',
};

/** `naam` is het instelbestand uit <meta name="bronnen"> */
export async function begin(naam) {
  try {
    const r = await fetch(naam);
    if (!r.ok) throw new Error(`${naam} ${r.status}`);
    zetBronnen(await r.json(), bronOpslag);
  } catch (e) {
    return console.warn('[bronnen] alles komt van de eigen host:', e.message);
  }
  const net = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (vraag, opties) => {
    const url = typeof vraag === 'string' ? vraag : vraag instanceof URL ? vraag.href : '';
    if (!url || (opties?.method && opties.method !== 'GET') || !uitBron(url)) return net(vraag, opties);
    const b = await haalUitBron(url);
    if (!b) return net(vraag, opties);
    return new Response(b, { headers: { 'content-type': SOORT[/\w+$/.exec(url.split('?')[0])] || '' } });
  };
  // de starter zelf bewaren, zodat het spel ook zonder verbinding begint. Niet te laat: dan heeft de browser de code nog bij de hand
  setTimeout(() => navigator.serviceWorker?.register('sw.js').catch(e => console.warn('[starter]', e.message)), 4e3);
}
/** een nieuwe versie van de starter meteen in gebruik nemen (knop Bijwerken) */
export async function nieuweStarter() {
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg) return;
  await reg.update().catch(() => {});
  const w = reg.installing || reg.waiting;
  if (!w) return;
  await new Promise(klaar => {
    const kijk = () => {
      if (w.state === 'installed') w.postMessage('neem over');
      if (w.state === 'activated' || w.state === 'redundant') klaar();
    };
    w.addEventListener('statechange', kijk);
    kijk();
    setTimeout(klaar, 20e3);
  });
}
