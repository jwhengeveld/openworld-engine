#!/usr/bin/env node
// Beelden om een stad na te kijken (docs/STAD-UITWERKEN.md): het hele venster van boven in een raster, en elke belangrijke
// plek uit stad.json op ooghoogte en schuin van boven, telkens naast de luchtfoto (data/ortho.jpg). Alles in één map met een
// overzichtspagina. Leest de stad alleen. Geen pakketten nodig: Node 22+ en Chrome of Chromium, net als tools/test/rook.mjs.
//   node tools/nakijken.mjs <stad> [--uit <map>] [--boven] [--plekken] [--punt x,z,naam]... [--vak x0,z0,x1,z1]
//                           [--raster 500] [--max 40] [--uur 12] [--q middel] [--gl] [--wacht 600]
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url)),
  GAME = path.join(HIER, '../game');
const HULP =
  'node tools/nakijken.mjs <stad> [--uit <map>] [--boven] [--plekken] [--punt x,z,naam] [--vak x0,z0,x1,z1] [--raster 500] [--max 40] [--uur 12] [--q middel] [--gl] [--wacht 600]';
function stopMet(t) {
  console.error(t);
  process.exit(2);
}
const A = process.argv.slice(2),
  O = { punt: [] },
  los = [];
for (let i = 0; i < A.length; i++) {
  const n = A[i].startsWith('--') ? A[i].slice(2) : null;
  if (n === null) los.push(A[i]);
  else if (['boven', 'plekken', 'gl', 'help'].includes(n)) O[n] = true;
  else if (['uit', 'vak', 'raster', 'max', 'uur', 'q', 'wacht'].includes(n)) O[n] = A[++i];
  else if (n === 'punt') O.punt.push(A[++i]);
  else stopMet(`Onbekende optie --${n}\n${HULP}`);
}
if (O.help || !los[0]) {
  console.log(HULP);
  process.exit(O.help ? 0 : 2);
}
if (typeof WebSocket !== 'function') stopMet(`Dit vraagt Node 22 of nieuwer (dit is ${process.version}).`);
const stad = los[0];
if (!/^[a-z0-9-]+$/.test(stad)) stopMet('Het id mag alleen kleine letters, cijfers en streepjes bevatten.');
const lees = p => {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
};
const S =
  lees(path.join(GAME, 'steden', stad, 'stad.json')) ||
  stopMet(`game/steden/${stad}/stad.json ontbreekt of is geen geldige JSON.`);
const DATA = S.data || `steden/${stad}/data/`,
  V = S.venster || stopMet('stad.json heeft geen "venster".'),
  TEGEL = S.tegel || 250;
// een deel (--punt, --vak, --boven, --plekken) komt in een eigen map, zodat het de hele ronde niet wist
const UIT = path.resolve(
    O.uit || path.join(HIER, '../work/nakijken', stad + (O.boven || O.plekken || O.punt.length || O.vak ? '-deel' : ''))
  ),
  CEL = +O.raster || 500,
  MAX = +O.max || 40,
  wacht = (+O.wacht || 600) * 1000,
  uur = O.uur === undefined ? 12 : +O.uur;
const slaap = ms => new Promise(r => setTimeout(r, ms));
const getallen = (t, n) => {
  const g = String(t).split(',').slice(0, n).map(Number);
  return g.length === n && g.every(Number.isFinite) ? g : stopMet(`Niet te lezen: ${t}`);
};
// zonder --boven, --plekken, --vak of --punt: boven en de plekken samen
const niets = !O.boven && !O.plekken && !O.punt.length && !O.vak,
  doeBoven = O.boven || !!O.vak || niets,
  doePlekken = O.plekken || niets;

