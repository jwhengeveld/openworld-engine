// De lange stedenlijst: land uit de regio, groepen, zoeken, en de links waarmee je een stad deelt.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STARTER,
  deelLink,
  landNaam,
  pakketVan,
  past,
  perLand,
  regioTekst,
  streekEnLand,
} from '../../../game/engine/kern/bron/stadlijst.js';

const site = new URL('https://stad.voorbeeld.nl/'),
  app = new URL('https://localhost/'),
  vraag = u => new URL(u).searchParams;

test('streek en land komen uit de regio', () => {
  assert.deepEqual(streekEnLand('Utrecht, NL'), { streek: 'Utrecht', land: 'NL' });
  assert.deepEqual(streekEnLand('DE'), { streek: '', land: 'DE' });
  assert.deepEqual(streekEnLand('Proefstad'), { streek: 'Proefstad', land: '' });
  assert.deepEqual(streekEnLand(undefined), { streek: '', land: '' });
  assert.equal(landNaam('DE', 'nl'), 'Duitsland');
  assert.equal(regioTekst('Massachusetts, US', 'en'), 'Massachusetts, United States');
  assert.equal(regioTekst('Hier', 'nl'), 'Hier');
});

test('per land op naam, zonder land achteraan', () => {
  const G = perLand(
    [
      { naam: 'Zwolle', regio: 'Overijssel, NL' },
      { naam: 'Ergens', regio: '' },
      { naam: 'Berlijn', regio: 'DE' },
      { naam: 'Amersfoort', regio: 'Utrecht, NL' },
    ],
    'nl'
  );
  assert.deepEqual(
    G.map(g => [g.naam, g.steden.map(s => s.naam)]),
    [
      ['Duitsland', ['Berlijn']],
      ['Nederland', ['Amersfoort', 'Zwolle']],
      ['', ['Ergens']],
    ]
  );
});

test('zoeken let niet op accenten of hoofdletters', () => {
  assert.ok(past('Zürich Zwitserland', 'zurich'));
  assert.ok(past('Boston Massachusetts, Verenigde Staten', 'staten bos'));
  assert.ok(past('Boston', ''));
  assert.ok(!past('Boston', 'berlijn'));
});

test('deellinks', () => {
  const s = { id: 'dorp', naam: 'Dorp', pakket: 'iemand/dorp' };
  // uit het aanbod: het korte adres, op deze site of (in een app) op de starter
  assert.equal(deelLink(s, { inAanbod: true, loc: site }), 'https://stad.voorbeeld.nl/?stad=dorp');
  assert.equal(deelLink(s, { inAanbod: true, loc: app }), STARTER + '?stad=dorp');
  // een site zonder aanbod kent die stad niet: dan de starter
  assert.equal(deelLink(s, { inAanbod: true, uit: true, loc: site }), STARTER + '?stad=dorp');
  assert.equal(deelLink(s, { ingebouwd: true, uit: true, loc: site }), 'https://stad.voorbeeld.nl/?stad=dorp');
  // van iemand anders: het pakket, en zonder pakket geen link
  assert.equal(deelLink(s, { loc: site }), 'https://stad.voorbeeld.nl/?pakket=iemand/dorp');
  assert.equal(deelLink({ id: 'x', naam: 'X' }, { loc: site }), '');
  // zelfgemaakt: dezelfde plek
  const P = vraag(deelLink({ id: 'live-m338688-1512093-99', naam: 'Sydney' }, { loc: app }));
  assert.equal(P.get('plek'), '-33.8688,151.2093');
  assert.equal(P.get('naam'), 'Sydney');
  assert.equal(P.has('km'), false);
  assert.equal(vraag(deelLink({ id: 'live-520000-50000-15', naam: 'A' }, { loc: site })).get('km'), '1.5');
});

test('het pakket uit het bijwerkadres', () => {
  assert.equal(pakketVan('https://raw.githubusercontent.com/iemand/dorp/HEAD/pack.json'), 'iemand/dorp');
  assert.equal(pakketVan('https://iemand.github.io/dorp/pack.json'), 'iemand/dorp');
  assert.equal(pakketVan('https://cdn.jsdelivr.net/gh/iemand/dorp@v1.2/pack.json'), 'iemand/dorp@v1.2');
  assert.equal(pakketVan('https://voorbeeld.nl/dorp/pack.json'), 'https://voorbeeld.nl/dorp/');
  assert.equal(pakketVan('http://localhost/pack.json'), '');
  assert.equal(pakketVan(), '');
});
