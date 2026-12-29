// Het serverdeel van het bouwscherm. Luistert alleen op deze computer, geeft niets zonder het geheim en voert alleen vaste bouwstappen uit met nagekeken keuzes.
import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { leesBron, Magazijn } from './bronnen.mjs';
import { DOELEN, gereedschap, kijkVooraf, NAMEN } from './doelen.mjs';
import { maakPlan, spellen, steden, WORTEL } from './kiezen.mjs';
import { bouw, engineVersie, maakKeuze, STAPPEN, TIJDELIJK, UITVOER } from './samenstellen.mjs';

/** de enige bestanden die het scherm mag ophalen; er wordt nooit een pad uit een vraag gemaakt */
const VAST = {
  '/': [join(import.meta.dirname, 'scherm/index.html'), 'text/html; charset=utf-8'],
  '/scherm.css': [join(import.meta.dirname, 'scherm/scherm.css'), 'text/css; charset=utf-8'],
  '/scherm.js': [join(import.meta.dirname, 'scherm/scherm.js'), 'text/javascript; charset=utf-8'],
  '/letter.woff2': [join(WORTEL, 'game/vendor/overpass.woff2'), 'font/woff2'],
};
const KOPPEN = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cache-Control': 'no-store',
};
const gelijk = (a, b) => {
  const x = Buffer.from(String(a || '')),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** laat het besturingssysteem een map kiezen: het pad komt uit dat venster en nooit uit de bladzijde */
async function kiesMapVenster() {
  if (process.platform !== 'darwin')
    throw new Error(
      'Een map kiezen kan hier alleen op een Mac. Gebruik: node tools/bouwer/bouw.mjs --stad-erbij <map>'
    );
  return new Promise((goed, slecht) => {
    const p = spawn(
      'osascript',
      ['-e', 'POSIX path of (choose folder with prompt "Kies de map van de stad (met pack.json erin)")'],
      { stdio: ['ignore', 'pipe', 'ignore'] }
    );
    let t = '';
    p.stdout.on('data', d => (t += d));
    p.on('error', slecht);
    p.on('close', c => goed(c ? null : t.trim().replace(/(.)\/$/, '$1')));
  });
}
const openMap = map =>
  spawn(process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open', [map], {
    stdio: 'ignore',
    detached: true,
  }).unref();

