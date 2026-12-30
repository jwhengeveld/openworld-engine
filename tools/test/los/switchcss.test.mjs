// De vertaling van css naar wat Brewser op de Switch kent (tools/switch/css.js).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { selectors, voorBrewser } from '../../switch/css.js';

const WORTEL = join(import.meta.dirname, '../../..'),
  css = t => voorBrewser(t).css.trim();

test('selectors: :is, :where en een lange :not worden losse regels', () => {
  const s = t => selectors(t, new Map());
  assert.deepEqual(s('#a :is(b,.c) i'), ['#a b i', '#a .c i']);
  assert.deepEqual(s('.x:not(.a,.b)'), ['.x:not(.a):not(.b)']);
  assert.deepEqual(s('.a:is(button)'), ['button.a']);
  assert.deepEqual(s('a:focus-visible'), ['a.ng-focus']);
  assert.deepEqual(s('input::placeholder'), []);
});
test(':has wordt een klasse, met wat ervoor nodig is om hem bij te houden', () => {
  const { css: uit, heeft } = voorBrewser('#hud:has(#card:not([hidden])) #help{opacity:0}');
  assert.equal(heeft.length, 1);
  assert.equal(heeft[0].basis, '#hud');
  assert.deepEqual(heeft[0].binnen, ['#card:not([hidden])']);
  assert.equal(uit.trim(), `#hud.${heeft[0].klas} #help{opacity:0}`);
});
test('eigenschappen: nullen, inline-maten, regelhoogte en eenmalige animaties', () => {
  assert.equal(css('a{margin:.5em -.2em}'), 'a{margin:0.5em -0.2em}');
  assert.equal(css('a{padding-inline:4px 8px}'), 'a{padding-left:4px;padding-right:8px}');
  assert.equal(css('a{line-height:1}'), 'a{line-height:1.16}');
  assert.equal(css('a{animation:in .4s ease}'), 'a{animation:none}');
  assert.equal(css('a{animation:sirene 1s infinite}'), 'a{animation:sirene 1s infinite}');
});
test('in de css van het spel blijft niets staan wat Brewser een regel kost', () => {
  for (const f of readdirSync(join(WORTEL, 'game/css')).filter(n => /^[^.].*\.css$/.test(n))) {
    const uit = css(readFileSync(join(WORTEL, 'game/css', f), 'utf8')).replace(/"[^"]*"/g, '""');
    assert.doesNotMatch(uit, /:(is|where|has|focus-visible|only-child)\b|:not\([^()]*,/, f);
  }
});
