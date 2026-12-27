// Maakt de html van de startpagina. De teksten staan in teksten.mjs, de spelbeelden en onderschriften in tools/beelden.json.
import { readFileSync } from 'node:fs';

const BORD = JSON.parse(readFileSync(new URL('./merk/bord.json', import.meta.url), 'utf8'));
const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pijl = '<svg class="pijl" viewBox="0 0 16 10" aria-hidden="true"><path d="M0 5h14M10 1l4 4-4 4"/></svg>';
const MO = '<path d="M-29 4C-30-16-16-29 2-29 20-29 31-15 30 3 29 20 17 28 0 28-17 28-28 21-29 4Z" fill="#FF5A47"/>';
const MO_GEZICHT = '<ellipse cx="-11" cy="-15" rx="9" ry="5" fill="#fff" opacity=".35" transform="rotate(-28 -11 -15)"/><ellipse cx="-2" cy="-2" rx="6.2" ry="7.4" fill="#fff"/><ellipse cx="13" cy="-2" rx="6.2" ry="7.4" fill="#fff"/><circle cx=".6" cy="-1" r="3.4" fill="#2A1F4A"/><circle cx="15.6" cy="-1" r="3.4" fill="#2A1F4A"/><path d="M1 12Q7 16 13 12" stroke="#2A1F4A" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
export const SPRONG = [[90, 262, 1.12, .9], [176, 206, .94, 1.08], [262, 172, 1, 1], [348, 178, 1, 1], [434, 216, .95, 1.07], [514, 262, 1.14, .88]];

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

const foto = (x, naam, alt, extra = '', maten = '100vw') => { const g = x.maten[naam]; return `<img src="${x.vast(`beeld/${naam}-1920.webp`)}" srcset="${x.vast(`beeld/${naam}-960.webp`)} 960w, ${x.vast(`beeld/${naam}-1920.webp`)} 1920w" sizes="${maten}" width="${g[0]}" height="${g[1]}" alt="${e(alt)}" ${extra}>`; };

