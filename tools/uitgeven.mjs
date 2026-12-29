// Schrijft een stad als losse map, klaar voor een eigen repository met GitHub Pages (docs/STADSPAKKET.md).
// node tools/compileer.mjs uitgeven <stad> <map> [--zonder-code]
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { kijkLijst } from '../game/engine/kern/bron/nakijken.js';

const html = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const lees = p => JSON.parse(readFileSync(p, 'utf8'));
/** alle bestanden onder een map, als paden met schuine strepen; zonder verborgen bestanden */
const lijst = (map, voor = '') =>
  readdirSync(map, { withFileTypes: true })
    .filter(d => !d.name.startsWith('.'))
    .flatMap(d => (d.isDirectory() ? lijst(join(map, d.name), voor + d.name + '/') : [voor + d.name]))
    .sort();

/** wat er op de bladzijde en in de leesmij komt te staan */
function teksten(stad, info, code) {
  const kop = `${stad.naam}, een stad voor de ${info.naam}`,
    versie = stad.versie || '1.0.0',
    bron = [
      ...(stad.bronnen || []).map(b => (typeof b === 'string' ? b : [b.naam, b.licentie].filter(Boolean).join(', '))),
      ...(stad.bron === 'nl'
        ? [
            'BGT, BAG, AHN en luchtfoto: Kadaster, PDOK en Het Waterschapshuis',
            'Kaartgegevens: © OpenStreetMap-bijdragers (ODbL)',
          ]
        : []),
    ];
  return { kop, versie, bron, code };
}

export function geefUit({ id, naar, wortel, code = true }) {
  const van = join(wortel, 'game/steden', id || '-');
  if (!/^[a-z0-9-]+$/.test(id || '') || !existsSync(join(van, 'stad.json')))
    throw new Error(`geen stad "${id}" in game/steden`);
  if (!naar) throw new Error('geef de map op: node tools/compileer.mjs uitgeven <stad> <map>');
  const uit = resolve(naar);
  if (uit.startsWith(resolve(wortel, 'game'))) throw new Error('kies een map buiten game/');
  const stad = lees(join(van, 'stad.json')),
    info = lees(join(wortel, 'game/engine/versie.json'));
  if (stad.data && stad.data !== `steden/${id}/data/`)
    throw new Error(`${stad.naam} leent de kaart van een andere stad en kan niet los`);

  // een map die er al is: alleen vervangen wat een vorige keer hier is neergezet, de rest (.git, eigen bestanden) blijft
  if (existsSync(uit) && readdirSync(uit).some(n => !n.startsWith('.'))) {
    const vorig = existsSync(join(uit, 'pack.json')) ? lees(join(uit, 'pack.json')) : null;
    if (vorig?.id !== id) throw new Error(`${uit} is niet leeg en bevat niet deze stad`);
    const k = kijkLijst(vorig);
    for (const p of [...k.bestanden.map(b => b.pad), ...k.code]) rmSync(join(uit, p), { force: true });
  }

  const bestanden = [];
  let totaal = 0;
  const zet = (p, b) => {
    mkdirSync(dirname(join(uit, p)), { recursive: true });
    writeFileSync(join(uit, p), b);
  };
  for (const p of lijst(van)) {
    if (p === 'pack.json' || p === 'pijplijn.json' || (!code && /\.m?js$/.test(p))) continue;
    let b = readFileSync(join(van, p));
    if (p === 'stad.json' && !code) {
      const { code: _c, hal: _h, ...rest } = stad;
      b = Buffer.from(JSON.stringify(rest, null, 2) + '\n');
    }
    zet(p, b);
    totaal += b.length;
    bestanden.push({ pad: p, grootte: b.length, hash: createHash('sha256').update(b).digest('hex').slice(0, 32) });
  }
  const T = teksten(stad, info, code),
    pack = {
      formaat: 1,
      id,
      naam: stad.naam,
      regio: stad.regio || '',
      beschrijving:
        stad.beschrijving ||
        lees(join(wortel, 'game/steden/steden.json')).steden.find(s => s.id === id)?.beschrijving ||
        '',
      maker: stad.maker || '',
      licentie: stad.licentie || 'zie LICENSE en NOTICE',
      bron: stad.bron || 'nl',
      bronvermelding: T.bron,
      versie: T.versie,
      engineMin: stad.engineMin || '2.0.0',
      aantalBestanden: bestanden.length,
      totaalBytes: totaal,
      bestanden,
    };
  const k = kijkLijst(pack, { engine: info.versie });
  if (k.fouten.length) throw new Error(`de stad voldoet niet aan het formaat: ${k.fouten.join('; ')}`);
  zet('pack.json', JSON.stringify(pack, null, 1) + '\n');
  zet('.nojekyll', '');
  for (const n of ['LICENSE', 'NOTICE']) zet(n, readFileSync(join(wortel, n)));
  zet('licenties.txt', readFileSync(join(wortel, 'game/licenties.txt'))); // waar de gegevens vandaan komen, ook per stad
  const mb = Math.round(totaal / 1e6);
  zet(
    'README.md',
    `# ${T.kop}

Versie ${T.versie}, ${bestanden.length} bestanden, ${mb} MB. Gemaakt met \`node tools/compileer.mjs uitgeven ${id} <map>\`; verander hier niets met de hand, want dan kloppen de controlegetallen in \`pack.json\` niet meer.

## Spelen

Open het spel, ga naar Instellingen, "Bijwerken of iets toevoegen", en vul bij "Stad toevoegen" het adres van deze repository in (\`eigenaar/naam\`). GitHub Pages moet aan staan: Settings, Pages, Deploy from a branch, \`main\`, \`/ (root)\`.
${code ? '\nDe bestanden die op `.js` eindigen zijn eigen code van de stad. Die draait alleen in een starter die deze stad vertrouwt; wie de stad zelf toevoegt krijgt alleen de gegevens.\n' : ''}
## Bronnen en licentie

${T.bron.map(b => `- ${b}`).join('\n')}

Zie \`LICENSE\`, \`NOTICE\` en \`licenties.txt\`. Kaartgegevens houden de licentie van hun bron.
`
  );
  zet(
    'index.html',
    `<!DOCTYPE html>
<html lang="nl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${html(T.kop)}</title>
<style>body{font:17px/1.6 system-ui,sans-serif;max-width:38rem;margin:3rem auto;padding:0 1.2rem;color:#1c2733}code{background:#eef1f4;padding:.1em .35em;border-radius:3px;overflow-wrap:anywhere}</style>
<h1>${html(stad.naam)}</h1>
<p>${html(pack.beschrijving || T.kop)}</p>
<p>Dit is een stadspakket voor de ${html(info.naam)}: versie ${html(T.versie)}, ${mb} MB. Je speelt het niet op deze bladzijde.</p>
<p>Zo zet je de stad in het spel: open Instellingen, kies "Bijwerken of iets toevoegen" en vul dit adres in:</p>
<p><code id="adres">pack.json</code></p>
<h2>Bronnen</h2>
<ul>${T.bron.map(b => `<li>${html(b)}</li>`).join('')}</ul>
<p>Zie <a href="LICENSE">LICENSE</a> <a href="NOTICE">NOTICE</a> en <a href="licenties.txt">licenties.txt</a>.</p>
<script>document.getElementById('adres').textContent = new URL('pack.json', location.href).href;</script>
</html>
`
  );
  return { uit, aantal: bestanden.length, totaal, code: k.code };
}
