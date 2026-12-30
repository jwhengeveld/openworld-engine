// Pakketten van de SD-kaart, voor het spel op de Switch (tools/switch/webversie.mjs zet dit bestand ernaast en voert het als eerste in). Het startscherm
// (switch/source/web.c) haalt de pakketten op, kijkt ze na en zet ze in steden/<id>/; start.json noemt welke er aan staan. Het spel vindt ze langs
// dezelfde weg als in de app voor Mac en Windows (NG_DESKTOP). Erbij zetten, weghalen en bijwerken gebeurt niet hier maar in het startscherm.
const S = globalThis.NG_START,
  EN = !/^nl/i.test(navigator.language || 'nl'),
  hier = p => fetch(globalThis.NG_HIER + p, { cache: 'no-store' }),
  weiger = () =>
    Promise.reject(new Error(EN ? 'You add packs in the start screen' : 'Pakketten zet je erbij in het startscherm'));

async function lees(id) {
  const [{ kijkLijst, metaVan, schoneStad }, { laadEngineInfo }] = await Promise.all([
      import('./engine/kern/bron/nakijken.js'),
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
  const s = schoneStad(await hier(`steden/${id}/stad.json`).then(r => r.json()), id);
  if (s.fouten.length) throw new Error(s.fouten[0]);
  return { meta, stad: { ...s.stad, versie: meta.versie, _extern: true } };
}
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
