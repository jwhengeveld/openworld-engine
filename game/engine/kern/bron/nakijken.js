// Kijkt een stadspakket van een ander na (lijst, paden, soorten, grootte, controlegetal, inhoud). Werkt ook buiten de browser; voert nooit iets uit.
import { codeFouten, stijlInvoer } from './code.js';
import { t as tekst } from '../../taal/index.js';

const MB = 1024 * 1024;
/** hoe groot een pakket van buiten hooguit mag zijn (formaat 1) */
export const GRENZEN = { lijst: 4 * MB, bestand: 25 * MB, totaal: 300 * MB, aantal: 6000, pad: 180, diep: 6 };
/** en in formaat 2: ruimer, met een eigen grens voor code. Wat niet opgehaald wordt (scripts, docs) telt niet mee in het totaal */
export const GRENZEN2 = {
  ...GRENZEN,
  bestand: 50 * MB,
  totaal: 600 * MB,
  aantal: 10000,
  diep: 8,
  codeBestand: 2 * MB,
  code: 10 * MB,
};
/** soorten die in een stadspakket horen; al het andere wordt afgewezen */
export const SOORTEN = ['.json', '.bin', '.png', '.jpg', '.jpeg', '.webp', '.glb', '.mp3', '.txt', '.md'];
/** wat er in formaat 2 bij mag: plaatjes, geluid, letters en gegevens die de browser zelf niet uitvoert */
export const SOORTEN2 = [
  ...SOORTEN,
  ...['.svg', '.avif', '.gif', '.ktx2', '.gltf', '.ogg', '.m4a', '.wav', '.woff2', '.gz', '.csv', '.geojson', '.vtt'],
  ...['.glsl', '.wgsl'],
];
const CODE = ['.js', '.mjs'],
  STIJL = '.css',
  /** mappen voor wie de stad wil nabouwen: staan in de lijst, maar het spel haalt ze nooit op */ NABOUW =
    /^(scripts|docs)\//,
  PROGRAMMA = /\.(exe|dll|msi|com|bat|cmd|scr|app|dmg|pkg|jar|apk|vbs)$/i;
/** velden van stad.json die code of een adres aanwijzen: die gaan er bij een vreemde stad altijd uit */
const WEG = ['code', 'hal', 'spellen', 'basisUrl', 'updateUrl', 'liveApi', 'live'];

const begint = (b, ...L) => L.every((v, i) => b[i] === v),
  PNG = b => begint(b, 0x89, 0x50, 0x4e, 0x47),
  JPG = b => begint(b, 0xff, 0xd8, 0xff),
  KOP = {
    '.png': PNG,
    '.jpg': JPG,
    '.jpeg': JPG,
    '.webp': b => begint(b, 0x52, 0x49, 0x46, 0x46) && begint(b.subarray(8), 0x57, 0x45, 0x42, 0x50),
    '.glb': b => begint(b, 0x67, 0x6c, 0x54, 0x46),
    '.gif': b => begint(b, 0x47, 0x49, 0x46, 0x38),
    '.avif': b => begint(b.subarray(4), 0x66, 0x74, 0x79, 0x70),
    '.m4a': b => begint(b.subarray(4), 0x66, 0x74, 0x79, 0x70),
    '.ogg': b => begint(b, 0x4f, 0x67, 0x67, 0x53),
    '.wav': b => begint(b, 0x52, 0x49, 0x46, 0x46) && begint(b.subarray(8), 0x57, 0x41, 0x56, 0x45),
    '.woff2': b => begint(b, 0x77, 0x4f, 0x46, 0x32),
    '.ktx2': b => begint(b, 0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb),
    '.gz': b => begint(b, 0x1f, 0x8b),
  };
const eind = p => (/\.[^./]*$/.exec(p)?.[0] || '').toLowerCase(),
  kort = (t, n = 80) => (typeof t === 'string' ? t.replace(/\p{C}/gu, '').trim().slice(0, n) : '');

