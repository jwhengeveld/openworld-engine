// Offline IndexedDB-cache voor Openworld Engine:
// Gescheiden namespaces voor 'engine:*' en 'city:<id>@<versie>:*', zodat de engine en stadspakketten
// volledig los van elkaar geüpdatet en geleegd kunnen worden (geïnspireerd op Dexie.js).
import { uitBron, haalUitBron, zorgVoorBronnen, lijsten } from './bron/bronnen.js';
import { t } from '../taal/index.js';

const DB_NAME = 'nieuwegein-cache'; // de naam blijft zoals hij was: hier staan de race-ghosts van spelers in
const DB_VER = 3;
let engineVer = '2.6.3';
let dbP = null;

/** draait het spel als app (Android of desktop)? Dan staan de bestanden al op het toestel */
export const IN_APP = !!(globalThis.NG_DESKTOP || globalThis.Capacitor?.isNativePlatform?.());
/** een bestand dat bij de app zelf zit (geen adres van elders): niet nog eens in de opslag zetten */
const ingebouwd = key => IN_APP && !/^https?:/.test(key);

/** stelt de versie in waaronder de enginebestanden in de cache staan */
export const setEngineCacheVersion = v => {
  if (v) engineVer = String(v);
};

function openDb() {
  if (dbP) return dbP;
  dbP = new Promise(res => {
    try {
      if (typeof indexedDB === 'undefined') return res(null);
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = e => {
        const db = req.result;
        if (e.oldVersion && e.oldVersion < 3 && db.objectStoreNames.contains('bin'))
          req.transaction.objectStore('bin').clear(); // oude tegels hadden nog geen stad en versie in hun naam
        if (!db.objectStoreNames.contains('bin')) db.createObjectStore('bin', { keyPath: 'k' });
        if (!db.objectStoreNames.contains('ghosts')) db.createObjectStore('ghosts', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('citypacks')) db.createObjectStore('citypacks', { keyPath: 'k' });
        if (!db.objectStoreNames.contains('citymeta')) db.createObjectStore('citymeta', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('modepacks')) db.createObjectStore('modepacks', { keyPath: 'id' });
      };
      req.onsuccess = () => {
        req.result.onversionchange = () => {
          req.result.close();
          dbP = null;
        };
        res(req.result);
      };
      req.onerror = () => res(null);
      req.onblocked = () => res(null);
    } catch {
      res(null);
    }
  });
  return dbP;
}

function activeCityNs() {
  const s = globalThis.STAD;
  if (!s?.id) return 'engine';
  return `city:${s.id}@${s.versie || '1.0.0'}`;
}

function cacheKey(key) {
  if (/^(engine|city):/.test(key)) return key;
  if (key.startsWith('steden/')) return `${activeCityNs()}:${key}`;
  return `engine@${engineVer}:${key}`;
}

/** een pack van ?stadUrl mag de opslag van een ingebouwde stad niet lezen of overschrijven; alleen de gedeelde bestanden van het spel gaan erin */
const overslaan = key => globalThis.STAD?._viaUrl && !key.startsWith('data/');

/** een adres van elders mag alleen via een link als het dat van de pagina zelf is, of je eigen computer (ontwikkelen) */
export const eigenAdres = u => {
  try {
    const a = new URL(u, location.href);
    return a.origin === location.origin || ['localhost', '127.0.0.1'].includes(a.hostname);
  } catch {
    return false;
  }
};

/** een schoolfilter of inlogpagina van wifi geeft 'gelukt' met een webpagina in plaats van het bestand */
export const geenPagina = b => {
  let i = b[0] === 239 ? 3 : 0;
  while (i < 64 && (b[i] === 32 || b[i] === 9 || b[i] === 10 || b[i] === 13)) i++;
  return !(b[i] === 60 && /[!?a-z]/i.test(String.fromCharCode(b[i + 1])));
};

/** ophalen van het net. Blijft het `stil` ms stil (geen antwoord of geen volgende brok), dan opgeven: een kaal fetch kan eeuwig blijven hangen */
export async function haalNet(url, opties = {}, tel, stil = 20000) {
  if (uitBron(url) || url.endsWith('?bron')) {
    await zorgVoorBronnen(url, bronOpslag);
    const b = await haalUitBron(url, tel);
    if (b) return b;
  }
  const af = new AbortController();
  let klok;
  const wek = () => {
    clearTimeout(klok);
    klok = setTimeout(() => af.abort(new Error(`${url} ${t('kijk.traag')}`)), stil);
  };
  try {
    wek();
    const r = await fetch(url, { ...opties, signal: af.signal });
    if (!r.ok) throw new Error(url + ' ' + r.status);
    if (/text\/html/i.test(r.headers.get('content-type') || '')) throw new Error(`${url} ${t('kijk.webpagina')}`);
    const rd = r.body.getReader(),
      delen = [];
    let n = 0;
    for (;;) {
      wek();
      const { done, value } = await rd.read();
      if (done) break;
      delen.push(value);
      n += value.length;
      tel?.(value.length);
    }
    const uit = new Uint8Array(n);
    let q = 0;
    for (const d of delen) {
      uit.set(d, q);
      q += d.length;
    }
    return uit;
  } finally {
    clearTimeout(klok);
    af.abort(); // na een fout halverwege loopt de rest anders nog door
  }
}

