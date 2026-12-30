#!/usr/bin/env node
// Rooktest: start het spel echt in een browser en probeert elk spel van een stad. Geen pakketten nodig, alleen Node 22+ en Chrome of Chromium
// (we spreken zelf het Chrome DevTools Protocol). node tools/test/rook.mjs [stad] [--gl] [--tablet] [--alle] [--beeld map] [--json]
// [--sec 3] [--q laag|middel|hoog] [--wacht 600] [--code woord] [--geboren d-m-jjjj] [--taal nl|en|de|fr]
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url)),
  GAME = path.join(HIER, '../../game');
const A = process.argv.slice(2),
  MET = new Set(['stad', 'beeld', 'sec', 'q', 'wacht', 'code', 'geboren', 'taal']),
  O = {},
  los = [];
for (let i = 0; i < A.length; i++) {
  const n = A[i].startsWith('--') ? A[i].slice(2) : null;
  if (n === null) los.push(A[i]);
  else if (MET.has(n)) O[n] = A[++i];
  else if (['gl', 'tablet', 'alle', 'json', 'controller', 'help'].includes(n)) O[n] = true;
  else stopMet(`Onbekende optie --${n}`);
}
function stopMet(t) {
  console.error(t);
  process.exit(2);
}
if (O.help) {
  console.log(
    'node tools/test/rook.mjs [stad] [--gl] [--tablet] [--alle] [--beeld <map>] [--json] [--sec 3] [--q middel] [--wacht 600] [--code <woord>] [--taal nl|en|de|fr] [--geboren d-m-jjjj]'
  );
  process.exit(0);
}
if (typeof WebSocket !== 'function') stopMet(`Deze test vraagt Node 22 of nieuwer (dit is ${process.version}).`);

const index = JSON.parse(fs.readFileSync(path.join(GAME, 'steden/steden.json'), 'utf8')).steden;
const stad = O.stad || los[0] || (index.find(s => s.standaard) || index[0]).id,
  sec = +O.sec || 3,
  wacht = (+O.wacht || 600) * 1000;
const zeg = (...t) => {
    if (!O.json) console.log(...t);
  },
  slaap = ms => new Promise(r => setTimeout(r, ms));

/** eerst CHROME, dan de testversies (die zitten je gewone browser niet in de weg), dan Chromium, Chrome en Edge */
function zoekChrome() {
  const bestaat = p => {
    try {
      return fs.statSync(p).isFile();
    } catch {
      return false;
    }
  };
  if (process.env.CHROME)
    return bestaat(process.env.CHROME)
      ? process.env.CHROME
      : stopMet(`CHROME wijst niet naar een programma: ${process.env.CHROME}`);
  const thuis = os.homedir(),
    L = [],
    cache = path.join(thuis, '.cache/puppeteer/chrome');
  const binnen =
    {
      darwin: ['chrome-mac-arm64', 'chrome-mac-x64'].map(
        m => `${m}/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`
      ),
      linux: ['chrome-linux64/chrome'],
      win32: ['chrome-win64/chrome.exe'],
    }[process.platform] || [];
  let versies = [];
  try {
    versies = fs.readdirSync(cache).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  } catch {}
  if (process.platform === 'darwin')
    L.push(
      `${thuis}/.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing`,
      '/Applications/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
    );
  for (const v of versies) for (const b of binnen) L.push(path.join(cache, v, b));
  if (process.platform === 'darwin')
    for (const n of ['Chromium', 'Google Chrome', 'Microsoft Edge'])
      for (const basis of ['', thuis]) L.push(`${basis}/Applications/${n}.app/Contents/MacOS/${n}`);
  else if (process.platform === 'win32')
    for (const basis of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]) {
      if (basis)
        L.push(
          path.join(basis, 'Chromium/Application/chrome.exe'),
          path.join(basis, 'Google/Chrome/Application/chrome.exe'),
          path.join(basis, 'Microsoft/Edge/Application/msedge.exe')
        );
    }
  else
    for (const map of [...(process.env.PATH || '').split(path.delimiter), '/snap/bin'])
      for (const n of ['chromium', 'chromium-browser', 'google-chrome-stable', 'google-chrome', 'microsoft-edge'])
        L.push(path.join(map, n));
  return (
    L.find(bestaat) ||
    stopMet(
      'Geen Chrome of Chromium gevonden. Installeer er een, of zet de omgevingsvariabele CHROME op het programma.'
    )
  );
}

