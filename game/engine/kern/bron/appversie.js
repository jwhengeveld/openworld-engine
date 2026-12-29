// Kiest wat de Android-app moet bijwerken: vergelijkt wat er draait met wat de uitgever aanbiedt en maakt er één complete nieuwe versie van.
// Alleen rekenwerk; ophalen en bewaren doet app.js, de schil van de app (android/app/) bewaakt het wisselen en het terugvallen.
import { GRENZEN2, kijkLijst, padFout, vergelijk } from './nakijken.js';
import { t } from '../../taal/index.js';

const MB = 1e6;
/** grenzen aan wat de app ophaalt; VANZELF is hoe groot een update hooguit is om zonder vragen op te halen */
export const APPGRENS = {
  overzicht: 65536,
  lijst: 4 * 1024 * 1024,
  bestand: 64 * 1024 * 1024,
  totaal: 1500 * MB,
  aantal: 20000,
  VANZELF: 30 * MB,
};
const VERSIE = /^\d+\.\d+\.\d+$/,
  HASH = /^[0-9a-f]{64}$/,
  STEDENLIJST = 'steden/steden.json';

/** geeft de reden als app/overzicht.json niet deugt */
export function overzichtFout(o) {
  if (o?.formaat !== 1) return t('kijk.nieuwereApp');
  if (!VERSIE.test(o.versie) || !Number.isInteger(o.schil) || !o.delen || typeof o.delen !== 'object')
    return t('kijk.overzicht');
  if (!/^lijst\.[0-9a-f]{12}\.json$/.test(o.lijst) || !HASH.test(o.hash)) return t('kijk.geenLijst');
}
/** geeft de reden als een lijst (android/lijst.mjs) niet deugt */
export function lijstFout(l) {
  if (l?.formaat !== 1 || !Array.isArray(l.delen) || l.delen[0]?.id !== 'spel') return t('kijk.lijst');
  let n = 0,
    totaal = 0;
  for (const d of l.delen) {
    if (!/^[a-z0-9-]+$/.test(d?.id) || d.pad !== (d.id === 'spel' ? '' : `steden/${d.id}/`)) return t('kijk.onderdeel');
    if (!VERSIE.test(d.versie) || typeof d.naam !== 'string') return t('kijk.geenVersie', { wat: d.id });
    for (const [p, r] of Object.entries(d.regels || {})) {
      const f = padFout(d.pad + p, GRENZEN2);
      if (f) return f;
      if (!Number.isSafeInteger(r?.[0]) || r[0] < 0 || r[0] > APPGRENS.bestand || !HASH.test(r[1]))
        return t('kijk.regel', { wat: p });
      n++;
      totaal += r[0];
    }
  }
  if (n > APPGRENS.aantal || totaal > APPGRENS.totaal) return t('kijk.lijstGroot');
}

/** pack.json uit de eigen repository van een stad als onderdeel, of { fout } */
export function stadUitPakket(lijst, id, engine) {
  const k = kijkLijst(lijst, { engine });
  if (k.fouten.length) return { fout: k.fouten[0] };
  if (k.soort !== 'stad' || k.stad.id !== id) return { fout: t('kijk.anderPakket') };
  const L = [...k.bestanden, ...k.codeBestanden];
  if (L.some(b => !HASH.test(b.hash)) || k.formaat !== 2) return { fout: t('kijk.geenHash') };
  return {
    deel: {
      ...{
        id,
        soort: 'stad',
        naam: k.stad.naam,
        pad: `steden/${id}/`,
        versie: k.stad.versie,
        engineMin: k.stad.engineMin,
      },
      regels: Object.fromEntries(L.map(b => [b.pad, [b.grootte, b.hash]])),
    },
  };
}

/** alle bestanden van een versie: pad -> [grootte, hash] */
const alles = delen => new Map(delen.flatMap(d => Object.entries(d.regels).map(([p, r]) => [d.pad + p, r])));

