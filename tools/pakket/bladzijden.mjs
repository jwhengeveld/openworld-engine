// De leesmij, de bladzijde en de knop bij een pakket. Ze worden bij elk `uitgeven` ververst zolang het merkteken erin staat; haal je dat weg, dan
// blijft het bestand van jou.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const MERK = '<!-- gemaakt met uitgeven; haal deze regel weg als je het zelf wilt bijhouden -->';
const ENGINE = 'https://github.com/jwhengeveld/openworld-engine',
  AANBOD = `${ENGINE}/blob/main/docs/AANBOD.md`,
  FORMAAT = `${ENGINE}/blob/main/docs/STADSPAKKET.md`,
  SPEL = 'https://jwhengeveld.github.io/openworld-engine/spel/',
  SOORT = {
    land: { een: 'een landpakket', de: 'het landpakket', kop: 'Gebruik dit land', onderwerp: 'openworld-land' },
    stad: { een: 'een stad', de: 'de stad', kop: 'Speel deze stad', onderwerp: 'openworld-stad' },
    spel: { een: 'een spel', de: 'het spel', kop: 'Speel dit spel', onderwerp: 'openworld-spel' },
    uitbreiding: {
      een: 'een uitbreiding',
      de: 'de uitbreiding',
      kop: 'Gebruik deze uitbreiding',
      onderwerp: 'openworld-uitbreiding',
    },
    bundel: {
      een: 'een bundel',
      de: 'de bundel',
      kop: 'Bekijk deze bundel',
      onderwerp: 'openworld-stad`, `openworld-spel` en/of `openworld-uitbreiding',
    },
  },
  html = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`),
  naamVan = m => (typeof m === 'object' ? m?.naam : m) || '';

/** eigenaar/naam uit het veld repository, of een voorbeeld */
export const repoVan = p =>
  /github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(p.repository || '')?.[1] || `jouw-naam/${p.id}`;
export const speelLink = p => `${SPEL}?pakket=${repoVan(p)}`;

const knop =
  t => `<svg xmlns="http://www.w3.org/2000/svg" width="232" height="44" viewBox="0 0 232 44" role="img" aria-label="${html(t)}">
