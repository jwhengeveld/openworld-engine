// Maakt de html van de startpagina. De teksten staan in teksten.mjs, de spelbeelden en onderschriften in tools/beelden.json.
import { readFileSync } from 'node:fs';

const BORD = JSON.parse(readFileSync(new URL('./merk/bord.json', import.meta.url), 'utf8'));
const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** het blauwe plaatsnaambord, zoals in het spel */
export function bord(titel, klas = 'bord') {
  const s = .1, b = BORD.b * s, c = BORD.cap * s, px = 78, py = 58, W = b + px * 2, H = c + py * 2;
  return `<svg class="${klas}" viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" role="img" aria-label="${e(titel)}"><rect width="100%" height="100%" rx="20" fill="#0b3f9e"/><rect x="11" y="11" width="${(W - 22).toFixed(0)}" height="${(H - 22).toFixed(0)}" rx="12" fill="none" stroke="#fff" stroke-width="6"/><path transform="translate(${px} ${(py + c).toFixed(1)}) scale(${s})" fill="#fff" d="${BORD.naam}"/></svg>`;
}
/** het icoon: hetzelfde bord met alleen de eerste letter; vol = zonder rand en ronde hoeken, voor telefoons die zelf een vorm uitsnijden */
export function icoon(vol = false) {
  const s = (vol ? 190 : 250) / BORD.cap, w = BORD.bN * s, x = (512 - w) / 2, y = 256 + BORD.cap * s / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${vol ? 0 : 96}" fill="#0b3f9e"/>${vol ? '' : '<rect x="36" y="36" width="440" height="440" rx="66" fill="none" stroke="#fff" stroke-width="22"/>'}<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(4)})" fill="#fff" d="${BORD.N}"/></svg>`;
}

/** het doek is hoger dan breed op een telefoon: daar wordt het beeld breder getoond dan het scherm */
const VOL = '(max-aspect-ratio: 16/10) 178vh, 100vw';
const foto = (x, naam, alt, extra = '', maten = '100vw') => { const g = x.maten[naam] || [1920, 1200]; return `<img src="${x.vast(`beeld/${naam}-1920.webp`)}" srcset="${x.vast(`beeld/${naam}-960.webp`)} 960w, ${x.vast(`beeld/${naam}-1920.webp`)} 1920w" sizes="${maten}" width="${g[0]}" height="${g[1]}" alt="${e(alt)}" ${extra}>`; };