// ---- wat er in beeld moet: vakken van het raster die tegels hebben, en de plekken uit stad.json
function vakken() {
  const tegels = new Set();
  try {
    for (const f of fs.readdirSync(path.join(GAME, DATA, 't'))) {
      const m = f.match(/^(-?\d+)_(-?\d+)\.bin$/);
      if (m) tegels.add(`${m[1]}_${m[2]}`);
    }
  } catch {}
  const vak = O.vak ? getallen(O.vak, 4) : null,
    uit = [];
  for (let r = 0; r * CEL < V.h; r++)
    for (let k = 0; k * CEL < V.w; k++) {
      const x0 = V.x + k * CEL,
        z0 = V.z + r * CEL,
        x = x0 + CEL / 2,
        z = z0 + CEL / 2;
      if (vak && (x0 + CEL <= vak[0] || x0 >= vak[2] || z0 + CEL <= vak[1] || z0 >= vak[3])) continue;
      // z = zuid, de tegels tellen naar het noorden
      let vol = !tegels.size;
      for (let px = x0; !vol && px < x0 + CEL; px += TEGEL)
        for (let pz = z0; !vol && pz < z0 + CEL; pz += TEGEL)
          vol = tegels.has(`${Math.floor((px + 1) / TEGEL)}_${Math.floor(-(pz + 1) / TEGEL)}`);
      if (vol)
        uit.push({
          naam:
            String.fromCharCode(65 + Math.floor(k / 26) - 1).replace('@', '') +
            String.fromCharCode(65 + (k % 26)) +
            (r + 1),
          k,
          r,
          x,
          z,
        });
    }
  return uit;
}
function plekken() {
  const L = [],
    zet = (naam, x, z) => {
      if (Number.isFinite(x) && Number.isFinite(z) && !L.some(p => Math.hypot(p.x - x, p.z - z) < 25))
        L.push({ naam, x, z });
    };
  for (const p of O.punt) {
    const [x, z] = getallen(p, 2);
    L.push({ naam: p.split(',').slice(2).join(',') || `punt ${x}, ${z}`, x, z });
  }
  if (!doePlekken) return L;
  for (const p of S.plekken || []) zet(p[1] || p[0], p[2], p[3]);
  const start = S.start || S.startWeg;
  if (start) zet('begin', ...start);
  if (S.ziekenhuis) zet('ziekenhuis: ' + S.ziekenhuis.naam, S.ziekenhuis.x, S.ziekenhuis.z);
  for (const d of S.depots || []) zet('depot ' + d[0], d[1], d[2]);
  // nog geen eigen plekken: dan de beelden en monumenten uit open data, als voorstel voor de tien
  if ((S.plekken || []).length < 10)
    for (const k of lees(path.join(GAME, DATA, 'kunst.json'))?.punten || []) zet(`${k[2]} (kunst.json)`, k[0], k[1]);
  return L.slice(0, MAX);
}

/** dezelfde volgorde als tools/test/rook.mjs: eerst CHROME, dan de testversies, dan Chromium, Chrome en Edge */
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
  let einde = null;
  server = spawn(process.execPath, [path.join(HIER, 'serve.mjs'), String(poort)], { stdio: 'ignore' });
  server.on('exit', c => {
    einde = `gestopt met code ${c}`;
  });
  for (const eind = Date.now() + 60000; Date.now() < eind && !einde; await slaap(100))
    try {
      if ((await fetch(basis + '/index.html', { signal: AbortSignal.timeout(10000) })).ok) return basis;
    } catch {}
  throw new Error(`de testserver komt niet op ${einde || ''}`);
}
async function startChrome(programma) {
  profiel = fs.mkdtempSync(path.join(os.tmpdir(), 'nakijk-'));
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
    ...(process.platform === 'linux' ? ['--enable-unsafe-swiftshader'] : []),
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
  for (let i = 0; i < 600; i++) {
    if (einde) throw new Error(`Chrome start niet: ${einde}\n${uit}`);
    try {
      const [poort, pad] = fs.readFileSync(path.join(profiel, 'DevToolsActivePort'), 'utf8').split('\n');
      if (pad) return `ws://127.0.0.1:${poort}${pad}`;
    } catch {}
    await slaap(100);
  }
  throw new Error(`Chrome geeft geen testpoort\n${uit}`);
}

const fouten = new Set();
async function verbind(url) {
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
      return;
    }
    if (d.method === 'Inspector.targetCrashed') breek('het tabblad is gecrasht');
    if (d.method === 'Runtime.exceptionThrown')
      fouten.add(
        ('onafgevangen: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text))
          .replace(/\s+/g, ' ')
          .slice(0, 300)
      );
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error')
      fouten.add(
        d.params.args
          .map(a => a.description ?? a.value ?? a.type)
          .join(' ')
          .replace(/\s+/g, ' ')
          .slice(0, 300)
      );
  };
  const stuur = (method, params = {}, ms = 90000) =>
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

