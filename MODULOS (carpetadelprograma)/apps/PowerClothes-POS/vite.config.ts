import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import electron from 'vite-plugin-electron/simple';
import path from 'path';

export default defineConfig(({ mode }) => {
  const rootEnv = loadEnv(mode, path.resolve(process.cwd(), '../..'), '');
  const updateOwner = rootEnv.POWERCLOTHES_UPDATE_OWNER || process.env.POWERCLOTHES_UPDATE_OWNER || 'carlosgonzalezgarcia';
  const updateRepo = rootEnv.POWERCLOTHES_UPDATE_REPO || process.env.POWERCLOTHES_UPDATE_REPO || 'PowerClothes-ERP';
  const updateToken = rootEnv.POWERCLOTHES_UPDATE_TOKEN || process.env.POWERCLOTHES_UPDATE_TOKEN || '';

  return {
    server: {
      watch: {
        ignored: ['**/dist/**', '**/dist-electron/**'],
      },
    },
    plugins: [
      react(),
      electron({
        main: {
          entry: 'electron/main.ts',
          vite: {
            define: {
              __POWERCLOTHES_UPDATE_OWNER__: JSON.stringify(updateOwner),
              __POWERCLOTHES_UPDATE_REPO__: JSON.stringify(updateRepo),
              __POWERCLOTHES_UPDATE_TOKEN__: JSON.stringify(updateToken),
            },
          },
        },
        preload: {
          input: 'electron/preload.ts',
        },
        renderer: {},
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
  };
});
