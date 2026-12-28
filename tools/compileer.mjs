#!/usr/bin/env node
// Universele multi-platform compiler voor Open City Engine v2 (5 targets + losse stadspakketten).
// Gebruik:
//   node tools/compileer.mjs status
//   node tools/compileer.mjs pack <stad>
//   node tools/compileer.mjs browser [--stad <id>]
//   node tools/compileer.mjs mac
//   node tools/compileer.mjs win
//   node tools/compileer.mjs android
//   node tools/compileer.mjs switch [--stad <id>]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const GAME_DIR = path.join(ROOT, 'game');
const DIST_DIR = path.join(ROOT, 'work', 'dist');

function readJson(p, fallback = null) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; }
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
  const eng = readJson(path.join(GAME_DIR, 'engine', 'versie.json'), { naam: 'Open City Engine', versie: '?' });
  const cities = listCities();
  const hasElectronBuilder = fs.existsSync(path.join(ROOT, 'desktop', 'node_modules', '.bin', 'electron-builder'));
  const hasCap = fs.existsSync(path.join(ROOT, 'android', 'node_modules', '.bin', 'cap')) || hasCmd('npx', ['--no-install', 'cap', '--version']);
  const hasSwitch = hasCmd('aarch64-none-elf-gcc', ['--version']) || !!process.env.DEVKITPRO;

  console.log(`${eng.naam || 'Open City Engine'} v${eng.versie} (API v${eng.apiVersie ?? '?'})`);
  console.log(`Steden (${cities.length}): ${cities.map(c => `${c.id}@${c.versie || '1.0.0'}`).join(', ')}`);
  console.log('\nToolchains:');
  console.log(`  browser : ${hasCmd('node') ? 'OK' : 'ONTBREEKT'} (node ${process.version})`);
  console.log(`  python3 : ${hasCmd('python3') ? 'OK' : 'ONTBREEKT'}`);
  console.log(`  mac/win : ${hasElectronBuilder ? 'OK (desktop/node_modules)' : 'NIET GEÏNSTALLEERD (cd desktop && npm install)'}`);
  console.log(`  android : ${hasCap ? 'OK (Capacitor)' : 'NIET GEÏNSTALLEERD (cd android && npm install)'}`);
  console.log(`  switch  : ${hasSwitch ? 'OK (devkitPro)' : 'NIET GEÏNSTALLEERD (devkitPro/libnx)'}`);
}

function cmdPack(stadId) {
  const id = (stadId || '').trim().toLowerCase();
  if (!id) throw new Error('Geef een stad-id op: node tools/compileer.mjs pack <stad>');
  run('python3', ['tools/maak_stad.py', 'pack', id]);
  const stad = readJson(path.join(GAME_DIR, 'steden', id, 'stad.json'));
  const dataDir = stad?.data
    ? path.resolve(GAME_DIR, stad.data)
    : path.join(GAME_DIR, 'steden', id, 'data');
  if (fs.existsSync(path.join(dataDir, 'net.bin')) && fs.existsSync(path.join(dataDir, 'basis.bin'))) {
    run('python3', ['switch/tools/export_map.py', '--stad', id]);
  } else {
    console.log(`[pack] Switch-export overgeslagen voor ${id} (geen net.bin/basis.bin in ${dataDir}).`);
  }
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
    console.log('[switch] devkitPro/libnx niet gevonden; alleen RomFS world.bin bestanden zijn geëxporteerd naar switch/romfs/cities/.');
    return;
  }
  run('make', [], path.join(ROOT, 'switch'));
}

const args = process.argv.slice(2);
const cmd = args[0] || 'status';
const stadFlag = getArgFlag(args, '--stad');

try {
  if (cmd === 'status') cmdStatus();
  else if (cmd === 'pack') cmdPack(args[1] || stadFlag);
  else if (cmd === 'browser') cmdBrowser(stadFlag);
  else if (cmd === 'mac' || cmd === 'win') cmdDesktop(cmd);
  else if (cmd === 'android') cmdAndroid();
  else if (cmd === 'switch') cmdSwitch(stadFlag);
  else {
    console.error(`Onbekend commando: ${cmd}`);
    console.error('Gebruik: status | pack <stad> | browser [--stad <id>] | mac | win | android | switch [--stad <id>]');
    process.exit(1);
  }
} catch (err) {
  console.error(err?.message || err);
  process.exit(1);
}