function kop(t, x, titel) {
  const url = x.basis + t.pad;
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${e(titel || t.titel)}</title>
<meta name="description" content="${e(t.omschrijving)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="nl" href="${x.basis}/"><link rel="alternate" hreflang="en" href="${x.basis}/en/"><link rel="alternate" hreflang="x-default" href="${x.basis}/">
<meta name="theme-color" content="#0a1a33">
<meta name="author" content="Jan Willem Hengeveld">
<meta property="og:type" content="website"><meta property="og:site_name" content="Nieuwegein"><meta property="og:locale" content="${t.og}">
<meta property="og:title" content="${e(t.titel)}"><meta property="og:description" content="${e(t.omschrijving)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${x.basis}${x.vast('beeld/deel.jpg')}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${e(x.toneel[0][t.taal].alt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icoon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icoon-180.png">${x.offline ? '\n<link rel="manifest" href="/spel/manifest.webmanifest">' : ''}
<link rel="preload" href="${x.vast('letters/archivo.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${x.vast('stijl.css')}">`;
}

const speel = '<svg viewBox="0 0 10 12" aria-hidden="true"><path d="M0 0l10 6-10 6z"/></svg>';

function menu(t, licht = false) {
  const n = t.nav;
  return `<a class="sla" href="#inhoud">${t.overslaan}</a>
<header class="top${licht ? ' top-licht' : ''}"><a class="jwh" href="${t.jwh}">jwh<span>.</span>app</a>
<nav aria-label="${n.naam}"><a class="breed" href="${t.pad}#werk">${n.maker}</a><a class="breed" href="${t.pad}#over">${n.spel}</a><a href="${t.anderPad}" hreflang="${t.ander}" lang="${t.ander}" aria-label="${n.taal}">${t.ander.toUpperCase()}</a></nav></header>`;
}

function voet(t, x) {
  const v = t.voet;
  return `<footer class="voet"><div class="maat">
<ul class="voet-rij"><li>© ${x.jaar} Jan Willem Hengeveld</li><li><a href="${t.jwh}">jwh.app</a></li><li><a href="${t.jwh}/contact">${v.knop}</a></li><li><a href="https://github.com/jwhengeveld" rel="me noreferrer">GitHub</a></li><li><a href="https://www.linkedin.com/in/jwhengeveld/" rel="me noreferrer">LinkedIn</a></li></ul>
<div class="voet-klein">${v.klein.map(p => `<p>${e(p)}</p>`).join('')}</div>
<p class="xi-regel"><a href="https://xiwebdesign.nl"><svg viewBox="0 0 64 64" aria-hidden="true" fill="currentColor"><rect x="6" y="10" width="52" height="11" rx="3"/><rect x="16" y="27" width="32" height="11" rx="3" opacity=".7"/><rect x="6" y="44" width="52" height="11" rx="3"/></svg>${v.xi}</a></p>
</div></footer>`;
}

export function pagina(t, x) {
  const vul = s => e(s).replace('{start}', x.groot.start), w = t.werk, s = t.spel, d = t.download, eerste = x.toneel[0];
  return `<!doctype html>
<html lang="${t.taal}">
<head>
${kop(t, x)}
<link rel="preload" as="image" imagesrcset="${x.vast(`beeld/${eerste.naam}-960.webp`)} 960w, ${x.vast(`beeld/${eerste.naam}-1920.webp`)} 1920w" imagesizes="${VOL}" fetchpriority="high">
<script type="module" src="${x.vast('pagina.js')}"></script>
</head>
<body>
${menu(t)}
<main id="inhoud">

<section class="film" id="spel" aria-labelledby="spel-kop">
  <div class="doek">${x.toneel.map((b, i) => foto(x, b.naam, b[t.taal].alt, `class="beeld${i ? '' : ' aan'}" ${i ? 'loading="lazy" aria-hidden="true"' : 'fetchpriority="high"'} decoding="async"`, VOL)).join('')}</div>
  <div class="film-in">
    <div class="film-tekst">
      <h1 id="spel-kop">${bord(s.naam)}</h1>
      <p class="film-lead">${e(s.lead)}</p>
      <p class="knoppen"><a class="start" href="/spel/">${speel}${s.start}</a><a class="stil-link" href="#download">${s.download}</a></p>
      <p class="film-klein">${vul(s.laadt)}</p>
    </div>
    <div class="kiezer" role="group" aria-label="${e(s.keuze)}"><p class="onder" aria-live="polite">${e(eerste[t.taal].onder)}</p><ul>${x.toneel.map((b, i) => `<li><button type="button" aria-pressed="${!i}" aria-label="${e(b[t.taal].onder)}" data-onder="${e(b[t.taal].onder)}"><img src="${x.vast(`beeld/${b.naam}-240.webp`)}" width="240" height="135" alt=""><i></i></button></li>`).join('')}</ul><button class="stil" type="button" aria-pressed="false" aria-label="${e(s.pauze)}" title="${e(s.pauze)}" hidden><svg viewBox="0 0 12 12" aria-hidden="true"><path class="p" d="M2 1h3v10H2zM7 1h3v10H7z"/><path class="s" d="M2 1l9 5-9 5z"/></svg></button></div>
  </div>
</section>

<section class="werk" id="werk">
  <h2 class="display maat">${w.kop}</h2>
  <ul class="boog">${w.stukken.map(p => `
    <li><a href="${p.url}"><span class="boog-beeld">${foto(x, `werk-${p.beeld}`, p.alt, 'loading="lazy" decoding="async"', '(min-width: 60rem) 36vw, 92vw')}</span><span class="boog-tekst"><b>${p.naam}</b><span>${e(p.tekst)}</span><i>${p.adres}</i></span></a></li>`).join('')}
  </ul>
  <p class="maat alles"><a class="link" href="${t.jwh}/work">${w.alles}</a></p>
</section>

<section class="over" id="over"><div class="maat">
  <h2 class="display">${s.kunKop}</h2>
  <dl>${s.kun.map(([a, b]) => `<div><dt>${a}</dt><dd>${e(b)}</dd></div>`).join('')}</dl>
  <div class="halen" id="download"><h2 class="display">${d.kop}</h2>
    <article><h3>${e(d.desktop.titel)}</h3><p>${e(d.desktop.tekst)}</p><p class="knoppen"><a class="knop" href="${d.desktop.url}">${e(d.desktop.mac)}</a><a class="knop" href="${d.desktop.url}">${e(d.desktop.win)}</a></p></article>
    <article><h3>${d.zip.titel}</h3><p>${e(d.zip.tekst)}</p><p class="knoppen"><a class="knop" href="/download/nieuwegein.zip" download>${d.zip.knop} (${x.groot.zip})</a></p><p class="hulp">${e(d.zip.let)}</p></article>
  </div>
</div></section>
</main>
${voet(t, x)}
</body>
</html>
`;
}

export function weg(t, x) {
  const n = t.taal === 'nl' ? ['Deze straat bestaat niet', 'Niet in het echt en ook niet in het spel.', 'Terug naar de startpagina'] : ['This street does not exist', 'Not in real life, and not in the game either.', 'Back to the start page'];
  return `<!doctype html>\n<html lang="${t.taal}">\n<head>\n${kop(t, x, n[0]).replace(/<link rel="(canonical|alternate)"[^>]*>/g, '').replace('<meta name="theme-color"', '<meta name="robots" content="noindex"><meta name="theme-color"')}\n</head>\n<body>\n${menu(t, true)}\n<main id="inhoud" class="maat verdwaald"><h1 class="display">${n[0]}</h1><p class="lead">${n[1]}</p><p class="knoppen"><a class="knop" href="${t.pad}">${n[2]}</a></p></main>\n${voet(t, x)}\n</body>\n</html>\n`;
}
