// Kijkt een stadspakket van een ander na (lijst, paden, soorten, grootte, controlegetal, inhoud). Werkt ook buiten de browser; voert nooit iets uit.
const MB = 1024 * 1024;
/** hoe groot een pakket van buiten hooguit mag zijn */
export const GRENZEN = { lijst: 4 * MB, bestand: 25 * MB, totaal: 300 * MB, aantal: 6000, pad: 180, diep: 6 };
/** soorten die in een stadspakket horen; al het andere wordt afgewezen */
export const SOORTEN = ['.json', '.bin', '.png', '.jpg', '.jpeg', '.webp', '.glb', '.mp3', '.txt', '.md'];
const CODE = ['.js', '.mjs'];
/** velden van stad.json die code of een adres aanwijzen: die gaan er bij een vreemde stad altijd uit */
const WEG = ['code', 'hal', 'basisUrl', 'updateUrl', 'liveApi', 'live'];

const begint = (b, ...L) => L.every((v, i) => b[i] === v),
  PNG = b => begint(b, 0x89, 0x50, 0x4e, 0x47),
  JPG = b => begint(b, 0xff, 0xd8, 0xff),
  KOP = {
    '.png': PNG,
    '.jpg': JPG,
    '.jpeg': JPG,
    '.webp': b => begint(b, 0x52, 0x49, 0x46, 0x46) && begint(b.subarray(8), 0x57, 0x45, 0x42, 0x50),
    '.glb': b => begint(b, 0x67, 0x6c, 0x54, 0x46),
  };
const eind = p => (/\.[^./]*$/.exec(p)?.[0] || '').toLowerCase(),
  kort = (t, n = 80) => (typeof t === 'string' ? t.replace(/\p{C}/gu, '').trim().slice(0, n) : '');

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
export function padFout(p) {
  if (typeof p !== 'string' || !p) return 'een bestand zonder pad';
  if (p.length > GRENZEN.pad) return `een te lang pad (${kort(p, 40)}…)`;
  if (/^([\\/]|[a-z]+:)/i.test(p)) return `een adres in plaats van een pad (${kort(p, 60)})`;
  if (p.split(/[\\/]/).includes('..')) return `een pad dat de map van de stad verlaat (${kort(p, 60)})`;
  if (!/^[A-Za-z0-9_-][A-Za-z0-9_.-]*(\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)*$/.test(p))
    return `een pad met vreemde tekens (${kort(p, 60)})`;
  if (p.split('/').length > GRENZEN.diep) return `een te diepe map (${p})`;
  if (p.split('/').some(d => /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(d) || d.endsWith('.')))
    return `een naam die niet op elke computer kan (${p})`;
}

/**
 * Kijkt de lijst (pack.json) na. Geeft { fouten, let, stad, bestanden, code, totaal }: `bestanden` mogen mee, `code` blijft achter.
 * `engine` is de versie van de engine, `bezet` zijn de steden die al bij het spel horen.
 */
