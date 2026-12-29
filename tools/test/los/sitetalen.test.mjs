// De pagina's van de sites in elke taal: alle sleutels vertaald, niets half ingevuld, ankers en taallinks kloppen, geen woorden uit de andere taal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TALEN as STADTALEN, tekst } from '../../../site/teksten.mjs';
import { pagina as stadspagina, weg } from '../../../site/pagina.mjs';
import { STADSITES, STARTER } from '../../../site/steden.mjs';
import { TALEN as ENGINETALEN } from '../../../site/engine/teksten.mjs';
import { pagina as enginepagina } from '../../../site/engine/pagina.mjs';

const lees = async p => JSON.parse(await readFile(new URL('../../../' + p, import.meta.url), 'utf8')),
  plan = await lees('tools/beelden.json'),
  { steden } = await lees('game/steden/steden.json');

/** alle sleutels van een set teksten, ook in lijsten: [['nav.steden', 'Steden'], ...] */
const plat = (o, voor = '') =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? plat(v, voor + k + '.') : [[voor + k, v]]));
/** ookHier staat alleen bij de andere talen; over.<stad> komt in het Nederlands uit steden.json */
const EIGEN = /^(ookHier$|steden\.over\.)/;
/** de tekst van een pagina zonder script en zonder stukken die zelf zeggen dat ze in een andere taal zijn */
const leesbaar = (h, taal) =>
  h
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<(p|div|a) [^>]*?\slang="([a-z]+)"[^>]*>[\s\S]*?<\/\1>/g, (s, _, l) => (l === taal ? s : ' '))
    .replace(/\s(?:alt|aria-label|content|placeholder|data-onder|title)="([^"]*)"/g, '>$1<')
    .replace(/<[^>]*>/g, ' ');
const VREEMD = {
  en: /\b(het|een|van|niet|ook|naar|waar|zelf|met|voor|wordt|staan|zijn|jouw|deze)\b/gi,
  nl: /\b(the|and|with|your|from|that|this|which|there|where|are)\b/gi,
};

/** x zoals tools/site.mjs hem maakt, zonder de bestanden */
const pad = (map, taal) => (taal === STADTALEN[0].taal ? map : `${map}${taal}/`);
const stad = (S, taal) => {
  const B = STADSITES.find(q => q.id === S.buur);
  return {
    basis: S.adres,
    pad: pad(S.map, taal),
    talen: STADTALEN.map(q => ({ ...q, pad: pad(S.map, q.taal) })),
    spel: S.spel,
    deel: S.deel,
    icoon: S.icoon,
    buur: { ...B, adres: B.adres + pad('/', taal), spel: B.adres + '/spel/' },
    starter: pad(STARTER, taal),
    vast: n => '/vast/' + n,
    maten: {},
    toneel: (S.id === 'nieuwegein' ? plan.beelden : plan[S.id]).filter(b => b.nl),
    offline: false,
    jaar: 2026,
    groot: { start: '40 MB', zip: '300 MB' },
  };
};
const PAGINAS = [
  ...STADSITES.flatMap(S =>
    STADTALEN.map(({ taal }) => [`${S.id} ${taal}`, taal, stadspagina(tekst(taal, S.id), stad(S, taal)), STADTALEN])
  ),
  ...ENGINETALEN.map(t => [`engine ${t.taal}`, t.taal, enginepagina({ steden, versie: '1.0.0' }, t), ENGINETALEN]),
];

for (const [naam, TALEN] of [
  ['stadssites', STADTALEN],
  ['uitlegpagina', ENGINETALEN],
])
  test(`${naam}: elke taal heeft dezelfde sleutels, en geen lege`, () => {
    const eerst = plat(TALEN[0]).filter(([k]) => !EIGEN.test(k));
    for (const t of TALEN.slice(1)) {
      const deze = new Map(plat(t).filter(([k]) => !EIGEN.test(k)));
      assert.deepEqual([...deze.keys()].sort(), eerst.map(([k]) => k).sort());
      for (const [k, v] of eerst) assert.equal(!deze.get(k), !v, `${t.taal}: ${k}`);
      assert.ok(t.ookHier, `${t.taal}: ookHier`);
    }
  });

test('beelden hebben een onderschrift in elke taal', () => {
  for (const b of [...plan.beelden, ...STADSITES.flatMap(S => plan[S.id] || [])].filter(b => b.nl))
    for (const { taal } of STADTALEN) assert.ok(b[taal]?.onder && b[taal].alt, `${b.naam} ${taal}`);
});

for (const [naam, taal, h, TALEN] of PAGINAS)
  test(`${naam}: ingevuld, in één taal, met kloppende ankers en taallinks`, () => {
    const zichtbaar = leesbaar(h, taal);
    assert.doesNotMatch(zichtbaar, /undefined|\[object|\{[a-z]+\}/);
    assert.match(h, new RegExp(`<html lang="${taal}">`));
    const ids = new Set([...h.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    for (const [, a] of h.matchAll(/href="(?:\/(?:[a-z]+\/)*)?#([^"]+)"/g)) assert.ok(ids.has(a), `anker #${a}`);
    const talen = [...h.matchAll(/<link rel="alternate" hreflang="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(talen, [...TALEN.map(t => t.taal), 'x-default']);
    // namen blijven zoals ze zijn
    const over = zichtbaar.replace(/openworld-(stad|spel)|LEES MIJ\.txt|under Over/g, ' ');
    assert.deepEqual(
      [...over.matchAll(VREEMD[taal] || /$^/g)].map(m => over.slice(Math.max(0, m.index - 25), m.index + 25).trim()),
      []
    );
  });

test('de pagina voor een onbekend adres staat er in elke taal op', () => {
  const alle = STADTALEN.map(({ taal }) => tekst(taal, 'nieuwegein')),
    h = weg(alle, stad(STADSITES[0], alle[0].taal));
  for (const t of alle) assert.ok(h.includes(t.weg.titel));
  assert.doesNotMatch(h, /undefined|hreflang="x-default"/);
});
