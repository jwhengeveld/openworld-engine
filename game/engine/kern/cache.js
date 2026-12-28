// Offline IndexedDB-cache voor Open City Engine:
// Gescheiden namespaces voor 'engine:*' en 'city:<id>@<versie>:*', zodat de engine en stadspakketten
// volledig los van elkaar geüpdatet en geleegd kunnen worden (geïnspireerd op Dexie.js).
const DB_NAME = 'nieuwegein-cache'; // de naam blijft zoals hij was: hier staan de race-ghosts van spelers in
const DB_VER = 3;
let engineVer = '2.0.0';
let dbP = null;

export const setEngineCacheVersion = v => { if (v) engineVer = String(v); };

function openDb() {
  if (dbP) return dbP;
  dbP = new Promise(res => {
    try {
      if (typeof indexedDB === 'undefined') return res(null);
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = e => {
        const db = req.result;
        if (e.oldVersion && e.oldVersion < 3 && db.objectStoreNames.contains('bin')) req.transaction.objectStore('bin').clear(); // oude tegels hadden nog geen stad en versie in hun naam
        if (!db.objectStoreNames.contains('bin')) db.createObjectStore('bin', { keyPath: 'k' });
        if (!db.objectStoreNames.contains('ghosts')) db.createObjectStore('ghosts', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('citypacks')) db.createObjectStore('citypacks', { keyPath: 'k' });
        if (!db.objectStoreNames.contains('citymeta')) db.createObjectStore('citymeta', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('modepacks')) db.createObjectStore('modepacks', { keyPath: 'id' });
      };
      req.onsuccess = () => { req.result.onversionchange = () => { req.result.close(); dbP = null; }; res(req.result); };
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

export async function cacheGet(key) {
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

export function cachePut(key, data) {
  const k = cacheKey(key);
  const ns = k.startsWith('city:') ? k.split(':').slice(0, 2).join(':') : `engine@${engineVer}`;
  openDb().then(db => {
    if (!db) return;
    try {
      const buf = data instanceof Uint8Array
        ? data.slice().buffer
        : data instanceof ArrayBuffer
          ? data.slice(0)
          : null;
      if (!buf) return;
      const tx = db.transaction('bin', 'readwrite');
      tx.objectStore('bin').put({ k, ns, v: buf, t: Date.now() });
      tx.onerror = () => {};
    } catch {
      /* negeer QuotaExceededError of gesloten database */
    }
  });
}

async function clearByPrefix(storeName, prefix, behalve = null) {
  const db = await openDb();
  if (!db) return 0;
  return new Promise(res => {
    try {
      let n = 0;
      const tx = db.transaction(storeName, 'readwrite');
      const st = tx.objectStore(storeName);
      const cur = st.openKeyCursor();
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c) return;
        if (String(c.key).startsWith(prefix) && !(behalve && String(c.key).startsWith(behalve))) { st.delete(c.key); n++; }
        c.continue();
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
export const cacheOpruimen = async () => { const ns = activeCityNs(); if (ns !== 'engine') await clearByPrefix('bin', ns.split('@')[0] + '@', ns + ':'); await clearByPrefix('bin', 'engine@', `engine@${engineVer}:`); };

/** Verwijder alleen gecachete engine-bestanden (stadstegels blijven intact). */
export const cacheClearEngine = () => clearByPrefix('bin', 'engine');

// ---- Los geïnstalleerde/geüpdatete stadspakketten (Browser & Android)
const packKey = (id, path) => `${id}:${path.replace(/^\/+/, '')}`;

export async function cityPackPut(id, path, data) {
  const db = await openDb();
  if (!db) return false;
  const buf = data instanceof Uint8Array ? data.slice().buffer : data instanceof ArrayBuffer ? data.slice(0) : null;
  if (!buf) return false;
  return new Promise(res => {
    try {
      const tx = db.transaction('citypacks', 'readwrite');
      tx.objectStore('citypacks').put({ k: packKey(id, path), id, path: path.replace(/^\/+/, ''), v: buf, t: Date.now() });
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
}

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

export async function cityPackList() {
  const db = await openDb();
  if (!db) return [];
  return new Promise(res => {
    try {
      const tx = db.transaction('citymeta', 'readonly');
      const req = tx.objectStore('citymeta').getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => res([]);
    } catch {
      res([]);
    }
  });
}

export async function cityPackDelete(id) {
  const db = await openDb();
  if (!db) return false;
  await clearByPrefix('citypacks', `${id}:`);
  await cacheClearCity(id);
  return new Promise(res => {
    try {
      const tx = db.transaction('citymeta', 'readwrite');
      tx.objectStore('citymeta').delete(id);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
}

// ---- Race ghosts
export async function ghostGet(id) {
  const db = await openDb();
  if (!db) return null;
  return new Promise(res => {
    try {
      const tx = db.transaction('ghosts', 'readonly');
      const req = tx.objectStore('ghosts').get(id);
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
}

export function ghostPut(id, data) {
  return openDb().then(db => {
    if (!db) return false;
    return new Promise(res => {
      try {
        const tx = db.transaction('ghosts', 'readwrite');
        tx.objectStore('ghosts').put({ id, time: data.time, samples: data.samples, t: data.t || Date.now() });
        tx.oncomplete = () => res(true);
        tx.onerror = () => res(false);
      } catch {
        res(false);
      }
    });
  });
}

export async function ghostList() {
  const db = await openDb();
  if (!db) return [];
  return new Promise(res => {
    try {
      const tx = db.transaction('ghosts', 'readonly');
      const req = tx.objectStore('ghosts').getAll();
      req.onsuccess = () => res((req.result || []).map(r => ({ id: r.id, time: r.time, t: r.t })));
      req.onerror = () => res([]);
    } catch {
      res([]);
    }
  });
}

// ---- Los geïnstalleerde spelmodus-pakketten (Browser & Android)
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

export async function modePackGet(id) {
  const db = await openDb();
  if (!db) return null;
  return new Promise(res => {
    try {
      const tx = db.transaction('modepacks', 'readonly');
      const req = tx.objectStore('modepacks').get(id);
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
}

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
