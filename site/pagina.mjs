// Maakt de html van de startpagina van een stad. De teksten staan in teksten.mjs, de spelbeelden en onderschriften in tools/beelden.json.
// t = de teksten van één stad in één taal (tekst() in teksten.mjs), x = wat de bouwstap weet (tools/site.mjs): adressen, beelden en groottes.
import { readFileSync } from 'node:fs';

const CODE = 'https://github.com/jwhengeveld/openworld-engine';
const BORD = JSON.parse(readFileSync(new URL('./merk/bord.json', import.meta.url), 'utf8'));
const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** het blauwe plaatsnaambord, zoals in het spel */
export function bord(titel, id, klas = 'bord') {
  const V = BORD[id] || BORD,
    s = 0.1,
    b = V.b * s,
    c = BORD.cap * s,
    px = 78,
    py = 58,
    W = b + px * 2,
    H = c + py * 2;
  return `<svg class="${klas}" viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" role="img" aria-label="${e(titel)}"><rect width="100%" height="100%" rx="20" fill="#0b3f9e"/><rect x="11" y="11" width="${(W - 22).toFixed(0)}" height="${(H - 22).toFixed(0)}" rx="12" fill="none" stroke="#fff" stroke-width="6"/><path transform="translate(${px} ${(py + c).toFixed(1)}) scale(${s})" fill="#fff" d="${V.naam}"/></svg>`;
}
/** het icoon: hetzelfde bord met alleen de eerste letter; vol = zonder rand en ronde hoeken, voor telefoons die zelf een vorm uitsnijden */
/** het logo van de engine zelf: een kaartspeld met een wereldbol en een speelknop; de stadssites houden hun plaatsnaambord */
const LOGO = readFileSync(new URL('./merk/logo.svg', import.meta.url), 'utf8').trim();

