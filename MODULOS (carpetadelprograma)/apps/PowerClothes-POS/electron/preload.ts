import { contextBridge, ipcRenderer } from 'electron';
import os from 'os';

contextBridge.exposeInMainWorld('electronAPI', {
  getPCName: () => os.hostname(),
  platform: process.platform,
  getServerUrl: () => ipcRenderer.invoke('config:get-server-url'),
  setServerUrl: (url: string) => ipcRenderer.invoke('config:set-server-url', url),
  getConfigPath: () => ipcRenderer.invoke('config:get-config-path'),
});