// ---- in de pagina
/** vaste camera: de stad om (x, z) laden, de speler uit beeld, wachten tot er niets meer bijkomt */
const CAMERA = `window.__kijk = async (cx, cy, cz, yaw, pitch, fov, lx, lz, nabij) => {
  const G = NG.G; G.regie = null; G.nabij = nabij; NG.place(lx, lz, 0);
  await Promise.race([NG.stroomKlaar(lx, lz), new Promise(r => setTimeout(r, 30000))]);
  G.hour = ${uur}; NG.setWeather('helder', true); NG.setView('3d', true);
  G.regie = cam => { cam.position.set(cx, cy, cz); cam.rotation.set(pitch, yaw, 0, 'YXZ'); cam.fov = fov; };
  await Promise.race([NG.stroomKlaar(cx, cz), new Promise(r => setTimeout(r, 30000))]);
  let n = -1; for (let i = 0; i < 30 && n !== NG.TG.size; i++) { n = NG.TG.size; await new Promise(r => setTimeout(r, 400)); }
  G.hour = ${uur}; await new Promise(r => setTimeout(r, 900));
}, 0`;
/** waar je gaat staan om een plek te zien: op een straat of stoep in de buurt, met zo weinig mogelijk gebouw ervoor */
const STANDPUNT = `window.__standpunt = (x, z) => {
  const straat = new Set([1, 2, 3, 4, 5, 6, 7, 14, 15]); let best = null;
  for (let d = 14; d <= 80; d += 6) for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (!straat.has(NG.cls(px, pz))) continue;
    let dicht = 0; for (let t = .05; t < .65; t += .05) dicht += NG.cls(px + (x - px) * t, pz + (z - pz) * t) === 18;
    // geen geparkeerde bus vlak voor de lens
    let wagens = 0; for (let m = 0; m < 16; m += 3) { const mx = px + (x - px) / d * m, mz = pz + (z - pz) / d * m; NG.cars.near(mx, mz, 4, c => { if (Math.hypot(c.x - mx, c.z - mz) < 3) wagens++; }); }
    const s = dicht * 100 + wagens * 60 + Math.abs(d - 34) + (a > 2 && a < 4.3 ? 6 : 0); if (!best || s < best.s) best = { s, x: px, z: pz, dicht };
  }
  return best || { x, z: z + 30, dicht: -1 };
}, 0`;
/** hetzelfde vierkant uit de luchtfoto, noord boven; de foto beslaat precies het venster */
const ORTHO = `window.__ortho = async (x, z, zijde) => {
  if (window.__foto === undefined) { const f = new Image(); f.src = ${JSON.stringify(DATA + 'ortho.jpg')}; window.__foto = await f.decode().then(() => f, () => null); }
  const f = window.__foto; if (!f) return null;
  const V = ${JSON.stringify(V)}, c = document.createElement('canvas'); c.width = c.height = 1000; const g = c.getContext('2d'); g.fillStyle = '#ddd'; g.fillRect(0, 0, 1000, 1000);
  const k = 1000 / zijde; g.imageSmoothingQuality = 'high'; g.drawImage(f, (V.x - (x - zijde / 2)) * k, (V.z - (z - zijde / 2)) * k, V.w * k, V.h * k);
  g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(488, 500); g.lineTo(512, 500); g.moveTo(500, 488); g.lineTo(500, 512); if (zijde < 300) g.stroke();
  return c.toDataURL('image/jpeg', .82).split(',')[1];
}, 0`;

