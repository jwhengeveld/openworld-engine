// Veilige bridge tussen het spel (renderer) en de native Electron desktop shell.
import { contextBridge, ipcRenderer } from 'electron';

const verArg = process.argv.find(a => a.startsWith('--ng-version='));
const appVersion = verArg ? verArg.slice('--ng-version='.length) : '1.0.0';

contextBridge.exposeInMainWorld('NG_DESKTOP', {
  isDesktop: true,
  platform: process.platform,
  arch: process.arch,
  version: appVersion,
  checkUpdates: () => ipcRenderer.invoke('ng:check-updates'),
  installUpdate: () => ipcRenderer.invoke('ng:install-update'),
  toggleFullscreen: () => ipcRenderer.invoke('ng:toggle-fullscreen'),
  quit: () => ipcRenderer.invoke('ng:quit'),
  onUpdate: cb => {
    if (typeof cb !== 'function') return;
    ipcRenderer.on('ng:update-status', (_ev, data) => cb(data));
  },
});