<path d="M0 0h212l20 22-20 22H0z" fill="#f4b91d"/>
<text x="18" y="29" font-family="Arial,sans-serif" font-size="18" font-weight="700" fill="#0d1216">${html(t)}</text>
</svg>
`;
/** hoe een pakket en de engine samenwerken, als losse alinea's: dezelfde tekst in de leesmij en op de bladzijde */
const werking = (p, repo) => {
  const S = SOORT[p.soort || 'stad'];
  return [
    `Deze repository bevat alleen ${S.de}. Het spel zelf, de Openworld Engine, staat ergens anders en verandert hier niet door.`,
    'In `pack.json` staat van elk bestand de grootte en een controlegetal (SHA-256). Het spel leest eerst die lijst en haalt daarna alleen op wat het nog niet heeft. Elk bestand wordt nagekeken en dan op het apparaat van de speler bewaard. Er zit geen server tussen: de bestanden komen rechtstreeks van hier.',
    'Staat er in `pack.json` een hoger nummer bij `versie`, dan biedt het spel de nieuwe versie aan wie dit pakket al heeft. Alleen de bestanden die veranderd zijn worden opnieuw opgehaald.',
    `\`engineMin\`${p.engineMin ? ` (hier ${p.engineMin})` : ''} is de laagste versie van de engine waarmee dit werkt. Een ouder spel weigert het pakket en zegt waarom.`,
    `Iedereen kan dit pakket toevoegen door in het spel \`${repo}\` in te vullen. In de lijst van goedgekeurde steden en spellen, die het spel zelf laat zien, komt het pas als de maker van de engine het in \`aanbod.json\` van de engine zet.`,
  ];
};
const EN = {
  land: { a: 'a country pack', the: 'the country pack', topic: '`openworld-land`' },
  stad: { a: 'a city', the: 'the city', topic: '`openworld-stad`' },
  spel: { a: 'a game', the: 'the game', topic: '`openworld-spel`' },
  uitbreiding: { a: 'an extension', the: 'the extension', topic: '`openworld-uitbreiding`' },
  bundel: {
    a: 'a bundle',
    the: 'the bundle',
    topic: '`openworld-stad`, `openworld-spel` and/or `openworld-uitbreiding`',
  },
};
/** dezelfde inhoud in het Engels, onder de Nederlandse tekst van de leesmij */
function english(p, repo, pages, code, mb) {
  const S = EN[p.soort || 'stad'];
  return `## English

${p.beschrijvingen?.en || `${p.naam}, ${S.a} for the Openworld Engine.`}

Version ${p.versie}${mb ? `, ${mb}` : ''}. Made by ${naamVan(p.maker) || 'an unknown maker'} for the [Openworld Engine](${ENGINE}).

### Playing

Use the button above, or open the game, go to Settings, "Manage cities, games and extensions", then "Add your own from GitHub" and enter \`${repo}\`.
${code ? "\nThis package contains its own code. It runs in the player's game and can do everything the game can. The player is told before adding it and can switch it off.\n" : ''}
### How this works with the engine

This repository holds only ${S.the}; the game itself, the Openworld Engine, lives elsewhere. \`pack.json\` lists every file with its size and SHA-256 checksum. The game reads that list first, downloads only what it does not have yet, checks each file and stores it on the player's device. A higher \`version\` (\`versie\`) is offered as an update. \`engineMin\` is the oldest engine version this works with.

More: [package format](${ENGINE}/blob/main/docs/en/PACKAGES.md) and [the catalogue](${ENGINE}/blob/main/docs/en/CATALOGUE.md).

### For the maker

1. Change what you like and raise \`versie\` in \`pack.json\`.
2. In the engine folder run \`node tools/compileer.mjs uitgeven <this folder>\` and then \`node tools/compileer.mjs nakijken <this folder>\`.
3. Push and switch on GitHub Pages once (branch \`main\`, \`/ (root)\`). The package is then at \`https://${pages}/\`.
4. Add the topic ${S.topic} to the repository, so it shows up in the game's list of others. No approval is needed.
`;
}
const licentieRegels = l =>
  typeof l === 'object' && l ? Object.entries(l).map(([k, v]) => `- ${k}: ${v}`) : [`- ${l || 'nog niet ingevuld'}`];

function leesmij(p, mb) {
  const S = SOORT[p.soort || 'stad'],
    repo = repoVan(p),
    pages = `${repo.split('/')[0].toLowerCase()}.github.io/${repo.split('/')[1]}`,
    code = p.code || p.spellen?.length;
  return `${MERK}
# ${p.naam}

${p.beschrijving || `${p.naam}, ${S.een} voor de Openworld Engine.`}

[![${S.kop}](knop.svg)](${speelLink(p)})

Versie ${p.versie}${mb ? `, ${mb}` : ''}. Gemaakt door ${naamVan(p.maker) || 'een onbekende maker'} voor de [Openworld Engine](${ENGINE}).

## Spelen

Klik op de knop, of open het spel, kies bij Instellingen "Steden, spellen en uitbreidingen beheren" en dan "Zelf toevoegen via GitHub". Vul \`${repo}\` in.
${p.spellen?.length ? `\nSpellen in dit pakket: ${p.spellen.map(s => s.naam + (s.volwassen || s.geheim ? ' (18+)' : '')).join(', ')}.\n` : ''}${p.delen?.length ? `\nIn deze bundel:\n\n${p.delen.map(d => `- ${d.naam} (${d.soort})${d.desc ? `: ${d.desc}` : ''}`).join('\n')}\n` : ''}${code ? '\nDit pakket bevat eigen code. Die draait in het spel bij de speler en kan alles wat het spel kan. De speler ziet dat voor het toevoegen en kan de code bij Instellingen uitzetten.\n' : ''}
## Hoe dit met de engine werkt

${werking(p, repo).join('\n\n')}

Meer hierover: [het formaat van een pakket](${FORMAAT}) en [het aanbod](${AANBOD}).

## Voor de maker

1. Wijzig wat je wilt en hoog \`versie\` op in \`pack.json\`${p.soort === 'stad' || !p.soort ? ' en `stad.json`' : ''}.
2. Draai in de map van de engine \`node tools/compileer.mjs uitgeven <deze map>\` en daarna \`node tools/compileer.mjs nakijken <deze map>\`. Zonder de eerste stap kloppen de controlegetallen niet meer.
3. Push. Zet eenmalig GitHub Pages aan: Settings, Pages, Deploy from a branch, \`main\`, \`/ (root)\`. Het pakket staat dan op \`https://${pages}/\`.
4. Zet eenmalig bij About (het tandwiel op de voorpagina van de repository) het onderwerp \`${S.onderwerp}\`. Dan verschijnt het vanzelf in het spel in de lijst van anderen. Goedkeuring is niet nodig.

## Bronnen en licentie

${[...(p.bronvermelding || []).map(b => `- ${b}`)].join('\n') || '- geen bronnen van anderen opgegeven'}

${licentieRegels(p.licentie).join('\n')}

Zie ook \`LICENSE\`. Kaartgegevens houden de licentie van hun bron.

---

${english(p, repo, pages, code, mb)}`;
}

