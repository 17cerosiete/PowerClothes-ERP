import { app, BrowserWindow, dialog, ipcMain, Menu } from 'electron';
import { autoUpdater } from 'electron-updater';
import log from 'electron-log';
import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { UPDATE_CONFIG } from './update-config';

const APP_NAME = 'PowerClothes-POS';
const LEGACY_APP_NAME = 'desktop-pos';

app.setName(APP_NAME);

let mainWindow: BrowserWindow | null = null;

const DEFAULT_API_BASE = 'http://localhost:3001';

function normalizarApiBase(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  let texto = valor.trim();
  if (!texto) return null;
  if (!/^https?:\/\//i.test(texto)) texto = `http://${texto}`;
  try {
    const url = new URL(texto);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

function rutaConfiguracionServidor() {
  return path.join(app.getPath('userData'), 'server-config.json');
}

async function leerConfiguracion(ruta: string): Promise<string | null> {
  try {
    const contenido = await readFile(ruta, 'utf8');
    const datos = JSON.parse(contenido);
    return normalizarApiBase(datos?.apiBase);
  } catch {
    return null;
  }
}

async function leerApiBase(): Promise<string> {
  const actual = await leerConfiguracion(rutaConfiguracionServidor());
  if (actual) return actual;

  // Conserva la dirección configurada antes de renombrar la aplicación.
  const rutaAntigua = path.join(app.getPath('appData'), LEGACY_APP_NAME, 'server-config.json');
  const antigua = await leerConfiguracion(rutaAntigua);
  if (antigua) {
    try {
      const ruta = rutaConfiguracionServidor();
      await mkdir(path.dirname(ruta), { recursive: true });
      await writeFile(ruta, JSON.stringify({ apiBase: antigua }, null, 2), 'utf8');
    } catch {}
    return antigua;
  }

  return DEFAULT_API_BASE;
}

async function guardarApiBase(valor: unknown): Promise<string> {
  const normalizada = normalizarApiBase(valor);
  if (!normalizada) throw new Error('Dirección de servidor no válida');
  const ruta = rutaConfiguracionServidor();
  await mkdir(path.dirname(ruta), { recursive: true });
  await writeFile(ruta, JSON.stringify({ apiBase: normalizada }, null, 2), 'utf8');
  return normalizada;
}

function createWindow() {
  const iconPath = app.isPackaged
    ? path.join(__dirname, '../dist/assets/marca/logo-oficial.ico')
    : path.join(__dirname, '../public/assets/marca/logo-oficial.ico');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 1280,
    minHeight: 720,
    backgroundColor: '#f7f8fa',
    title: 'PowerClothes-POS',
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL + (process.argv.includes('--ui-test') ? '?ui-test=1' : ''));
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      query: process.argv.includes('--ui-test') ? { 'ui-test': '1' } : undefined,
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const esperar = (milisegundos: number) => new Promise((resolve) => setTimeout(resolve, milisegundos));

async function esperarSelector(selector: string) {
  for (let intento = 0; intento < 100; intento += 1) {
    const encontrado = await mainWindow?.webContents.executeJavaScript(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    if (encontrado) return;
    await esperar(100);
  }
  throw new Error(`No apareció el selector de prueba: ${selector}`);
}

async function capturarPantalla(nombre: string, ancho: number, alto: number, outputDir: string) {
  if (!mainWindow) throw new Error('No hay una ventana Electron para capturar');
  mainWindow.setContentSize(ancho, alto);
  await esperar(350);
  const imagen = await mainWindow.webContents.capturePage();
  await writeFile(path.join(outputDir, `${nombre}_actual.png`), imagen.toPNG());
}

async function ejecutarCapturasUI() {
  const outputArg = process.argv.find((arg) => arg.startsWith('--ui-test-output='));
  const outputDir = outputArg?.slice('--ui-test-output='.length);
  if (!outputDir) throw new Error('Falta --ui-test-output');
  await mkdir(outputDir, { recursive: true });
  await esperarSelector('.pantalla-menu');

  await capturarPantalla('menu_punto_venta', 1786, 971, outputDir);
  await mainWindow?.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', altKey: true, bubbles: true, cancelable: true }))");
  await esperar(250);
  await capturarPantalla('menu_almacen', 1803, 972, outputDir);

  await mainWindow?.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F1', bubbles: true, cancelable: true }))");
  await esperarSelector('[data-listado="listado-articulos"] .tabla-virtualizada__fila');
  await capturarPantalla('listado_articulos', 1680, 872, outputDir);

  await mainWindow?.webContents.executeJavaScript("document.querySelector('[data-listado=\\\"listado-articulos\\\"] .tabla-virtualizada__fila')?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))");
  await esperarSelector('.pantalla-ficha');
  await capturarPantalla('ficha_articulo', 1763, 907, outputDir);
}

function configurarActualizaciones() {
  if (!app.isPackaged) {
    log.info('Autoactualización desactivada en modo desarrollo.');
    return;
  }

  if (!UPDATE_CONFIG.token) {
    log.warn('Autoactualización desactivada: no se configuró POWERCLOTHES_UPDATE_TOKEN al compilar.');
    return;
  }

  autoUpdater.logger = log;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.setFeedURL({
    provider: 'github',
    owner: UPDATE_CONFIG.owner,
    repo: UPDATE_CONFIG.repo,
    private: true,
    token: UPDATE_CONFIG.token,
  });

  autoUpdater.on('error', (error) => {
    log.error('Error de actualización:', error);
  });

  autoUpdater.on('update-available', async (info) => {
    const { response } = await dialog.showMessageBox({
      type: 'info',
      title: 'Actualización disponible',
      message: `Hay una nueva versión de PowerClothes-POS (${info.version}).`,
      detail: '¿Quieres descargarla ahora? La aplicación seguirá funcionando mientras se descarga.',
      buttons: ['Descargar', 'Más tarde'],
      defaultId: 0,
      cancelId: 1,
    });

    if (response === 0) {
      autoUpdater.downloadUpdate().catch((error) => {
        log.error('No se pudo descargar la actualización:', error);
      });
    }
  });

  autoUpdater.on('update-downloaded', async (info) => {
    const { response } = await dialog.showMessageBox({
      type: 'info',
      title: 'Actualización lista',
      message: `La versión ${info.version} se ha descargado.`,
      detail: 'Se instalará al cerrar la aplicación. ¿Quieres reiniciar ahora para aplicarla?',
      buttons: ['Reiniciar ahora', 'Más tarde'],
      defaultId: 0,
      cancelId: 1,
    });

    if (response === 0) {
      autoUpdater.quitAndInstall();
    }
  });

  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((error) => {
      log.error('No se pudo comprobar si hay actualizaciones:', error);
    });
  }, 5000);
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);

  ipcMain.handle('config:get-server-url', () => leerApiBase());
  ipcMain.handle('config:set-server-url', (_evento, valor) => guardarApiBase(valor));
  ipcMain.handle('config:get-config-path', () => rutaConfiguracionServidor());

  createWindow();
  configurarActualizaciones();

  if (process.argv.includes('--ui-test')) {
    mainWindow?.webContents.once('did-finish-load', () => {
      void ejecutarCapturasUI()
        .then(() => app.exit(0))
        .catch((error) => {
          console.error(error);
          app.exit(1);
        });
    });
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
