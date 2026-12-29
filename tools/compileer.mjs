#!/usr/bin/env node
// Universele multi-platform compiler voor de Openworld Engine (5 targets + losse stadspakketten).
// Gebruik:
//   node tools/compileer.mjs status
//   node tools/compileer.mjs doctor
//   node tools/compileer.mjs test [stad] [--gl] [--tablet] [--alle] [--beeld <map>] [--json]   (statische controles en de rooktest)
//   node tools/compileer.mjs pack <stad>
//   node tools/compileer.mjs uitgeven <stad> <map> [--zonder-code]   (de stad als losse map voor een eigen repository, zie docs/STADSPAKKET.md)
//   node tools/compileer.mjs nakijken <map>   (klopt een stadspakket: lijst, paden, controlegetallen)
//   node tools/compileer.mjs browser [--stad <id>]
//   node tools/compileer.mjs mac
//   node tools/compileer.mjs win
//   node tools/compileer.mjs android
//   node tools/compileer.mjs switch [--stad <id>]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { geefUit } from './uitgeven.mjs';
import { inhoudFout, kijkLijst, schoneStad } from '../game/engine/kern/bron/nakijken.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const GAME_DIR = path.join(ROOT, 'game');
const DIST_DIR = path.join(ROOT, 'work', 'dist');

function readJson(p, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return fallback;
  }
}

function hasCmd(cmd, args = ['--version']) {
  const r = spawnSync(cmd, args, { stdio: 'ignore' });
  return r.status === 0;
}

