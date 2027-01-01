// Een toegevoegd pakket, een stad of een spel: zijn beschrijving, zijn bestanden en zijn eigen code. Code draait alleen uit wat hier bewaard en opnieuw nagekeken is,
// nooit rechtstreeks van het net. Een starter kan strenger zijn (codeBeleid). Een afscherming is dit niet: zie docs/STADSPAKKET.md.
import { cityPackGet, cityPackPut, cityPackList, cityPackMetaPut } from '../cache.js';
import { t as tekst } from '../../taal/index.js';
import { codeFout, codeAan, BELEID } from './nakijken.js';
import { maakModules, stijlInvoer, stijlMet } from './code.js';
import { haalBestand } from './ophalen.js';

const APP = () => globalThis.NG_DESKTOP, // op Mac en Windows bewaart de app de steden als bestanden
  MIME = {
    json: 'application/json',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    avif: 'image/avif',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    mp3: 'audio/mpeg',
    ogg: 'audio/ogg',
    m4a: 'audio/mp4',
    wav: 'audio/wav',
    woff2: 'font/woff2',
    glb: 'model/gltf-binary',
    vtt: 'text/vtt',
  };

/** alle toegevoegde pakketten met hun beschrijving, ook de losse spellen; zonder wat in de browser zelf gemaakt is */
export const pakketLijst = async () =>
  (APP() ? (await APP().listPacks?.()) || [] : await cityPackList()).filter(m => m?.extern && !m.live);
/** de beschrijving van een toegevoegd pakket, of niets */
export const pakketMeta = async id => (await pakketLijst()).find(s => s.id === id) || null;

/** de inhoud van een bestand uit een toegevoegd pakket, of null */
export async function pakketBytes(id, pad) {
  if (!APP()) return cityPackGet(id, pad);
  const r = await fetch(`steden/${id}/${pad}`, { cache: 'no-store' }).catch(() => null);
  if (r?.ok) return new Uint8Array(await r.arrayBuffer());
  return pad.startsWith('modellen/') ? cityPackGet(id, pad) : null; // een later opgehaald model staat ook in de app in de browseropslag
}

const adressen = new Map();
/** een adres voor een bestand uit een toegevoegd pakket, bruikbaar in <img>, geluid of een lader; null als het er niet is */
export function pakketAdres(id, pad) {
  const k = `${id}:${pad}`;
  if (!adressen.has(k))
    adressen.set(
      k,
      pakketBytes(id, pad).then(b =>
        b
          ? URL.createObjectURL(
              new Blob([b], { type: MIME[pad.split('.').pop().toLowerCase()] || 'application/octet-stream' })
            )
          : null
      )
    );
  return adressen.get(k);
}

/** wat de starter over code uit pakketten zegt: <meta name="pakketcode">, gezet door tools/site.mjs. Zonder is het 'vrij'; iets onbekends is 'uit' */
export const codeBeleid = () => {
  const v = globalThis.document?.querySelector?.('meta[name=pakketcode]')?.content;
  return v == null ? 'vrij' : BELEID.includes(v) ? v : 'uit';
};

/** zet de code van een pakket aan of uit. Staat ze nog niet op het apparaat (een strenge starter), dan wordt ze nu opgehaald en nagekeken */
export async function zetCode(id, aan, voortgang) {
  const meta = await pakketMeta(id);
  if (!meta?.stempel) throw new Error('dit pakket heeft geen eigen code');
  if (aan && codeBeleid() === 'uit') throw new Error('op deze site staat eigen code van pakketten uit');
  const uit = [];
  if (aan && !meta.codeBinnen) {
    const L = meta.codeBestanden,
      paden = new Set([...L.map(b => b.pad), ...Object.keys(meta.hashes || {})]);
    for (const b of L) {
      try {
        uit.push([b.pad, await haalBestand(meta.bases, b, (r, d) => codeFout(r, d, id, paden))]);
      } catch (e) {
        throw /controlegetal|groot/.test(e.message)
          ? new Error('de maker heeft intussen een nieuwe versie klaargezet. Werk het eerst bij')
          : e;
      }
      voortgang?.(uit.length, L.length, b.pad);
    }
  }
  const erbij = { codeUit: !aan, vertrouwd: aan ? { stempel: meta.stempel } : null };
  if (APP()) return APP().cityCode(id, { ...erbij, bestanden: uit });
  for (const [pad, d] of uit) if (!(await cityPackPut(id, pad, d))) throw new Error(tekst('bij.vol'));
  return cityPackMetaPut(id, { ...meta, ...erbij, codeBinnen: meta.codeBinnen || !!uit.length });
}

// op de Switch bestaan modules met een blob-adres niet; daar geeft NG_MODULE een adres (tools/switch/webversie.mjs)
const js = t => globalThis.NG_MODULE?.(t) ?? URL.createObjectURL(new Blob([t], { type: 'text/javascript' }));
/**
 * Maakt van de bewaarde code modules die in te voeren zijn. Geeft null als de code niet aanstaat, en anders { meta, adres(pad), stijl(pad) }.
 * Alles wordt opnieuw nagekeken: klopt één bestand niet meer, dan gaat er niets aan. `ingang(map van het spel)` geeft de tekst van de module
 * die dit pakket achter 'openworld' vindt.
 */
export async function laadCode(id, ingang) {
  const meta = await pakketMeta(id);
  if (!codeAan(meta, codeBeleid())) return null;
  if (!codeStart(meta)) return { meta, uitgezet: true };
  const teksten = new Map(),
    stijlen = new Map(),
    paden = new Set([...meta.codeBestanden.map(b => b.pad), ...Object.keys(meta.hashes || {})]);
  for (const b of meta.codeBestanden) {
    const d = await pakketBytes(id, b.pad),
      f = d ? await codeFout(b, d, id, paden) : `${b.pad} ontbreekt`;
    if (f) throw new Error(f);
    (b.pad.endsWith('.css') ? stijlen : teksten).set(b.pad, new TextDecoder().decode(d));
  }
  const modules = maakModules({
    teksten,
    id,
    begin: [meta.hal, ...meta.ingang, ...meta.spellen.map(s => s.ingang)].filter(Boolean),
    spel: new URL('../../../', import.meta.url).href,
    adres: js,
    ingang: js(ingang(new URL('../../../', import.meta.url).href)),
  });
  return {
    meta,
    adres: pad => modules.get(pad),
    async stijl(pad) {
      const t = stijlen.get(pad),
        naar = new Map();
      if (t == null) return null;
      for (const [u, p] of stijlInvoer(t, pad).paden) naar.set(u, (await pakketAdres(id, p)) || '');
      // op de Switch wordt css vertaald naar wat de browser daar kent (tools/switch/css.js)
      const css = stijlMet(t, naar);
      return URL.createObjectURL(new Blob([globalThis.NG_CSS?.(css) ?? css], { type: 'text/css' }));
    },
  };
}

// ---- veilig starten: start het spel drie keer achter elkaar niet terwijl deze code laadt, dan gaat het de vierde keer zonder
const START = 'opencity-code-start';
/** telt een start met code; geeft false als het net drie keer misging */
function codeStart(meta) {
  try {
    const v = JSON.parse(localStorage.getItem(START) || '{}'),
      n = v[meta.stempel] || 0;
    if (n < 3) v[meta.stempel] = n + 1;
    else delete v[meta.stempel];
    localStorage.setItem(START, JSON.stringify(v));
    return n < 3;
  } catch {
    return true;
  }
}
/** het spel draait: deze start telt niet als mislukt */
export function codeGoed() {
  try {
    localStorage.removeItem(START);
  } catch {}
}
