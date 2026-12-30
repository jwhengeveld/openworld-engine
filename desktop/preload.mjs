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
  listCities: () => ipcRenderer.invoke('ng:list-cities'),
  installCityPack: (url, opt) => ipcRenderer.invoke('ng:install-city-pack', url, { straks: !!opt?.straks }),
  straksKlaar: () => ipcRenderer.invoke('ng:straks'),
  zetPakkettenKlaar: () => ipcRenderer.invoke('ng:zet-klaar'),
  deleteCityPack: id => ipcRenderer.invoke('ng:delete-city-pack', id),
  listPacks: () => ipcRenderer.invoke('ng:list-packs'),
  cityCode: (id, wat) => ipcRenderer.invoke('ng:city-code', id, wat),
  openCitiesFolder: () => ipcRenderer.invoke('ng:open-cities-folder'),
  listModes: () => ipcRenderer.invoke('ng:list-modes'),
  installModePack: url => ipcRenderer.invoke('ng:install-mode-pack', url),
  deleteModePack: id => ipcRenderer.invoke('ng:delete-mode-pack', id),
  getEngineInfo: () => ipcRenderer.invoke('ng:get-engine-info'),
  onUpdate: cb => {
    if (typeof cb !== 'function') return;
    ipcRenderer.on('ng:update-status', (_ev, data) => cb(data));
  },
});