export function kijkLijst(lijst, { engine = '', bezet = [] } = {}) {
  const uit = { fouten: [], let: [], stad: null, bestanden: [], code: [], totaal: 0 },
    fout = t => void uit.fouten.push(t);
  if (!lijst || typeof lijst !== 'object' || Array.isArray(lijst)) return (fout('pack.json is geen lijst'), uit);
  const s = (uit.stad = {
    id: kort(lijst.id, 40),
    naam: kort(lijst.naam),
    regio: kort(lijst.regio),
    beschrijving: kort(lijst.beschrijving, 300),
    maker: kort(lijst.maker),
    versie: kort(lijst.versie, 20),
    licentie: kort(lijst.licentie),
    engineMin: kort(lijst.engineMin, 20),
  });
  if ((lijst.formaat ?? 1) !== 1) fout('dit pakket is voor een nieuwere versie van het spel gemaakt');
  if (!geldigId(s.id) || s.id !== lijst.id) fout('de naam (id) mag alleen a-z, 0-9 en - bevatten');
  else if (bezet.includes(s.id)) fout(`"${s.id}" hoort al bij het spel`);
  if (!s.naam) fout('de stad heeft geen naam');
  if (/[<>]/.test(Object.values(s).join(''))) fout('er staat opmaak in de naam of beschrijving');
  if (!/^\d+\.\d+\.\d+$/.test(s.versie)) fout('de versie van de stad ontbreekt of klopt niet');
  if (s.engineMin && engine && vergelijk(engine, s.engineMin) < 0)
    fout(`deze stad vraagt versie ${s.engineMin} van het spel, dit is ${engine}`);
  if (!s.licentie) uit.let.push('Er staat geen licentie bij. Vraag de maker of je de stad mag verspreiden.');
  const L = Array.isArray(lijst.bestanden) ? lijst.bestanden : [];
  if (!L.length) fout('er staan geen bestanden in de lijst');
  if (L.length > GRENZEN.aantal) return (fout(`te veel bestanden (${L.length}, hooguit ${GRENZEN.aantal})`), uit);
  const gezien = new Set();
  for (const b of L) {
    const f = padFout(b?.pad);
    if (f) {
      fout(f);
      continue;
    }
    const e = eind(b.pad),
      hash = String(b.sha256 || b.hash || '').toLowerCase(),
      naam = b.pad.toLowerCase();
    if (gezien.has(naam)) fout(`${b.pad} staat er twee keer in`);
    gezien.add(naam);
    if (b.pad === 'pack.json') continue;
    if (CODE.includes(e)) {
      // eigen code van een stad staat naast stad.json; tussen de gegevens hoort die nooit
      if (b.pad.includes('/')) fout(`code tussen de gegevens (${b.pad})`);
      else uit.code.push(b.pad);
      continue;
    }
    if (!SOORTEN.includes(e)) fout(`een soort bestand die niet mag (${b.pad})`);
    if (!Number.isSafeInteger(b.grootte) || b.grootte < 0) fout(`${b.pad} heeft geen geldige grootte`);
    else if (b.grootte > GRENZEN.bestand) fout(`${b.pad} is te groot (hooguit ${GRENZEN.bestand / MB} MB)`);
    else uit.totaal += b.grootte;
    if (!/^[0-9a-f]{16,64}$/.test(hash)) fout(`${b.pad} heeft geen controlegetal`);
    uit.bestanden.push({ pad: b.pad, grootte: b.grootte, hash });
  }
  if (uit.totaal > GRENZEN.totaal)
    fout(`de stad is te groot (${Math.round(uit.totaal / MB)} MB, hooguit ${GRENZEN.totaal / MB} MB)`);
  if (!uit.bestanden.some(b => b.pad === 'stad.json')) fout('stad.json ontbreekt');
  if (uit.code.length)
    uit.let.push('Deze stad heeft ook eigen code. Die laden we niet, dus nagebouwde gebouwen kunnen ontbreken.');
  return uit;
}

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
      if (/[<>]|javascript:/i.test(v)) return 'opmaak of code in een tekst';
    } else if (v && typeof v === 'object')
      for (const k of Object.keys(v)) {
        if (/^(__proto__|constructor|prototype)$|[<>]/.test(k)) return 'een veld dat niet mag';
        stapel.push(v[k]);
      }
  }
}

/** kijkt één binnengehaald bestand (Uint8Array) na tegen zijn regel in de lijst; geeft de reden als het niet klopt */
export async function inhoudFout(regel, b) {
  if (b.length !== regel.grootte) return `${regel.pad} is niet zo groot als de lijst zegt`;
  const h = await controlegetal(b);
  if (!h) return 'een stad van een ander kan alleen op een beveiligde pagina (https)';
  if (!h.startsWith(regel.hash)) return `het controlegetal van ${regel.pad} klopt niet`;
  const e = eind(regel.pad);
  if (KOP[e] && !KOP[e](b)) return `${regel.pad} is iets anders dan de naam zegt`;
  if (e !== '.json') return;
  let j;
  try {
    j = JSON.parse(new TextDecoder().decode(b));
  } catch {
    return `${regel.pad} is niet te lezen`;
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
  if (stad?.id !== id) fouten.push('de id in stad.json is een andere dan in pack.json');
  if (typeof stad?.naam !== 'string' || !stad.naam.trim()) fouten.push('stad.json mist een naam');
  if (stad?.data && stad.data !== `steden/${id}/data/`)
    fouten.push('stad.json wijst naar kaartgegevens buiten de eigen map');
  const v = stad?.venster,
    t = stad?.tegel;
  if (!v || ![v.x, v.z, v.w, v.h, t].every(getal) || t <= 0 || v.w <= 0 || v.h <= 0)
    fouten.push('stad.json mist het venster of de tegelmaat');
  else if ([v.x, v.z, v.w, v.h].some(n => n % t)) fouten.push('het venster past niet op de tegelmaat');
  else if ((v.w / t) * (v.h / t) > 10000) fouten.push('het venster is te groot');
  if (![stad?.plek, stad?.rd].some(p => Array.isArray(p) && p.length === 2 && p.every(getal)))
    fouten.push('stad.json mist de plek op de kaart');
  if ('modi' in schoon)
    schoon.modi = Array.isArray(schoon.modi)
      ? schoon.modi.filter(m => m && typeof m === 'object').map(({ entry, bronUrl, ...m }) => m)
      : [];
  return { fouten, stad: schoon };
}
