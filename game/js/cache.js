// Offline IndexedDB-cache voor tegels, databestanden en race-ghosts (geïnspireerd op Dexie.js).
const DB_NAME = 'nieuwegein-cache';
const DB_VER = 1;
const CACHE_VER = 'ng-2026-12';
let dbP = null;

function openDb() {
  if (dbP) return dbP;
  dbP = new Promise(res => {
    try {
      if (typeof indexedDB === 'undefined') return res(null);
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('bin')) db.createObjectStore('bin', { keyPath: 'k' });
        if (!db.objectStoreNames.contains('ghosts')) db.createObjectStore('ghosts', { keyPath: 'id' });
      };
      req.onsuccess = () => res(req.result);
      req.onerror = () => res(null);
      req.onblocked = () => res(null);
    } catch {
      res(null);
    }
  });
  return dbP;
}

export async function cacheGet(key) {
  const db = await openDb();
  if (!db) return null;
  return new Promise(res => {
    try {
      const tx = db.transaction('bin', 'readonly');
      const req = tx.objectStore('bin').get(key);
      req.onsuccess = () => {
        const rec = req.result;
        if (!rec || rec.ver !== CACHE_VER || !rec.v) return res(null);
        res(new Uint8Array(rec.v));
      };
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
}

export function cachePut(key, data) {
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
      tx.objectStore('bin').put({ k: key, v: buf, ver: CACHE_VER, t: Date.now() });
      tx.onerror = () => {};
    } catch {
      /* negeer QuotaExceededError of gesloten database */
    }
  });
}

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
