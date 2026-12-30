// Native desktop launcher voor Nieuwegein (Windows & macOS)
// Maximale GPU/CPU-benutting (WebGPU, Metal/Vulkan/D3D12, zero-copy) + supersnelle lokale HTTP keep-alive asset server + auto-updater.
import { createHash } from 'node:crypto';
import { app, BrowserWindow, ipcMain, Menu, session, shell, screen } from 'electron';
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { initUpdater } from './updater.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = !app.isPackaged;
const NAAM = app.getName(); // productName uit package.json
const GAME_DIR = isDev ? path.resolve(__dirname, '..', 'game') : path.join(process.resourcesPath, 'game');
const LIVE_API_ORIGIN = 'https://nieuwegein.jwh.app';
const STATE_FILE = () => path.join(app.getPath('userData'), 'window-state.json');
const CITIES_DIR = () => path.join(app.getPath('userData'), 'cities');
const MODES_DIR = () => path.join(app.getPath('userData'), 'modes');
const POORTEN = [47813, 47814, 47815];
const validCityId = id => typeof id === 'string' && /^[a-z0-9-]+$/.test(id);

function readJsonSafe(p, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return fallback;
  }
}

function getEngineInfo() {
  return readJsonSafe(path.join(GAME_DIR, 'engine', 'versie.json'), {
    engine: 'open-city-engine',
    naam: 'Openworld Engine',
    versie: app.getVersion(),
    apiVersie: 2,
    platformen: ['browser', 'mac', 'win', 'android', 'switch'],
  });
}

function listAllCities() {
  const byId = new Map();
  const bundled = readJsonSafe(path.join(GAME_DIR, 'steden', 'steden.json'), { standaard: 'nieuwegein', steden: [] });
  for (const s of bundled.steden || []) {
    if (s?.id && validCityId(s.id)) byId.set(s.id, { ...s, bronPakket: 'bundel' });
  }
  const dir = CITIES_DIR();
  if (fs.existsSync(dir)) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!ent.isDirectory() || !validCityId(ent.name)) continue;
      const stad = readJsonSafe(path.join(dir, ent.name, 'stad.json'));
      if (!stad) continue;
      byId.set(ent.name, {
        ...byId.get(ent.name),
        id: ent.name,
        naam: stad.naam || ent.name,
        regio: stad.regio || '',
        bron: stad.bron || 'extern',
        versie: stad.versie || '1.0.0',
        beschrijving: stad.beschrijving || '',
        bronPakket: 'desktop',
        extern: true,
      });
    }
  }
  return { standaard: bundled.standaard || 'nieuwegein', steden: [...byId.values()] };
}

function clearCacheForPrefix(prefix) {
  for (const k of [...CACHE.keys()]) {
    if (k.startsWith(prefix)) {
      cacheBytes -= CACHE.get(k).length;
      CACHE.delete(k);
    }
  }
}

async function fetchBuffer(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status} bij ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

const EIGEN_BRON = 'https://nieuwegein.jwh.app/'; // de steden van het spel zelf; al het andere gaat door installPakket en wordt nagekeken
/** klopt het bestand met het controlegetal uit de lijst? Van een vreemde bron moet dat getal er zijn (minstens 16 tekens) */
const klopt = (buf, item, eigen) => {
  const h = String(item?.sha256 || item?.hash || '').toLowerCase();
  if (!h) return eigen;
  if (!/^[0-9a-f]{16,64}$/.test(h)) return false;
  if (item?.grootte != null && Number(item.grootte) !== buf.length) return false;
  return createHash('sha256').update(buf).digest('hex').startsWith(h);
};

// ---- pakketten van anderen: steden en spellen, met dezelfde controle als in de browser (game/engine/kern/bron/nakijken.js)
let nakijkP = null;
const nakijken = () =>
  (nakijkP ||= import(pathToFileURL(path.join(GAME_DIR, 'engine', 'kern', 'bron', 'nakijken.js')).href));
const metaPad = id => path.join(CITIES_DIR(), id, 'meta.json');
const leesMeta = id => (validCityId(id) ? readJsonSafe(metaPad(id)) : null);
/** de toegevoegde steden en spellen, zoals `metaVan` ze beschrijft */
function listPacks() {
  const dir = CITIES_DIR();
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter(d => d.isDirectory() && validCityId(d.name))
    .map(d => leesMeta(d.name))
    .filter(m => m?.extern);
}

