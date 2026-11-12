import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('serverApi', {
  start: () => ipcRenderer.invoke('server:start'),
  stop: () => ipcRenderer.invoke('server:stop'),
  restart: () => ipcRenderer.invoke('server:restart'),
  status: () => ipcRenderer.invoke('server:status'),
  setupStatus: () => ipcRenderer.invoke('setup:status'),
  setupRetry: () => ipcRenderer.invoke('setup:retry'),
  setupProvision: (payload: unknown) => ipcRenderer.invoke('setup:provision', payload),
  credentials: () => ipcRenderer.invoke('config:credentials'),
  openDataFolder: () => ipcRenderer.invoke('config:openDataFolder'),
  onLog: (callback: (log: string) => void) => {
    ipcRenderer.on('server-log', (_, log) => callback(log));
  },
  onStatus: (callback: (status: { running: boolean; port: number }) => void) => {
    ipcRenderer.on('server-status', (_, status) => callback(status));
  },
  onSetupStatus: (callback: (status: unknown) => void) => {
    ipcRenderer.on('setup-status', (_, status) => callback(status));
  },
  onSetupLog: (callback: (log: string) => void) => {
    ipcRenderer.on('setup-log', (_, log) => callback(log));
  },
});
