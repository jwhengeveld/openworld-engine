// Wat kan dit apparaat aan? Kiest voor de start een passende beeldstand uit de naam van de videokaart, het geheugen en het aantal rekenkernen, en onthoudt wat eerder te zwaar bleek.
// Zonder three.js en zonder G, zodat het los te toetsen is (tools/test/los/apparaat.test.mjs).

/** van licht naar zwaar. `licht` is de stand laag met de korte shaders van een telefoon: geen schaduwkaarten en een vaste spiegeling */
export const TREDEN = ['zuinig', 'licht', 'laag', 'middel', 'hoog', 'ultra'];
/** zo heten de standen voor de speler */
export const STANDNAAM = {
  zuinig: 'Zuinig',
  licht: 'Laag',
  laag: 'Laag',
  middel: 'Middel',
  hoog: 'Hoog',
  ultra: 'Ultra',
};
const SLEUTEL = 'opencity-stand',
  MAAND = 30 * 864e5;

/** er is geen videokaart in het spel: de processor tekent alles zelf */
const ZACHT = /swiftshader|llvmpipe|softpipe|lavapipe|swrast|software|basic render/i,
  /** videokaarten in de processor zelf, zonder eigen geheugen, en alles wat voor telefoons gemaakt is */
  LICHT =
    /intel(?!.*(\barc\b|xe\b|gen-12|xe-))|\bu?hd graphics|\biris (plus|pro|\d)|mali|adreno|powervr|videocore|\bv3d\b|tegra|qualcomm|bifrost|valhall|img-|radeon.*\b(r[2-5]\b|hd [2-8]\d{3}|vega [2-6]\b)|geforce (?:gt )?[2-7]\d0m?\b/i,
  /** zo oud dat ook de telefoonstand te veel is */
  OUD =
    /mali-(4\d\d|t[67]\d\d)|adreno[^\d]*[1-4]\d\d\b|powervr.*(sgx|g6)|videocore|\bv3d\b|midgard|adreno-[34]|intel.*(hd graphics (2|3|4)\d{3}\b|gma|gen-[4-7]\b)/i;

