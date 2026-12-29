// Automatische updates via GitHub Releases (electron-updater).
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { autoUpdater } = require('electron-updater');

export function initUpdater(win, { isDev } = {}) {
  let manual = false;
  // een release met een eigen keuze uit spellen en steden (tools/bouwer) heeft geen updatebron: anders verving de volledige release hem
  isDev ||= !existsSync(join(process.resourcesPath, 'app-update.yml'));
  const send = payload => {
    if (!win.isDestroyed()) win.webContents.send('ng:update-status', { ...payload, manual });
  };

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = console;

  autoUpdater.on('checking-for-update', () => send({ status: 'checking' }));
  autoUpdater.on('update-available', info => send({ status: 'available', version: info.version }));
  autoUpdater.on('update-not-available', () => send({ status: 'up-to-date' }));
  autoUpdater.on('download-progress', p => send({ status: 'progress', percent: p.percent }));
  autoUpdater.on('update-downloaded', info => send({ status: 'downloaded', version: info.version }));
  autoUpdater.on('error', err => send({ status: 'error', message: String(err?.message || err) }));

  async function check(isManual = false) {
    manual = isManual;
    if (isDev) {
      send({ status: 'up-to-date' });
      return { dev: true };
    }
    try {
      return await autoUpdater.checkForUpdates();
    } catch (e) {
      if (isManual) send({ status: 'error', message: String(e?.message || e) });
      return null;
    }
  }

  function install() {
    autoUpdater.quitAndInstall(false, true);
  }

  // Controleer stil op updates 4 seconden na het opstarten
  if (!isDev) {
    setTimeout(() => check(false), 4000);
  }

  return { check, install };
}
