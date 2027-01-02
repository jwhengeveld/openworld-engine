// Zet eigen code, uitbreidingen en spellen klaar: van een stad die bij het spel hoort rechtstreeks, van een toegevoegde stad en van losse spelpakketten uit de
// nagekeken bestanden op het apparaat (engine/kern/bron/pakket.js). Een fout in code van een pakket houdt het spel niet tegen.
import { STAD, STAD_ID } from '../engine/kern/stad.js';
import { bewaak, bewaakt } from '../engine/kern/haken.js';
import { laadCode, codeGoed, pakketAdres, pakketLijst } from '../engine/kern/bron/pakket.js';
import { landVan } from '../engine/kern/bron/landkeuze.js';
import { laadbeeld } from '../engine/scherm/laadbeeld.js';
import { ui } from '../engine/kern/melding.js';
import { magZien } from '../engine/kern/slot.js';
import { nietHier } from './nodig.js';
import { inVolgorde } from './volgorde.js';
import { t } from './taal/index.js';

/** hoe het met de code van de pakketten ging, per pakket: { aan, fout, uitgezet, nietHier: { spel: reden } }; Instellingen laat het zien */
export const codeStand = new Map();
const vreemd = !!(STAD._uitPakket || STAD._extern),
  PAK = new Map(); // de geladen code van de toegevoegde stad en van elk spelpakket

const standVan = id =>
  codeStand.get(id) || codeStand.set(id, { aan: false, fout: '', uitgezet: false, nietHier: {} }).get(id);
/** een fout uit code van een pakket: volledig in de console, en één keer als korte melding */
const melder = meta => {
  let n = 0;
  return e => {
    if (n++ < 20) console.error(`code van ${meta.naam}:`, e);
    standVan(meta.id).fout ||= String(e?.message || e);
    ui.toast(t('pakket.codeFout', { naam: meta.naam }), 'pak-' + meta.id);
  };
};
async function probeer(meld, f) {
  bewaak(meld);
  try {
    return await f();
  } catch (e) {
    meld(e);
  } finally {
    bewaak(null);
  }
}

// elk pakket krijgt achter 'openworld' de gewone ingang, met bestand(), tekst() en de rest voor zijn eigen map
const EIGEN = 'PAKKET, bestand, bytes, lees, bewaar, haal, spelId, tekst';
const ingangVan = id => spel =>
  `export * from ${JSON.stringify(spel + 'spellen/ingang.js')};\nexport const { ${EIGEN} } = globalThis.openworldPakket(${JSON.stringify(id)});`;
globalThis.openworldPakket = id => PAK.get(id).mijn;

async function open(meta) {
  const meld = melder(meta);
  try {
    const K = await laadCode(meta.id, ingangVan(meta.id));
    if (K?.uitgezet) {
      standVan(meta.id).uitgezet = true;
      ui.toast(t('pakket.codeUit', { naam: meta.naam }), 'pak-' + meta.id);
    } else if (K) PAK.set(meta.id, { ...K, meld, mijn: null });
  } catch (e) {
    meld(e);
  }
}

/** eerst de hal: die moet er zijn voordat het spel zelf geladen wordt */
export async function hal() {
  const alle = await pakketLijst().catch(() => []),
    titel = vreemd && alle.find(m => m.id === STAD_ID)?.beelden?.titel;
  // achter het laden: het eigen titelbeeld van een toegevoegde stad, en anders een beeld van haar land
  if (titel) pakketAdres(STAD_ID, titel).then(a => laadbeeld(STAD_ID, a, landVan(STAD)));
  else laadbeeld(STAD_ID, '', landVan(STAD));
  const L = alle.filter(
    // een uitbreiding voor 18+ doet niets zolang het kinderslot erop zit
    m => m.stempel && (m.soort === 'spel' || (m.soort === 'uitbreiding' && magZien(m)) || (vreemd && m.id === STAD_ID))
  );
  await Promise.all(L.map(open));
  if (!vreemd) return typeof STAD.hal === 'string' ? (await import(`../steden/${STAD_ID}/${STAD.hal}`)).default : null;
  const K = PAK.get(STAD_ID);
  return K?.meta.hal ? (await probeer(K.meld, () => import(K.adres(K.meta.hal))))?.default : null;
}