/** een nieuwe versie die pas bij de volgende start van het spel meedoet */
const straksMap = id => path.join(CITIES_DIR(), `.straks-${id}`);
function straksKlaar() {
  if (!fs.existsSync(CITIES_DIR())) return [];
  return fs
    .readdirSync(CITIES_DIR())
    .filter(n => n.startsWith('.straks-'))
    .map(n => readJsonSafe(path.join(CITIES_DIR(), n, 'meta.json')))
    .filter(m => m && validCityId(m.id));
}
/** wat klaarstaat komt in de plaats van de oude versie; is die intussen verwijderd, dan gaat het weg */
async function zetPakkettenKlaar() {
  for (const m of straksKlaar()) {
    const doel = path.join(CITIES_DIR(), m.id),
      oud = leesMeta(m.id);
    if (oud) {
      await fsp.writeFile(path.join(straksMap(m.id), 'meta.json'), JSON.stringify({ ...m, codeUit: !!oud.codeUit }));
      await fsp.rm(doel, { recursive: true, force: true });
      await fsp.rename(straksMap(m.id), doel);
      clearCacheForPrefix(doel);
    } else await fsp.rm(straksMap(m.id), { recursive: true, force: true });
  }
  return true;
}

async function installPakket(url, manifest, bundel, straks) {
  const N = await nakijken(),
    k = N.kijkLijst(manifest, { engine: getEngineInfo().versie, bezet: (bundel.steden || []).map(s => s.id) });
  if (k.fouten.length) throw new Error(k.fouten.join('; '));
  if (k.soort === 'bundel') throw new Error('dit is een bundel: kies welke steden of spellen je wilt');
  const { id } = k.stad,
    basis = url.replace(/[^/]*$/, ''),
    oud = leesMeta(id);
  if (oud && oud.updateUrl !== url)
    throw new Error(`er staat al een pakket "${id}" van een ander adres; haal dat eerst weg`);
  const meta = await N.metaVan(k, [basis]),
    targetDir = straks ? straksMap(id) : path.join(CITIES_DIR(), id),
    tmpDir = path.join(CITIES_DIR(), `.tmp-${id}-${Date.now()}`),
    paden = new Set([...k.bestanden, ...k.codeBestanden].map(b => b.pad)),
    rij = [...k.bestanden, ...(meta.stempel ? k.codeBestanden : [])],
    aantal = rij.length;
  Object.assign(meta, { codeBinnen: !!meta.stempel, codeUit: !!oud?.codeUit, vertrouwd: null });
  const werk = async () => {
    for (let b; (b = rij.shift());) {
      let buf = await fetchBuffer(basis + b.pad.split('/').map(encodeURIComponent).join('/'));
      const f = k.code.includes(b.pad) ? await N.codeFout(b, buf, id, paden) : await N.inhoudFout(b, buf);
      if (f) throw new Error(f);
      if (b.pad === 'stad.json') {
        const s = N.schoneStad(JSON.parse(buf.toString('utf8')), id);
        if (s.fouten.length) throw new Error(s.fouten.join('; '));
        buf = Buffer.from(JSON.stringify({ ...s.stad, versie: k.stad.versie, _extern: true }));
      }
      const dest = path.join(tmpDir, b.pad);
      await fsp.mkdir(path.dirname(dest), { recursive: true });
      await fsp.writeFile(dest, buf);
    }
  };
  try {
    const uit = await Promise.allSettled(Array.from({ length: 6 }, () => werk().finally(() => (rij.length = 0))));
    const mis = uit.find(u => u.status === 'rejected');
    if (mis) throw mis.reason;
    await fsp.writeFile(path.join(tmpDir, 'pack.json'), JSON.stringify({ ...manifest, updateUrl: url }));
    await fsp.writeFile(path.join(tmpDir, 'meta.json'), JSON.stringify(meta));
    await fsp.rm(targetDir, { recursive: true, force: true });
    await fsp.rename(tmpDir, targetDir);
  } catch (err) {
    await fsp.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    throw err;
  }
  if (!straks) await fsp.rm(straksMap(id), { recursive: true, force: true });
  clearCacheForPrefix(targetDir);
  return { ok: true, id, meta, versie: meta.versie, bestandenAantal: aantal, let: k.let };
}

/** zet de eigen code van een pakket aan of uit; de bestanden stonden er al en worden bij het laden opnieuw nagekeken */
async function setCityCode(id, wat) {
  const m = leesMeta(id);
  if (!m) return false;
  await fsp.writeFile(metaPad(id), JSON.stringify({ ...m, codeUit: !!wat?.codeUit }));
  return true;
}