function run(cmd, args, cwd = ROOT, env = process.env) {
  console.log(`> ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, { cwd, env, stdio: 'inherit' });
}

function copyClean(src, dst, filterFn = () => true) {
  fs.rmSync(dst, { recursive: true, force: true });
  fs.mkdirSync(dst, { recursive: true });
  const stack = [src];
  while (stack.length) {
    const cur = stack.pop();
    const rel = path.relative(src, cur);
    const target = rel ? path.join(dst, rel) : dst;
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      if (ent.name.startsWith('._')) continue;
      const from = path.join(cur, ent.name);
      const relChild = path.relative(src, from).replace(/\\/g, '/');
      if (!filterFn(relChild, ent.isDirectory())) continue;
      const to = path.join(target, ent.name);
      if (ent.isDirectory()) {
        fs.mkdirSync(to, { recursive: true });
        stack.push(from);
      } else if (ent.isFile()) {
        fs.copyFileSync(from, to);
      }
    }
  }
}

function getArgFlag(args, flag) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
}

function listCities() {
  const idx = readJson(path.join(GAME_DIR, 'steden', 'steden.json'), { steden: [] });
  return idx.steden || [];
}

function cmdStatus() {
  const eng = readJson(path.join(GAME_DIR, 'engine', 'versie.json'), { versie: '?' });
  const cities = listCities();
  const hasElectronBuilder = fs.existsSync(path.join(ROOT, 'desktop', 'node_modules', '.bin', 'electron-builder'));
  const hasCap =
    fs.existsSync(path.join(ROOT, 'android', 'node_modules', '.bin', 'cap')) ||
    hasCmd('npx', ['--no-install', 'cap', '--version']);
  const hasSwitch = hasCmd('aarch64-none-elf-gcc', ['--version']) || !!process.env.DEVKITPRO;

  console.log(`Openworld Engine v${eng.versie} (API v${eng.apiVersie ?? '?'})`);
  console.log(`Steden (${cities.length}): ${cities.map(c => `${c.id}@${c.versie || '1.0.0'}`).join(', ')}`);
  console.log('\nToolchains:');
  console.log(`  browser : ${hasCmd('node') ? 'OK' : 'ONTBREEKT'} (node ${process.version})`);
  console.log(`  python3 : ${hasCmd('python3') ? 'OK' : 'ONTBREEKT'}`);
  console.log(
    `  mac/win : ${hasElectronBuilder ? 'OK (desktop/node_modules)' : 'NIET GEÏNSTALLEERD (cd desktop && npm install)'}`
  );
  console.log(`  android : ${hasCap ? 'OK (Capacitor)' : 'NIET GEÏNSTALLEERD (cd android && npm install)'}`);
  console.log(`  switch  : ${hasSwitch ? 'OK (devkitPro)' : 'NIET GEÏNSTALLEERD (devkitPro/libnx)'}`);
}

function cmdPack(stadId) {
  const id = (stadId || '').trim().toLowerCase();
  if (!id) throw new Error('Geef een stad-id op: node tools/compileer.mjs pack <stad>');
  run('python3', ['tools/maak_stad.py', 'pack', id]);
  const stad = readJson(path.join(GAME_DIR, 'steden', id, 'stad.json'));
  const dataDir = stad?.data ? path.resolve(GAME_DIR, stad.data) : path.join(GAME_DIR, 'steden', id, 'data');
  if (fs.existsSync(path.join(dataDir, 'net.bin')) && fs.existsSync(path.join(dataDir, 'basis.bin'))) {
    run('python3', ['switch/tools/export_map.py', '--stad', id]);
  } else {
    console.log(`[pack] Switch-export overgeslagen voor ${id} (geen net.bin/basis.bin in ${dataDir}).`);
  }
}

function cmdUitgeven(id, naar, vlaggen) {
  const u = geefUit({ id, naar, wortel: ROOT, code: !vlaggen.includes('--zonder-code') });
  console.log(
    `Uitgegeven: ${u.uit} (${u.aantal} bestanden, ${(u.totaal / 1e6).toFixed(1)} MB, code: ${u.code.length || 'geen'})`
  );
}

/** kijkt een stadspakket op schijf na zoals het spel dat doet met een stad van een ander */
async function cmdNakijken(map) {
  if (!map) throw new Error('Geef de map van het pakket op: node tools/compileer.mjs nakijken <map>');
  const engine = readJson(path.join(GAME_DIR, 'engine', 'versie.json')).versie,
    k = kijkLijst(readJson(path.join(map, 'pack.json')), { engine }),
    fouten = [...k.fouten];
  if (!fouten.length)
    for (const b of k.bestanden) {
      const p = path.join(map, b.pad),
        f = fs.existsSync(p) ? await inhoudFout(b, new Uint8Array(fs.readFileSync(p))) : `${b.pad} ontbreekt`;
      if (f) fouten.push(f);
    }
  if (!fouten.length) fouten.push(...schoneStad(readJson(path.join(map, 'stad.json')), k.stad.id).fouten);
  for (const t of k.let) console.log(`  let op: ${t}`);
  for (const f of fouten) console.error(`  [FOUT] ${f}`);
  console.log(
    fouten.length
      ? `${fouten.length} fout(en)`
      : `Goed: ${k.stad.naam} v${k.stad.versie}, ${k.bestanden.length} bestanden`
  );
  process.exitCode = fouten.length ? 1 : 0;
}

function cmdBrowser(stadId) {
  const out = path.join(DIST_DIR, 'browser');
  console.log(`[browser] Bouw schone browser-distributie in ${out}...`);
  if (stadId) {
    run('python3', ['tools/maak_stad.py', 'pack', stadId]);
  }
  copyClean(GAME_DIR, out, rel => !/^proef.*\.html$/i.test(rel));
  console.log(`[browser] Klaar: ${out}`);
}

function cmdDesktop(target) {
  const desk = path.join(ROOT, 'desktop');
  if (!fs.existsSync(path.join(desk, 'node_modules', '.bin', 'electron-builder'))) {
    console.error(`[${target}] electron-builder ontbreekt. Voer eerst uit: cd desktop && npm install`);
    process.exitCode = 1;
    return;
  }
  const script = target === 'mac' ? 'dist:mac' : 'dist:win';
  run('npm', ['run', script], desk);
}

function cmdAndroid() {
  const sh = path.join(ROOT, 'android', 'build-android.sh');
  if (!fs.existsSync(sh)) {
    console.error('[android] android/build-android.sh ontbreekt.');
    process.exitCode = 1;
    return;
  }
  run('bash', [sh], path.join(ROOT, 'android'));
}

function cmdSwitch(stadId) {
  const cities = stadId ? [{ id: stadId }] : listCities();
  for (const c of cities) {
    const stad = readJson(path.join(GAME_DIR, 'steden', c.id, 'stad.json'));
    const dataDir = stad?.data ? path.resolve(GAME_DIR, stad.data) : path.join(GAME_DIR, 'steden', c.id, 'data');
    if (fs.existsSync(path.join(dataDir, 'net.bin')) && fs.existsSync(path.join(dataDir, 'basis.bin'))) {
      run('python3', ['switch/tools/export_map.py', '--stad', c.id]);
    }
  }
  if (!process.env.DEVKITPRO && !hasCmd('aarch64-none-elf-gcc')) {
    console.log(
      '[switch] devkitPro/libnx niet gevonden; alleen RomFS world.bin bestanden zijn geëxporteerd naar switch/romfs/cities/.'
    );
    return;
  }
  run('make', [], path.join(ROOT, 'switch'));
}

/** [naam, foutmelding of niets] per controle zonder browser; doctor en test delen deze lijst */
function statischeChecks(extra = []) {
  return [
    ['lagen.py', 'python3', ['tools/test/lagen.py']],
    ['imports.py', 'python3', ['tools/test/imports.py']],
    ['namen.sh', 'sh', ['tools/test/namen.sh']],
    ['losse toetsen', process.execPath, ['--test', 'tools/test/los/*.test.mjs']],
    ...extra,
  ].map(([label, cmd, args]) => {
    try {
      execFileSync(cmd, args, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
      return [label, null];
    } catch (e) {
      return [label, String(e.stdout || e.stderr || e.message).trim()];
    }
  });
}

/** eerst de controles zonder browser, dan het spel echt starten (tools/test/rook.mjs) */
function cmdTest(rest) {
  const vlaggen = [...rest];
  let stadId = vlaggen[0] && !vlaggen[0].startsWith('--') ? vlaggen.shift() : getArgFlag(vlaggen, '--stad');
  if (vlaggen.includes('--stad')) vlaggen.splice(vlaggen.indexOf('--stad'), 2);
  stadId ||= (listCities().find(c => c.standaard) || listCities()[0])?.id;
  const json = vlaggen.includes('--json'); // dan blijft stdout voor de uitslag van de rooktest
  let fouten = 0;
  for (const [label, fout] of statischeChecks([
    [`stad ${stadId}`, 'python3', ['tools/maak_stad.py', 'check', stadId]],
  ])) {
    if (fout) {
      console.error(`  [FOUT] ${label}: ${fout}`);
      fouten++;
    } else (json ? console.error : console.log)(`  [OK] ${label}`);
  }
  const r = spawnSync(process.execPath, [path.join(__dirname, 'test', 'rook.mjs'), stadId, ...vlaggen], {
    cwd: process.cwd(),
    stdio: 'inherit',
  });
  if (fouten) console.error(`\n${fouten} statische controle(s) mislukt.`);
  process.exitCode = r.status || (fouten || r.signal ? 1 : 0);
}

function cmdDoctor() {
  let fouten = 0;
  const ok = msg => console.log(`  [OK] ${msg}`);
  const fail = msg => {
    console.error(`  [FOUT] ${msg}`);
    fouten++;
  };

  console.log('Openworld Engine — Doctor');
  // 1. Versie-sync engine <-> desktop
  const eng = readJson(path.join(GAME_DIR, 'engine', 'versie.json'));
  const desk = readJson(path.join(ROOT, 'desktop', 'package.json'));
  if (eng?.versie && desk?.version && eng.versie === desk.version) {
    ok(`Versie gelijkgetrokken: engine v${eng.versie} == desktop v${desk.version}`);
  } else {
    fail(`Versieverschil: engine v${eng?.versie} != desktop v${desk?.version}`);
  }

  // 2. Architectuur & statische checks
  for (const [label, fout] of statischeChecks())
    if (fout) fail(`${label}: ${fout}`);
    else ok(label);

  // 3. Asset-bibliotheek manifest
  const manifestPath = path.join(GAME_DIR, 'data', 'bibliotheek', 'manifest.json');
  const manifest = readJson(manifestPath);
  if (!manifest || !Array.isArray(manifest.assets)) {
    fail('manifest.json ontbreekt of ongeldig');
  } else {
    let miss = 0;
    for (const a of manifest.assets) {
      const p = path.join(ROOT, a.pad);
      if (!fs.existsSync(p) || fs.statSync(p).size !== a.grootte) {
        fail(`Asset ontbreekt of grootte wijkt af: ${a.pad}`);
        miss++;
      }
    }
    if (!miss) ok(`Asset-bibliotheek intact (${manifest.assets.length} bestanden)`);
  }

  // 4. Steden-checks
  for (const c of listCities()) {
    try {
      execFileSync('python3', ['tools/maak_stad.py', 'check', c.id], { cwd: ROOT, stdio: 'pipe' });
      ok(`Stad ${c.id}`);
    } catch (e) {
      fail(`Stad ${c.id}: ${String(e.stdout || e.stderr || e.message).trim()}`);
    }
  }

  // 5. Externe spelmodi JSON-validatie
  const modiDir = path.join(GAME_DIR, 'data', 'modi');
  if (fs.existsSync(modiDir)) {
    const files = fs.readdirSync(modiDir).filter(f => f.endsWith('.json') && !f.startsWith('._'));
    let mFout = 0;
    for (const f of files) {
      const m = readJson(path.join(modiDir, f));
      if (!m || !m.id || !m.naam || !m.desc || !m.type) {
        fail(`Ongeldige spelmodus-JSON: ${f}`);
        mFout++;
      }
    }
    if (!mFout) ok(`Spelmodus-pakketten geldig (${files.length})`);
  } else {
    ok('Geen game/data/modi/ map (optioneel)');
  }

  if (fouten) {
    console.error(`\nDoctor vond ${fouten} fout(en).`);
    process.exit(1);
  }
  console.log('\nAlle doctor-checks geslaagd.');
}

const args = process.argv.slice(2);
const cmd = args[0] || 'status';
const stadFlag = getArgFlag(args, '--stad');

try {
  if (cmd === 'status') cmdStatus();
  else if (cmd === 'doctor') cmdDoctor();
  else if (cmd === 'test') cmdTest(args.slice(1));
  else if (cmd === 'pack') cmdPack(args[1] || stadFlag);
  else if (cmd === 'uitgeven') cmdUitgeven(args[1], args[2], args.slice(3));
  else if (cmd === 'nakijken') await cmdNakijken(args[1]);
  else if (cmd === 'browser') cmdBrowser(stadFlag);
  else if (cmd === 'mac' || cmd === 'win') cmdDesktop(cmd);
  else if (cmd === 'android') cmdAndroid();
  else if (cmd === 'switch') cmdSwitch(stadFlag);
  else {
    console.error(`Onbekend commando: ${cmd}`);
    console.error(
      'Gebruik: status | doctor | test [stad] | pack <stad> | uitgeven <stad> <map> | nakijken <map> | browser [--stad <id>] | mac | win | android | switch [--stad <id>]'
    );
    process.exit(1);
  }
} catch (err) {
  console.error(err?.message || err);
  process.exit(1);
}