/** start het serverdeel. Geeft { adres, stop, klaar }; `klaar` is af zodra hij gestopt is */
export async function maakServer({
  tijdelijk = TIJDELIJK,
  uit = UITVOER,
  wortel = WORTEL,
  kiesMap = kiesMapVenster,
  toonMap = openMap,
  wacht = 8000,
  eersteWacht = 180e3,
  bouwer = bouw,
  extraGereedschap = gereedschap,
} = {}) {
  const geheim = randomBytes(24).toString('base64url'),
    magazijn = new Magazijn(tijdelijk, wortel),
    luisteraars = new Set();
  let sleutel = null, // krijgt het scherm één keer, in ruil voor het geheim uit het adres
    hier = '',
    bezig = null, // { soort, af } van wat er loopt: een bouw of een stad die binnenkomt
    laatste = null,
    bekeken = null,
    stopT = 0,
    inventaris = null;

  const zeg = m => {
    const t = JSON.stringify(m) + '\n';
    for (const l of luisteraars) l.write(t);
  };
  const doelen = () =>
    DOELEN.map(id => {
      const mis = extraGereedschap(id, wortel).filter(g => !g.ok && g.naam !== 'Werkschijf');
      return {
        id,
        naam: NAMEN[id],
        kan: !mis.length,
        mis: mis.map(({ naam, tekst, hulp }) => ({ naam, tekst, hulp })),
      };
    });
  const stadKort = s => ({
    id: s.id,
    naam: s.naam,
    versie: s.versie,
    grootte: s.grootte,
    proef: s.proef,
    fout: s.fout,
    buiten: s.bron ? { adres: s.bron.adres, maker: s.bron.maker, licentie: s.bron.licentie } : null,
  });
  const gegevens = () => {
    inventaris ||= { engine: engineVersie(wortel), spellen: spellen(wortel), steden: steden(wortel) };
    return {
      engine: inventaris.engine,
      spellen: inventaris.spellen.map(({ id, naam, altijd, geheim, volwassen, voorbeeld, compleet, reden }) => ({
        id,
        naam,
        altijd,
        geheim,
        volwassen,
        voorbeeld,
        compleet,
        reden,
      })),
      steden: [...inventaris.steden, ...magazijn.lijst()].map(stadKort),
      doelen: doelen(),
      stappen: STAPPEN,
      klein: false,
      bezig: bezig?.soort || null,
    };
  };
  /** haalt uit een vraag alleen de bekende velden; maakKeuze legt ze daarna langs de vaste lijsten */
  const keuzeUit = b =>
    maakKeuze(
      { doel: b.doel, spellen: b.spellen, steden: b.steden, standaard: b.standaard, naam: b.naam },
      { magazijn, wortel }
    );
  const alleenAls = vrij => {
    if (vrij === !!bezig)
      throw new Error(vrij ? 'Er is al iets bezig. Wacht tot dat klaar is, of breek het af.' : 'Er is niets bezig.');
  };
  const doe = async (soort, f) => {
    alleenAls(true);
    const af = new AbortController();
    bezig = { soort, af };
    try {
      return await f(af.signal);
    } finally {
      bezig = null;
    }
  };

  const VRAGEN = {
    gegevens,
    controle: async b => {
      const keuze = keuzeUit(b),
        plan = maakPlan({ spellen: keuze.spellen, steden: keuze.steden, wortel });
      return { ...(await kijkVooraf(keuze, plan, { tijdelijk, uit, wortel })), aantal: plan.bestanden.length };
    },
    bouw: b => {
      const keuze = keuzeUit(b);
      alleenAls(true);
      zeg({ soort: 'begin', doel: keuze.doel });
      doe('bouw', signaal => bouwer(keuze, { uit, tijdelijk, wortel, signaal, droog: b.droog === true, meld: zeg }))
        .then(r => {
          laatste = r.droog ? null : r.map;
          zeg({
            soort: 'klaar',
            droog: !!r.droog,
            map: r.droog ? r.kopie : r.map,
            resultaten: (r.resultaten || []).map(({ naam, grootte, sha256 }) => ({ naam, grootte, sha256 })),
          });
        })
        .catch(e => zeg({ soort: 'mislukt', tekst: e.message, afgebroken: e.message === 'afgebroken' }));
      return { ok: true };
    },
    afbreken: () => {
      alleenAls(false);
      bezig.af.abort(new Error('afgebroken'));
      return { ok: true };
    },
    'stad-bekijken': b =>
      doe('stad', async signaal => {
        let bron;
        if (b.map === true) {
          const p = await kiesMap();
          if (!p) return { geannuleerd: true };
          bron = { soort: 'map', tekst: p, adressen: [p] };
        } else bron = leesBron(b.bron);
        if (bron.fout) throw new Error(bron.fout);
        if (bekeken) await magazijn.gooiWeg(bekeken);
        bekeken = null;
        const r = await magazijn.bekijk(bron, {
          engine: engineVersie(wortel),
          signaal,
          meld: tekst => zeg({ soort: 'stad', tekst }),
        });
        if (!r.fouten.length) bekeken = r;
        return {
          kenmerk: r.kenmerk,
          stad: r.stad,
          bron: r.bron,
          aantal: r.aantal,
          totaal: r.totaal,
          code: r.code?.length || 0,
          fouten: r.fouten.slice(0, 12),
          let: r.let,
        };
      }),
    'stad-toevoegen': b =>
      doe('stad', async () => {
        if (!bekeken || b.kenmerk !== bekeken.kenmerk) throw new Error('Bekijk de stad eerst.');
        const id = await magazijn.voegToe(bekeken);
        bekeken = null;
        return { id };
      }),
    'stad-niet': async () => {
      if (bekeken && !bezig) {
        await magazijn.gooiWeg(bekeken);
        bekeken = null;
      }
      return { ok: true };
    },
    'stad-weg': b =>
      doe('stad', async () => {
        if (!magazijn.lijst().some(s => s.id === b.id)) throw new Error('Alleen een stad van buiten kun je weghalen.');
        await magazijn.haalWeg(b.id);
        return { ok: true };
      }),
    'map-openen': () => {
      if (!laatste) throw new Error('Er is nog geen release.');
      toonMap(laatste);
      return { ok: true };
    },
    stoppen: () => {
      setTimeout(stop, 50);
      return { ok: true };
    },
  };

  const antwoord = (a, code, j) => {
    a.writeHead(code, { ...KOPPEN, 'Content-Type': 'application/json; charset=utf-8' });
    a.end(JSON.stringify(j));
  };
  const lijf = async v => {
    const delen = [];
    let n = 0;
    for await (const d of v) {
      if ((n += d.length) > 16384) throw new Error('te veel gegevens');
      delen.push(d);
    }
    const j = JSON.parse(Buffer.concat(delen).toString('utf8') || '{}');
    if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('geen geldige vraag');
    return j;
  };

  const server = createServer(async (v, a) => {
    try {
      // een andere naam in Host betekent dat een vreemde bladzijde via een eigen domein bij ons probeert te komen
      if (v.headers.host !== hier) return antwoord(a, 403, { fout: 'verkeerd adres' });
      const herkomst = v.headers.origin,
        plek = v.headers['sec-fetch-site'];
      if ((herkomst && herkomst !== `http://${hier}`) || (plek && plek !== 'same-origin' && plek !== 'none'))
        return antwoord(a, 403, { fout: 'verkeerde herkomst' });
      const pad = v.url;
      if (v.method === 'GET') {
        const f = VAST[pad];
        if (!f) return antwoord(a, 404, { fout: 'niet gevonden' });
        a.writeHead(200, { ...KOPPEN, 'Content-Type': f[1] });
        return a.end(await readFile(f[0]));
      }
      if (v.method !== 'POST' || !pad.startsWith('/api/')) return antwoord(a, 405, { fout: 'dat kan niet' });
      if (!herkomst) return antwoord(a, 403, { fout: 'verkeerde herkomst' });
      if (!/^application\/json\b/.test(v.headers['content-type'] || ''))
        return antwoord(a, 415, { fout: 'verkeerde soort' });
      const naam = pad.slice(5);
      if (naam === 'openen') {
        const b = await lijf(v);
        if (sleutel || !gelijk(b.geheim, geheim))
          return antwoord(a, 403, { fout: 'Dit adres is al gebruikt. Start het bouwprogramma opnieuw.' });
        sleutel = randomBytes(24).toString('base64url');
        return antwoord(a, 200, { sleutel });
      }
      if (!sleutel || !gelijk(v.headers['x-sleutel'], sleutel)) return antwoord(a, 403, { fout: 'geen toegang' });
      if (naam === 'stroom') return stroom(v, a);
      const f = Object.hasOwn(VRAGEN, naam) && VRAGEN[naam];
      if (!f) return antwoord(a, 404, { fout: 'niet gevonden' });
      const b = await lijf(v);
      try {
        antwoord(a, 200, await f(b));
      } catch (e) {
        antwoord(a, 409, { fout: e.message });
      }
    } catch (e) {
      if (!a.headersSent) antwoord(a, 400, { fout: e.message });
      else a.end();
    }
  });
  /** de open lijn naar het scherm: hierover loopt de voortgang, en valt hij weg, dan is het venster dicht */
  function stroom(v, a) {
    a.writeHead(200, { ...KOPPEN, 'Content-Type': 'application/x-ndjson; charset=utf-8' });
    a.write('{"soort":"open"}\n');
    luisteraars.add(a);
    clearTimeout(stopT);
    a.on('close', () => {
      luisteraars.delete(a);
      if (!luisteraars.size) stopT = setTimeout(stop, wacht); // even wachten: bij opnieuw laden komt het scherm meteen terug
    });
  }

  let af;
  const klaar = new Promise(r => (af = r));
  let gestopt = false;
  async function stop() {
    if (gestopt) return klaar;
    gestopt = true;
    clearTimeout(stopT);
    bezig?.af.abort(new Error('afgebroken'));
    for (let i = 0; bezig && i < 200; i++) await new Promise(r => setTimeout(r, 100));
    if (bekeken) await magazijn.gooiWeg(bekeken).catch(() => {});
    server.close();
    server.closeAllConnections();
    af();
    return klaar;
  }
  await new Promise((goed, slecht) => server.once('error', slecht).listen(0, '127.0.0.1', goed));
  hier = `127.0.0.1:${server.address().port}`;
  stopT = setTimeout(stop, eersteWacht); // komt er nooit een venster, dan blijft hij niet eeuwig staan
  return { adres: `http://${hier}/#${geheim}`, stop, klaar };
}