// ---- opruimen: ook bij een fout of Ctrl-C blijft er geen browser, server of profielmap achter
let chrome = null,
  server = null,
  profiel = null,
  opgeruimd = false;
function opruimen() {
  if (opgeruimd) return;
  opgeruimd = true;
  if (chrome?.pid) {
    if (process.platform === 'win32')
      spawnSync('taskkill', ['/pid', String(chrome.pid), '/t', '/f'], { stdio: 'ignore' });
    else
      try {
        process.kill(-chrome.pid, 'SIGKILL');
      } catch {}
  }
  server?.kill();
  if (profiel)
    try {
      fs.rmSync(profiel, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
    } catch (e) {
      console.error(`Profielmap niet weggehaald: ${profiel} (${e.code})`);
    }
}
process.on('exit', opruimen);
for (const [s, c] of [
  ['SIGINT', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129],
  ['SIGBREAK', 149],
])
  process.on(s, () => {
    opruimen();
    process.exit(c);
  });

const vrijePoort = () =>
  new Promise((ok, nee) => {
    const s = net
      .createServer()
      .once('error', nee)
      .listen(0, () => {
        const p = s.address().port;
        s.close(() => ok(p));
      });
  });
async function startServer() {
  const poort = await vrijePoort(),
    basis = `http://localhost:${poort}`;
  let uit = '',
    einde = null;
  server = spawn(process.execPath, [path.join(HIER, '../serve.mjs'), String(poort)], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  server.stderr.on('data', d => {
    uit = (uit + d).slice(-1000);
  });
  server.on('exit', c => {
    einde = `gestopt met code ${c}`;
  });
  // ruim wachten: op een drukke machine of trage schijf duurt alleen het starten van node al lang
  for (const eind = Date.now() + 60000; Date.now() < eind && !einde; await slaap(100))
    try {
      if ((await fetch(basis + '/index.html', { signal: AbortSignal.timeout(10000) })).ok) return basis;
    } catch {}
  throw new Error(`de testserver komt niet op ${einde || ''} ${uit}`);
}

async function startChrome(programma) {
  profiel = fs.mkdtempSync(path.join(os.tmpdir(), 'rook-'));
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profiel}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--mute-audio',
    '--use-mock-keychain',
    '--password-store=basic',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-webgpu',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
    ...(process.platform === 'linux'
      ? ['--enable-unsafe-swiftshader']
      : []) /* zonder videokaart tekent WebGL dan in software */,
    ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
    ...(process.env.CHROME_ARGS?.split(' ').filter(Boolean) || []),
    'about:blank',
  ];
  let uit = '',
    einde = null;
  chrome = spawn(programma, args, { stdio: ['ignore', 'ignore', 'pipe'], detached: process.platform !== 'win32' });
  chrome.stderr.on('data', d => {
    uit = (uit + d).slice(-2000);
  });
  chrome.on('error', e => {
    einde = e.message;
  });
  chrome.on('exit', c => {
    einde ??= `gestopt met code ${c}`;
  });
  for (let i = 0; i < 300; i++) {
    if (einde) throw new Error(`Chrome start niet: ${einde}\n${uit}`);
    try {
      const [poort, pad] = fs.readFileSync(path.join(profiel, 'DevToolsActivePort'), 'utf8').split('\n');
      if (pad) return `ws://127.0.0.1:${poort}${pad}`;
    } catch {}
    await slaap(100);
  }
  throw new Error(`Chrome geeft geen testpoort\n${uit}`);
}

