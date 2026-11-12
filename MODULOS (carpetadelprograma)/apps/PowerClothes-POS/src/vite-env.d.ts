/// <reference types="vite/client" />

interface Window {
  electronAPI: {
    getPCName: () => string;
    platform: string;
    getServerUrl?: () => Promise<string>;
    setServerUrl?: (url: string) => Promise<string>;
    getConfigPath?: () => Promise<string>;
  }
}
