// De downloads op de voorpagina: het juiste bestand bij elke knop, op patroon.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kiesApparaat, kiesBestanden, omschrijving } from '../../../site/engine/downloads.js';
import { TALEN } from '../../../site/engine/teksten.mjs';

const maak = L => ({
  tag_name: 'v2.4.0',
  published_at: '2026-12-29T12:06:09Z',
  assets: L.map(name => ({
    name,
    size: 332842436,
    browser_download_url: `https://github.com/x/y/releases/download/v2.4.0/${name}`,
  })),
});
const ALLES = [
  'latest-mac.yml',
  'latest.yml',
  'Nieuwegein-2.4.0-mac-arm64.dmg.blockmap',
  'Nieuwegein-2.4.0-mac-x64.dmg',
  'Nieuwegein-2.4.0-mac-arm64.dmg',
  'Nieuwegein-2.4.0-mac-arm64.zip',
  'Nieuwegein-Setup-2.4.0-win-x64.exe.blockmap',
  'Nieuwegein-Setup-2.4.0-win-x64.exe',
  'nieuwegein-switch-nsp-kit.zip',
  'nieuwegein.nro',
  'OpenworldEngine-2.4.0-android-licht.apk',
  'OpenworldEngine-Nieuwegein-2.4.0-android.apk',
];

test('elke knop krijgt zijn bestand, geen blockmap, zip of andere chip', () => {
  const B = kiesBestanden(maak(ALLES));
  assert.deepEqual(Object.fromEntries(Object.entries(B).map(([k, b]) => [k, b.naam])), {
    mac: 'Nieuwegein-2.4.0-mac-arm64.dmg',
    win: 'Nieuwegein-Setup-2.4.0-win-x64.exe',
    android: 'OpenworldEngine-Nieuwegein-2.4.0-android.apk',
    androidLicht: 'OpenworldEngine-2.4.0-android-licht.apk',
    nro: 'nieuwegein.nro',
    nsp: 'nieuwegein-switch-nsp-kit.zip',
  });
});
test('andere namen en ontbrekende bestanden', () => {
  const B = kiesBestanden(maak(['Openworld-3.0.0-mac-arm64.dmg', 'Openworld.apk']));
  assert.equal(B.mac.naam, 'Openworld-3.0.0-mac-arm64.dmg');
  assert.equal(B.win, undefined);
  assert.deepEqual(kiesBestanden(null), {});
  assert.deepEqual(
    kiesBestanden({ assets: [{ name: 'a.exe', browser_download_url: 'https://elders.example/a.exe' }] }),
    {}
  );
});
test('versie, grootte en datum', () => {
  const R = maak(ALLES),
    [nl, en] = TALEN.map(t => t.script);
  assert.equal(omschrijving(R, kiesBestanden(R).mac, nl, 'nl'), 'versie 2.4.0, 333 MB, 29 december 2026');
  assert.equal(omschrijving(R, kiesBestanden(R).mac, en, 'en'), 'version 2.4.0, 333 MB, 29 December 2026');
  assert.match(omschrijving(R, { grootte: 6507423 }, nl, 'nl'), /6,5 MB/);
});
test('het apparaat van de bezoeker', () => {
  const ua = (userAgent, maxTouchPoints = 0) => kiesApparaat({ userAgent, maxTouchPoints });
  assert.equal(ua('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'), 'mac');
  assert.equal(ua('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), 'web');
  assert.equal(ua('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'win');
  assert.equal(ua('Mozilla/5.0 (Linux; Android 16)', 5), 'android');
  assert.equal(ua('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0)', 5), 'web');
  assert.equal(ua('Mozilla/5.0 (X11; Linux x86_64)'), 'web');
});
