// De Android-app werkt zichzelf bij: zoeken, ophalen en klaarzetten van een nieuwe engine, nieuwe spellen en nieuwe steden. De app die je
// installeert is een schil (android/app/): die bewaart de bestanden, kijkt elk controlegetal na en wisselt pas bij de volgende start, in één keer.
// Hier zit alles wat mee mag veranderen: kiezen (appversie.js), het tempo en de instellingen. Zonder schil gebeurt hier niets.
import { APPGRENS, adressenVan, kiesVersie, lijstFout, magVanzelf, overzichtFout, stadUitPakket } from './appversie.js';
import { controlegetal, vergelijk } from './nakijken.js';
import { t } from '../../taal/index.js';

const INSTELLING = 'opencity-bijwerken',
  UUR = 3600e3;

/** de schil van de app als { stand, lees, heeft, haal, zetKlaar }, of null in de browser, op de desktop en in de app van voor 2.5 */
export function vindSchil(cap = globalThis.Capacitor) {
  if (!cap?.isNativePlatform?.() || !cap.PluginHeaders?.some(h => h.name === 'Schil')) return null;
  const vraag = naam => opties => cap.nativePromise('Schil', naam, opties || {});
  return Object.fromEntries(['stand', 'lees', 'heeft', 'haal', 'zetKlaar'].map(n => [n, vraag(n)]));
}

const bewaard = {
  lees() {
    try {
      return JSON.parse(localStorage.getItem(INSTELLING)) || {};
    } catch {
      return {};
    }
  },
  zet(v) {
    try {
      localStorage.setItem(INSTELLING, JSON.stringify(v));
    } catch {}
  },
};

/**
 * Maakt de bijwerker. `apk` is app-lijst.json uit de APK; `magNu()` zegt of er nu opgehaald mag worden (niet midden in een spel); `meld()` wordt
 * geroepen als `stand` verandert. stand.fase: 'rust', 'zoeken', 'nieuw' (gevonden, `vraag` zegt waarom hij wacht), 'halen', 'pauze', 'klaar'
 * (na opnieuw starten in gebruik), 'actueel', 'geenNet' of 'fout' (met `fout`: 'ruimte' of 'ophalen').
 */
