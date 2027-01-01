// Het land moet bekend zijn voordat kern/land.js gelezen wordt. Alles wat main.js daarvoor al binnenhaalt mag dat bestand dus niet raken.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
const SPEL = resolve(import.meta.dirname, '../../../game'),
  NIET = ['engine/kern/land.js', 'engine/kern/stad.js'];

/** de weg van een bestand naar een verboden bestand, over gewone imports (await import telt niet: dat is later) */
function weg(pad, gezien = new Set()) {
  const hier = relative(SPEL, pad);
  if (NIET.includes(hier)) return [hier];
  if (gezien.has(pad)) return null;
  gezien.add(pad);
  const t = readFileSync(pad, 'utf8');
  for (const m of t.matchAll(/^\s*(?:import|export)\s(?:[^;'"]*?\sfrom\s*)?['"](\.[^'"]+)['"]/gm)) {
    const r = weg(resolve(dirname(pad), m[1]), gezien);
    if (r) return [hier, ...r];
  }
  return null;
}
// main.js zelf, en wat het ophaalt voordat globalThis.STAD en globalThis.LAND gezet zijn
const main = readFileSync(join(SPEL, 'main.js'), 'utf8'),
  eerst = main.slice(0, main.indexOf('globalThis.LAND =')),
  // deze twee vensters mogen het wel: daarna begint de pagina opnieuw
  OPNIEUW = ['spellen/scherm/toevoegen.js', 'spellen/scherm/kiesstad.js'],
  lijst = ['main.js', ...[...eerst.matchAll(/import\('\.\/([^']+)'\)/g)].map(m => m[1])];
test('wat voor het land geladen wordt leest kern/land.js en kern/stad.js niet', () => {
  assert.ok(lijst.includes('engine/kern/bron/landladen.js') && lijst.includes('spellen/scherm/eigenstad.js'));
  for (const f of new Set(lijst))
    if (!OPNIEUW.includes(f)) assert.equal(weg(join(SPEL, f)), null, `${f} haalt te vroeg het land of de stad binnen`);
});
test('na de twee vensters begint de pagina opnieuw', () => {
  assert.match(eerst, /toonToevoegen\([\s\S]{0,200}location\.replace\(u\)[^\n]*\n\s*await new Promise\(\(\) => \{\}\)/);
  assert.match(
    readFileSync(join(SPEL, 'spellen/scherm/kiesstad.js'), 'utf8'),
    /await toonStappen\([^\n]*\n\s*await new Promise\(\(\) => \{\}\)/
  );
});
test('een stad wordt in het spel overal met haar losse delen gelezen', () => {
  for (const f of ['main.js', 'spellen/scherm/eigenstad.js', 'spellen/scherm/stappen.js']) {
    const t = readFileSync(join(SPEL, f), 'utf8');
    assert.match(t, /stadUitPakket/, f);
    assert.doesNotMatch(t, /cityPackGet\([^)]*stad\.json/, f);
  }
});