/** elke functie van een spel ingepakt, ook die in `instellingen`: gooit er een, dan is het antwoord niets */
function ingepakt(v, meld, diep = 0) {
  if (typeof v === 'function') return bewaakt(v, meld);
  if (Array.isArray(v)) return v.map(q => ingepakt(q, meld, diep + 1));
  if (v && Object.getPrototypeOf(v) === Object.prototype && diep < 5)
    return Object.fromEntries(Object.entries(v).map(([k, q]) => [k, ingepakt(q, meld, diep + 1)]));
  return v;
}
const metBeeld = (beeld, beeldGroot) => (beeld ? { beeld, beeldGroot } : { beeld: false }),
  stijlblad = href =>
    void document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href }));

/** de code van de stad en van de spelpakketten; na het laden van spel.js en voor speel() */
export async function code() {
  const { voorPakket, vanStad } = await import('./ingang.js'),
    { voegSpelToe, pakketSpel } = await import('./lijst.js');
  let W = null;
  const wereld = () => (W ||= import('../engine/kern/laden.js').then(m => m.json('world'))),
    /** één spel uit een pakket of uit stad.json aanmelden, als het hier kan */
    zetSpel = async (pakket, naam, q, s, naar, stijl) => {
      if (typeof s?.start !== 'function') throw new Error(t('pakket.geenSpel', { bestand: q.ingang }));
      if (s.id !== q.id) throw new Error(t('pakket.andereId', { bestand: q.ingang, id: s.id, lijst: q.id }));
      const reden = await nietHier(q.nodig, STAD, wereld);
      if (reden) return void (standVan(pakket).nietHier[q.id] = reden);
      const { geheim, ...los } = s,
        css = await Promise.all([q.css].flat().filter(Boolean).map(stijl)),
        fout = voegSpelToe({
          ...los,
          ...metBeeld(await naar(q.beeld), await naar(q.beeldGroot)),
          id: pakketSpel(pakket, q.id),
          naam: q.naam || s.naam,
          desc: q.desc || s.desc || '',
          // wat het pakket of het spel zelf 18+ of geheim noemt gaat achter het kinderslot
          volwassen: !!(q.volwassen || q.geheim || geheim || s.volwassen),
          css: css[0],
          vervangt: q.vervangt || null,
          pakket,
          uitPakket: naam,
        });
      if (fout) throw new Error(fout);
      css.slice(1).forEach(stijlblad);
    };

  if (!vreemd) {
    // een stad die bij het spel hoort: dezelfde velden, maar uit stad.json
    await vanStad.klaarzetten();
    for (const p of [STAD.code].flat().filter(Boolean)) await import(`../steden/${STAD_ID}/${p}`);
    const naar = p => (p ? `steden/${STAD_ID}/${p}` : undefined);
    for (const q of STAD.spellen || [])
      await zetSpel(STAD_ID, STAD.naam, q, (await import(`../steden/${STAD_ID}/${q.ingang}`)).default, naar, naar);
  }
  // vaste volgorde: eerst de stad, dan de uitbreidingen, dan de losse spellen, elk op naam van hun id
  const rij = inVolgorde([...PAK.values()], STAD_ID);
  for (const K of rij) {
    const { meta, meld } = K,
      naar = p => (p ? pakketAdres(meta.id, p) : undefined);
    K.mijn = voorPakket(meta.id, meta);
    await probeer(meld, K.mijn.klaarzetten);
    for (const p of meta.ingang) await probeer(meld, () => import(K.adres(p)));
    for (const q of meta.spellen)
      await probeer(meld, async () =>
        zetSpel(meta.id, meta.naam, q, ingepakt((await import(K.adres(q.ingang))).default, meld), naar, p => K.stijl(p))
      );
    standVan(meta.id).aan = true;
  }
  if (!rij.length) return;
  // draait het spel, dan telt deze start niet als mislukt
  const kijk = setInterval(() => {
    if (!window.ready) return;
    clearInterval(kijk);
    setTimeout(codeGoed, 1000);
  }, 250);
}
