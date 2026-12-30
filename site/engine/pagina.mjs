// De voorpagina van de openbare starter (GitHub Pages): wat de engine is, de uitgewerkte steden, een eigen plaats laten
// maken en waar je de code en de makers vindt. Aanzetten: "startpagina": "engine" in site/bronnen/<naam>.json.
// De pagina werkt zonder script; start.js voegt het zoeken naar een plaats toe, de lijsten met steden en spellen van anderen en de directe links bij de downloads.
// De teksten staan in teksten.mjs, per taal een set; elke taal krijgt een eigen index.html (de eerste op /, de andere op /<taal>/).
import { TALEN } from './teksten.mjs';

const REPO = 'https://github.com/jwhengeveld/openworld-engine',
  ADRES = 'https://jwhengeveld.github.io/openworld-engine/',
  x = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** het adres van een taal onder ADRES */
const map = taal => (taal === TALEN[0].taal ? '' : taal + '/'),
  vul = (s, k, w) => s.replaceAll(`{${k}}`, w);

/** de spellen die op de pagina een beeld krijgen; hun namen staan in teksten.mjs */
const SPELLEN = ['vrij', 'ov', 'trein', 'brandweer', 'race', 'kart', 'vliegen', 'bezorgen'];

/** uitgewerkte steden met een eigen repository: het spel haalt ze op zodra je erop klikt. `naar` is het werk waar ze op voortbouwen, en van wie dat is */
const OP_TE_HALEN = [
  { id: 'utrecht', naam: 'Utrecht', mb: 69, naar: ['bertt', 'slop-utrecht', 'https://github.com/bertt/slop-utrecht'] },
  { id: 'ede', naam: 'Ede', mb: 56, naar: ['Roland Smeenk', 'Ede in 3D', 'https://github.com/rolandsmeenk/ede-in-3d'] },
];

/** de bestanden die naast index.html in start/ komen te staan */
export const BIJLAGEN = [
  'stijl.css',
  'start.js',
  'downloads.js',
  'nieuwegein.webp',
  'nieuwegein-800.webp',
  'ijsselstein.webp',
  'ijsselstein-800.webp',
  ...['utrecht', 'ede'].flatMap(id => [`${id}.webp`, `${id}-800.webp`]),
  ...TALEN[0].werk.stukken.map(([beeld]) => `werk/${beeld}.webp`),
];

const LAATSTE = `${REPO}/releases/latest`,
  // eigen, eenvoudige tekeningen van het soort apparaat; geen merktekens
  ICOON = {
    web: '<circle cx="20" cy="20" r="15"/><path d="M5 20h30M20 5c-9 9-9 21 0 30M20 5c9 9 9 21 0 30"/>',
    mac: '<path d="M8 9h24v17H8zM3 31h34"/>',
    win: '<path d="M5 7h30v20H5zM20 27v6M12 33h16M20 7v20M5 17h30"/>',
    android: '<rect x="11" y="4" width="18" height="32" rx="3"/><path d="M17 31h6"/>',
    switch: '<rect x="3" y="11" width="34" height="18" rx="5"/><path d="M11 11v18M29 11v18M7 17v4M5 19h4M33 19h.01"/>',
  },
  icoonVan = p =>
    `<svg viewBox="0 0 40 40" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICOON[p]}</svg>`,
  /** één platform met zijn bestanden; de sleutels zijn die in downloads.js */
  platform = (d, id, naam, links) => `
    <li data-platform="${id}">${icoonVan(id)}
      <div><h3>${naam}</h3>${links
        .map(
          k =>
            `
        <p><a class="pijl" data-bestand="${k}" href="${LAATSTE}">${d.knop[k]}</a> <span class="stand" data-stand="${k}">${d.zonder}</span></p>`
        )
        .join('')}
        <p>${d.uitleg[id]}</p></div>
    </li>`,
  PLATFORMS = [
    ['mac', 'Mac', ['mac']],
    ['win', 'Windows', ['win']],
    ['android', 'Android', ['android', 'androidLicht']],
    ['switch', 'Switch (homebrew)', ['kaart', 'nro']],
  ];

/** een lijst met links: [adres, naam, uitleg] */
const links = L => `<ul class="links">${L.map(
  ([adres, naam, uitleg]) => `
    <li><a href="${adres}">${naam}</a><span>${uitleg}</span></li>`
).join('')}
  </ul>`;

