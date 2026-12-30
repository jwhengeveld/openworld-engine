// Rekenwerk voor een lange lijst met steden: het land van een stad, groepen per land, zoeken, en de link waarmee je een stad deelt.
// Alleen gegevens in en uit; het beheerscherm (spellen/scherm/beheer.js) en de voorpagina (site/engine/start.js) tekenen ermee.

/** hier werkt elke link naar een stad uit het aanbod, ook als het spel zelf in een app draait */
export const STARTER = 'https://jwhengeveld.github.io/openworld-engine/spel/';
/** vanaf zoveel steden komen er een zoekveld en koppen per land */
export const LANG = 8;

/** 'Utrecht, NL' -> { streek: 'Utrecht', land: 'NL' }; zonder landcode achteraan is land '' */
export function streekEnLand(regio = '') {
  const m = /^(?:(.*?),\s*)?([A-Z]{2})$/.exec(String(regio).trim());
  return m ? { streek: m[1] || '', land: m[2] } : { streek: String(regio).trim(), land: '' };
}
/** de naam van een land in de taal van de speler */
export function landNaam(code, taal = 'nl') {
  try {
    return new Intl.DisplayNames([taal], { type: 'region' }).of(code) || code;
  } catch {
    return code;
  }
}
/** 'Utrecht, NL' -> 'Utrecht, Nederland' */
export function regioTekst(regio, taal) {
  const { streek, land } = streekEnLand(regio);
  return [streek, land && landNaam(land, taal)].filter(Boolean).join(', ');
}

/** [{ land, naam, steden }] op naam van het land, de steden op naam; wat geen land heeft staat achteraan met naam '' */
export function perLand(steden, taal = 'nl') {
  const G = new Map(),
    op = (a, b) => a.localeCompare(b, taal);
  for (const s of steden) {
    const { land } = streekEnLand(s.regio);
    if (!G.has(land)) G.set(land, { land, naam: land && landNaam(land, taal), steden: [] });
    G.get(land).steden.push(s);
  }
  for (const g of G.values()) g.steden.sort((a, b) => op(a.naam, b.naam));
  return [...G.values()].sort((a, b) => !a.land - !b.land || op(a.naam, b.naam));
}

/** zonder hoofdletters en accenten, zodat 'zurich' ook Zürich vindt */
export const plat = t =>
  String(t || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
/** staan alle woorden van de vraag in de tekst? Een lege vraag past altijd */
export const past = (tekst, vraag) => {
  const h = plat(tekst);
  return plat(vraag)
    .split(/\s+/)
    .every(w => h.includes(w));
};

/** het adres waarop dit spel zelf te openen is, of de starter als het in een app of op de eigen computer draait */
function basis(loc) {
  const openbaar = loc?.protocol === 'https:' && !/^(localhost|127\.|\[::1\])/.test(loc.hostname || '');
  return openbaar ? loc.origin + loc.pathname.replace(/index\.html$/, '') : STARTER;
}
/**
 * De link om iets te delen, of '' als dat niet kan. `s`: { id, soort, naam, pakket } met pakket = 'eigenaar/naam' of het adres van een pakket van
 * elders. inAanbod: staat het in het goedgekeurde aanbod; ingebouwd: hoort het bij deze site; uit: deze site toont geen aanbod.
 */
export function deelLink(s, { inAanbod = false, ingebouwd = false, uit = false, loc = globalThis.location } = {}) {
  const maak = (b, P) => b + '?' + new URLSearchParams(P).toString().replaceAll('%2F', '/').replaceAll('%2C', ','),
    hier = basis(loc),
    live = /^live-(m?\d+)-(m?\d+)-(\d+)$/.exec(s.id || '');
  if (live) {
    // een zelfgemaakte plek: de ander maakt haar zelf, op dezelfde plaats
    const g = v => String((v[0] === 'm' ? -1 : 1) * (+v.replace('m', '') / 1e4)),
      km = +live[3] < 98 ? { km: String(+live[3] / 10) } : {};
    return maak(hier, { plek: g(live[1]) + ',' + g(live[2]), naam: s.naam || '', ...km });
  }
  if ((s.soort || 'stad') === 'stad' && (ingebouwd || inAanbod))
    return maak(ingebouwd && (hier !== STARTER || !inAanbod) ? hier : uit ? STARTER : hier, { stad: s.id });
  return s.pakket ? maak(uit ? STARTER : hier, { pakket: s.pakket }) : '';
}
/** 'eigenaar/naam' (met @label als dat vastligt) uit het adres waar een pakket vandaan kwam, of het adres van de map zelf */
export function pakketVan(updateUrl = '') {
  const m =
    /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/(.+)\/pack\.json$/.exec(updateUrl) ||
    /^https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)@(.+)\/pack\.json$/.exec(updateUrl) ||
    /^https:\/\/([^/.]+)\.github\.io\/([^/]+)\/pack\.json$/.exec(updateUrl);
  if (m) return `${m[1]}/${m[2]}${m[3] && m[3] !== 'HEAD' ? '@' + m[3] : ''}`;
  return /^https:/.test(updateUrl) ? updateUrl.replace(/pack\.json$/, '') : '';
}