async function installCityPack(manifestUrl, { straks = false } = {}) {
  const url = String(manifestUrl || '').trim();
  if (!/^https?:\/\//i.test(url)) throw new Error('Ongeldige pakket-URL (alleen http/https toegestaan)');
  const manifest = JSON.parse((await fetchBuffer(url)).toString('utf8'));
  const id = String(manifest.id || '')
    .toLowerCase()
    .trim();
  if (!validCityId(id)) throw new Error('Ongeldige stad-id in pack.json');
  const eigen = url.startsWith(EIGEN_BRON),
    bundel = readJsonSafe(path.join(GAME_DIR, 'steden', 'steden.json'), {});
  if (!eigen) return installPakket(url, manifest, bundel, straks);
  const basis = url.replace(/[^/]*$/, '');
  const bestanden = Array.isArray(manifest.bestanden) ? manifest.bestanden : [{ pad: 'stad.json' }];

  const targetDir = path.join(CITIES_DIR(), id);
  const tmpDir = path.join(CITIES_DIR(), `.tmp-${id}-${Date.now()}`);
  await fsp.mkdir(tmpDir, { recursive: true });
  let count = 0;
  try {
    for (const item of bestanden) {
      const rel = typeof item === 'string' ? item : item?.pad;
      if (!rel || typeof rel !== 'string') continue;
      const norm = path.posix.normalize(rel.replace(/\\/g, '/'));
      if (norm.startsWith('/') || norm.includes('..') || norm.startsWith('._')) continue;
      const dest = path.resolve(tmpDir, norm);
      if (!dest.startsWith(tmpDir + path.sep)) continue;
      const buf = await fetchBuffer(basis + norm);
      if (!klopt(buf, item, eigen)) throw new Error(`${norm} is beschadigd binnengekomen`);
      await fsp.mkdir(path.dirname(dest), { recursive: true });
      await fsp.writeFile(dest, buf);
      count++;
    }
    if (!fs.existsSync(path.join(tmpDir, 'stad.json'))) {
      throw new Error('stad.json ontbreekt in stadspakket');
    }
    await fsp.writeFile(path.join(tmpDir, 'pack.json'), JSON.stringify({ ...manifest, updateUrl: url }, null, 2));
    await fsp.rm(targetDir, { recursive: true, force: true });
    await fsp.rename(tmpDir, targetDir);
    clearCacheForPrefix(targetDir);
    clearCacheForPrefix(path.join(GAME_DIR, 'steden', id));
    return { ok: true, id, versie: manifest.versie || '1.0.0', bestandenAantal: count };
  } catch (err) {
    await fsp.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    throw err;
  }
}

async function deleteCityPack(id) {
  if (!validCityId(id)) return { ok: false };
  const targetDir = path.join(CITIES_DIR(), id);
  await fsp.rm(targetDir, { recursive: true, force: true });
  await fsp.rm(straksMap(id), { recursive: true, force: true });
  clearCacheForPrefix(targetDir);
  return { ok: true, id };
}

function listAllModes() {
  const byId = new Map();
  const bundledDir = path.join(GAME_DIR, 'data', 'modi');
  if (fs.existsSync(bundledDir)) {
    for (const f of fs.readdirSync(bundledDir)) {
      if (!f.endsWith('.json') || f.startsWith('._')) continue;
      const m = readJsonSafe(path.join(bundledDir, f));
      if (m?.id && validCityId(m.id)) byId.set(m.id, { ...m, bronPakket: 'bundel' });
    }
  }
  const dir = MODES_DIR();
  if (fs.existsSync(dir)) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!ent.isDirectory() || !validCityId(ent.name)) continue;
      const m = readJsonSafe(path.join(dir, ent.name, 'modus.json'));
      if (m?.id && validCityId(m.id)) byId.set(m.id, { ...m, bronPakket: 'desktop', extern: true });
    }
  }
  return [...byId.values()];
}