/** maakt van de lange naam die de browser geeft iets leesbaars: 'ANGLE (Intel, Mesa Intel(R) UHD Graphics 600 (GLK 2), OpenGL ES 3.2)' wordt 'Intel UHD Graphics 600' */
export const kortNaam = n => {
  let s = String(n || '').replace(/^ANGLE \((.*)\)$/, '$1');
  const d = s.split(/, (?![^(]*\))/);
  if (d.length > 1) s = d[1];
  return s
    .replace(/ANGLE Metal Renderer: |Mesa |\((R|TM|C)\)|Direct3D.*|OpenGL.*|Vulkan [\d.]+|\(0x\w+\)/gi, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
};

/** a: { naam, mobiel, mem (GB, mag ontbreken), kern, bureau (app voor de computer), webgpu }. Geeft de trede en in gewone woorden waarom */
export function oordeel({ naam = '', mobiel, mem, kern = 4, bureau, webgpu = true }) {
  const wie = kortNaam(naam),
    kaart = wie ? `je videokaart (${wie})` : 'je videokaart';
  if (ZACHT.test(naam))
    return [
      'zuinig',
      'je browser gebruikt nu geen videokaart en dan blijft het traag. Zet hardwareversnelling aan in de instellingen van je browser',
    ];
  if (OUD.test(naam)) return ['zuinig', `${kaart} is al wat ouder`];
  if (mem && mem <= 2) return ['zuinig', 'je apparaat heeft weinig geheugen'];
  if (mobiel) return ['licht', 'zo loopt het op een telefoon of tablet het soepelst'];
  if (LICHT.test(naam)) return ['licht', `${kaart} zit in de processor en heeft geen eigen geheugen`];
  if (mem && mem <= 4) return ['licht', 'je computer heeft weinig geheugen'];
  if (kern <= 2) return ['licht', 'je computer heeft een lichte processor'];
  if (!webgpu && kern <= 4) return ['laag', 'je browser en processor zijn wat minder snel'];
  if (bureau) return webgpu && kern >= 8 ? ['ultra', `${kaart} kan het aan`] : ['hoog', `${kaart} kan het aan`];
  return ['middel', 'dat past bij de meeste computers'];
}

/** wat er de vorige keren misging, op dezelfde videokaart: hooguit deze trede, en waarom. Na een maand proberen we het gewoon weer */
export function geleerd(naam, nu = Date.now(), opslag = globalThis.localStorage) {
  try {
    const o = JSON.parse(opslag.getItem(SLEUTEL) || 'null');
    return o && o.naam === naam && TREDEN.includes(o.trede) && nu - o.t < MAAND ? o : null;
  } catch {
    return null;
  }
}
/** onthouden dat trede te zwaar was; waarom: 'traag' of 'weg' (de videokaart liet het beeld vallen). Geeft de trede van de volgende keer */
export function onthoud(naam, trede, waarom, stappen = 1, nu = Date.now(), opslag = globalThis.localStorage) {
  let i = TREDEN.indexOf(trede) - stappen;
  /* van middel meteen naar licht: laag met schaduwkaarten scheelt op een zwakke kaart te weinig */ if (
    TREDEN[i] === 'laag'
  )
    i--;
  const naar = TREDEN[Math.max(0, i)];
  try {
    opslag.setItem(SLEUTEL, JSON.stringify({ naam, trede: naar, waarom, t: nu }));
  } catch {}
  return naar;
}
/** de speler kiest zelf of wil opnieuw beginnen */
export const vergeet = () => {
  try {
    localStorage.removeItem(SLEUTEL);
  } catch {}
};

/** de lichtste van twee treden */
const laagste = (a, b) => (TREDEN.indexOf(b) < TREDEN.indexOf(a) ? b : a);
/** eigen: de stand die de speler zelf koos, of niets. Geeft { q: naam voor QUALITY, licht, trede, vanzelf, reden } */
export function kies(a, eigen, les = null) {
  let [trede, reden] = oordeel(a);
  if (les && laagste(trede, les.trede) !== trede) {
    trede = les.trede;
    reden =
      les.waarom === 'weg'
        ? 'in een mooiere stand liet je videokaart het beeld vallen'
        : 'in een mooiere stand haperde het de vorige keer';
  }
  const zwak = TREDEN.indexOf(trede) < 2;
  if (eigen)
    return {
      q: eigen,
      licht: eigen === 'zuinig' || (eigen === 'laag' && zwak),
      trede: eigen === 'laag' && zwak ? 'licht' : eigen,
      vanzelf: false,
      reden,
      raad: trede,
    };
  return { q: trede === 'licht' ? 'laag' : trede, licht: zwak, trede, vanzelf: true, reden, raad: trede };
}

/** naam van de videokaart opvragen; daar is even een klein leeg doek voor nodig */
export async function leesApparaat(gl) {
  let naam = '',
    webgpu = false;
  if (!gl)
    try {
      const a = await navigator.gpu?.requestAdapter({ featureLevel: 'compatibility' });
      webgpu = !!a;
      if (a?.info) naam = [a.info.description, a.info.vendor, a.info.architecture].filter(Boolean).join(' ');
      if (a?.isFallbackAdapter || a?.info?.isFallbackAdapter) naam += ' software';
    } catch {}
  let webgl = false;
  try {
    const c = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
    webgl = !!c;
    if (c) {
      const e = c.getExtension('WEBGL_debug_renderer_info'),
        n = String((e && c.getParameter(e.UNMASKED_RENDERER_WEBGL)) || c.getParameter(c.RENDERER) || '');
      /* de WebGL-naam is veel duidelijker dan die van WebGPU; maar tekent WebGPU wel op de kaart, dan telt een WebGL zonder kaart niet */ if (
        n &&
        !(webgpu && ZACHT.test(n))
      )
        naam = webgpu ? `${n}` : n;
      c.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {}
  return { naam, webgpu, webgl, mem: navigator.deviceMemory, kern: navigator.hardwareConcurrency || 4 };
}