const bladzij = (p, mb) => `<!DOCTYPE html>
${MERK}
<html lang="nl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${html(p.naam)}</title>
<style>body{font:17px/1.6 system-ui,sans-serif;max-width:38rem;margin:3rem auto;padding:0 1.2rem;color:#0c2350}a{color:#0b3f9e}code{background:#eef1f6;padding:.1em .35em;border-radius:3px;overflow-wrap:anywhere}</style>
<h1>${html(p.naam)}</h1>
<p>${html(p.beschrijving || '')}</p>
<p><a id="speel" href="${html(speelLink(p))}"><img src="knop.svg" width="232" height="44" alt="${SOORT[p.soort || 'stad'].kop}"></a></p>
<p>Dit is ${SOORT[p.soort || 'stad'].een} voor de <a href="${ENGINE}">Openworld Engine</a>: versie ${html(p.versie)}${mb ? `, ${mb}` : ''}, van ${html(naamVan(p.maker) || 'een onbekende maker')}.</p>
<p>In een andere versie van het spel vul je bij Instellingen dit adres in: <code id="adres">pack.json</code></p>
<h2>Hoe dit met de engine werkt</h2>
${werking(p, repoVan(p))
  .map(t => `<p>${html(t).replace(/`([^`]+)`/g, '<code>$1</code>')}</p>`)
  .join('\n')}
<p>Meer hierover: <a href="${FORMAAT}">het formaat van een pakket</a> en <a href="${AANBOD}">het aanbod</a>.</p>
<h2>Bronnen</h2>
<ul>${(p.bronvermelding || []).map(b => `<li>${html(b)}</li>`).join('') || '<li>geen bronnen van anderen opgegeven</li>'}</ul>
<script>document.getElementById('adres').textContent = new URL('pack.json', location.href).href;</script>
</html>
`;

/** schrijft README.md, index.html, knop.svg en .nojekyll; wat de maker zelf schreef blijft staan */
export function zetBladzijden(map, p) {
  const n = p.totaalBytes || 0,
    mb = n ? `${n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + ' kB' : Math.round(n / 1e6) + ' MB'}` : '',
    zet = (naam, tekst, altijd) => {
      const f = join(map, naam);
      if (altijd || !existsSync(f) || readFileSync(f, 'utf8').includes(MERK)) writeFileSync(f, tekst);
    };
  zet('README.md', leesmij(p, mb));
  zet('index.html', bladzij(p, mb));
  zet('knop.svg', knop(SOORT[p.soort || 'stad'].kop), true);
  zet('.nojekyll', '', true);
}