/** de kleinst mogelijke CDP-verbinding: opdrachten met antwoord, en gebeurtenissen */
async function verbind(url, gebeurtenis) {
  const ws = new WebSocket(url),
    open = new Map();
  let nr = 0,
    sessie,
    dood = null;
  const breek = t => {
    dood = t;
    for (const w of open.values()) w.nee(new Error(t));
    open.clear();
  };
  await new Promise((ok, nee) => {
    ws.onopen = ok;
    ws.onerror = () => nee(new Error('geen verbinding met Chrome'));
  });
  ws.onclose = () => breek('Chrome is weggevallen');
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) {
      const w = open.get(d.id);
      if (!w) return;
      open.delete(d.id);
      d.error ? w.nee(new Error(d.error.message)) : w.ok(d.result);
    } else {
      if (d.method === 'Inspector.targetCrashed') breek('het tabblad is gecrasht');
      gebeurtenis(d.method, d.params);
    }
  };
  const stuur = (method, params = {}, ms = 60000) =>
    new Promise((ok, nee) => {
      if (dood) return nee(new Error(dood));
      const id = ++nr,
        t = setTimeout(() => {
          open.delete(id);
          nee(new Error(`geen antwoord op ${method}`));
        }, ms);
      open.set(id, {
        ok: r => {
          clearTimeout(t);
          ok(r);
        },
        nee: e => {
          clearTimeout(t);
          nee(e);
        },
      });
      ws.send(JSON.stringify({ id, method, params, sessionId: sessie }));
    });
  const { targetId } = await stuur('Target.createTarget', { url: 'about:blank' });
  sessie = (await stuur('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  return stuur;
}

// ---- meldingen uit de browser komen op de regel van wat er op dat moment draait
const rij = (spel, extra) => ({
  spel,
  gestart: false,
  fps: null,
  fouten: new Set(),
  waarschuwingen: new Set(),
  ...extra,
});
const laden = rij('(laden)');
let nu = laden;
function meld(soort, tekst) {
  if (/favicon/.test(tekst)) return;
  const b = soort === 'error' ? nu.fouten : nu.waarschuwingen;
  if (b.size < 20) b.add(tekst.replace(/\s+/g, ' ').slice(0, 300));
}
function hoor(m, p) {
  if (m === 'Runtime.exceptionThrown')
    meld('error', 'onafgevangen: ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text));
  else if (m === 'Runtime.consoleAPICalled' && ['error', 'assert', 'warning'].includes(p.type))
    meld(p.type === 'warning' ? p.type : 'error', p.args.map(a => a.description ?? a.value ?? a.type).join(' '));
  else if (m === 'Log.entryAdded' && ['error', 'warning'].includes(p.entry.level)) {
    // een stad mag gegevensbestanden weglaten (de engine kiest dan zelf); de browser meldt dat toch als fout
    const mag = /\b404\b/.test(p.entry.text) && /\/steden\/[^/]+\/data\/[^/]+\.json/.test(p.entry.url || '');
    meld(mag ? 'warning' : p.entry.level, `${p.entry.text} ${p.entry.url || ''}`);
  }
}

const programma = zoekChrome(),
  rijen = [],
  info = { stad, webgl: !!O.gl, tablet: !!O.tablet, gpu: null, laden: null };
let stuur,
  code = 0;
const js = async (expr, ms) => {
  const r = await stuur('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, ms);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const totdat = async (expr, ms) => {
  const eind = Date.now() + ms;
  while (Date.now() < eind) {
    if (await js(expr, ms)) return true;
    await slaap(200);
  }
  return false;
};
const toets = (type, c, k, vk) => stuur('Input.dispatchKeyEvent', { type, code: c, key: k, windowsVirtualKeyCode: vk });
/** gas geven en weer loslaten: met W, of op een tablet met een vinger (een toets haalt daar de aanraakknoppen weg) */
async function gas() {
  if (O.tablet) {
    await js(`document.body.classList.add('touch'), 0`);
    await slaap(200);
  } // een eerdere toets (bij een spel zonder gasknop) zet de knoppen uit
  const plek =
    O.tablet &&
    (await js(
      `(()=>{ for (const id of ['t-gas', 't-pad']) { const r = document.getElementById(id)?.getBoundingClientRect(); if (r?.width && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#' + id)) return [r.x + r.width / 2, r.y + r.height / 2, id === 't-pad' ? r.width * .36 : 0]; } return null; })()`
    ));
  if (!plek) {
    if (O.tablet) nu.reden = 'geen gasknop in beeld, toets gebruikt';
    await toets('keyDown', 'KeyW', 'w', 87);
    return () => toets('keyUp', 'KeyW', 'w', 87);
  }
  const [x, y, duw] = plek,
    tik = (type, ty) =>
      stuur('Input.dispatchTouchEvent', { type, touchPoints: ty === undefined ? [] : [{ x, y: ty, id: 1 }] });
  await tik('touchStart', y);
  if (duw) await tik('touchMove', y - duw);
  return () => tik('touchEnd');
}
/** staat er een begin- of keuzescherm? Kies wat er gekozen staat, net zo lang tot het spel echt loopt (ov laadt eerst zijn diensten) */
async function keuzes() {
  await slaap(400);
  for (let i = 0; i < 40 && (await js(`!!NG.G.keuzeOpen?.()`)); i++) {
    await js(`NG.G.keuzeSpelen(), 0`);
    await slaap(600);
  }
  if (await js(`!!NG.G.keuzeOpen?.()`)) throw new Error('het keuzescherm gaat niet weg');
}
const menuDicht = () => js(`document.querySelector('#menu')?.hidden === false && NG.menu(false), 0`);
async function beeld(naam) {
  if (!O.beeld) return;
  fs.mkdirSync(O.beeld, { recursive: true });
  const { data } = await stuur('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
  fs.writeFileSync(
    path.join(O.beeld, `${stad}-${naam}${O.gl ? '-gl' : ''}${O.tablet ? '-tablet' : ''}.jpg`),
    Buffer.from(data, 'base64')
  );
}

/** start langs de gewone weg; geeft terug wat er nu loopt */
async function begin(id, soort) {
  if (soort === 'code') return js(`NG.code(${JSON.stringify(O.code)}) ? NG.G.gameMode : 'de code klopt niet'`);
  if (soort === 'poort') {
    // het formulier invullen zoals een speler dat doet; de poort zelf beslist
    const [d, m, j] = O.geboren.split('-');
    return js(
      `(()=>{ NG.applyMode('${id}'); const $=i=>document.getElementById(i); if($('poort').open){ const [a,b]=$('poort-som').textContent.match(/\\d+/g).map(Number); $('poort-d').value=${JSON.stringify(d)}; $('poort-m').value=${JSON.stringify(m || '')}; $('poort-j').value=${JSON.stringify(j || '')}; $('poort-uit').value=a*b; $('poort-form').requestSubmit(); } if($('poort').open){ const t=$('poort-fout').textContent; $('poort-terug').click(); return 'de leeftijdspoort bleef dicht: '+t; } return NG.G.gameMode; })()`
    );
  }
  if (soort === 'extra') return js(`NG.applyMode('vrij'), NG.G.naarSpel(${JSON.stringify(id)}), NG.G.gameMode`); // niet in het menu van deze stad
  return js(`NG.applyMode(${JSON.stringify(id)}) || NG.G.gameMode`);
}
async function speel(id, soort) {
  nu = rij(id, soort === 'extra' ? { buitenMenu: true } : {});
  rijen.push(nu);
  try {
    if (soort !== 'poort') await js(`NG.applyMode('vrij'), 0`);
    let loopt = await begin(id, soort);
    if (loopt === id) {
      await keuzes();
      loopt = await js(`NG.G.gameMode`);
    }
    if (loopt !== id) {
      nu.reden = loopt === 'vrij' || !loopt ? 'viel terug op vrij' : String(loopt);
      return;
    }
    await menuDicht();
    await slaap(1200);
    const voor = await js(`[NG.G.frame || 0, NG.pl.x, NG.pl.z]`);
    const los = await gas();
    try {
      nu.fps =
        Math.round(
          10 *
            (await js(
              `new Promise(ok=>{let n=0,t0;const f=t=>{t0??=t;if(t-t0<${sec * 1000}){n++;requestAnimationFrame(f)}else ok(n*1000/(t-t0))};requestAnimationFrame(f)})`,
              sec * 1000 + 60000
            ))
        ) / 10;
    } finally {
      await los().catch(() => {});
    }
    const na = await js(`[NG.G.frame || 0, NG.pl.x, NG.pl.z, window.ngErr || '']`);
    nu.verplaatst = Math.round(Math.hypot(na[1] - voor[1], na[2] - voor[2]));
    if (na[3]) nu.fouten.add('het spel is gestopt: ' + na[3].slice(0, 300));
    else if (na[0] <= voor[0]) nu.reden = 'de spellus staat stil';
    else nu.gestart = true;
    await beeld(id);
  } catch (e) {
    nu.fouten.add('test: ' + e.message.split('\n')[0].slice(0, 300));
  }
}

/** --controller: een deel van padronde.js; elk scherm is een regel */
async function padDeel(deel) {
  const meldingen = await js(
    `(async () => { const L = []; await window.padronde.${deel}((naam, u) => void L.push([naam, u])); return L; })()`,
    wacht
  );
  for (const [naam, u] of meldingen) {
    const r = rij(naam, { gestart: true, reden: u.fout ? '' : `${u.bereikt} van ${u.alle} bereikt` });
    if (u.fout) r.fouten.add(u.fout);
    for (const n of u.niet || []) r.fouten.add('niet te bereiken met het kruisje: ' + n);
    rijen.push(r);
    zeg(`${r.fouten.size ? 'FOUT' : 'goed'} ${naam} ${r.reden}`);
  }
}
async function draai() {
  const basis = await startServer();
  stuur = await verbind(await startChrome(programma), hoor);
  for (const d of ['Page', 'Runtime', 'Log', 'Inspector']) await stuur(d + '.enable');
  await stuur(
    'Emulation.setDeviceMetricsOverride',
    O.tablet
      ? {
          width: 1180,
          height: 820,
          deviceScaleFactor: 2,
          mobile: true,
          screenOrientation: { type: 'landscapePrimary', angle: 90 },
        }
      : { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }
  );
  if (O.tablet) {
    await stuur('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await stuur('Emulation.setUserAgentOverride', {
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
    });
  }
  // ?offline: geen live gegevens, dan zegt de uitslag iets over het spel en niet over de verbinding
  const url = `${basis}/index.html?stad=${encodeURIComponent(stad)}&offline&sz=zomer${O.q ? `&q=${O.q}` : ''}${O.gl ? '&gl' : ''}&taal=${O.taal || 'nl'}`;
  if (O.controller)
    for (const f of ['nepcontroller.js', 'padronde.js'])
      await stuur('Page.addScriptToEvaluateOnNewDocument', { source: fs.readFileSync(path.join(HIER, f), 'utf8') });
  zeg(`Stad ${stad}${O.gl ? ', WebGL' : ''}${O.tablet ? ', tablet' : ''}: laden...`);
  const t0 = Date.now();
  await stuur('Page.navigate', { url });
  const klaar = await totdat(`!!(window.ready || window.ngErr)`, wacht),
    fout = await js(`window.ngErr || ''`);
  if (!klaar || fout) {
    laden.fouten.add(fout ? fout.slice(0, 300) : `na ${wacht / 1000} s nog niet klaar met laden`);
    rijen.push(laden);
    await beeld('laden');
    return;
  }
  info.laden = Math.round((Date.now() - t0) / 100) / 10;
  info.gpu = await js(`[NG.G.gpu, NG.G.gpuName].filter(Boolean).join(' ')`);
  zeg(`Geladen in ${info.laden} s (${info.gpu}).`);
  if (O.controller) await padDeel('begin');
  await js(`NG.G.set.dyn = false, NG.start(), 0`);
  if (!(await totdat(`!!NG.G.speelt()`, 60000))) {
    laden.fouten.add('het spel begint niet na NG.start()');
    rijen.push(laden);
    return;
  }
  await slaap(1500);
  await menuDicht();
  laden.gestart = true;
  rijen.push(laden);

  if (O.controller) return padDeel('spel');
  const menu = await js(`NG.modes.map(m => m.id)`),
    alle = fs
      .readdirSync(path.join(GAME, 'spellen'), { withFileTypes: true })
      .filter(d => d.isDirectory() && fs.existsSync(path.join(GAME, 'spellen', d.name, 'spel.js')))
      .map(d => d.name)
      .sort();
  const geheim = alle.filter(id =>
    /\bgeheim:\s*true/.test(fs.readFileSync(path.join(GAME, 'spellen', id, 'spel.js'), 'utf8'))
  );
  const overslaan = (spel, reden) => rijen.push(rij(spel, { overgeslagen: true, reden }));
  const plan = [],
    poort = [];
  for (const id of menu) if (id !== 'zombie') plan.push([id]);
  // met het kinderslot erop staat het zombiespel niet in het menu
  if (alle.includes('zombie'))
    if (O.geboren) poort.push(['zombie', 'poort']);
    else overslaan('zombie', 'achter het kinderslot (18+): geef --geboren d-m-jjjj');
  for (const id of alle)
    if (id !== 'zombie' && !menu.includes(id)) {
      if (geheim.includes(id)) O.code ? plan.push([id, 'code']) : overslaan(id, 'geheime modus: geef --code <woord>');
      else if (O.alle) plan.push([id, 'extra']);
      else overslaan(id, 'niet in het menu van deze stad (--alle probeert toch)');
    }
  for (const [id, soort] of [...plan, ...poort]) {
    // de poort als laatste: die blijft daarna open
    await speel(id, soort);
    if (await js(`!!window.ngErr`).catch(() => true)) break;
  }
}

try {
  await draai();
} catch (e) {
  nu.fouten.add('test: ' + e.message.slice(0, 2000));
  if (!rijen.includes(nu)) rijen.push(nu);
}
opruimen();

const goed = r => r.overgeslagen || (r.gestart && !r.fouten.size),
  ok = rijen.length > 1 && rijen.every(goed);
code = ok ? 0 : 1;
if (O.json)
  console.log(
    JSON.stringify(
      {
        ...info,
        ok,
        spellen: rijen.map(r => ({ ...r, fouten: [...r.fouten], waarschuwingen: [...r.waarschuwingen] })),
      },
      null,
      1
    )
  );
else {
  console.log(`\n${'spel'.padEnd(12)} ${'gestart'.padEnd(8)} ${'b/s'.padStart(5)}  fouten`);
  for (const r of rijen)
    console.log(
      `${r.spel.padEnd(12)} ${(r.overgeslagen ? '-' : r.gestart ? 'ja' : 'NEE').padEnd(8)} ${String(r.fps ?? '-').padStart(5)}  ${r.overgeslagen ? `overgeslagen: ${r.reden}` : [r.fouten.size, r.reden, r.buitenMenu && '(buiten het menu)'].filter(x => x || x === 0).join(' ')}`
    );
  for (const r of rijen) for (const f of r.fouten) console.log(`  ${r.spel}: ${f}`);
  const w = rijen.reduce((n, r) => n + r.waarschuwingen.size, 0);
  if (w) console.log(`${w} waarschuwingen in de console (tellen niet mee; zie --json).`);
  console.log(ok ? '\nRooktest geslaagd.' : '\nRooktest MISLUKT.');
}
process.exitCode = code;