/** steden: de lijst uit steden.json; versie: die van de engine; t: de teksten van een taal */
export function pagina({ steden, versie }, t = TALEN[0]) {
  const b = map(t.taal) ? '../' : '', // naar de map waar spel/ en start/ staan
    o = t.opening,
    a = t.anderen,
    d = t.downloads,
    w = t.werk,
    anders = TALEN.filter(q => q !== t),
    /** de omschrijving van een stad; is er geen in deze taal, dan de Nederlandse uit steden.json, met die taal erbij */
    over = s =>
      t.taal === 'nl' || t.steden.over[s.id]
        ? `<p>${x(t.steden.over[s.id] || s.beschrijving)}</p>`
        : `<p lang="nl">${x(s.beschrijving)}</p>`,
    klaar = [...steden.filter(s => !s.proef), ...OP_TE_HALEN],
    maker = ([wie, werk, adres]) =>
      vul(vul(t.steden.maker, 'wie', x(wie)), 'werk', `<a href="${adres}">${x(werk)}</a>`),
    stad = s => `
      <li class="stad">
        <a href="${b}spel/?stad=${x(s.id)}">
          <img src="${b}start/${x(s.id)}-800.webp" srcset="${b}start/${x(s.id)}-800.webp 800w, ${b}start/${x(s.id)}.webp 1600w" sizes="(min-width: 60rem) 34rem, 92vw" width="800" height="450" alt="${x(vul(t.steden.beeld, 'stad', s.naam))}" loading="lazy" decoding="async">
          <span class="bord">${x(s.naam)}</span>
        </a>
        ${over(s)}${s.naar ? `\n        <p class="maker">${maker(s.naar)}</p>` : ''}
        <a class="pijl" href="${b}spel/?stad=${x(s.id)}">${x(vul(t.steden.speel, 'stad', s.naam))}</a>${s.mb ? ` <span class="stand">${vul(t.steden.eerst, 'mb', s.mb)}</span>` : ''}
      </li>`;
  return `<!DOCTYPE html>
<html lang="${t.taal}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${x(t.titel)}</title>
<meta name="description" content="${x(t.omschrijving)}">
<link rel="canonical" href="${ADRES}${map(t.taal)}">
${[...TALEN.map(q => [q.taal, map(q.taal)]), ['x-default', '']].map(([taal, m]) => `<link rel="alternate" hreflang="${taal}" href="${ADRES}${m}">`).join('\n')}
<meta property="og:type" content="website"><meta property="og:site_name" content="Openworld Engine"><meta property="og:locale" content="${t.og}">${anders.map(q => `<meta property="og:locale:alternate" content="${q.og}">`).join('')}
<meta property="og:title" content="${x(t.titel)}"><meta property="og:description" content="${x(t.omschrijving)}"><meta property="og:url" content="${ADRES}${map(t.taal)}">
<meta property="og:image" content="${ADRES}start/nieuwegein.webp"><meta property="og:image:alt" content="${x(o.beeld)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#071d47">
<link rel="icon" href="${b}icoon.svg" type="image/svg+xml">
<link rel="preload" href="${b}spel/vendor/overpass.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${b}start/stijl.css">
</head>
<body>
<header class="kop">
  <a class="merk" href="./">Openworld Engine</a>
  <nav aria-label="${t.nav.naam}">${['steden', 'eigen', 'downloads', 'bouwen'].map(k => `<a href="#${k}">${t.nav[k]}</a>`).join('')}<a href="${REPO}">GitHub</a></nav>
  <ul class="talen" aria-label="${t.nav.talen}">${TALEN.map(q => `<li><a href="${b}${map(q.taal) || (b ? '' : './')}" hreflang="${q.taal}" lang="${q.taal}" aria-label="${q.naamVanTaal}"${q === t ? ' aria-current="true"' : ''}>${q.taal.toUpperCase()}</a></li>`).join('')}</ul>
</header>${b ? '' : anders.map(q => `\n<p class="ook" lang="${q.taal}" hidden><a href="${map(q.taal)}" hreflang="${q.taal}">${q.ookHier}</a></p>`).join('')}
<main>
<section class="opening">
  <img src="${b}start/nieuwegein.webp" srcset="${b}start/nieuwegein-800.webp 800w, ${b}start/nieuwegein.webp 1600w" sizes="100vw" width="1600" height="900" alt="${x(o.beeld)}" fetchpriority="high">
  <div class="paneel">
    <h1>${o.kop}</h1>
    <p>${o.lead}</p>
    <form id="zoek" action="${b}spel/" method="get">
      <label for="plaats">${o.vraag}</label>
      <div class="rij"><input id="plaats" name="zoek" autocomplete="off" spellcheck="false" placeholder="${o.voorbeeld}" required><button class="pijl">${o.zoek}</button></div>
      <p id="zoek-uit" role="status"></p>
      <ul id="treffers"></ul>
    </form>
    <p class="klein">${o.nieuw}</p>
    <p class="klein">${o.programma}</p>
  </div>
</section>

<section id="steden" class="blok">
  <h2>${t.steden.kop}</h2>
  <p class="inleiding">${t.steden.lead}</p>
  <ul class="steden">${klaar.map(stad).join('')}
  </ul>
  <div id="meer-steden" data-er="${x(klaar.map(s => s.id).join(' '))}" hidden>
    <h3>${t.steden.meer}</h3>
    <input type="search" id="stad-zoek" aria-label="${x(t.steden.zoek)}" placeholder="${x(t.steden.zoek)}" autocomplete="off" hidden>
    <div id="per-land"></div>
    <p id="stad-niets" role="status" hidden>${t.steden.niets}</p>
  </div>
</section>

<section id="anderen" class="blok">
  <h2>${a.kop}</h2>
  <p class="inleiding">${a.lead}</p>
  <div class="anderen">
    <div><h3>${a.steden}</h3><p class="stand" id="stand-stad"><a href="https://github.com/topics/openworld-stad">${a.stedenLink}</a></p><ul class="links" id="lijst-stad"></ul></div>
    <div><h3>${a.spellen}</h3><p class="stand" id="stand-spel"><a href="https://github.com/topics/openworld-spel">${a.spellenLink}</a></p><ul class="links" id="lijst-spel"></ul></div>
  </div>
  <p class="inleiding">${a.delen}</p>
</section>

<section id="eigen" class="blok donker">
  <h2>${t.eigen.kop}</h2>
  <p class="inleiding">${t.eigen.lead}</p>
  <dl class="wegen">${t.eigen.wegen
    .map(
      ([kop, uitleg]) => `
    <div><dt>${kop}</dt><dd>${uitleg}</dd></div>`
    )
    .join('')}
  </dl>
  <p class="inleiding">${t.eigen.pakket}</p>
</section>

<section class="blok">
  <h2>${t.spellen.kop}</h2>
  <p class="inleiding">${t.spellen.lead}</p>
  <ul class="spellen">${SPELLEN.map(
    id => `
    <li><img src="${b}spel/tex/spel/${id}-klein.webp" width="320" height="180" alt="" loading="lazy" decoding="async"><span>${t.spellen.namen[id]}</span></li>`
  ).join('')}
  </ul>
</section>

<section id="downloads" class="blok donker">
  <h2>${d.kop}</h2>
  <p class="inleiding">${d.lead}</p>
  <ul class="platforms" id="platforms">${PLATFORMS.map(p => platform(d, ...p)).join('')}
    <li data-platform="web">${icoonVan('web')}
      <div><h3>${d.web.naam}</h3>
        <p><a class="pijl" href="${b}spel/?begin">${d.web.knop}</a> <span class="stand">${d.web.stand}</span></p>
        <p>${d.web.uitleg}</p></div>
    </li>
  </ul>
  <p class="inleiding">${d.ouder}</p>
</section>

<section id="bouwen" class="blok">
  <h2>${t.bouwen.kop}</h2>
  <p class="inleiding">${t.bouwen.lead}</p>
  ${links(t.bouwen.links)}
</section>

<section id="contact" class="blok donker">
  <h2>${t.contact.kop}</h2>
  <p class="inleiding">${t.contact.lead}</p>
  ${links(t.contact.links)}
</section>

<section id="werk" class="blok">
  <h2>${w.kop}</h2>
  <p class="inleiding">${w.lead}</p>
  <ul class="werk">${w.stukken
    .map(
      ([beeld, naam, adres, zin]) => `
    <li><img src="${b}start/werk/${beeld}.webp" width="480" height="300" alt="" loading="lazy" decoding="async"><div><a href="${adres}">${naam}</a><p>${zin}</p></div></li>`
    )
    .join('')}
  </ul>
  <p class="inleiding"><a href="${w.allesAdres}">${w.alles}</a> <a href="https://github.com/jwhengeveld">${w.github}</a></p>
</section>
</main>
<footer class="voet">
  ${t.voet.map(p => `<p>${vul(p, 'versie', x(versie))}</p>`).join('\n  ')}
</footer>
<script type="application/json" id="teksten">${JSON.stringify(t.script).replace(/</g, '\\u003c')}</script>
<script type="module" src="${b}start/start.js"></script>
</body>
</html>
`;
}
