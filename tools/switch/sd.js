// Pakketten van de SD-kaart, voor het spel op de Switch (tools/switch/webversie.mjs zet dit bestand ernaast en voert het als eerste in). Het startscherm
// (switch/source/web.c) haalt de pakketten op, kijkt ze na en zet ze in steden/<id>/; start.json noemt welke er aan staan. Het spel vindt ze langs
// dezelfde weg als in de app voor Mac en Windows (NG_DESKTOP). Erbij zetten, weghalen en bijwerken gebeurt niet hier maar in het startscherm.
import './brewsertaal.js';
import './pagina.js';
import './brewserstandboek.js';
import { voorBrewser } from './brewsercss.js';
import { zonderTabellen } from './brewsertekens.js';
import { heleGroepen } from './brewsergroepen.js';

// Eigen bestanden leest het spel zelf van de kaart. De fetch van Brewser vindt geen bestand waarvan de naam met een min begint, en zo heten alle tegels ten
// westen van het nulpunt van een stad (data/t/-1_0.bin). Zelf lezen slaat ook een paar tussenstappen over.
if (globalThis.Switch?.readFileSync) {
  const net = globalThis.fetch;
  globalThis.fetch = async function (u, o) {
    const vol = typeof u === 'string' ? u : u?.href || '',
      pad = (vol.startsWith(globalThis.NG_HIER) ? vol.slice(globalThis.NG_HIER.length) : vol).replace(/[?#].*/, '').replace(/^\.?\//, '');
    if (pad && !/^[a-z][\w+.-]*:/i.test(pad) && !pad.split('/').includes('..') && (!o?.method || o.method === 'GET')) {
      const b = Switch.readFileSync(globalThis.NG_MAP + decodeURI(pad));
      if (b) return new Response(b, { status: 200, headers: { 'content-type': pad.endsWith('.json') ? 'application/json' : 'application/octet-stream' } });
    }
    return net.call(this, u, o);
  };
}
const S = globalThis.NG_START,
  EN = !/^nl/i.test(navigator.language || 'nl'),
  hier = p => fetch(globalThis.NG_HIER + p, { cache: 'no-store' }),
  weiger = () =>
    Promise.reject(new Error(EN ? 'You add packs in the start screen' : 'Pakketten zet je erbij in het startscherm'));

async function lees(id) {
  const [{ kijkLijst, metaVan, schoneStad }, { laadStadInhoud }, { laadEngineInfo }] = await Promise.all([
      import('./engine/kern/bron/nakijken.js'),
      import('./engine/kern/bron/stadinhoud.js'),
      import('./engine/kern/updates.js'),
    ]),
    [lijst, bron, info] = await Promise.all([
      hier(`steden/${id}/pack.json`).then(r => r.json()),
      hier(`steden/${id}/bron.txt`).then(r => r.text()),
      laadEngineInfo(),
    ]),
    k = kijkLijst(lijst, { engine: info.versie, bezet: [] });
  if (k.fouten.length) throw new Error(k.fouten[0]);
  const meta = await metaVan(k, [bron.trim()]);
  Object.assign(meta, { codeBinnen: !!meta.stempel, codeUit: false, vertrouwd: null });
  if (meta.soort !== 'stad') return { meta };
  // dezelfde schoonmaak als bij het toevoegen op een computer; _extern: de code komt uit het nagekeken pakket
  const rauw = await hier(`steden/${id}/stad.json`).then(r => r.json()),
    vol = await laadStadInhoud(rauw, pad => hier(`steden/${id}/${pad}`).then(r => (r.ok ? r.json() : null))),
    s = schoneStad(vol, id);
  if (s.fouten.length) throw new Error(s.fouten[0]);
  return { meta, stad: { ...s.stad, versie: meta.versie, _extern: true } };
}
/** een verse videocontext: groepen in één keer tekenen als dat hier goed gaat; NG.groepen vertelt het de proef */
globalThis.NG_VIDEO = gl => {
  globalThis.NG_GROEPEN = heleGroepen(gl);
  console.error('[openworld] groepen in één keer: ' + (globalThis.NG_GROEPEN ? 'ja' : 'nee'));
};
/** code uit een pakket, voor hij als module geladen wordt */
globalThis.NG_SCHOON = t => zonderTabellen(t, globalThis.NG_TEKENS || {});
const klaar = new Map(),
  pak = id => klaar.get(id) || klaar.set(id, lees(id)).get(id);
let lijst;
/** alle pakketten die aan staan; een pakket dat niet klopt doet niet mee en houdt de rest niet tegen */
const alle = () =>
  (lijst ||= Promise.all(
    (S.pakketten || []).map(id =>
      pak(id).then(
        p => p.meta,
        e => void console.error(`pakket ${id}:`, e)
      )
    )
  ).then(L => L.filter(Boolean)));

globalThis.NG_DESKTOP = {
  platform: 'switch',
  version: S.versie,
  listPacks: alle,
  listCities: async () => (await alle()).filter(m => m.soort === 'stad'),
  /** stad.json van een stad op de kaart, nagekeken en schoon */
  stad: async id => (await pak(id)).stad,
  listModes: async () => [],
  straksKlaar: async () => [],
  zetPakkettenKlaar: async () => {},
  installCityPack: weiger,
  deleteCityPack: weiger,
  cityCode: weiger,
  installModePack: weiger,
  deleteModePack: weiger,
  quit: () => globalThis.NG_NAAR_START(),
};

// ---- css: Brewser kent geen :has. Wat zo'n regel nodig heeft staat in de klasse heeft-…, en die houden we hier bij
const heeft = new Map();
const volg = L => L.forEach(h => heeft.set(h.klas + h.basis, h));
volg(globalThis.NG_HEEFT || []);
globalThis.NG_CSS = t => {
  const r = voorBrewser(t);
  volg(r.heeft);
  return r.css;
};
function kijkHeeft() {
  const vind = (el, k) => {
    const los = /^\s*>/.test(k),
      n = el.querySelectorAll(k.replace(/^\s*>/, ''));
    return los ? [...n].some(x => x.parentNode === el) : n.length > 0;
  };
  for (const { klas, basis, binnen } of heeft.values())
    for (const el of document.querySelectorAll(basis)) {
      const aan = binnen.some(k => vind(el, k));
      if (aan !== el.classList.contains(klas)) el.classList.toggle(klas, aan);
    }
}
setInterval(kijkHeeft, 250);
