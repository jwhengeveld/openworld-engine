// De voorpagina van de openbare starter (GitHub Pages): wat de engine is, de uitgewerkte steden, een eigen plaats laten
// maken en waar je de code en de makers vindt. Aanzetten: "startpagina": "engine" in site/bronnen/<naam>.json.
// De pagina werkt zonder script; start.js voegt alleen het zoeken naar een plaats toe.

const REPO = 'https://github.com/jwhengeveld/openworld-engine',
  x = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** de spellen die op de pagina een beeld krijgen: [id, naam] */
const SPELLEN = [
  ['vrij', 'Rondlopen'],
  ['ov', 'Tram en bus'],
  ['trein', 'Trein'],
  ['brandweer', 'Brandweer'],
  ['race', 'Racen'],
  ['kart', 'Karten'],
  ['vliegen', 'Vliegen'],
  ['bezorgen', 'Bezorgen'],
];

/** de bestanden die naast index.html in start/ komen te staan */
export const BIJLAGEN = [
  'stijl.css',
  'start.js',
  'nieuwegein.webp',
  'nieuwegein-800.webp',
  'ijsselstein.webp',
  'ijsselstein-800.webp',
];

/** steden: de lijst uit steden.json; versie: die van de engine */
export function pagina({ steden, versie }) {
  const klaar = steden.filter(s => !s.proef),
    stad = s => `
      <li class="stad">
        <a href="spel/?stad=${x(s.id)}">
          <img src="start/${x(s.id)}-800.webp" srcset="start/${x(s.id)}-800.webp 800w, start/${x(s.id)}.webp 1600w" sizes="(min-width: 60rem) 34rem, 92vw" width="800" height="450" alt="${x(s.naam)} in het spel, van boven gezien" loading="lazy" decoding="async">
          <span class="bord">${x(s.naam)}</span>
        </a>
        <p>${x(s.beschrijving)}</p>
        <a class="pijl" href="spel/?stad=${x(s.id)}">Speel ${x(s.naam)}</a>
      </li>`;
  return `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Openworld Engine: speel in een echte stad</title>
<meta name="description" content="Een open wereld in je browser, gebouwd uit open kaartgegevens. Speel een uitgewerkte stad of laat je eigen plaats maken.">
<meta name="theme-color" content="#071d47">
<link rel="icon" href="icoon.svg" type="image/svg+xml">
<link rel="preload" href="spel/vendor/overpass.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="start/stijl.css">
</head>
<body>
<header class="kop">
  <a class="merk" href="./">Openworld Engine</a>
  <nav aria-label="Hoofdmenu"><a href="#steden">Steden</a><a href="#eigen">Eigen plaats</a><a href="#bouwen">Zelf bouwen</a><a href="${REPO}">GitHub</a></nav>
</header>
<main>
<section class="opening">
  <img src="start/nieuwegein.webp" srcset="start/nieuwegein-800.webp 800w, start/nieuwegein.webp 1600w" sizes="100vw" width="1600" height="900" alt="Het centrum van Nieuwegein zoals het spel het tekent" fetchpriority="high">
  <div class="paneel">
    <h1>Speel in een echte stad</h1>
    <p>Een open wereld in je browser, gebouwd uit open kaartgegevens: elke straat, elk huis en elke tramhalte op zijn echte plek. Loop rond, rijd de tram, bestuur de brandweer of vlieg eroverheen.</p>
    <form id="zoek" action="spel/" method="get">
      <label for="plaats">Welke plaats wil je spelen?</label>
      <div class="rij"><input id="plaats" name="zoek" autocomplete="off" spellcheck="false" placeholder="Bijvoorbeeld Culemborg" required><button class="pijl">Zoek</button></div>
      <p id="zoek-uit" role="status"></p>
      <ul id="treffers"></ul>
    </form>
    <p class="klein">Een plaats die er nog niet is, wordt in ongeveer een minuut bij jou in de browser gemaakt. Niets installeren, geen account.</p>
  </div>
</section>

<section id="steden" class="blok">
  <h2>Uitgewerkte steden</h2>
  <p class="inleiding">Deze steden zijn vooraf gebouwd en met de hand afgewerkt, met eigen gebouwen, winkels, lijnen en opdrachten. Ze starten het snelst.</p>
  <ul class="steden">${klaar.map(stad).join('')}
  </ul>
</section>

<section id="eigen" class="blok donker">
  <h2>Een stad die er nog niet is</h2>
  <p class="inleiding">Er zijn drie manieren om een plaats in het spel te krijgen. Ze gebruiken dezelfde open gegevens en leveren hetzelfde formaat op.</p>
  <dl class="wegen">
    <div><dt>In de browser</dt><dd>Zoek hierboven een plaats. Het spel haalt wegen, gebouwen, water, groen en hoogte op en bouwt de stad terwijl je wacht. Bus- en tramlijnen komen mee waar ze openbaar zijn. <a href="#zoek">Zoek een plaats</a></dd></div>
    <div><dt>Met een script</dt><dd>Eén commando op je eigen computer maakt een stad die je bij het spel zet en die daarna meteen start. <a href="${REPO}/blob/main/docs/NIEUWE-STAD.md">Handleiding nieuwe stad</a></dd></div>
    <div><dt>Volledig uitgewerkt</dt><dd>Een vaste werkwijze om een stad af te maken: bijzondere gebouwen als eigen model, winkels, bezienswaardigheden en teksten. Zo is IJsselstein gemaakt. <a href="${REPO}/blob/main/docs/STAD-UITWERKEN.md">Draaiboek uitwerken</a></dd></div>
  </dl>
  <p class="inleiding">Een afgewerkte stad kun je als los pakket delen. <a href="https://github.com/jwhengeveld/openworld-nieuwegein">Nieuwegein staat zo in een eigen repository</a>; het formaat staat in <a href="${REPO}/blob/main/docs/STADSPAKKET.md">de beschrijving van het stadspakket</a>.</p>
</section>

<section class="blok">
  <h2>Wat je er kunt doen</h2>
  <p class="inleiding">Elk spel is een eigen bestand bovenop dezelfde stad. Deze zitten erbij; een eigen spel toevoegen kan ook.</p>
  <ul class="spellen">${SPELLEN.map(
    ([id, naam]) => `
    <li><img src="spel/tex/spel/${id}-klein.webp" width="320" height="180" alt="" loading="lazy" decoding="async"><span>${naam}</span></li>`
  ).join('')}
  </ul>
</section>

<section id="bouwen" class="blok">
  <h2>Zelf bouwen</h2>
  <p class="inleiding">De engine is open. Je mag haar gebruiken, aanpassen en er een eigen stad of spel mee maken, zolang het niet commercieel is en je de bron noemt.</p>
  <ul class="links">
    <li><a href="${REPO}">De code op GitHub</a><span>Engine, spellen, steden en gereedschap, zonder bouwstap te starten.</span></li>
    <li><a href="${REPO}/releases/latest">Downloads</a><span>Versie ${x(versie)} voor Mac, Windows, Android en Nintendo Switch (homebrew).</span></li>
    <li><a href="${REPO}/blob/main/docs/ENGINE.md">Hoe de engine in elkaar zit</a><span>De lagen, de haken en waar alles staat.</span></li>
    <li><a href="${REPO}/blob/main/docs/SPELLEN.md">Een eigen spel maken</a><span>Met een klein voorbeeldspel om van te vertrekken.</span></li>
    <li><a href="${REPO}/blob/main/docs/BOUWEN.md">Een eigen uitgave bouwen</a><span>Kies steden en spellen en maak er een web-, desktop- of telefoonversie van.</span></li>
    <li><a href="${REPO}/blob/main/LICENSE">Licentie</a><span>De voorwaarden van MIT, niet voor commercieel gebruik.</span></li>
  </ul>
</section>

<section id="contact" class="blok donker">
  <h2>Meedoen of iets melden</h2>
  <p class="inleiding">Een fout gevonden, een idee, of een stad gemaakt die erbij mag? Dat gaat via GitHub.</p>
  <ul class="links">
    <li><a href="${REPO}/issues/new/choose">Meld een fout of doe een suggestie</a><span>Er zijn formulieren voor een fout en voor een suggestie, zoals een nieuwe stad.</span></li>
    <li><a href="${REPO}/blob/main/CONTRIBUTING.md">Zo draag je bij</a><span>Wat welkom is en hoe je een wijziging aanbiedt.</span></li>
    <li><a href="https://github.com/jwhengeveld">De maker op GitHub</a><span>jwhengeveld, ook van <a href="https://jwh.app">jwh.app</a>.</span></li>
    <li><a href="https://nieuwegein.jwh.app">nieuwegein.jwh.app</a><span>De site van de eerste stad, met meer beelden.</span></li>
  </ul>
</section>
</main>
<footer class="voet">
  <p>Openworld Engine ${x(versie)}. Kaartgegevens: Kadaster en PDOK (BGT, BAG, 3D Basisvoorziening, AHN, luchtfoto), OpenStreetMap-bijdragers, Rijkswaterstaat. De volledige lijst staat in <a href="${REPO}/blob/main/game/licenties.txt">licenties.txt</a> en <a href="${REPO}/blob/main/NOTICE">NOTICE</a>.</p>
  <p>Namen van winkels en bedrijven in een stad komen uit open gegevens. Er is geen band met deze bedrijven.</p>
</footer>
<script src="start/start.js" defer></script>
</body>
</html>
`;
}
