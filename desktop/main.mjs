// Native desktop launcher voor Nieuwegein (Windows & macOS)
// Maximale GPU/CPU-benutting (WebGPU, Metal/Vulkan/D3D12, zero-copy) + supersnelle lokale HTTP keep-alive asset server + auto-updater.
import { app, BrowserWindow, ipcMain, Menu, shell, screen } from 'electron';
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initUpdater } from './updater.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = !app.isPackaged;
const GAME_DIR = isDev ? path.resolve(__dirname, '..', 'game') : path.join(process.resourcesPath, 'game');
const LIVE_API_ORIGIN = 'https://nieuwegein.jwh.app';
const STATE_FILE = () => path.join(app.getPath('userData'), 'window-state.json');

// Chromium switches vóór app.whenReady() voor maximale GPU/CPU-doorvoer
app.commandLine.appendSwitch('enable-unsafe-webgpu');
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
  if (CACHE.has(key)) { cacheBytes -= CACHE.get(key).length; CACHE.delete(key); }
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
  const pReq = https.request(target, { method: req.method, timeout: 5000, headers: { 'User-Agent': `NieuwegeinDesktop/${app.getVersion()}` } }, pRes => {
    res.writeHead(pRes.statusCode || 502, {
      'Content-Type': pRes.headers['content-type'] || 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    pRes.pipe(res);
  });
  pReq.on('timeout', () => { pReq.destroy(); if (!res.headersSent) res.writeHead(504, { 'Content-Type': 'application/json' }); res.end('{"offline":true}'); });
  pReq.on('error', () => { if (!res.headersSent) res.writeHead(503, { 'Content-Type': 'application/json' }); res.end('{"offline":true}'); });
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
        const filePath = path.join(GAME_DIR, safe);
        if (!filePath.startsWith(GAME_DIR)) { res.writeHead(403); return res.end(); }

        const ext = path.extname(filePath).toLowerCase();
        const headers = {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
          'Cross-Origin-Opener-Policy': 'same-origin',
          'Cross-Origin-Embedder-Policy': 'credentialless',
        };

        if (CACHE.has(filePath)) {
          const buf = CACHE.get(filePath);
          CACHE.delete(filePath); CACHE.set(filePath, buf);
          res.writeHead(200, { ...headers, 'Content-Length': buf.length });
          return res.end(req.method === 'HEAD' ? undefined : buf);
        }

        const st = await fsp.stat(filePath).catch(() => null);
        if (!st || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
        if (st.size <= 2 * 1024 * 1024) {
          const buf = await fsp.readFile(filePath);
          if (ext !== '.html') cachePut(filePath, buf);
          res.writeHead(200, { ...headers, 'Content-Length': buf.length });
          return res.end(req.method === 'HEAD' ? undefined : buf);
        }
        res.writeHead(200, { ...headers, 'Content-Length': st.size });
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(filePath).pipe(res);
      } catch (e) {
        res.writeHead(500); res.end(String(e));
      }
    });
    server.keepAliveTimeout = 60000;
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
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
    title: 'Nieuwegein',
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
    if (input.type === 'keyDown' && (input.key === 'F11' || (process.platform === 'darwin' && input.meta && input.control && input.key.toLowerCase() === 'f'))) {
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

  await win.loadURL(`http://127.0.0.1:${port}/index.html`);
  mainWin = win;
  return win;
}

function buildMenu(updater) {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{
      label: 'Nieuwegein',
      submenu: [
        { role: 'about', label: 'Over Nieuwegein' },
        { label: 'Op updates controleren...', click: () => updater?.check(true) },
        { type: 'separator' },
        { role: 'hide', label: 'Verberg' },
        { role: 'quit', label: 'Stop Nieuwegein' },
      ],
    }] : []),
    {
      label: 'Beeld',
      submenu: [
        { role: 'togglefullscreen', label: 'Volledig scherm' },
        { role: 'reload', label: 'Herladen' },
        ...(isDev ? [{ role: 'toggleDevTools', label: 'Ontwikkeltools' }] : []),
      ],
    },
    ...(isMac ? [] : [{
      label: 'Help',
      submenu: [
        { label: 'Op updates controleren...', click: () => updater?.check(true) },
        { label: 'Website openen', click: () => shell.openExternal(LIVE_API_ORIGIN) },
      ],
    }]),
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWin) { if (mainWin.isMinimized()) mainWin.restore(); mainWin.focus(); }
  });

  app.whenReady().then(async () => {
    assetServer = await startAssetServer();
    const { port } = assetServer.address();
    const win = await createWindow(port);
    const updater = initUpdater(win, { isDev });
    buildMenu(updater);

    ipcMain.handle('ng:check-updates', () => updater.check(true));
    ipcMain.handle('ng:install-update', () => updater.install());
    ipcMain.handle('ng:toggle-fullscreen', () => { if (!win.isDestroyed()) win.setFullScreen(!win.isFullScreen()); });
    ipcMain.handle('ng:quit', () => app.quit());

    app.on('activate', async () => {
      if (BrowserWindow.getAllWindows().length === 0) await createWindow(port);
    });
  }).catch(err => {
    console.error('Failed to start Nieuwegein desktop:', err);
    app.quit();
  });

  app.on('window-all-closed', () => {
    if (assetServer) assetServer.close();
    if (process.platform !== 'darwin') app.quit();
  });
}
