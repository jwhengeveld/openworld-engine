// De beste foto van elke plek blijft in de browser staan (IndexedDB). Lukt dat niet, dan speelt het spel gewoon door.
import { eigenSleutel } from '../../engine/kern/stad.js';
const ALBUM = eigenSleutel('ng-fotoalbum', 'fotoalbum');
const open = () =>
  new Promise((goed, fout) => {
    const r = indexedDB.open(ALBUM, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fotos');
    r.onsuccess = () => goed(r.result);
    r.onerror = () => fout(r.error);
  });
const doe = async (soort, f) => {
  try {
    const db = await open();
    return await new Promise((goed, fout) => {
      const t = db.transaction('fotos', soort),
        uit = f(t.objectStore('fotos'));
      t.oncomplete = () => {
        db.close();
        goed(uit);
      };
      t.onerror = t.onabort = () => {
        db.close();
        fout(t.error);
      };
    });
  } catch {
    return null;
  }
};
export const bewaarFoto = (id, f) => doe('readwrite', s => s.put(f, id));
export const wisBewaard = () => doe('readwrite', s => s.clear());
/** [[id, { blob, st, licht }]] */
export const leesFotos = async () => {
  const L = [];
  await doe('readonly', s => {
    s.openCursor().onsuccess = e => {
      const c = e.target.result;
      if (c) {
        L.push([c.key, c.value]);
        c.continue();
      }
    };
  });
  return L;
};