async function installModePack(manifestUrl) {
  const url = String(manifestUrl || '').trim();
  if (!/^https?:\/\//i.test(url)) throw new Error('Ongeldige spelmodus-URL (alleen http/https toegestaan)');
  const def = JSON.parse((await fetchBuffer(url)).toString('utf8'));
  const id = String(def.id || '')
    .toLowerCase()
    .trim();
  if (!validCityId(id)) throw new Error('Ongeldig spelmodus-id');
  const targetDir = path.join(MODES_DIR(), id);
  await fsp.mkdir(targetDir, { recursive: true });
  await fsp.writeFile(path.join(targetDir, 'modus.json'), JSON.stringify({ ...def, id, updateUrl: url }, null, 2));
  clearCacheForPrefix(targetDir);
  return { ok: true, id, def: { ...def, id } };
}

async function deleteModePack(id) {
  if (!validCityId(id)) return { ok: false };
  const targetDir = path.join(MODES_DIR(), id);
  await fsp.rm(targetDir, { recursive: true, force: true });
  clearCacheForPrefix(targetDir);
  return { ok: true, id };
}

// Chromium switches vóór app.whenReady() voor maximale GPU/CPU-doorvoer
// Geen 'enable-unsafe-webgpu': WebGPU staat op Mac en Windows al aan.
// De ingebouwde browser moet wel recent zijn (zie electron in package.json): een oude kent een functie van de
// schaduwlaag niet (textureGather op de dieptekaart) en tekent dan zonder die laag.
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=4096');
if (process.platform === 'darwin') {
  app.commandLine.appendSwitch('use-angle', 'metal');
  app.commandLine.appendSwitch('enable-features', 'Metal,CanvasOopRasterization');
} else if (process.platform === 'win32') {
  app.commandLine.appendSwitch('enable-features', 'Vulkan,D3D12VideoDecoder,CanvasOopRasterization');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.bin': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

// Kleine in-memory LRU cache (max ~64 MB) voor veelgebruikte tegels & texturen
const CACHE = new Map();
const MAX_CACHE_BYTES = 64 * 1024 * 1024;
let cacheBytes = 0;

function cachePut(key, buf) {
  if (buf.length > 4 * 1024 * 1024) return;
  if (CACHE.has(key)) {
    cacheBytes -= CACHE.get(key).length;
    CACHE.delete(key);
  }
  while (cacheBytes + buf.length > MAX_CACHE_BYTES && CACHE.size > 0) {
    const oldest = CACHE.keys().next().value;
    cacheBytes -= CACHE.get(oldest).length;
    CACHE.delete(oldest);
  }
  CACHE.set(key, buf);
  cacheBytes += buf.length;
}

function proxyApi(req, res) {
  const target = new URL(req.url, LIVE_API_ORIGIN);
  const pReq = https.request(
    target,
    { method: req.method, timeout: 5000, headers: { 'User-Agent': `NieuwegeinDesktop/${app.getVersion()}` } },
    pRes => {
      res.writeHead(pRes.statusCode || 502, {
        'Content-Type': pRes.headers['content-type'] || 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      pRes.pipe(res);
    }
  );
  pReq.on('timeout', () => {
    pReq.destroy();
    if (!res.headersSent) res.writeHead(504, { 'Content-Type': 'application/json' });
    res.end('{"offline":true}');
  });
  pReq.on('error', () => {
    if (!res.headersSent) res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end('{"offline":true}');
  });
  pReq.end();
}

function startAssetServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const rawUrl = (req.url || '/').split('?')[0];
        if (rawUrl.startsWith('/api/')) return proxyApi(req, res);
        let rel = decodeURIComponent(rawUrl);
        if (rel === '/' || rel === '') rel = '/index.html';
        const safe = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
        const posixSafe = safe.replace(/\\/g, '/');

        // Dynamisch samengevoegde stedenlijst (bundel + los geïnstalleerde stadspakketten in userData/cities)
        if (posixSafe === '/steden/steden.json' || posixSafe === 'steden/steden.json') {
          const buf = Buffer.from(JSON.stringify(listAllCities()), 'utf8');
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            'Content-Length': buf.length,
            'Cross-Origin-Opener-Policy': 'same-origin',
            'Cross-Origin-Embedder-Policy': 'credentialless',
          });
          return res.end(req.method === 'HEAD' ? undefined : buf);
        }

        // Overlay: userData/cities/<id>/ gaat vóór gebundelde game/steden/<id>/
        let filePath = path.join(GAME_DIR, safe);
        const cityMatch = posixSafe.match(/^\/?steden\/([a-z0-9-]+)\/(.+)$/);
        if (cityMatch) {
          const [, cid, crest] = cityMatch;
          const overlayRoot = path.join(CITIES_DIR(), cid);
          const overlayPath = path.resolve(overlayRoot, crest);
          if (overlayPath.startsWith(overlayRoot + path.sep) && fs.existsSync(overlayPath)) {
            filePath = overlayPath;
          }
        }
        // Overlay: userData/modes/<id>/ voor externe spelmodi
        const modeMatch = posixSafe.match(/^\/?modi\/([a-z0-9-]+)\/(.+)$/);
        if (modeMatch) {
          const [, mid, mrest] = modeMatch;
          const modeRoot = path.join(MODES_DIR(), mid);
          const modePath = path.resolve(modeRoot, mrest);
          if (modePath.startsWith(modeRoot + path.sep) && fs.existsSync(modePath)) {
            filePath = modePath;
          }
        }
        if (!filePath.startsWith(GAME_DIR) && !filePath.startsWith(CITIES_DIR()) && !filePath.startsWith(MODES_DIR())) {
          res.writeHead(403);
          return res.end();
        }

        const ext = path.extname(filePath).toLowerCase();
        const noCache =
          filePath.startsWith(app.getPath('userData')) /* pakketten kunnen vernieuwen */ ||
          ext === '.html' ||
          /(?:steden|versie|pack)\.json$/i.test(filePath);
        const headers = {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Cache-Control': noCache ? 'no-store' : 'public, max-age=31536000, immutable',
          'Cross-Origin-Opener-Policy': 'same-origin',
          'Cross-Origin-Embedder-Policy': 'credentialless',
        };

        if (!noCache && CACHE.has(filePath)) {
          const buf = CACHE.get(filePath);
          CACHE.delete(filePath);
          CACHE.set(filePath, buf);
          res.writeHead(200, { ...headers, 'Content-Length': buf.length });
          return res.end(req.method === 'HEAD' ? undefined : buf);
        }

        const st = await fsp.stat(filePath).catch(() => null);
        if (!st || !st.isFile()) {
          res.writeHead(404);
          return res.end('Not found');
        }
        if (st.size <= 2 * 1024 * 1024) {
          const buf = await fsp.readFile(filePath);
          if (!noCache) cachePut(filePath, buf);
          res.writeHead(200, { ...headers, 'Content-Length': buf.length });
          return res.end(req.method === 'HEAD' ? undefined : buf);
        }
        res.writeHead(200, { ...headers, 'Content-Length': st.size });
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(filePath).pipe(res);
      } catch (e) {
        res.writeHead(500);
        res.end(String(e));
      }
    });
    server.keepAliveTimeout = 60000;
    // elke keer dezelfde poort: de browser bewaart voortgang en instellingen per adres. Alleen als ze allemaal bezet zijn een willekeurige
    const poorten = [...POORTEN, 0];
    const probeer = () => server.listen(poorten.shift(), '127.0.0.1');
    server.on('listening', () => resolve(server));
    server.on('error', e => (e.code === 'EADDRINUSE' && poorten.length ? probeer() : reject(e)));
    probeer();
  });
}