export function icoon(vol = false, id = '') {
  if (!id) return LOGO;
  const V = BORD[id] || BORD,
    s = (vol ? 190 : 250) / BORD.cap,
    w = V.bN * s,
    x = (512 - w) / 2,
    y = 256 + (BORD.cap * s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${vol ? 0 : 96}" fill="#0b3f9e"/>${vol ? '' : '<rect x="36" y="36" width="440" height="440" rx="66" fill="none" stroke="#fff" stroke-width="22"/>'}<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(4)})" fill="#fff" d="${V.N}"/></svg>`;
}

/** het doek is hoger dan breed op een telefoon: daar wordt het beeld breder getoond dan het scherm */
const VOL = '(max-aspect-ratio: 16/10) 178vh, 100vw';
const foto = (x, naam, alt, extra = '', maten = '100vw') => {
  const g = x.maten[naam] || [1920, 1200];
  return `<img src="${x.vast(`beeld/${naam}-1920.webp`)}" srcset="${x.vast(`beeld/${naam}-960.webp`)} 960w, ${x.vast(`beeld/${naam}-1920.webp`)} 1920w" sizes="${maten}" width="${g[0]}" height="${g[1]}" alt="${e(alt)}" ${extra}>`;
};

/** de links tussen de talen, voor zoekmachines: elke taal wijst naar alle talen, ook naar zichzelf */
const anderstalig = x =>
  [...x.talen.map(q => [q.taal, q.pad]), ['x-default', x.talen[0].pad]]
    .map(([taal, pad]) => `<link rel="alternate" hreflang="${taal}" href="${x.basis}${pad}">`)
    .join('');

function kop(t, x, titel) {
  const url = x.basis + x.pad,
    s = t.stad;
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${e(titel || s.titel)}</title>
<meta name="description" content="${e(s.omschrijving)}">
<link rel="canonical" href="${url}">
${anderstalig(x)}
<meta name="theme-color" content="#0a1a33">
<meta name="author" content="Jan Willem Hengeveld">
<meta property="og:type" content="website"><meta property="og:site_name" content="${e(s.naam)}"><meta property="og:locale" content="${t.og}">${x.talen
    .filter(q => q.taal !== t.taal)
    .map(q => `<meta property="og:locale:alternate" content="${q.og}">`)
    .join('')}
<meta property="og:title" content="${e(s.titel)}"><meta property="og:description" content="${e(s.omschrijving)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${x.basis}${x.vast(`beeld/${x.deel}`)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${e(x.toneel[0][t.taal].alt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${x.icoon}" type="image/svg+xml">${x.icoon === '/icoon.svg' ? '<link rel="apple-touch-icon" href="/icoon-180.png">' : ''}${x.offline ? '\n<link rel="manifest" href="/spel/manifest.webmanifest">' : ''}
<link rel="preload" href="${x.vast('letters/archivo.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${x.vast('stijl.css')}">`;
}

const speel = '<svg viewBox="0 0 10 12" aria-hidden="true"><path d="M0 0l10 6-10 6z"/></svg>';

function menu(t, x, licht = false) {
  const n = t.nav;
  return `<a class="sla" href="#inhoud">${t.overslaan}</a>
<header class="top${licht ? ' top-licht' : ''}"><a class="jwh" href="${t.jwh}">jwh<span>.</span>app</a>
<nav aria-label="${n.naam}"><a class="breed" href="${x.pad}#werk">${n.maker}</a><a class="breed" href="${x.pad}#over">${n.spel}</a><a class="breed" href="${x.pad}#steden">${n.steden}</a></nav>
<ul class="talen" aria-label="${n.talen}">${x.talen.map(q => `<li><a href="${q.pad}" hreflang="${q.taal}" lang="${q.taal}" aria-label="${q.naamVanTaal}"${q.taal === t.taal ? ' aria-current="true"' : ''}>${q.taal.toUpperCase()}</a></li>`).join('')}</ul></header>`;
}
/** één rustige regel voor wie een andere taal gebruikt dan de pagina; pagina.js laat hem zien, niemand wordt doorgestuurd */
const ookHier = (t, x) =>
  x.pad !== x.talen[0].pad
    ? ''
    : `\n${x.talen
        .filter(q => q.ookHier)
        .map(q => `<p class="ook" lang="${q.taal}" hidden><a href="${q.pad}" hreflang="${q.taal}">${q.ookHier}</a></p>`)
        .join('')}`;

function voet(t, x) {
  const v = t.voet;
  return `<footer class="voet"><div class="maat">
<ul class="voet-rij"><li>© ${x.jaar} Jan Willem Hengeveld</li><li><a href="${t.jwh}">jwh.app</a></li><li><a href="${t.jwh}/contact">${v.knop}</a></li><li><a href="https://github.com/jwhengeveld" rel="me noreferrer">GitHub</a></li><li><a href="https://www.linkedin.com/in/jwhengeveld/" rel="me noreferrer">LinkedIn</a></li></ul>
<div class="voet-klein">${v.klein.map(p => `<p>${e(/ijsselstein/.test(x.deel) ? p.replace(', Cityplaza,', ',') : p)}</p>`).join('')}</div>
<p class="xi-regel"><a href="https://xiwebdesign.nl"><svg viewBox="0 0 64 64" aria-hidden="true" fill="currentColor"><rect x="6" y="10" width="52" height="11" rx="3"/><rect x="16" y="27" width="32" height="11" rx="3" opacity=".7"/><rect x="6" y="44" width="52" height="11" rx="3"/></svg>${v.xi}</a></p>
</div></footer>`;
}

export function pagina(t, x) {
  const vul = s => e(s).replace('{start}', x.groot.start),
    c = t.stad,
    v = t.verder,
    b = x.buur,
    metNaam = s => e(s).replace('{stad}', c.naam).replace('{buur}', b.naam),
    haal = n => `<a class="knop" href="${x.starter}#downloads">${n}</a>`,
    w = t.werk,
    s = t.spel,
    d = t.download,
    eerste = x.toneel[0];
  return `<!doctype html>
<html lang="${t.taal}">
<head>
${kop(t, x)}
<link rel="preload" as="image" imagesrcset="${x.vast(`beeld/${eerste.naam}-960.webp`)} 960w, ${x.vast(`beeld/${eerste.naam}-1920.webp`)} 1920w" imagesizes="${VOL}" fetchpriority="high">
<script type="module" src="${x.vast('pagina.js')}"></script>
</head>
<body>
${menu(t, x)}${ookHier(t, x)}
<main id="inhoud">

<section class="film" id="spel" aria-labelledby="spel-kop">
  <div class="doek">${x.toneel.map((b, i) => foto(x, b.naam, b[t.taal].alt, `class="beeld${i ? '' : ' aan'}" ${i ? 'loading="lazy" aria-hidden="true"' : 'fetchpriority="high"'} decoding="async"`, VOL)).join('')}</div>
  <div class="film-in">
    <div class="film-tekst">
      <h1 id="spel-kop">${bord(c.naam, t.id)}</h1>
      <p class="film-lead">${e(c.lead)}</p>
      <p class="knoppen"><a class="start" href="${x.spel}">${speel}${s.start}</a><a class="stil-link" href="#download">${s.download}</a></p>
      <p class="film-klein">${vul(s.laadt)}</p>
    </div>
    <div class="kiezer" role="group" aria-label="${e(s.keuze)}"><p class="onder" aria-live="polite">${e(eerste[t.taal].onder)}</p><ul>${x.toneel.map((b, i) => `<li><button type="button" aria-pressed="${!i}" aria-label="${e(b[t.taal].onder)}" data-onder="${e(b[t.taal].onder)}"><img src="${x.vast(`beeld/${b.naam}-240.webp`)}" width="240" height="135" alt=""><i></i></button></li>`).join('')}</ul><button class="stil" type="button" aria-pressed="false" aria-label="${e(s.pauze)}" title="${e(s.pauze)}" hidden><svg viewBox="0 0 12 12" aria-hidden="true"><path class="p" d="M2 1h3v10H2zM7 1h3v10H7z"/><path class="s" d="M2 1l9 5-9 5z"/></svg></button></div>
  </div>
</section>

<section class="werk" id="werk">
  <h2 class="display maat">${w.kop}</h2>
  <ul class="boog">${w.stukken
    .map(
      p => `
    <li><a href="${p.url}"><span class="boog-beeld">${foto(x, `werk-${p.beeld}`, p.alt, 'loading="lazy" decoding="async"', '(min-width: 60rem) 36vw, 92vw')}</span><span class="boog-tekst"><b>${p.naam}</b><span>${e(p.tekst)}</span><i>${p.adres}</i></span></a></li>`
    )
    .join('')}
  </ul>
  <p class="maat alles"><a class="link" href="${t.jwh}/work">${w.alles}</a></p>
</section>

<section class="over" id="over"><div class="maat">
  <h2 class="display">${s.kunKop}</h2>
  <dl>${c.kun.map(([a, b]) => `<div><dt>${a}</dt><dd>${e(b)}</dd></div>`).join('')}</dl>
  <div class="halen" id="download"><h2 class="display">${d.kop}</h2>
    <article><h3>${d.desktop.titel}</h3><p>${e(d.desktop.tekst)}${c.download ? ' ' + e(c.download) : ''}</p><p class="knoppen">${haal(d.desktop.mac)}${haal(d.desktop.win)}</p></article>
    <article><h3>${d.mobiel.titel}</h3><p>${e(d.mobiel.tekst)}</p><p class="knoppen">${haal(d.mobiel.android)}${haal(d.mobiel.switch)}</p></article>
    <article><h3>${d.zip.titel}</h3><p>${e(d.zip.tekst)}${c.zip ? ' ' + e(c.zip) : ''}</p><p class="knoppen"><a class="knop" href="/download/nieuwegein.zip" download>${d.zip.knop} (${x.groot.zip})</a></p><p class="hulp">${e(d.zip.let)}</p></article>
    <article><h3>${d.web.titel}</h3><p>${e(d.web.tekst)}</p><p class="knoppen"><a class="knop" href="${x.spel}">${d.web.knop}</a></p></article>
  </div>
</div></section>

<section class="verder" id="steden"><div class="maat">
  <h2 class="display">${metNaam(v.kop)}</h2>
  <div class="buur">
    <a class="buur-beeld" href="${b.adres}">${foto(x, b.beeld, metNaam(v.beeld), 'loading="lazy" decoding="async"', '(min-width: 60rem) 48rem, 92vw')}${bord(b.naam, b.id, 'buur-bord')}</a>
    <div><p>${e(c.buur)}</p><p class="links"><a class="link" href="${b.adres}">${metNaam(v.naar)}</a><a class="link" href="${b.spel}">${metNaam(v.speel)}</a></p></div>
  </div>
  <div class="meer">
    <article><h3>${v.plaats.titel}</h3><p>${e(v.plaats.tekst)}</p><p class="links"><a class="link" href="${x.starter}#zoek">${v.plaats.knop}</a></p></article>
    <article><h3>${v.engine.titel}</h3><p>${e(v.engine.tekst)}</p><p class="links"><a class="link" href="${x.starter}">${v.engine.knop}</a><a class="link" href="${CODE}">${v.engine.code}</a></p></article>
  </div>
</div></section>
</main>
${voet(t, x)}
</body>
</html>
`;
}

/** de pagina voor een adres dat niet bestaat: de host kent er maar één, dus alle talen staan er onder elkaar op */
export function weg(T, x) {
  const t = T[0];
  return `<!doctype html>\n<html lang="${t.taal}">\n<head>\n${kop(t, x, t.weg.titel)
    .replace(/<link rel="(canonical|alternate)"[^>]*>/g, '')
    .replace(
      '<meta name="theme-color"',
      '<meta name="robots" content="noindex"><meta name="theme-color"'
    )}\n</head>\n<body>\n${menu(t, x, true)}\n<main id="inhoud" class="maat verdwaald">${T.map((q, i) => `<div lang="${q.taal}"><h${i ? 2 : 1} class="display">${q.weg.titel}</h${i ? 2 : 1}><p class="lead">${q.weg.tekst}</p><p class="knoppen"><a class="knop" href="${x.talen[i].pad}">${q.weg.knop}</a></p></div>`).join('')}</main>\n${voet(t, x)}\n</body>\n</html>\n`;
}