/** bewaarde bestanden uit een bron (bron/bronnen.js), elk met zijn controlegetal: na een nieuwe versie blijft staan wat hetzelfde is */
export const bronOpslag = {
  async lees(pad, hash) {
    const db = await openDb();
    if (!db) return null;
    return new Promise(res => {
      try {
        const req = db
          .transaction('bin', 'readonly')
          .objectStore('bin')
          .get('bron:' + pad);
        req.onsuccess = () => res(req.result?.h === hash && req.result.v ? new Uint8Array(req.result.v) : null);
        req.onerror = () => res(null);
      } catch {
        res(null);
      }
    });
  },
  zet(pad, hash, b) {
    const v = b.slice().buffer;
    openDb().then(db => {
      try {
        const tx = db?.transaction('bin', 'readwrite');
        tx?.objectStore('bin').put({ k: 'bron:' + pad, ns: 'bron', h: hash, v, t: Date.now() });
      } catch {
        /* vol of gesloten: dan komt het de volgende keer weer van het net */
      }
    });
  },
};

/** haalt een bestand uit de offline cache, of null als het er niet is */
export async function cacheGet(key) {
  if (overslaan(key) || ingebouwd(key) || uitBron(key)) return null;
  const db = await openDb();
  if (!db) return null;
  const k = cacheKey(key);
  return new Promise(res => {
    try {
      const tx = db.transaction('bin', 'readonly');
      const req = tx.objectStore('bin').get(k);
      req.onsuccess = () => {
        const rec = req.result;
        if (!rec || !rec.v) return res(null);
        res(new Uint8Array(rec.v));
      };
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
}

/** een bewaard bestand dat niet meer uit te pakken is weggooien, zodat het opnieuw wordt opgehaald */
export async function cacheDel(key) {
  if (overslaan(key)) return;
  const db = await openDb();
  if (!db) return;
  await new Promise(res => {
    try {
      const tx = db.transaction('bin', 'readwrite');
      tx.objectStore('bin').delete(cacheKey(key));
      tx.oncomplete = tx.onerror = tx.onabort = () => res();
    } catch {
      res();
    }
  });
}

/** bewaart een kopie van een bestand in de offline cache */
export function cachePut(key, data) {
  if (overslaan(key) || ingebouwd(key) || uitBron(key)) return;
  // meteen kopiëren: daarna mag wie het ophaalde er zelf in werken
  const buf = data instanceof Uint8Array ? data.slice().buffer : data instanceof ArrayBuffer ? data.slice(0) : null;
  if (!buf) return;
  const k = cacheKey(key);
  const ns = k.startsWith('city:') ? k.split(':').slice(0, 2).join(':') : `engine@${engineVer}`;
  openDb().then(db => {
    if (!db) return;
    try {
      const tx = db.transaction('bin', 'readwrite');
      tx.objectStore('bin').put({ k, ns, v: buf, t: Date.now() });
      tx.onerror = () => {};
    } catch {
      /* negeer QuotaExceededError of gesloten database */
    }
  });
}

async function clearByPrefix(storeName, prefix, behalve = null, blijft = null) {
  const db = await openDb();
  if (!db) return 0;
  return new Promise(res => {
    try {
      let n = 0;
      const tx = db.transaction(storeName, 'readwrite');
      const st = tx.objectStore(storeName);
      // alle namen in één keer: een voor een langslopen kost per naam een beeld zolang het spel draait
      st.getAllKeys(IDBKeyRange.bound(prefix, prefix + '\uffff')).onsuccess = e => {
        for (const k of e.target.result) {
          if ((behalve && k.startsWith(behalve)) || blijft?.(k)) continue;
          st.delete(k);
          n++;
        }
      };
      tx.oncomplete = () => res(n);
      tx.onerror = () => res(0);
    } catch {
      res(0);
    }
  });
}

/** Verwijder alleen gecachete tegels van één stad (engine-cache blijft intact). */
export const cacheClearCity = id => clearByPrefix('bin', `city:${id}@`);

/** Bestanden van een vorige versie opruimen, anders groeit de opslag bij elke update. */
export const cacheOpruimen = async () => {
  const ns = activeCityNs();
  if (IN_APP && !globalThis.STAD?._viaUrl) {
    await clearByPrefix('bin', 'engine@');
    if (ns !== 'engine') await clearByPrefix('bin', ns + ':');
  }
  /* wat een oudere app bewaarde is nu overbodig */ if (ns !== 'engine' && !globalThis.STAD?._viaUrl)
    await clearByPrefix('bin', ns.split('@')[0] + '@', ns + ':');
  await clearByPrefix('bin', 'engine@', `engine@${engineVer}:`);
  // uit de bronnen: weg wat in geen lijst meer staat. Van een stad waarvan de lijst nu niet geladen is blijft alles staan
  const L = await lijsten();
  if (!L.length && document.querySelector('meta[name=bronnen]')) return; // bronnen.json kwam niet binnen: niets weggooien
  const thuis = k => {
    const pad = k.slice(5);
    if (L.some(d => d.lijst === pad)) return true;
    const d = L.filter(q => pad.startsWith(q.pad)).sort((a, b) => b.pad.length - a.pad.length)[0];
    return !!d && !/^bron\//.test(pad) && (!d.regels || Object.hasOwn(d.regels, pad.slice(d.pad.length)));
  };
  await clearByPrefix('bin', 'bron:', null, thuis);
};

/** wat er aan opgehaalde bestanden op dit apparaat staat: { aantal, bytes } (bytes is een schatting van de browser, of null) */
export async function opslagStand() {
  const db = await openDb(),
    n = naam =>
      new Promise(res => {
        try {
          const req = db.transaction(naam, 'readonly').objectStore(naam).count();
          req.onsuccess = () => res(req.result);
          req.onerror = () => res(0);
        } catch {
          res(0);
        }
      });
  const aantal = db ? (await n('bin')) + (await n('citypacks')) : 0;
  const s = await globalThis.navigator?.storage?.estimate?.().catch(() => null);
  return { aantal, bytes: s?.usage ?? null };
}

/** gooit de opgehaalde bestanden weg; voortgang, schimmen en toegevoegde steden blijven staan */
export async function wisOpgehaald() {
  await clearByPrefix('bin', '');
  for (const k of (await globalThis.caches?.keys?.().catch(() => [])) || [])
    if (k.startsWith('starter-')) await caches.delete(k);
}

/** Verwijder alleen gecachete engine-bestanden (stadstegels blijven intact). */
export const cacheClearEngine = () => clearByPrefix('bin', 'engine');

// ---- Los geïnstalleerde/geüpdatete stadspakketten (Browser & Android)
const packKey = (id, path) => `${id}:${path.replace(/^\/+/, '')}`;

/** bewaart een bestand van een stadspakket offline, geeft true als dat lukt */
export async function cityPackPut(id, path, data) {
  const db = await openDb();
  if (!db) return false;
  const buf = data instanceof Uint8Array ? data.slice().buffer : data instanceof ArrayBuffer ? data.slice(0) : null;
  if (!buf) return false;
  return new Promise(res => {
    try {
      const tx = db.transaction('citypacks', 'readwrite');
      tx.objectStore('citypacks').put({
        k: packKey(id, path),
        id,
        path: path.replace(/^\/+/, ''),
        v: buf,
        t: Date.now(),
      });
      tx.oncomplete = () => res(true);
      tx.onerror = tx.onabort = () => res(false); // volle opslag geeft alleen abort
    } catch {
      res(false);
    }
  });
}

/** het klaargezette pakket `van` in één keer op de plaats van `id` zetten: lukt dat niet, dan blijft het oude staan */
export async function cityPackWissel(van, id) {
  const db = await openDb();
  if (!db) return false;
  return new Promise(res => {
    try {
      const tx = db.transaction('citypacks', 'readwrite'),
        st = tx.objectStore('citypacks');
      tx.oncomplete = () => res(true);
      tx.onerror = tx.onabort = () => res(false);
      st.delete(IDBKeyRange.bound(`${id}:`, `${id}:\uffff`));
      const cur = st.openCursor(IDBKeyRange.bound(`${van}:`, `${van}:\uffff`));
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c) return;
        st.put({ ...c.value, k: packKey(id, c.value.path), id });
        c.delete();
        c.continue();
      };
    } catch {
      res(false);
    }
  });
}

/** haalt een bestand uit een opgeslagen stadspakket, of null */
export async function cityPackGet(id, path) {
  const db = await openDb();
  if (!db) return null;
  return new Promise(res => {
    try {
      const tx = db.transaction('citypacks', 'readonly');
      const req = tx.objectStore('citypacks').get(packKey(id, path));
      req.onsuccess = () => res(req.result?.v ? new Uint8Array(req.result.v) : null);
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
}

/** gooit losse bestanden van een stadspakket weg */
export async function cityPackDel(id, paden) {
  const db = await openDb();
  if (!db) return;
  await new Promise(res => {
    try {
      const tx = db.transaction('citypacks', 'readwrite');
      for (const p of paden) tx.objectStore('citypacks').delete(packKey(id, p));
      tx.oncomplete = tx.onerror = tx.onabort = () => res();
    } catch {
      res();
    }
  });
}

/** bewaart de beschrijving van een stadspakket */
export async function cityPackMetaPut(id, meta) {
  const db = await openDb();
  if (!db) return false;
  return new Promise(res => {
    try {
      const tx = db.transaction('citymeta', 'readwrite');
      tx.objectStore('citymeta').put({ ...meta, id, t: Date.now() });
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
}

/** wat na de volgende start pas meedoet staat onder <id>~straks */
export const STRAKS = '~straks';
/** geeft de lijst met opgeslagen stadspakketten; `straks`: juist die van de volgende start */
export async function cityPackList(straks = false) {
  const db = await openDb();
  if (!db) return [];
  return new Promise(res => {
    try {
      const tx = db.transaction('citymeta', 'readonly');
      const req = tx.objectStore('citymeta').getAll();
      req.onsuccess = () => res((req.result || []).filter(m => String(m?.id).endsWith(STRAKS) === straks));
      req.onerror = () => res([]);
    } catch {
      res([]);
    }
  });
}

/** verwijdert een stadspakket met al zijn bestanden en cache */
export async function cityPackDelete(id) {
  const db = await openDb();
  if (!db) return false;
  // eerst uit de lijst: wordt het opruimen onderbroken, dan blijft er geen half pakket over
  const goed = await new Promise(res => {
    try {
      const tx = db.transaction('citymeta', 'readwrite');
      tx.objectStore('citymeta').delete(id);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
  await clearByPrefix('citypacks', `${id}:`);
  await cacheClearCity(id);
  return goed;
}

// ---- Race ghosts
/** circuits heten in elke stad ongeveer hetzelfde ('centrum'): alleen Nieuwegein houdt de kale naam, daar staan al schimmen onder */
const ghostSleutel = id => {
  const s = globalThis.STAD?.id;
  return !s || s === 'nieuwegein' ? id : `${s}:${id}`;
};
/** haalt de opgeslagen spookrit met deze id op, of null */
export async function ghostGet(id) {
  const db = await openDb();
  if (!db) return null;
  return new Promise(res => {
    try {
      const tx = db.transaction('ghosts', 'readonly');
      const req = tx.objectStore('ghosts').get(ghostSleutel(id));
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
}

/** bewaart een spookrit met tijd en meetpunten */
export function ghostPut(id, data) {
  return openDb().then(db => {
    if (!db) return false;
    return new Promise(res => {
      try {
        const tx = db.transaction('ghosts', 'readwrite');
        tx.objectStore('ghosts').put({
          id: ghostSleutel(id),
          time: data.time,
          samples: data.samples,
          t: data.t || Date.now(),
        });
        tx.oncomplete = () => res(true);
        tx.onerror = () => res(false);
      } catch {
        res(false);
      }
    });
  });
}

// ---- Los geïnstalleerde spelmodus-pakketten (Browser & Android)
/** bewaart de gegevens van een geïnstalleerd spelmoduspakket */
export async function modePackPut(meta) {
  const db = await openDb();
  if (!db || !meta?.id) return false;
  return new Promise(res => {
    try {
      const tx = db.transaction('modepacks', 'readwrite');
      tx.objectStore('modepacks').put({ ...meta, t: Date.now() });
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
}

/** geeft de lijst met geïnstalleerde spelmoduspakketten */
export async function modePackList() {
  const db = await openDb();
  if (!db) return [];
  return new Promise(res => {
    try {
      const tx = db.transaction('modepacks', 'readonly');
      const req = tx.objectStore('modepacks').getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => res([]);
    } catch {
      res([]);
    }
  });
}

/** verwijdert een geïnstalleerd spelmoduspakket */
export async function modePackDelete(id) {
  const db = await openDb();
  if (!db) return false;
  return new Promise(res => {
    try {
      const tx = db.transaction('modepacks', 'readwrite');
      tx.objectStore('modepacks').delete(id);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
}

/** wist de bestandscache en de spookritten */
export async function cacheClear() {
  const db = await openDb();
  if (!db) return false;
  return new Promise(res => {
    try {
      const tx = db.transaction(['bin', 'ghosts'], 'readwrite');
      tx.objectStore('bin').clear();
      tx.objectStore('ghosts').clear();
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
}