function loadWinState() {
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_FILE(), 'utf8'));
    if (raw && typeof raw.width === 'number' && typeof raw.height === 'number') return raw;
  } catch {}
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  return { width: Math.min(1600, width), height: Math.min(960, height), maximized: true };
}

function saveWinState(win) {
  try {
    if (win.isDestroyed()) return;
    const maximized = win.isMaximized();
    const b = win.getNormalBounds();
    fs.writeFileSync(STATE_FILE(), JSON.stringify({ ...b, maximized }));
  } catch {}
}

let mainWin = null;
let assetServer = null;

async function createWindow(port) {
  const st = loadWinState();
  const win = new BrowserWindow({
    width: st.width,
    height: st.height,
    x: st.x,
    y: st.y,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#0b1424',
    title: NAAM,
    icon: path.join(__dirname, 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
      webgl: true,
      additionalArguments: [`--ng-version=${app.getVersion()}`],
    },
  });

  if (st.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('close', () => saveWinState(win));

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('before-input-event', (event, input) => {
    if (
      input.type === 'keyDown' &&
      (input.key === 'F11' ||
        (process.platform === 'darwin' && input.meta && input.control && input.key.toLowerCase() === 'f'))
    ) {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    }
  });

  const smokeMode = process.argv.includes('--smoke-test');
  if (smokeMode) {
    win.webContents.once('did-finish-load', () => {
      console.log('SMOKE_TEST_LOADED_OK');
      setTimeout(() => app.quit(), 2500);
    });
  }

  // --proef-verslag: wacht tot het spel echt klaarstaat, zegt welke spellen en steden erin zitten en stopt (voor tools/bouwer)
  if (process.argv.includes('--proef-verslag')) {
    win.webContents.once('did-finish-load', async () => {
      const verslag = await win.webContents
        .executeJavaScript(
          `(async () => {
        for (let i = 0; i < 300 && !window.ready && !window.ngErr; i++) await new Promise(r => setTimeout(r, 500));
        const L = await (await fetch('steden/steden.json')).json();
        return { klaar: !!window.ready, fout: window.ngErr || null, titel: document.title,
          spellen: (window.NG?.modes || []).map(m => m.id), steden: L.steden.map(s => s.id) };
      })()`
        )
        .catch(e => ({ klaar: false, fout: String(e) }));
      console.log('PROEF_VERSLAG ' + JSON.stringify(verslag));
      app.quit();
    });
  }

  await win.loadURL(`http://127.0.0.1:${port}/index.html`);
  mainWin = win;
  return win;
}

function buildMenu(updater) {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac
      ? [
          {
            label: NAAM,
            submenu: [
              { role: 'about', label: `Over ${NAAM}` },
              { label: 'Op updates controleren...', click: () => updater?.check(true) },
              { type: 'separator' },
              { role: 'hide', label: 'Verberg' },
              { role: 'quit', label: `Stop ${NAAM}` },
            ],
          },
        ]
      : []),
    {
      label: 'Beeld',
      submenu: [
        { role: 'togglefullscreen', label: 'Volledig scherm' },
        { role: 'reload', label: 'Herladen' },
        ...(isDev ? [{ role: 'toggleDevTools', label: 'Ontwikkeltools' }] : []),
      ],
    },
    ...(isMac
      ? []
      : [
          {
            label: 'Help',
            submenu: [
              { label: 'Op updates controleren...', click: () => updater?.check(true) },
              { label: 'Website openen', click: () => shell.openExternal(LIVE_API_ORIGIN) },
            ],
          },
        ]),
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWin) {
      if (mainWin.isMinimized()) mainWin.restore();
      mainWin.focus();
    }
  });

  app
    .whenReady()
    .then(async () => {
      assetServer = await startAssetServer();
      const { port } = assetServer.address();
      await session.defaultSession.clearCache(); // zelfde adres, maar misschien een nieuwe versie van het spel
      let updater = null;
      // eerst dit, dan pas het venster: de pagina vraagt er meteen naar
      ipcMain.handle('ng:check-updates', () => updater?.check(true));
      ipcMain.handle('ng:install-update', () => updater?.install());
      ipcMain.handle('ng:toggle-fullscreen', () => {
        if (!win.isDestroyed()) win.setFullScreen(!win.isFullScreen());
      });
      ipcMain.handle('ng:quit', () => app.quit());
      ipcMain.handle('ng:list-cities', () => listAllCities().steden);
      ipcMain.handle('ng:install-city-pack', (_ev, url, opt) => installCityPack(url, opt));
      ipcMain.handle('ng:straks', () => straksKlaar());
      ipcMain.handle('ng:zet-klaar', () => zetPakkettenKlaar());
      ipcMain.handle('ng:delete-city-pack', (_ev, id) => deleteCityPack(id));
      ipcMain.handle('ng:list-packs', () => listPacks());
      ipcMain.handle('ng:city-code', (_ev, id, wat) => setCityCode(id, wat));
      ipcMain.handle('ng:open-cities-folder', async () => {
        await fsp.mkdir(CITIES_DIR(), { recursive: true });
        return shell.openPath(CITIES_DIR());
      });
      ipcMain.handle('ng:list-modes', () => listAllModes());
      ipcMain.handle('ng:install-mode-pack', (_ev, url) => installModePack(url));
      ipcMain.handle('ng:delete-mode-pack', (_ev, id) => deleteModePack(id));
      ipcMain.handle('ng:get-engine-info', () => getEngineInfo());

      const win = await createWindow(port);
      updater = initUpdater(win, { isDev });
      buildMenu(updater);

      app.on('activate', async () => {
        if (BrowserWindow.getAllWindows().length === 0) await createWindow(port);
      });
    })
    .catch(err => {
      console.error('Failed to start Nieuwegein desktop:', err);
      app.quit();
    });

  app.on('window-all-closed', () => {
    if (process.platform === 'darwin') return; // de app blijft open in het Dock en kan een nieuw venster maken
    assetServer?.close();
    app.quit();
  });
}