/** { en: 'A small town' }: dezelfde beschrijving in andere talen; wat geen taal of geen tekst is valt weg */
const perTaal = o =>
  Object.fromEntries(
    Object.entries(o && typeof o === 'object' ? o : {})
      .filter(([c, v]) => /^[a-z]{2}$/.test(c) && kort(v, 300))
      .slice(0, 12)
      .map(([c, v]) => [c, kort(v, 300)])
  );

/** mag dit de id van een stad zijn? 'live-' is voor steden die in de browser zelf gemaakt worden */
export const geldigId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,30}$/.test(id) && !id.startsWith('live-');

/** vergelijkt twee versies: negatief als a ouder is dan b, 0 als ze gelijk zijn */
export function vergelijk(a, b) {
  const deel = v =>
      String(v || '0')
        .replace(/^v/, '')
        .split(/[.-]/)
        .map(n => parseInt(n, 10) || 0),
    x = deel(a),
    y = deel(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}

/** geeft de reden waarom een pad niet mag, of niets als het goed is */
export function padFout(p, G = GRENZEN) {
  if (typeof p !== 'string' || !p) return tekst('kijk.geenPad');
  if (p.length > G.pad) return tekst('kijk.langPad', { pad: kort(p, 40) });
  if (/^([\\/]|[a-z]+:)/i.test(p)) return tekst('kijk.adresPad', { pad: kort(p, 60) });
  if (p.split(/[\\/]/).includes('..')) return tekst('kijk.uitPad', { pad: kort(p, 60) });
  if (!/^[A-Za-z0-9_-][A-Za-z0-9_.-]*(\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)*$/.test(p))
    return tekst('kijk.vreemdPad', { pad: kort(p, 60) });
  if (p.split('/').length > G.diep) return tekst('kijk.diepPad', { pad: p });
  if (p.split('/').some(d => /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(d) || d.endsWith('.')))
    return tekst('kijk.naamPad', { pad: p });
}

/** bij welke groep hoort een bestand van formaat 2? gegevens: gaat altijd mee; code: apart nagekeken en per stad uit te zetten; nabouw: haalt het spel nooit op */
export const groepVan = pad =>
  NABOUW.test(pad) ? 'nabouw' : CODE.includes(eind(pad)) || eind(pad) === STIJL ? 'code' : 'gegevens';
const isCode = pad => CODE.includes(eind(pad)),
  lijstVan = v => (Array.isArray(v) ? v : v == null ? [] : [v]),
  isDing = v => !!v && typeof v === 'object' && !Array.isArray(v);
/** maker en licentie mogen tekst zijn of (formaat 2) een object met delen; dit geeft er één regel van */
const alsTekst = (v, n = 80) =>
  isDing(v)
    ? 'naam' in v
      ? kort(v.naam, n)
      : kort(
          Object.entries(v)
            .filter(([, w]) => typeof w === 'string')
            .map(([k, w]) => `${k}: ${w}`)
            .join(', '),
          n * 3
        )
    : kort(v, n);

/** een nette omschrijving van wat een spel van een stad nodig heeft; onbekende wensen blijven staan voor een latere versie */
const nodigVan = v => (isDing(v) && JSON.stringify(v).length < 2000 ? v : null);

/** wat alleen formaat 2 kent: ingangen, eigen spellen, beelden, buren en leeftijd. Vult `uit` aan; `fout` meldt wat niet klopt */
function kijkManifest(lijst, uit, engine, fout) {
  const s = uit.stad,
    codes = new Set(uit.code),
    data = new Set(uit.bestanden.map(b => b.pad)),
    moet = (pad, wat, set) => {
      if (typeof pad !== 'string' || !set.has(pad)) fout(tekst('kijk.wijst', { wat, pad: kort(pad, 60) || '?' }));
    };
  if (uit.soort === 'stad' && lijst.stad != null && lijst.stad !== 'stad.json') fout(tekst('kijk.stadJson'));
  s.engineMax = kort(lijst.engineMax, 20);
  // binnen dezelfde hoofdversie blijft een pakket werken: pas bij een nieuwe hoofdversie waarschuwen
  if (s.engineMax && engine && parseInt(engine, 10) > parseInt(s.engineMax, 10))
    uit.let.push(tekst('kijk.engineMax', { v: s.engineMax, nu: engine }));
  const code = isDing(lijst.code) ? lijst.code : { ingang: lijstVan(lijst.code) };
  uit.ingang = lijstVan(code.ingang);
  uit.hal = code.hal || null;
  for (const p of uit.ingang) moet(p, tekst('kijk.ingang'), codes);
  if (uit.hal && uit.soort !== 'stad') fout(tekst('kijk.alleenHal'));
  if (uit.hal) moet(uit.hal, tekst('kijk.hal'), codes);
  const ids = new Set();
  if (lijst.spellen != null && !Array.isArray(lijst.spellen)) fout(tekst('kijk.spellenLijst'));
  uit.spellen = [];
  for (const q of Array.isArray(lijst.spellen) ? lijst.spellen : []) {
    const id = kort(q?.id, 40);
    if (!geldigId(id) || id !== q.id) {
      fout(tekst('kijk.spelId'));
      continue;
    }
    if (ids.has(id)) fout(tekst('kijk.spelDubbel', { id }));
    ids.add(id);
    if (!kort(q.naam)) fout(tekst('kijk.spelNaam', { id }));
    moet(q.ingang, tekst('kijk.spel', { id }), codes);
    for (const c of lijstVan(q.css)) moet(c, tekst('kijk.opmaak', { id }), codes);
    for (const b of [q.beeld, q.beeldGroot]) if (b) moet(b, tekst('kijk.beeldVan', { id }), data);
    uit.spellen.push({
      id,
      naam: kort(q.naam, 40),
      desc: kort(q.desc, 200),
      ingang: q.ingang,
      css: lijstVan(q.css),
      beeld: q.beeld || null,
      beeldGroot: q.beeldGroot || null,
      nodig: nodigVan(q.nodig),
      // de nieuwe versie van een ingebouwd spel: dat staat niet in het menu zolang dit pakket aan is
      vervangt: /^[a-z0-9-]{1,40}$/.test(q.vervangt || '') ? q.vervangt : null,
      volwassen: !!q.volwassen || !!q.geheim || !!lijst.volwassen || Number(lijst.leeftijd?.min) >= 18,
    });
  }
  if (uit.soort === 'spel' && !uit.spellen.length) fout(tekst('kijk.minEen'));
  if (uit.soort === 'uitbreiding') {
    if (!uit.ingang.length) fout(tekst('kijk.uitbreidingCode'));
    if (uit.spellen.length) fout(tekst('kijk.uitbreidingSpel'));
  }
  if (uit.soort === 'land') {
    if (!/^land-[a-z]{2}$/.test(s.id)) fout(tekst('kijk.landId'));
    if (uit.ingang[0] !== 'land.js' || uit.ingang.slice(1).some(p => p !== 'bronnen.js')) fout(tekst('kijk.landCode'));
    if (uit.spellen.length) fout(tekst('kijk.landSpel'));
  }
  uit.beelden = {};
  for (const [k, p] of Object.entries(isDing(lijst.beelden) ? lijst.beelden : {}))
    if (typeof p === 'string') {
      moet(p, tekst('kijk.beeld', { id: kort(k, 20) }), data);
      uit.beelden[k] = p;
    }
  uit.teksten = {};
  for (const [k, p] of Object.entries(isDing(lijst.teksten) ? lijst.teksten : {})) {
    if (!/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(k)) fout(tekst('kijk.geenTaal', { id: kort(k, 20) }));
    moet(p, tekst('kijk.teksten', { id: kort(k, 20) }), data);
    uit.teksten[k] = p;
  }
  uit.afhankelijk = (Array.isArray(lijst.afhankelijk) ? lijst.afhankelijk : [])
    .filter(q => isDing(q) && geldigId(q.id))
    .map(q => ({ id: q.id, bron: kort(q.bron, 200), waarvoor: kort(q.waarvoor, 160), nodig: !!q.nodig }));
  uit.leeftijd = isDing(lijst.leeftijd)
    ? { min: Number(lijst.leeftijd.min) || 0, uitleg: kort(lijst.leeftijd.uitleg, 200) }
    : null;
  uit.volwassen = !!lijst.volwassen || uit.leeftijd?.min >= 18;
  if (uit.leeftijd?.min >= 12)
    uit.let.push(
      tekst('kijk.leeftijd', { n: uit.leeftijd.min, rest: uit.leeftijd.uitleg ? ' ' + uit.leeftijd.uitleg : '' })
    );
  uit.repository = kort(lijst.repository, 200);
  uit.contact = kort(lijst.contact, 200);
  if (/[<>]/.test(JSON.stringify([uit.spellen, uit.afhankelijk, uit.leeftijd, uit.repository, uit.contact])))
    fout(tekst('kijk.opmaakTekst'));
  // alles wat hier staat blijft bewaard, ook sleutels die deze versie nog niet kent
  const { bestanden, ...rest } = lijst;
  uit.manifest = rest;
}

/** wat een pakket kan zijn: een land (borden, kentekens, bronnen: docs/LANDEN.md), een stad, spellen voor elke stad, een uitbreiding (verandert iets in elk spel en elke stad), of een bundel van zulke pakketten in één repository */
export const SOORTEN_PAKKET = ['land', 'stad', 'spel', 'uitbreiding', 'bundel'];

/** een bundel heeft zelf geen bestanden maar noemt mappen met elk een eigen pack.json */
function kijkBundel(lijst, uit, fout) {
  uit.delen = [];
  const L = Array.isArray(lijst.delen) ? lijst.delen : [];
  if (!L.length) fout(tekst('kijk.bundelLeeg'));
  if (L.length > 100) return void fout(tekst('kijk.bundelVol'));
  const gezien = new Set();
  for (const d of L) {
    const map = String(d?.map || '').replace(/\/$/, ''),
      f = padFout(map, GRENZEN2);
    if (f) fout(f);
    else if (gezien.has(map)) fout(tekst('kijk.dubbel', { wat: map }));
    else if (!SOORTEN_PAKKET.includes(d.soort) || d.soort === 'bundel') fout(tekst('kijk.geenSoort', { wat: map }));
    else if (!kort(d.naam) || /[<>]/.test(d.naam + (d.desc || ''))) fout(tekst('kijk.slechteNaam', { wat: map }));
    else uit.delen.push({ map: map + '/', soort: d.soort, naam: kort(d.naam), desc: kort(d.desc, 200) });
    gezien.add(map);
  }
  if (lijst.bestanden?.length) uit.let.push(tekst('kijk.bundelBestanden'));
}

/**
 * Kijkt de lijst (pack.json) na, formaat 1 of 2. Geeft { fouten, let, stad, bestanden, code, codeBestanden, nabouw, totaal }: `bestanden` mogen mee,
 * `code` (formaat 2: `codeBestanden`) gaat mee als de starter dat toestaat en blijft in formaat 1 altijd achter, `nabouw` haalt het spel nooit op.
 * `later` zijn de losse modellen van een land: die haalt het spel pas op als het er een nodig heeft.
 * `engine` is de versie van de engine, `bezet` zijn de steden die al bij het spel horen.
 */
export function kijkLijst(lijst, { engine = '', bezet = [] } = {}) {
  const uit = {
      fouten: [],
      let: [],
      stad: null,
      bestanden: [],
      code: [],
      codeBestanden: [],
      nabouw: [],
      later: [],
      totaal: 0,
    },
    fout = t => void uit.fouten.push(t);
  if (!lijst || typeof lijst !== 'object' || Array.isArray(lijst)) return (fout(tekst('kijk.packLijst')), uit);
  const s = (uit.stad = {
    id: kort(lijst.id, 40),
    naam: kort(lijst.naam),
    regio: kort(lijst.regio),
    beschrijving: kort(lijst.beschrijving, 300),
    beschrijvingen: perTaal(lijst.beschrijvingen),
    maker: alsTekst(lijst.maker),
    versie: kort(lijst.versie, 20),
    licentie: alsTekst(lijst.licentie),
    engineMin: kort(lijst.engineMin, 20),
  });
  const formaat = (uit.formaat = lijst.formaat ?? 1),
    twee = formaat === 2,
    G = twee ? GRENZEN2 : GRENZEN;
  if (formaat !== 1 && !twee) return (fout(tekst('kijk.nieuwer')), uit);
  const soort = (uit.soort = twee ? (lijst.soort ?? 'stad') : 'stad'),
    ding =
      soort === 'spel'
        ? tekst('kijk.ditSpel')
        : soort === 'uitbreiding'
          ? tekst('kijk.dezeUitbreiding')
          : soort === 'land'
            ? tekst('kijk.ditLand')
            : tekst('kijk.dezeStad');
  if (!SOORTEN_PAKKET.includes(soort)) return (fout(tekst('kijk.soortOnbekend')), uit);
  if (!geldigId(s.id) || s.id !== lijst.id) fout(tekst('kijk.id'));
  else if (bezet.includes(s.id)) fout(tekst('kijk.bezet', { id: s.id }));
  if (!s.naam) fout(soort === 'stad' ? tekst('kijk.stadNaam') : tekst('kijk.pakketNaam'));
  if (/[<>]/.test([...Object.values(s), ...Object.values(s.beschrijvingen)].join(''))) fout(tekst('kijk.opmaakNaam'));
  if (!/^\d+\.\d+\.\d+$/.test(s.versie))
    fout(tekst('kijk.versie', { wat: soort === 'stad' ? tekst('kijk.deStad') : tekst('kijk.hetPakket') }));
  if (s.engineMin && engine && vergelijk(engine, s.engineMin) < 0)
    fout(tekst('kijk.engineMin', { wat: ding, v: s.engineMin, nu: engine }));
  if (!s.licentie) uit.let.push(tekst('kijk.licentie'));
  if (soort === 'bundel') return (kijkBundel(lijst, uit, fout), uit);
  const L = Array.isArray(lijst.bestanden) ? lijst.bestanden : [];
  if (!L.length) fout(tekst('kijk.leeg'));
  if (L.length > G.aantal) return (fout(tekst('kijk.aantal', { n: L.length, max: G.aantal })), uit);
  const gezien = new Set();
  let codeTotaal = 0;
  for (const b of L) {
    const f = padFout(b?.pad, G);
    if (f) {
      fout(f);
      continue;
    }
    const e = eind(b.pad),
      hash = String(b.sha256 || b.hash || '').toLowerCase(),
      naam = b.pad.toLowerCase(),
      groep = twee ? groepVan(b.pad) : isCode(b.pad) ? 'code' : 'gegevens',
      later = soort === 'land' && groep === 'gegevens' && b.pad.startsWith('modellen/') && e === '.glb';
    if (gezien.has(naam)) fout(tekst('kijk.dubbel', { wat: b.pad }));
    gezien.add(naam);
    if (b.pad === 'pack.json') continue;
    if (groep === 'code') {
      // tussen de gegevens hoort nooit code; in formaat 1 mag ze alleen naast stad.json staan
      if (twee ? b.pad.startsWith('data/') : b.pad.includes('/')) {
        fout(tekst('kijk.codeTussen', { wat: b.pad }));
        continue;
      }
      uit.code.push(b.pad);
      if (!twee) continue;
    } else if (groep === 'nabouw' ? PROGRAMMA.test(b.pad) : !(twee ? SOORTEN2 : SOORTEN).includes(e))
      fout(tekst('kijk.soortBestand', { wat: b.pad }));
    const max = groep === 'code' ? G.codeBestand : G.bestand;
    if (!Number.isSafeInteger(b.grootte) || b.grootte < 0) fout(tekst('kijk.grootte', { wat: b.pad }));
    else if (b.grootte > max) fout(tekst('kijk.teGroot', { wat: b.pad, max: max / MB }));
    else if (groep === 'code') codeTotaal += b.grootte;
    else if (groep === 'gegevens' && !later) uit.totaal += b.grootte;
    if (!(twee ? /^[0-9a-f]{64}$/ : /^[0-9a-f]{16,64}$/).test(hash))
      fout(tekst(twee ? 'kijk.geenVolHash' : 'kijk.geenHashBij', { wat: b.pad }));
    (groep === 'code' ? uit.codeBestanden : groep === 'nabouw' ? uit.nabouw : later ? uit.later : uit.bestanden).push({
      pad: b.pad,
      grootte: b.grootte,
      hash,
    });
  }
  if (uit.totaal > G.totaal)
    fout(
      tekst('kijk.totaal', {
        wat: soort === 'stad' ? tekst('kijk.deStad') : tekst('kijk.hetPakket'),
        n: Math.round(uit.totaal / MB),
        max: G.totaal / MB,
      })
    );
  if (twee && codeTotaal > G.code) fout(tekst('kijk.codeVeel', { max: G.code / MB }));
  if (soort === 'stad' && !uit.bestanden.some(b => b.pad === 'stad.json')) fout(tekst('kijk.stadWeg'));
  if (twee) kijkManifest(lijst, uit, engine, fout);
  else if (uit.code.length) uit.let.push(tekst('kijk.eigenCode'));
  return uit;
}

/** het stempel van alle code in een pakket: verandert zodra één codebestand verandert */
export const codeStempel = codeBestanden =>
  controlegetal(
    new TextEncoder().encode(
      codeBestanden
        .map(b => `${b.pad}:${b.hash}`)
        .sort()
        .join('\n')
    )
  );
/** wat er van een nagekeken pakket bewaard wordt (de browser en de desktopapp doen dit gelijk) */
export async function metaVan(k, bases) {
  const twee = k.formaat === 2,
    { id, naam, regio, versie, beschrijving, beschrijvingen, maker, licentie } = k.stad;
  return {
    ...{
      id,
      naam,
      regio,
      bron: 'extern',
      versie,
      beschrijving,
      beschrijvingen,
      maker,
      licentie,
      formaat: k.formaat,
      soort: k.soort,
      extern: true,
    },
    updateUrl: bases[0] + 'pack.json',
    bases,
    bestandenAantal: k.bestanden.length,
    bytes: k.totaal,
    hashes: Object.fromEntries(k.bestanden.map(b => [b.pad, b.hash])),
    ...(k.later.length && { later: k.later }),
    ...(twee && {
      manifest: k.manifest,
      ...{
        beelden: k.beelden,
        teksten: k.teksten,
        afhankelijk: k.afhankelijk,
        leeftijd: k.leeftijd,
        volwassen: k.volwassen,
      },
      ...{ repository: k.repository, contact: k.contact },
    }),
    ...(twee &&
      (k.ingang.length || k.spellen.length || k.hal) && {
        ...{ hal: k.hal, ingang: k.ingang, spellen: k.spellen, codeBestanden: k.codeBestanden },
        codeBytes: k.codeBestanden.reduce((n, b) => n + b.grootte, 0),
        stempel: await codeStempel(k.codeBestanden),
      }),
  };
}
/** wat een starter over code uit pakketten kan kiezen: 'vrij' (gewoon aan), 'vragen' (pas na de leeftijdspoort) of 'uit' */
export const BELEID = ['vrij', 'vragen', 'uit'];
/** draait de code van dit pakket? De speler kan haar per stad uitzetten; bij 'vragen' geldt het ja alleen voor precies deze code (het stempel) */
export const codeAan = (meta, beleid = 'vrij') =>
  !!meta?.stempel &&
  !!meta.codeBinnen &&
  !meta.codeUit &&
  (beleid === 'vrij' || (beleid === 'vragen' && meta.vertrouwd?.stempel === meta.stempel));

/** de SHA-256 van bytes als tekst, of null waar de browser dat niet kan (een pagina zonder https) */
export async function controlegetal(b) {
  const s = globalThis.crypto?.subtle;
  if (!s) return null;
  return [...new Uint8Array(await s.digest('SHA-256', b))].map(n => n.toString(16).padStart(2, '0')).join('');
}

/** loopt door ingelezen JSON en geeft de reden als er iets in staat waarmee een bladzijde te misbruiken is */
function tekstFout(j) {
  const stapel = [j];
  while (stapel.length) {
    const v = stapel.pop();
    if (typeof v === 'string') {
      if (/[<>]|javascript:/i.test(v)) return tekst('kijk.opmaakCode');
    } else if (v && typeof v === 'object')
      for (const k of Object.keys(v)) {
        if (/^(__proto__|constructor|prototype)$|[<>]/.test(k)) return tekst('kijk.veld');
        stapel.push(v[k]);
      }
  }
}

/** een svg mag alleen een tekening zijn: niets dat iets uitvoert of ophaalt (het spel toont hem bovendien alleen als plaatje) */
function svgFout(t, pad) {
  if (!/<svg[\s>]/i.test(t)) return tekst('kijk.geenTekening', { wat: pad });
  if (
    /<(script|foreignObject|iframe|handler|set\b|animate)|\son\w+\s*=|javascript:|<!ENTITY|<\?xml-stylesheet/i.test(t)
  )
    return tekst('kijk.meerTekening', { wat: pad });
  if (/\b(href|src)\s*=(?!\s*["']?\s*(#|data:image\/))|url\((?!\s*["']?(#|data:image\/))|@import/i.test(t))
    return tekst('kijk.elders', { wat: pad });
}

/** kijkt één codebestand (js of css) na tegen zijn regel en tegen wat er verder in het pakket zit; geeft de reden als het niet geladen mag worden */
export async function codeFout(regel, b, id, paden) {
  const f = await inhoudFout(regel, b);
  if (f) return f;
  const t = new TextDecoder().decode(b),
    heeft = p => paden.has(p);
  if (isCode(regel.pad)) return codeFouten(t, regel.pad, id, heeft)[0];
  const s = stijlInvoer(t, regel.pad);
  return s.fouten[0] || s.paden.filter(([, p]) => !heeft(p)).map(([, p]) => `${regel.pad} mist ${p}`)[0];
}

/** kijkt één binnengehaald bestand (Uint8Array) na tegen zijn regel in de lijst; geeft de reden als het niet klopt */
export async function inhoudFout(regel, b) {
  if (b.length !== regel.grootte) return tekst('kijk.andereMaat', { wat: regel.pad });
  const h = await controlegetal(b);
  if (!h) return tekst('kijk.https');
  if (!h.startsWith(regel.hash)) return tekst('kijk.hash', { wat: regel.pad });
  const e = eind(regel.pad);
  if (KOP[e] && !KOP[e](b)) return tekst('kijk.anders', { wat: regel.pad });
  if (e === '.svg') return svgFout(new TextDecoder().decode(b), regel.pad);
  if (e !== '.json' && e !== '.geojson') return;
  let j;
  try {
    j = JSON.parse(new TextDecoder().decode(b));
  } catch {
    return tekst('kijk.onleesbaar', { wat: regel.pad });
  }
  const f = tekstFout(j);
  if (f) return `${regel.pad} bevat ${f}`;
}

/** kijkt stad.json na en haalt weg wat een vreemde stad niet mag aanwijzen. Geeft { fouten, stad } */
export function schoneStad(stad, id) {
  const fouten = [],
    getal = Number.isFinite,
    schoon = { ...stad };
  for (const k of Object.keys(schoon)) if (WEG.includes(k) || k.startsWith('_')) delete schoon[k];
  if (stad?.id !== id) fouten.push(tekst('kijk.stadId'));
  if (typeof stad?.naam !== 'string' || !stad.naam.trim()) fouten.push(tekst('kijk.stadGeenNaam'));
  if (stad?.data && stad.data !== `steden/${id}/data/`) fouten.push(tekst('kijk.kaartBuiten'));
  const v = stad?.venster,
    t = stad?.tegel;
  if (!v || ![v.x, v.z, v.w, v.h, t].every(getal) || t <= 0 || v.w <= 0 || v.h <= 0) fouten.push(tekst('kijk.venster'));
  else if ([v.x, v.z, v.w, v.h].some(n => n % t)) fouten.push(tekst('kijk.vensterMaat'));
  else if ((v.w / t) * (v.h / t) > 10000) fouten.push(tekst('kijk.vensterGroot'));
  if (![stad?.plek, stad?.rd].some(p => Array.isArray(p) && p.length === 2 && p.every(getal)))
    fouten.push(tekst('kijk.plek'));
  if ('modi' in schoon)
    schoon.modi = Array.isArray(schoon.modi)
      ? schoon.modi.filter(m => m && typeof m === 'object').map(({ entry, bronUrl, ...m }) => m)
      : [];
  return { fouten, stad: schoon };
}