let stuur;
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
const maat = (width, height) =>
  stuur('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
const zet = (naam, b64) => {
  fs.writeFileSync(path.join(UIT, naam), Buffer.from(b64, 'base64'));
  return naam;
};
const foto = async naam => zet(naam, (await stuur('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data);
const luchtfoto = async (naam, x, z, zijde) => {
  const d = await js(`__ortho(${x},${z},${zijde})`);
  return d ? zet(naam, d) : null;
};

const boven = [],
  oog = [],
  gemist = [];
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const plaat = (f, t) =>
  f
    ? `<figure><a href="${f}"><img src="${f}" loading="lazy" alt=""></a><figcaption>${esc(t)}</figcaption></figure>`
    : '<figure><figcaption>geen luchtfoto</figcaption></figure>';
function pagina() {
  const k0 = Math.min(...boven.map(b => b.k)),
    k1 = Math.max(...boven.map(b => b.k)),
    r0 = Math.min(...boven.map(b => b.r));
  const kaart = (soort, titel) =>
    `<h3>${titel}</h3><div class="kaart" style="grid-template-columns:repeat(${k1 - k0 + 1},minmax(60px,1fr))">${boven.map(b => (b[soort] ? `<a href="#${b.naam}" style="grid-column:${b.k - k0 + 1};grid-row:${b.r - r0 + 1}"><img src="${b[soort]}" loading="lazy" alt=""><span>${b.naam}</span></a>` : '')).join('')}</div>`;
  fs.writeFileSync(
    path.join(UIT, 'index.html'),
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Nakijken: ${esc(S.naam || stad)}</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:24px;background:#fff;color:#111}img{display:block;width:100%}figure{margin:0}.rij{display:grid;gap:8px;margin-bottom:8px}.twee{grid-template-columns:1fr 1fr;max-width:1100px}.drie{grid-template-columns:16fr 16fr 9fr}.kaart{display:grid;gap:1px;max-width:1100px}.kaart a{position:relative}.kaart span{position:absolute;left:3px;top:2px;background:#fff;padding:0 3px;font-size:12px}h2{margin:32px 0 8px;border-top:1px solid #ccc;padding-top:12px}</style>
<h1>${esc(S.naam || stad)}, versie ${esc(S.versie || '?')}</h1>
<p>Noord is boven. Vergelijk het spel met de luchtfoto: ontbrekende of extra gebouwen, water, wegen, bomen op de weg, gaten, zwevende delen. x = oost, z = zuid (meters).</p>
${fouten.size ? `<h2>Fouten in de browser</h2><ul>${[...fouten].map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}${gemist.length ? `<p><b>Niet gelukt:</b> ${esc(gemist.join(', '))}</p>` : ''}
${oog.length ? '<h2>Plekken</h2>' + oog.map((p, i) => `<h3 id="p${i + 1}">${i + 1}. ${esc(p.naam)} <small>x ${Math.round(p.x)}, z ${Math.round(p.z)}${p.dicht > 0 || p.dicht < 0 ? ' · vrij zicht niet gevonden, kijk vooral schuin' : ''}</small></h3><div class="rij drie">${plaat(p.oog, 'op ooghoogte')}${plaat(p.schuin, 'schuin van boven, naar het noorden')}${plaat(p.lucht, 'luchtfoto, 150 m')}</div>`).join('') : ''}
${boven.length ? '<h2>Van boven</h2>' + kaart('spel', 'Het spel') + (boven.some(b => b.lucht) ? kaart('lucht', 'De luchtfoto') : '') + boven.map(b => `<h3 id="${b.naam}">Vak ${b.naam} <small>midden x ${b.x}, z ${b.z}, ${CEL} m</small></h3><div class="rij twee">${plaat(b.spel, 'spel')}${plaat(b.lucht, 'luchtfoto')}</div>`).join('') : ''}`
  );
  fs.writeFileSync(
    path.join(UIT, 'verslag.json'),
    JSON.stringify(
      {
        stad,
        versie: S.versie,
        datum: new Date().toISOString().slice(0, 10),
        boven: boven.map(b => ({ vak: b.naam, x: b.x, z: b.z, spel: b.spel, lucht: b.lucht })),
        plekken: oog,
        gemist,
        fouten: [...fouten],
      },
      null,
      1
    )
  );
}

async function draai() {
  const programma = zoekChrome(),
    V_ = doeBoven ? vakken() : [],
    P = plekken();
  if (!V_.length && !P.length) stopMet('Niets om te bekijken: geen tegels in het venster en geen plekken.');
  console.log(`${S.naam || stad}: ${V_.length} vakken van ${CEL} m van boven, ${P.length} plekken. Uitvoer: ${UIT}`);
  fs.mkdirSync(UIT, { recursive: true });
  for (const f of fs.readdirSync(UIT))
    if (/^(boven|oog|schuin|lucht)-.*\.jpg$|^(index\.html|verslag\.json)$/.test(f)) fs.rmSync(path.join(UIT, f));
  const basis = await startServer();
  stuur = await verbind(await startChrome(programma));
  for (const d of ['Page', 'Runtime', 'Inspector']) await stuur(d + '.enable');
  await maat(1280, 720);
  await stuur('Page.navigate', {
    url: `${basis}/index.html?stad=${stad}&offline&taal=nl&sz=zomer&q=${encodeURIComponent(O.q || 'middel')}${O.gl ? '&gl' : ''}`,
  });
  if (!(await totdat(`!!(window.ready || window.ngErr)`, wacht)) || (await js(`window.ngErr || ''`)))
    throw new Error('het spel start niet: ' + (await js(`window.ngErr || 'niet op tijd geladen'`)));
  await js(`NG.G.set.dyn = false, NG.selectMode('vrij'), NG.start(), 0`);
  if (!(await totdat(`!!NG.G.speelt()`, 60000))) throw new Error('het spel begint niet');
  await slaap(1500);
  await js(
    `(()=>{ NG.applyMode('vrij'); NG.G.eigenTijd?.(); const s = document.createElement('style'); s.textContent = 'body>*:not(canvas),body>*:not(canvas) *{visibility:hidden!important}'; document.head.append(s); })()`
  );
  await js(CAMERA);
  await js(STANDPUNT);
  await js(ORTHO);
  const straal = await js(`NG.G.q.nabij`);

  if (V_.length) await maat(1000, 1000);
  let i = 0;
  for (const c of V_)
    try {
      // ver weg met een smalle lens: bijna recht van boven, met weinig scheve gevels
      const fov = 24,
        h = CEL / 2 / Math.tan((fov * Math.PI) / 360),
        g = await js(`NG.ground(${c.x},${c.z}).h`);
      await js(
        `__kijk(${c.x}, ${(Number.isFinite(g) ? g : 0) + h}, ${c.z}, 0, ${-Math.PI / 2}, ${fov}, ${c.x}, ${c.z}, ${Math.max(straal, CEL * 0.75 + 80)})`
      );
      boven.push({
        ...c,
        spel: await foto(`boven-${c.naam}.jpg`),
        lucht: await luchtfoto(`lucht-${c.naam}.jpg`, c.x, c.z, CEL),
      });
      console.log(`  boven ${++i}/${V_.length} ${c.naam}`);
    } catch (e) {
      gemist.push(`vak ${c.naam}: ${e.message.split('\n')[0]}`);
      console.log(`  vak ${c.naam} niet gelukt: ${e.message.split('\n')[0]}`);
      if (/weggevallen|gecrasht/.test(e.message)) break;
    }

  i = 0;
  for (const p of P)
    try {
      const n = ++i,
        uit = { naam: p.naam, x: p.x, z: p.z };
      await maat(1280, 720);
      // eerst schuin van boven: dan staan de tegels er en klopt de ondergrond bij het zoeken van een standpunt
      const g = await js(
        `(async()=>{ NG.G.regie = null; NG.place(${p.x},${p.z},0); await Promise.race([NG.stroomKlaar(${p.x},${p.z}), new Promise(r=>setTimeout(r,30000))]); return NG.ground(${p.x},${p.z}).h; })()`
      );
      await js(`__kijk(${p.x}, ${g + 55}, ${p.z + 70}, 0, ${-Math.atan(50 / 70)}, 50, ${p.x}, ${p.z}, ${straal})`);
      uit.schuin = await foto(`schuin-${n}.jpg`);
      const q = await js(`__standpunt(${p.x},${p.z})`);
      uit.dicht = q.dicht;
      const h = await js(`NG.ground(${q.x},${q.z}).h`),
        yaw = Math.atan2(q.x - p.x, q.z - p.z);
      // de speler een paar meter achter de camera, dus buiten beeld
      await js(
        `__kijk(${q.x}, ${h + 1.7}, ${q.z}, ${yaw}, .1, 68, ${q.x + Math.sin(yaw) * 4}, ${q.z + Math.cos(yaw) * 4}, ${straal})`
      );
      uit.oog = await foto(`oog-${n}.jpg`);
      uit.lucht = await luchtfoto(`lucht-p${n}.jpg`, p.x, p.z, 150);
      oog.push(uit);
      console.log(`  plek ${n}/${P.length} ${p.naam}`);
    } catch (e) {
      gemist.push(`${p.naam}: ${e.message.split('\n')[0]}`);
      console.log(`  ${p.naam} niet gelukt: ${e.message.split('\n')[0]}`);
      if (/weggevallen|gecrasht/.test(e.message)) break;
    }
}

try {
  await draai();
} catch (e) {
  fouten.add(e.message.slice(0, 1000));
  console.error(e.message);
}
if (boven.length || oog.length) {
  pagina();
  console.log(
    `\nKlaar. Open ${path.join(UIT, 'index.html')}${fouten.size ? ` (${fouten.size} fouten in de browser)` : ''}`
  );
}
opruimen();
process.exitCode = (boven.length || oog.length) && !fouten.size && !gemist.length ? 0 : 1;
