// Bewaart de starter (pagina, code, lijsten) in de browser, zodat het spel ook zonder verbinding begint. De zware bestanden bewaart het spel zelf.
// tools/licht.mjs vult VERSIE en LIJST (pad -> controlegetal) in. TALEN zijn de catalogi van de andere talen: alleen wie zo'n taal speelt bewaart die.
const VERSIE = '__VERSIE__',
  LIJST = __LIJST__,
  TALEN = __TALEN__;
const KAST = 'starter-' + VERSIE,
  BASIS = new URL('./', self.location.href).href,
  sleutel = p => new Request(BASIS + p);

self.addEventListener('install', e => e.waitUntil(vul()));
self.addEventListener('activate', e =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('starter-') && k !== KAST) await caches.delete(k);
      await clients.claim();
    })()
  )
);
self.addEventListener('message', e => e.data === 'neem over' && self.skipWaiting());

const getal = async r =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.arrayBuffer()))]
    .map(n => n.toString(16).padStart(2, '0'))
    .join('');

/** wat hetzelfde bleef komt uit de vorige versie, de rest van de host */
async function vul() {
  const oud = (await caches.keys()).filter(k => k.startsWith('starter-') && k !== KAST),
    nieuw = await caches.open(KAST),
    rij = Object.entries(LIJST),
    vorig = {};
  for (const k of oud) {
    const kast = await caches.open(k),
      r = await kast.match(sleutel('~lijst'));
    if (r) for (const [p, h] of Object.entries(await r.json())) vorig[p] = [k, h];
    // een taal die de speler al had gaat mee naar de nieuwe versie
    for (const [p, h] of Object.entries(TALEN))
      if ((await kast.match(sleutel(p))) && !rij.some(q => q[0] === p)) rij.push([p, h]);
  }
  const werk = async () => {
    for (let x; (x = rij.shift());) {
      const [p, h] = x;
      let r = vorig[p]?.[1] === h ? await (await caches.open(vorig[p][0])).match(sleutel(p)) : null;
      if (!r) {
        // de pagina heeft bijna alles net opgehaald: neem dat, als het de goede versie is
        const vers = await fetch(BASIS + p, { cache: 'force-cache' }).catch(() => null);
        r =
          vers?.ok && (await getal(vers.clone())).startsWith(h) ? vers : await fetch(BASIS + p, { cache: 'no-cache' });
        if (!r.ok) throw new Error(p + ' ' + r.status);
        // komt er net een nieuwe versie online, dan hoort dit bestand daar al bij: later opnieuw proberen
        if (p.endsWith('.js') && !(await getal(r.clone())).startsWith(h))
          throw new Error(p + ' is van een andere versie');
      }
      // een host die index.html doorstuurt geeft een antwoord dat voor een pagina niet mag: maak er een gewoon antwoord van
      if (r.redirected) r = new Response(await r.blob(), { headers: r.headers });
      await nieuw.put(sleutel(p), r);
    }
  };
  await Promise.all(Array.from({ length: 6 }, werk));
  await nieuw.put(sleutel('~lijst'), new Response(JSON.stringify({ ...LIJST, ...TALEN })));
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(BASIS)) return;
  if (e.request.mode === 'navigate') {
    const p = u.pathname.slice(new URL(BASIS).pathname.length);
    if (p === '' || p === 'index.html') e.respondWith(pagina(e.request));
    return;
  }
  u.search = u.hash = '';
  const p = decodeURIComponent(u.href.slice(BASIS.length));
  if (Object.hasOwn(TALEN, p)) return e.respondWith(taal(p, e.request));
  if (!Object.hasOwn(LIJST, p)) return;
  // 'no-store' betekent: kijk of er iets nieuws is. Dan eerst het net
  e.respondWith(
    e.request.cache === 'no-store' ? fetch(e.request).catch(() => uitKast(p, e.request)) : uitKast(p, e.request)
  );
});
const uitKast = async (p, vraag) => (await (await caches.open(KAST)).match(sleutel(p))) || fetch(vraag);

/** een catalogus: uit de kast, en anders van het net en meteen bewaren (als hij bij deze versie hoort) */
async function taal(p, vraag) {
  const kast = await caches.open(KAST),
    er = await kast.match(sleutel(p));
  if (er) return er;
  const r = await fetch(vraag);
  if (r.ok && !r.redirected && (await getal(r.clone())).startsWith(TALEN[p])) await kast.put(sleutel(p), r.clone());
  return r;
}

/** staat er een nieuwe versie klaar en is dit het enige venster, neem die dan nu: pagina en code horen bij dezelfde versie */
async function pagina(vraag) {
  if (registration.waiting && (await clients.matchAll()).length < 2) {
    registration.waiting.postMessage('neem over');
    return new Response('', { headers: { Refresh: '0' } });
  }
  return uitKast('index.html', vraag);
}