/**
 * Stelt de nieuwe versie samen. `nu` is wat er draait, `apk` wat er in de app zelf zit, `nieuw` de lijst van de uitgever (of niets), `steden` zijn
 * onderdelen uit de eigen repository van een stad, `schil` is de versie van de app. `licht` is de app zonder steden: daar komt er nooit vanzelf
 * een stad bij, en ze houdt haar eigen lijst van steden (in die van de uitgever staan steden die zij niet heeft). Geeft null als er niets nieuws is, en anders
 * { delen, wissels: [{ id, naam, van, naar }], verschil: pad -> regel (wat anders is dan in de APK), van: id -> 'lijst' of 'stad' }.
 */
export function kiesVersie({ nu, apk, nieuw = null, steden = [], schil = 1, licht = false }) {
  if (nieuw && nieuw.schil > schil) nieuw = null;
  const deelVan = (l, id) => l?.delen.find(d => d.id === id),
    hoger = (a, b) => !!a && (!b || vergelijk(a.versie, b.versie) > 0),
    engineNu = deelVan(nu, 'spel'),
    engineNieuw = hoger(deelVan(nieuw, 'spel'), engineNu),
    eigenLijst = licht && deelVan(apk, 'spel')?.regels[STEDENLIJST],
    engine = !engineNieuw
      ? engineNu
      : eigenLijst
        ? { ...deelVan(nieuw, 'spel'), regels: { ...deelVan(nieuw, 'spel').regels, [STEDENLIJST]: eigenLijst } }
        : deelVan(nieuw, 'spel'),
    past = d => !d.engineMin || vergelijk(engine.versie, d.engineMin) >= 0,
    van = {},
    wissels = [],
    delen = [engine];
  if (engineNieuw) {
    van.spel = 'lijst';
    wissels.push({ id: 'spel', soort: 'spel', naam: engine.naam, van: engineNu.versie, naar: engine.versie });
  }
  for (const id of new Set([...nu.delen, ...((!licht && nieuw?.delen) || [])].map(d => d.id))) {
    if (id === 'spel') continue;
    const oud = deelVan(nu, id),
      aanbod = deelVan(nieuw, id),
      los = steden.find(d => d.id === id);
    let best = oud,
      bron = '';
    // bij een nieuwe engine hoort de stad die ermee getest is, ook als haar nummer hetzelfde bleef
    if (aanbod && past(aanbod) && (hoger(aanbod, best) || (engineNieuw && vergelijk(aanbod.versie, best.versie) === 0)))
      [best, bron] = [aanbod, 'lijst'];
    if (los && past(los) && hoger(los, best)) [best, bron] = [los, 'stad'];
    if (!best) continue;
    delen.push(best);
    if (bron) van[id] = bron;
    if (best.versie !== oud?.versie)
      wissels.push({ id, soort: 'stad', naam: best.naam, van: oud?.versie || '', naar: best.versie });
  }
  if (!wissels.length) return null;
  const zelf = alles(apk.delen),
    verschil = new Map([...alles(delen)].filter(([p, r]) => zelf.get(p)?.[1] !== r[1]));
  return { delen, wissels, verschil, van, lijstVersie: nieuw?.versie };
}

/** waar een bestand te halen is, op volgorde. Code en de pagina staan online onder hun controlegetal (zie isLos in android/lijst.mjs) */
export function adressenVan(pad, regel, plan, bron) {
  const deel = plan.delen.find(d => d.pad && pad.startsWith(d.pad)) || plan.delen[0],
    label = plan.lijstVersie || plan.delen[0].versie;
  if (plan.van[deel.id] === 'stad') return bron.steden[deel.id].map(b => b + pad.slice(deel.pad.length));
  return [
    bron.spel + (/\.js$|^index\.html$/.test(pad) ? `app/b/${regel[1]}` : `spel/${pad}`),
    bron.uitwijk.replace('{versie}', label) + pad,
  ];
}

/** mag deze update zonder vragen? 'ja', of waarom niet: 'uit', 'geweigerd' (startte hier niet), 'mobiel', 'groot' */
export function magVanzelf({ bytes, mobiel, geweigerd, inst }) {
  if (!inst.vanzelf) return 'uit';
  if (geweigerd) return 'geweigerd';
  if (mobiel && inst.wifi) return 'mobiel';
  return bytes > APPGRENS.VANZELF ? 'groot' : 'ja';
}
