// Zet klaar wat de engine van een browser verwacht, zodat losse onderdelen ook in Node draaien. Eerst inladen, dan de engine.
import { registerHooks } from 'node:module';
import fs from 'node:fs';

const spel = new URL('../../../game/', import.meta.url);

// dezelfde namen als de importmap in game/index.html
const { imports } = JSON.parse(
  fs.readFileSync(new URL('index.html', spel), 'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]
);
registerHooks({
  resolve(naam, bij, verder) {
    const k = Object.keys(imports).find(q => q === naam || (q.endsWith('/') && naam.startsWith(q)));
    const r = verder(k ? new URL(imports[k] + naam.slice(k.length), spel).href : naam, bij);
    return r.url.startsWith(spel.href) ? { ...r, format: 'module' } : r;
  },
});

// een klein stadje: wat hier niet staat, vult de engine zelf in
globalThis.STAD = {
  id: 'proef',
  naam: 'Proefstad',
  rijdt: 'rechts',
  venster: { x: -1000, z: -1000, w: 2000, h: 2000 },
};

/** bestanden die de engine ophaalt: naam -> bytes; wat er niet in staat, bestaat niet */
export const bestanden = new Map();
globalThis.fetch = async url => {
  const b = bestanden.get(String(url).split('/').pop().split('?')[0]);
  return new Response(b ?? null, { status: b ? 200 : 404 });
};

const niets = () =>
  new Proxy(function () {}, {
    get: (o, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' || k === Symbol.iterator ? undefined : niets()),
    apply: niets,
    set: () => true,
  });
const zet = (naam, w) => {
  if (!(naam in globalThis) || globalThis[naam] === undefined)
    Object.defineProperty(globalThis, naam, { value: w, configurable: true, writable: true });
};
zet('window', globalThis);
zet('self', globalThis);
zet('document', niets());
zet('location', new URL('http://localhost/'));
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: () => null, setItem() {}, removeItem() {} },
  configurable: true,
});
zet('matchMedia', () => ({ matches: false, addEventListener() {} }));
zet('addEventListener', () => {});
zet('innerWidth', 800);
zet('innerHeight', 600);
