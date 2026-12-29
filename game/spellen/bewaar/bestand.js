// De reservekopie: alles wat het spel in deze browser bewaart (alle steden) als één klein tekstbestand, en weer terug.
// Alleen rekenwerk op iets met getItem, setItem, removeItem, key en length, zoals localStorage (toets: tools/test/los/bewaar.test.mjs).

export const SOORT = 'openworld-voortgang',
  VERSIE = 1,
  /** wat er stond voordat er iets teruggezet werd */
  RESERVE = 'openworld-voor-terugzetten',
  GROOTST = 4e6;
const INSTELLINGEN = 'opencity-set',
  /** hoort bij dit apparaat en niet bij de speler: blijft hier staan bij het terugzetten */
  VAN_HIER = ['q', 'dyn', 'touch', 'perf'],
  /** gaat niet mee: het slot van de leeftijdspoort, of samen spelen aanstaat, schattingen voor het laadscherm, en de reservekopie zelf */
  NIET = /(^|-)(poort|mp-aan)$|-mb-(laag|middel|hoog|ultra)$|^openworld-voor-terugzetten$/,
  ALTIJD = /^(openworld|opencity|ng)-/;

const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o),
  json = t => {
    try {
      const o = JSON.parse(t);
      return isObj(o) ? o : null;
    } catch {
      return null;
    }
  };

/** de steden waar iets van bewaard is, af te lezen aan de namen en aan het logboek */
export function stadIds(namen, lees, bekend = []) {
  const L = new Set(bekend);
  for (const k of namen) {
    const m = /^(live-m?\d+-m?\d+-\d+)(-|$)/.exec(k) || /^([a-z0-9-]+)-(?:verder|reserve)$/.exec(k);
    if (m && !ALTIJD.test(k)) L.add(m[1]);
  }
  for (const id of Object.keys(json(lees('openworld-groei'))?.steden || {})) if (/^[a-z0-9-]+$/.test(id)) L.add(id);
  return [...L];
}
const hoortErbij = (k, ids) => !NIET.test(k) && (ALTIJD.test(k) || ids.some(id => k === id || k.startsWith(id + '-')));

const namenIn = bak => Array.from({ length: bak.length }, (_, i) => bak.key(i)).filter(k => typeof k === 'string');
/** { naam: tekst } van alles wat bij het spel hoort */
export function verzamel(bak, bekend) {
  const L = namenIn(bak),
    ids = stadIds(L, k => bak.getItem(k), bekend);
  return Object.fromEntries(
    L.filter(k => hoortErbij(k, ids))
      .sort()
      .map(k => [k, bak.getItem(k)])
  );
}
/** de tekst van het bestand */
export const maakBestand = (bak, { bekend = [], engine = '', nu = Date.now() } = {}) =>
  JSON.stringify({
    soort: SOORT,
    v: VERSIE,
    gemaakt: new Date(nu).toISOString(),
    engine,
    sleutels: verzamel(bak, bekend),
  });

/** leest een bestand: { sleutels, gemaakt } of { fout: wat er mis is } */
export function leesBestand(tekst, bekend = []) {
  if (typeof tekst !== 'string' || tekst.length > GROOTST)
    return { fout: 'Dit bestand is te groot om van het spel te zijn.' };
  const o = json(tekst.replace(/^\uFEFF/, ''));
  if (!o || o.soort !== SOORT || !isObj(o.sleutels))
    return { fout: 'Dit is geen bestand met voortgang, of het is beschadigd.' };
  if (!Number.isInteger(o.v) || o.v < 1) return { fout: 'Dit is geen bestand met voortgang, of het is beschadigd.' };
  if (o.v > VERSIE) return { fout: 'Dit bestand komt uit een nieuwere versie van het spel. Werk het spel eerst bij.' };
  const alle = Object.entries(o.sleutels).filter(([, t]) => typeof t === 'string'),
    ids = stadIds(
      alle.map(([k]) => k),
      k => (Object.hasOwn(o.sleutels, k) ? o.sleutels[k] : null),
      bekend
    ),
    goed = alle.filter(([k]) => hoortErbij(k, ids));
  if (!goed.length) return { fout: 'In dit bestand staat geen voortgang.' };
  const t = Date.parse(o.gemaakt);
  return { sleutels: Object.fromEntries(goed), gemaakt: Number.isFinite(t) ? t : 0 };
}

/** wat erin zit, per stad: [{ id, euro, plekken, xp, stand }] */
export function inhoud(sleutels, bekend = []) {
  const lees = k => (Object.hasOwn(sleutels, k) ? sleutels[k] : null),
    groei = json(lees('openworld-groei'))?.steden || {},
    R = [];
  for (const id of stadIds(Object.keys(sleutels), lees, bekend)) {
    const s = json(lees(id)),
      stand = json(lees(id + '-verder')),
      xp = Math.max(0, +groei[id]?.xp || 0);
    const euro = Math.round(+s?.euro || 0),
      plekken = Array.isArray(s?.found) ? s.found.length : 0;
    if (!euro && !plekken && !stand && xp < 1) continue;
    R.push({ id, euro, plekken, xp, stand });
  }
  return R;
}

/** zet een gelezen bestand in de plaats van wat er staat. Wat er stond blijft bewaard onder RESERVE; past het niet, dan verandert er niets */
export function zetTerug(bak, sleutels, opties) {
  const oud = verzamel(bak, opties?.bekend),
    vorige = bak.getItem(RESERVE);
  const zet = nieuw => {
    for (const k of Object.keys({ ...oud, ...sleutels })) bak.removeItem(k);
    for (const [k, t] of Object.entries(nieuw)) bak.setItem(k, t);
  };
  const nieuw = { ...sleutels },
    hier = json(oud[INSTELLINGEN]),
    daar = json(nieuw[INSTELLINGEN]);
  if (daar) {
    for (const k of VAN_HIER)
      if (hier && k in hier) daar[k] = hier[k];
      else delete daar[k];
    nieuw[INSTELLINGEN] = JSON.stringify(daar);
  }
  try {
    bak.setItem(RESERVE, maakBestand(bak, opties));
    zet(nieuw);
    return true;
  } catch {
    try {
      bak.removeItem(RESERVE);
      zet(oud);
      if (vorige !== null) bak.setItem(RESERVE, vorige);
    } catch {}
    return false;
  }
}