export function maakBijwerker({ schil, apk, magNu = () => true, meld = () => {}, opslag = bewaard, wacht = 800 }) {
  const stand = {
    fase: 'rust',
    wissels: [],
    bytes: 0,
    gedaan: 0,
    delen: apk.delen,
    nieuweApp: false,
    melding: '',
    gezocht: 0,
  };
  let plan = null,
    bezig = null;
  const zet = v => {
      Object.assign(stand, v);
      meld(stand);
    },
    instelling = () => ({ vanzelf: true, wifi: true, ...opslag.lees() });

  /** leest wat er draait; daarna staat ook in stand.melding of de vorige keer iets misging */
  async function begin() {
    const s = await schil.stand();
    let nu = apk;
    try {
      const b = s.beschrijving && JSON.parse(s.beschrijving);
      if (b && !lijstFout(b)) nu = b;
    } catch {}
    zet({ delen: nu.delen, ...(s.melding && { melding: s.melding }) });
    return { s, nu };
  }

  const leesJson = async (adres, max) => JSON.parse((await schil.lees({ adres, max })).tekst);
  async function haalLijst() {
    const o = await leesJson(`${apk.bron.overzicht}?t=${Date.now()}`, APPGRENS.overzicht),
      f = overzichtFout(o);
    if (f) throw new Error(f);
    return o;
  }
  /** alleen de lijst van precies dit overzicht telt; staat er nog een oude (het uitbrengen loopt nog), dan is er nu niets nieuws */
  async function haalInhoud(o) {
    const { tekst } = await schil.lees({
      adres: apk.bron.overzicht.replace(/[^/]*$/, '') + o.lijst,
      max: APPGRENS.lijst,
    });
    if ((await controlegetal(new TextEncoder().encode(tekst))) !== o.hash) throw new Error(t('kijk.lijstAnders'));
    const l = JSON.parse(tekst),
      f = lijstFout(l);
    if (f) throw new Error(f);
    return l;
  }

  /** kijkt bij alle bronnen of er iets nieuws is; geeft het plan of null */
  async function zoek() {
    if (bezig) return bezig;
    if (stand.fase === 'pauze') return plan;
    bezig = (async () => {
      zet({ fase: 'zoeken', fout: '' });
      const { s, nu } = await begin();
      plan = null;
      if (!apk.bron) return zet({ fase: 'actueel', gezocht: Date.now() });
      const [o, ...steden] = await Promise.all([
        haalLijst().catch(e => (console.warn('[bijwerken]', e.message || e), null)),
        ...Object.entries(apk.bron.steden).map(async ([id, bases]) => {
          for (const b of bases)
            try {
              const r = stadUitPakket(await leesJson(`${b}pack.json?t=${Date.now()}`, APPGRENS.lijst), id, '');
              if (r.deel) return r.deel;
              console.warn('[bijwerken]', id, r.fout);
              return null;
            } catch {}
          return null;
        }),
      ]);
      if (!o && !steden.some(Boolean)) return zet({ fase: 'geenNet', gezocht: Date.now() });
      const teOud = !!o && o.schil > s.schil,
        nieuwer =
          !!o &&
          !teOud &&
          Object.entries(o.delen).some(([id, v]) => vergelijk(v, nu.delen.find(d => d.id === id)?.versie) > 0);
      let nieuw = null;
      if (nieuwer)
        try {
          nieuw = await haalInhoud(o);
        } catch (e) {
          console.warn('[bijwerken]', e.message || e); // half uitgebracht of een haperend net: later nog eens
        }
      const p = kiesVersie({ nu, apk, nieuw, steden: steden.filter(Boolean), schil: s.schil, licht: !!apk.licht });
      zet({ nieuweApp: teOud, gezocht: Date.now() });
      if (!p) return zet({ fase: 'actueel', wissels: [] });
      p.regels = [...p.verschil]
        .map(([pad, r]) => `${pad}\t${r[0]}\t${r[1]}`)
        .sort()
        .join('\n');
      const merk = await controlegetal(new TextEncoder().encode(p.regels));
      p.naam = `${p.delen.map(d => `${d.id}@${d.versie}`).join(' ')} #${merk.slice(0, 8)}`;
      if (s.klaar === p.naam) return zet({ fase: 'klaar', wissels: p.wissels, bytes: 0 });
      // wat er al staat (van een vorige versie, of van een onderbroken keer) hoeft niet opnieuw
      const uniek = new Map([...p.verschil].map(([pad, r]) => [r[1], [pad, r]])),
        { er } = await schil.heeft({ bestanden: [...uniek].map(([h, [, r]]) => [h, r[0]]) });
      for (const h of er) uniek.delete(h);
      p.rij = [...uniek.values()];
      p.bytes = p.rij.reduce((n, [, r]) => n + r[0], 0);
      plan = p;
      const mag = magVanzelf({
        bytes: p.bytes,
        mobiel: s.mobiel,
        geweigerd: s.geweigerd === p.naam,
        inst: instelling(),
      });
      if (p.bytes * 1.1 + 50e6 > s.ruimte)
        return zet({ fase: 'fout', fout: 'ruimte', wissels: p.wissels, bytes: p.bytes });
      zet({ fase: 'nieuw', vraag: mag, wissels: p.wissels, bytes: p.bytes, gedaan: 0 });
    })()
      .catch(e => {
        console.warn('[bijwerken]', e.message || e);
        zet({ fase: 'fout', fout: 'ophalen' });
      })
      .then(() => {
        bezig = null;
        return plan;
      });
    return bezig;
  }

  const rust = ms => new Promise(r => setTimeout(r, ms));
  /** haalt het gevonden plan op en zet het klaar. Gaat de speler spelen, dan wacht het; wat binnen is blijft staan, ook als de app sluit */
  async function haal() {
    if (bezig || !plan) return bezig;
    const p = plan;
    bezig = (async () => {
      zet({ fase: 'halen', fout: '', bytes: p.bytes, gedaan: 0 });
      const rij = [...p.rij];
      let fout = null;
      const werk = async () => {
        for (let q; !fout && (q = rij.shift());) {
          while (!magNu()) {
            if (stand.fase !== 'pauze') zet({ fase: 'pauze' });
            await rust(wacht);
          }
          if (stand.fase === 'pauze') zet({ fase: 'halen' });
          const [pad, r] = q,
            vraag = { adressen: adressenVan(pad, r, p, apk.bron), hash: r[1], grootte: r[0] };
          for (let i = 0; ; i++)
            try {
              await schil.haal(vraag);
              break;
            } catch (e) {
              if (i < 2) await rust(wacht * (i + 1));
              else {
                fout ||= new Error(`${pad}: ${e.message || e}`);
                return;
              }
            }
          zet({ gedaan: stand.gedaan + r[0] });
        }
      };
      await Promise.all(Array.from({ length: 4 }, werk));
      if (fout) throw fout;
      await schil.zetKlaar({
        naam: p.naam,
        regels: p.regels,
        beschrijving: JSON.stringify({ formaat: 1, versie: p.delen[0].versie, delen: p.delen }),
      });
      plan = null;
      zet({ fase: 'klaar', bytes: 0 });
    })()
      .catch(e => {
        console.warn('[bijwerken]', e.message || e);
        plan = null; // opnieuw zoeken telt meteen wat er al binnen is
        zet({ fase: 'fout', fout: 'ophalen' });
      })
      .finally(() => (bezig = null));
    return bezig;
  }

  return {
    stand,
    begin,
    zoek,
    haal,
    instelling,
    zetInstelling: v => opslag.zet({ ...instelling(), ...v }),
    /** zoeken zonder dat iemand erom vroeg, hooguit eens per zes uur (na een mislukking na tien minuten); kleine updates komen meteen binnen */
    async vanzelf() {
      const pas = stand.fase === 'geenNet' || stand.fase === 'fout' ? UUR / 6 : 6 * UUR;
      if (bezig || !magNu() || stand.fase === 'klaar' || !instelling().vanzelf || Date.now() - stand.gezocht < pas)
        return;
      await zoek();
      if (plan && stand.fase === 'nieuw' && stand.vraag === 'ja') await haal();
    },
  };
}

/** op de achtergrond speelt de webweergave van Android webgeluid door (motoren, stad): elk geluidscircuit onthouden en stilzetten zolang de app uit beeld is */
export function stilOpAchtergrond(w = globalThis) {
  const A = w.AudioContext;
  if (!A || !w.document) return;
  const alle = [];
  let stil = [];
  w.AudioContext = class extends A {
    constructor(o) {
      super(o);
      alle.push(this);
    }
  };
  w.document.addEventListener('visibilitychange', () => {
    if (w.document.hidden) {
      stil = alle.filter(c => c.state === 'running');
      for (const c of stil) c.suspend();
    } else {
      for (const c of stil) c.resume();
      stil = [];
    }
  });
}