function kop(t, x, titel) {
  const url = x.basis + t.pad;
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${e(titel || t.titel)}</title>
<meta name="description" content="${e(t.omschrijving)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="nl" href="${x.basis}/"><link rel="alternate" hreflang="en" href="${x.basis}/en/"><link rel="alternate" hreflang="x-default" href="${x.basis}/">
<meta name="theme-color" content="#e4e9eb">
<meta name="author" content="Jan Willem Hengeveld">
<meta property="og:type" content="website"><meta property="og:site_name" content="Nieuwegein"><meta property="og:locale" content="${t.og}">
<meta property="og:title" content="${e(t.titel)}"><meta property="og:description" content="${e(t.omschrijving)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${x.basis}${x.vast('beeld/deel.jpg')}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${e(t.opening.beeld)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icoon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icoon-180.png">${x.offline ? '\n<link rel="manifest" href="/spel/manifest.webmanifest">' : ''}
<link rel="preload" href="${x.vast('letters/archivo.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${x.vast('stijl.css')}">`;
}

function menu(t) {
  const n = t.nav, rij = [['work', n.werk], ['tools', n.tools], ['about', n.over], ['contact', n.contact]].map(([p, w]) => `<a href="${t.jwh}/${p}">${w}</a>`).join('');
  return `<a class="sla" href="#inhoud">${t.overslaan}</a>
<header class="top"><div class="maat top-in">
<a class="jwh" href="${t.jwh}" aria-label="jwh.app">jwh<span>.</span>app</a>
<div class="top-r"><nav class="top-nav" aria-label="${n.naam}">${rij}</nav><span class="top-streep" aria-hidden="true"></span>
<a class="top-taal" href="${t.anderPad}" hreflang="${t.ander}" lang="${t.ander}" aria-label="${n.taal}">${t.ander}</a>
<a class="top-speel" href="${t.pad}#spel"><svg viewBox="0 0 10 12" aria-hidden="true"><path d="M0 0l10 6-10 6z"/></svg>${n.speel}</a></div>
</div></header>
<nav class="top-nav top-nav-smal maat" aria-label="${n.naam}">${rij}</nav>`;
}

function voet(t, x) {
  const v = t.voet;
  return `<footer class="voet"><div class="maat">
<section class="voet-vraag"><div><h2 class="display">${v.kop}</h2><p class="lead">${v.tekst}</p></div><a class="knop" href="${t.jwh}/contact">${v.knop}${pijl}</a></section>
<div class="voet-rij"><p class="label">© ${x.jaar} Jan Willem Hengeveld</p><ul><li><a class="label" href="https://jwh.app/${t.taal}">jwh.app</a></li><li><a class="label" href="https://github.com/jwhengeveld" rel="me noreferrer">GitHub</a></li><li><a class="label" href="https://www.linkedin.com/in/jwhengeveld/" rel="me noreferrer">LinkedIn</a></li></ul></div>
<div class="voet-klein">${v.klein.map(p => `<p>${e(p)}</p>`).join('')}</div>
<div class="xi-regel"><a href="https://www.xiwebdesign.nl" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 64 64" aria-hidden="true" fill="currentColor"><rect x="6" y="10" width="52" height="11" rx="3"/><rect x="16" y="27" width="32" height="11" rx="3" opacity=".7"/><rect x="6" y="44" width="52" height="11" rx="3"/></svg>${v.xi}</a><span aria-hidden="true">·</span><a class="xi-cta" href="https://www.xiwebdesign.nl/#contact" target="_blank" rel="noopener noreferrer">${v.xiCta}</a></div>
</div></footer>`;
}

export function pagina(t, x) {
  const vul = s => e(s).replace('{start}', x.groot.start).replace('{spel}', x.groot.spel).replace('{zip}', x.groot.zip), o = t.opening, w = t.werk, s = t.spel, d = t.download, regels = o.kop.map(r => `<span>${r}</span>`).join(' ');
  const mo = (i, klas) => { const [a, b, sx, sy] = SPRONG[i]; return `<g class="${klas}" transform="translate(${a} ${b}) scale(${sx} ${sy})">${MO}${MO_GEZICHT}</g>`; };
  const spook = SPRONG.map(([a, b, sx, sy], i) => `<g class="spook" data-i="${i}" transform="translate(${a} ${b}) scale(${sx} ${sy})">${MO}</g>`).join('');
  const vak = SPRONG.map(([a, b, sx, sy], i) => `<li data-i="${i}"><svg viewBox="0 0 600 338" aria-hidden="true"><rect width="600" height="338" fill="#fff6ea"/><rect y="290" width="600" height="48" fill="#ffd9a8"/><g transform="translate(${a} ${b}) scale(${sx * 1.35} ${sy * 1.35})">${MO}${MO_GEZICHT}</g></svg></li>`).join('');
  return `<!doctype html>
<html lang="${t.taal}">
<head>
${kop(t, x)}
<link rel="preload" as="image" imagesrcset="${x.vast('beeld/opening-960.webp')} 960w, ${x.vast('beeld/opening-1920.webp')} 1920w" imagesizes="100vw" fetchpriority="high">
<script type="module" src="${x.vast('pagina.js')}"></script>
</head>
<body>
${menu(t)}
<main id="inhoud">

<section class="opening" id="opening">
  <div class="vel">
    ${foto(x, 'opening-lijn', '', 'class="vel-lijn" decoding="async"')}
    <div class="maat vel-kop"><p class="label">${e(o.label)}</p><h1 class="display">${regels}</h1></div>
    <div class="vel-spel">${foto(x, 'opening', o.beeld, 'class="vel-foto" fetchpriority="high"')}
      <div class="maat vel-kop vel-kop-wit" aria-hidden="true"><p class="label">${e(o.label)}</p><p class="display h1">${regels}</p></div></div>
    <div class="snede" aria-hidden="true"><i></i><b><svg viewBox="0 0 28 12"><path d="M7 1L2 6l5 5M21 1l5 5-5 5"/></svg></b><span class="snede-l label">${o.kaart}</span><span class="snede-r label">${o.spel}</span><span class="snede-x label"></span></div>
    <input class="schuif" type="range" min="0" max="100" step="1" value="46" aria-label="${e(o.schuif)}" hidden>
  </div>
  <div class="maat opening-tekst"><p class="lead">${e(o.lead)}</p><p class="knoppen"><a class="knop" href="#spel">${o.knop}${pijl}</a><a class="knop knop-lijn" href="${t.jwh}/about">${o.over}</a></p></div>
</section>

<section class="maat dingen" aria-label="Jan Willem Hengeveld">
${t.dingen.map(q => `  <article><p class="label" style="color:var(--${q.kleur})">${q.code}</p><h2 class="display">${q.titel}</h2><p>${e(q.tekst)}</p></article>`).join('\n')}
</section>

<section class="maat werk" id="werk">
  <div class="kopregel"><h2 class="display">${w.kop}</h2><a class="label verder" href="${t.jwh}/work">${w.alles}${pijl}</a></div>
  <div class="cutline"></div>

  <article class="stuk stuk-xi">
    <div class="xi"><svg class="xi-groot" viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="10" width="52" height="11" rx="3"/><rect x="16" y="27" width="32" height="11" rx="3"/><rect x="6" y="44" width="52" height="11" rx="3"/></svg>
      <p class="xi-merk"><svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="xiB" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#232067"/><stop offset="1" stop-color="#2c3490"/></linearGradient></defs><g fill="url(#xiB)"><rect x="6" y="10" width="52" height="11" rx="3"/><rect x="16" y="27" width="32" height="11" rx="3" opacity=".8"/><rect x="6" y="44" width="52" height="11" rx="3"/></g></svg>Xi <span>Webdesign</span></p>
      <p class="xi-kop"><span class="typ" data-label="${e(w.xi.veld1)}">${w.xi.regel1}</span><br><span class="typ typ-merk" data-label="${e(w.xi.veld2)}" data-daarna="${e(w.xi.daarna)}">${w.xi.regel2}</span></p>
      <p class="xi-hint" hidden>${w.xi.hint}</p></div>
    <div class="bij"><p class="label">${w.xi.soort}</p><h3 class="display">${w.xi.naam}</h3><p>${e(w.xi.tekst)}</p><p><a class="label verder" href="${w.xi.url}" target="_blank" rel="noopener">${w.xi.adres}${pijl}</a></p></div>
  </article>

  <div class="paar">
  <article class="stuk">
    <div class="zaal"><p class="zaal-kop"><img src="${x.vast('merk/movimo.svg')}" width="40" height="40" alt=""><span>${e(w.movimo.kop)}</span></p>
      <svg class="toneel-mo" viewBox="0 0 600 338" role="img" aria-label="${e(w.movimo.toneel)}"><rect width="600" height="338" rx="18" fill="#fff6ea"/><path d="M0 290h600v30a18 18 0 0 1-18 18H18a18 18 0 0 1-18-18z" fill="#ffd9a8"/><path class="boog" d="M90 262Q180 172 300 170T514 262" fill="none" stroke="#2a1f4a" stroke-opacity=".22" stroke-width="3" stroke-dasharray="2 12" stroke-linecap="round"/>${spook}${mo(5, 'mo')}<rect class="flits" width="600" height="338" rx="18" fill="#fff"/></svg>
      <ol class="strook" aria-hidden="true">${vak}</ol>
      <button class="mo-knop" type="button" data-speel="${e(w.movimo.speel)}" data-pauze="${e(w.movimo.pauze)}" hidden>${w.movimo.pauze}</button></div>
    <div class="bij"><p class="label">${w.movimo.soort}</p><h3 class="display">${w.movimo.naam}</h3><p>${e(w.movimo.tekst)}</p><p class="rij"><a class="label verder" href="${w.movimo.url}" target="_blank" rel="noopener">${w.movimo.adres}${pijl}</a><a class="label" href="https://apps.apple.com/app/id6828453242" target="_blank" rel="noopener">${w.movimo.ios}</a><a class="label" href="https://play.google.com/store/apps/details?id=app.movimo" target="_blank" rel="noopener">${w.movimo.android}</a></p></div>
  </article>
  <article class="stuk">
    <form class="schrift" novalidate data-t="${e(JSON.stringify({ goed: w.oefenen.goed, leeg: w.oefenen.leeg, fout: w.oefenen.fout, nog: w.oefenen.nog, knop: w.oefenen.knop, samen: w.oefenen.samen('{n}'), klopt: w.oefenen.klopt(7, 8).split('7')[0], som: w.oefenen.som('{a}', '{b}') }))}">
      <p class="som"><label for="som"><span class="alleen-lezer">${w.oefenen.vraag}</span><span aria-hidden="true" class="som-t"><i>7</i><i>×</i><i>8</i><i>=</i></span></label><input id="som" inputmode="numeric" autocomplete="off" maxlength="2" size="2" pattern="[0-9]*"></p>
      <button type="submit">${w.oefenen.knop}</button>
      <output class="uitleg" for="som" aria-live="polite"></output>
    </form>
    <div class="bij"><p class="label">${w.oefenen.soort}</p><h3 class="display">${w.oefenen.naam}</h3><p>${e(w.oefenen.tekst)}</p><p><a class="label verder" href="${w.oefenen.url}" target="_blank" rel="noopener">${w.oefenen.adres}${pijl}</a></p></div>
  </article>
  </div>
</section>

<section class="film" id="spel" aria-labelledby="spel-kop">
  <div class="doek">${x.toneel.map((b, i) => foto(x, b.naam, b[t.taal].alt, `class="beeld${i ? '' : ' aan'}" ${i ? 'loading="lazy"' : 'loading="lazy"'} decoding="async"${i ? ' aria-hidden="true"' : ''}`)).join('')}</div>
  <div class="maat film-in">
    <h2 id="spel-kop">${bord(s.naam)}</h2>
    <p class="film-lead">${e(s.lead)}</p>
    <p class="knoppen"><a class="start" href="/spel/"><svg viewBox="0 0 10 12" aria-hidden="true"><path d="M0 0l10 6-10 6z"/></svg>${s.start}</a><a class="start start-lijn" href="#download">${s.download}</a></p>
    <p class="film-klein">${vul(s.laadt)}</p>
    <div class="kiezer" role="group" aria-label="${e(s.keuze)}"><p class="onder" aria-live="polite">${e(x.toneel[0][t.taal].onder)}</p><ul>${x.toneel.map((b, i) => `<li><button type="button" aria-pressed="${!i}" aria-label="${e(b[t.taal].onder)}" data-onder="${e(b[t.taal].onder)}"><img src="${x.vast(`beeld/${b.naam}-240.webp`)}" width="240" height="135" alt="" loading="lazy"><i></i></button></li>`).join('')}</ul><button class="stil" type="button" aria-pressed="false" aria-label="${e(s.pauze)}" title="${e(s.pauze)}" hidden><svg viewBox="0 0 12 12" aria-hidden="true"><path class="p" d="M2 1h3v10H2zM7 1h3v10H7z"/><path class="s" d="M2 1l9 5-9 5z"/></svg></button></div>
  </div>
</section>

<section class="maat kun">
  <h2 class="display">${s.kunKop}</h2>
  <dl>${s.kun.map(([a, b]) => `<div><dt class="label">${a}</dt><dd>${e(b)}</dd></div>`).join('')}</dl>
</section>

<section class="maat halen" id="download">
  <div class="kopregel"><h2 class="display">${d.kop}</h2></div>
  <div class="cutline"></div>
  <div class="halen-in${x.offline ? '' : ' halen-een'}">
    <article class="sheet haal"><h3 class="display">${e(d.desktop.titel)}</h3><p>${e(d.desktop.tekst)}</p>
      <p class="knoppen"><a class="knop" href="${d.desktop.url}" target="_blank" rel="noopener noreferrer">${e(d.desktop.mac)}</a><a class="knop knop-lijn" href="${d.desktop.url}" target="_blank" rel="noopener noreferrer">${e(d.desktop.win)}</a></p>
      <p class="hulp">${e(d.desktop.let)}</p></article>
${x.offline ? `    <article class="sheet haal" id="als-app"><h3 class="display">${d.app.titel}</h3><p>${e(d.app.tekst)}</p>
      <p class="knoppen"><button class="knop" type="button" id="installeer" data-t="${e(JSON.stringify(d.app))}">${d.app.knop}</button></p><p class="hulp" id="installeer-hulp" hidden></p>
      <div class="zonder" data-t="${e(JSON.stringify({ ...d.zonder, stand: d.zonder.stand('{a}', '{b}', '{n}', '{m}'), vol: d.zonder.vol.replace('{spel}', x.groot.spel) }))}"><h4>${d.zonder.titel}</h4><p>${vul(d.zonder.tekst)}</p><p class="knoppen"><button class="knop knop-lijn" type="button" id="haal">${d.zonder.knop}</button><button class="weg label" type="button" id="weg" hidden>${d.zonder.weg}</button></p>
        <div class="meter" hidden><div role="progressbar" aria-label="${e(d.zonder.meter)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div></div><p class="label stand" role="status"></p></div></article>\n` : ''}    <article class="sheet haal"><h3 class="display">${d.zip.titel}</h3><p>${e(d.zip.tekst)}</p>
      <p class="knoppen"><a class="knop" href="/download/nieuwegein.zip" download>${d.zip.knop}<span class="maatje">${x.groot.zip}</span></a></p>
      <p class="hulp">${e(d.zip.let)}</p></article>
    <div class="boom" aria-label="${e(d.zip.inhoud)}" role="group"><p class="label">nieuwegein.zip</p><ul>${d.zip.boom.map(([a, b]) => `<li><code>${e(a)}</code><span>${e(b)}</span></li>`).join('')}</ul></div>
  </div>
</section>
</main>
${voet(t, x)}
</body>
</html>
`;
}

export function weg(t, x) {
  const n = t.taal === 'nl' ? ['Deze straat bestaat niet', 'Niet in het echt en ook niet in het spel.', 'Terug naar de startpagina'] : ['This street does not exist', 'Not in real life, and not in the game either.', 'Back to the start page'];
  return `<!doctype html>\n<html lang="${t.taal}">\n<head>\n${kop(t, x, n[0]).replace(/<link rel="(canonical|alternate)"[^>]*>/g, '').replace('<meta name="theme-color"', '<meta name="robots" content="noindex"><meta name="theme-color"')}\n</head>\n<body>\n${menu(t)}\n<main id="inhoud" class="maat verdwaald"><p class="label">404</p><h1 class="display">${n[0]}</h1><p class="lead">${n[1]}</p><p class="knoppen"><a class="knop" href="${t.pad}">${n[2]}${pijl}</a></p></main>\n${voet(t, x)}\n</body>\n</html>\n`;
}
