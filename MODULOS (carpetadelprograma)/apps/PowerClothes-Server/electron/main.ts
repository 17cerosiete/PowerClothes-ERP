import { app, BrowserWindow, ipcMain, shell } from 'electron';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { spawn, ChildProcess } from 'child_process';

const APP_NAME = 'PowerClothes-Server';
const DEFAULT_PORT = 3001;
const DB_NAME = 'powerclothes';
const DB_USER = 'powerclothes';

app.setName(APP_NAME);

type SetupState = {
  checking: boolean;
  needsSetup: boolean;
  reason?: string;
  error?: string | null;
  adminCount?: number;
  postgresInstalledByUs?: boolean;
  hasStoredSuperuser?: boolean;
  port?: number;
  serviceName?: string | null;
};

type SetupRequest = {
  adminName?: string;
  adminUsername: string;
  adminPassword: string;
  adminPassword2?: string;
  storeName?: string;
  storeCode?: string;
  host?: string;
  port?: number;
  superuser?: string;
  superuserPassword?: string;
};

type PostgresInfo = {
  superuser?: string;
  password?: string | null;
  port?: number;
  serviceName?: string;
  prefix?: string;
  dataDir?: string;
  installedByUs?: boolean;
  installedAt?: string;
};

let mainWindow: BrowserWindow | null = null;
let serverProcess: ChildProcess | null = null;
let serverPort = DEFAULT_PORT;
let envPath = '';
let setupState: SetupState = { checking: true, needsSetup: true };
let setupInProgress = false;

function getProgramDataDir(): string {
  return process.env.ProgramData || path.join(process.env.SystemDrive || 'C:', 'ProgramData');
}

function getPostgresInfoPath(): string {
  return path.join(getProgramDataDir(), 'PowerClothes-Server', 'postgres-admin.json');
}

function readJsonFile<T>(filePath: string): T | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJsonFile(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function getPostgresInfo(): PostgresInfo | null {
  return readJsonFile<PostgresInfo>(getPostgresInfoPath());
}

function prepareEnv(): void {
  if (!app.isPackaged) {
    envPath = path.resolve(__dirname, '../../../.env');
    return;
  }

  envPath = path.join(app.getPath('userData'), '.env');
}

function readEnvValue(key: string): string | null {
  try {
    const content = fs.readFileSync(envPath, 'utf8');
    const line = content
      .split(/\r?\n/)
      .find((item) => item.trim().startsWith(`${key}=`));
    if (!line) return null;
    let value = line.slice(line.indexOf('=') + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    return value;
  } catch {
    return null;
  }
}

function readPort(): number {
  const value = Number(readEnvValue('PORT'));
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_PORT;
}

function writeEnv(databaseUrl: string, port: number): void {
  const content = [
    '# Configuración del servidor PowerClothes',
    `DATABASE_URL="${databaseUrl}"`,
    `PORT=${port}`,
    'NODE_ENV=production',
    '',
  ].join('\r\n');
  fs.mkdirSync(path.dirname(envPath), { recursive: true });
  const tempPath = `${envPath}.tmp`;
  fs.writeFileSync(tempPath, content, 'utf8');
  fs.rmSync(envPath, { force: true });
  fs.renameSync(tempPath, envPath);
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 650,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#0f0f0f',
    title: 'PowerClothes-Server',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist-gui/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function sendLog(data: Buffer | string): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('server-log', data.toString());
  }
}

function sendSetupLog(data: Buffer | string): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('setup-log', data.toString());
  }
}

function sendStatus(running: boolean): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('server-status', { running, port: serverPort });
  }
}

function sendSetupStatus(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('setup-status', setupState);
  }
}

function startServer(): void {
  if (serverProcess) return;

  if (app.isPackaged && !fs.existsSync(envPath)) {
    sendLog('[SERVIDOR] La configuración inicial todavía no está completa.\n');
    sendStatus(false);
    return;
  }

  serverPort = readPort();
  const serverPath = app.isPackaged
    ? path.join(process.resourcesPath, 'server/dist/apps/PowerClothes-Server/src/main.js')
    : path.join(__dirname, '../dist/apps/PowerClothes-Server/src/main.js');
  const dataDir = app.getPath('userData');
  fs.mkdirSync(dataDir, { recursive: true });

  serverProcess = spawn(process.execPath, [serverPath], {
    cwd: dataDir,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      POWERCLOTHES_ENV_PATH: envPath,
      NODE_ENV: app.isPackaged ? 'production' : (process.env.NODE_ENV ?? 'development'),
    },
    stdio: 'pipe',
    windowsHide: true,
  });

  serverProcess.stdout?.on('data', sendLog);
  serverProcess.stderr?.on('data', sendLog);

  serverProcess.on('error', (error) => {
    sendLog(`[ERROR] No se pudo iniciar el servidor: ${error.message}\n`);
    serverProcess = null;
    sendStatus(false);
  });

  serverProcess.on('close', (code) => {
    sendLog(`[SERVIDOR] Proceso terminado (código ${code ?? 'desconocido'}).\n`);
    serverProcess = null;
    sendStatus(false);
  });

  sendStatus(true);
}

function stopServer(): void {
  if (!serverProcess) return;
  serverProcess.kill();
  serverProcess = null;
  sendStatus(false);
}

function getRuntimeDir(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'server')
    : path.resolve(__dirname, '..');
}

function getSetupScriptPath(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'server', 'setup-db.cjs')
    : path.resolve(__dirname, '../scripts/setup-db.cjs');
}

function runSetupScript(
  mode: 'check' | 'provision',
  payload: Record<string, unknown>,
): Promise<any> {
  return new Promise((resolve) => {
    const tempDir = fs.mkdtempSync(path.join(app.getPath('temp'), 'powerclothes-setup-'));
    const configPath = path.join(tempDir, 'config.json');
    const resultPath = path.join(tempDir, 'result.json');
    const scriptPath = getSetupScriptPath();

    fs.writeFileSync(
      configPath,
      JSON.stringify({ mode, resultPath, ...payload }, null, 2),
      'utf8',
    );

    let stderr = '';
    let child: ChildProcess;
    try {
      child = spawn(process.execPath, [scriptPath, configPath], {
        cwd: getRuntimeDir(),
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
    } catch (error: any) {
      fs.rmSync(tempDir, { recursive: true, force: true });
      resolve({ ok: false, needsSetup: true, error: error.message });
      return;
    }

    child.stdout?.on('data', (data) => sendSetupLog(data));
    child.stderr?.on('data', (data) => {
      stderr += data.toString();
      sendSetupLog(data);
    });

    child.on('error', (error) => {
      stderr += error.message;
      sendSetupLog(`${error.message}\n`);
    });

    child.on('close', (code) => {
      const result = readJsonFile<any>(resultPath);
      fs.rmSync(tempDir, { recursive: true, force: true });
      if (result) {
        resolve(result);
        return;
      }
      resolve({
        ok: false,
        needsSetup: true,
        error:
          stderr.trim() ||
          `El proceso de preparación terminó con código ${code ?? 'desconocido'} sin resultado.`,
      });
    });
  });
}

async function checkSetup(): Promise<void> {
  setupState = { checking: true, needsSetup: true };
  sendSetupStatus();

  if (!app.isPackaged) {
    setupState = { checking: false, needsSetup: false };
    sendSetupStatus();
    startServer();
    return;
  }

  const databaseUrl = readEnvValue('DATABASE_URL');
  const result = await runSetupScript('check', { databaseUrl: databaseUrl || null });
  const info = getPostgresInfo();

  setupState = {
    checking: false,
    needsSetup: result.needsSetup !== false,
    reason: result.reason,
    error: result.error ?? null,
    adminCount: result.adminCount,
    postgresInstalledByUs: info?.installedByUs ?? false,
    hasStoredSuperuser: !!info?.password,
    port: info?.port ?? 5432,
    serviceName: info?.serviceName ?? null,
  };
  sendSetupStatus();

  if (!setupState.needsSetup) {
    startServer();
  }
}

async function provisionSetup(payload: SetupRequest): Promise<any> {
  if (setupInProgress) {
    return { ok: false, error: 'La preparación del servidor ya está en curso.' };
  }

  const adminUsername = (payload.adminUsername || '').trim();
  const adminName = (payload.adminName || '').trim() || 'Administrador';
  const adminPassword = payload.adminPassword || '';
  const storeName = (payload.storeName || '').trim() || 'Mi tienda';
  const storeCode = (payload.storeCode || '').trim() || 'TIENDA-01';
  const host = (payload.host || '').trim() || 'localhost';
  const port = Number(payload.port) || 5432;

  if (adminUsername.length < 3) {
    return { ok: false, error: 'El usuario administrador debe tener al menos 3 caracteres.' };
  }
  if (adminPassword.length < 6) {
    return { ok: false, error: 'La contraseña del administrador debe tener al menos 6 caracteres.' };
  }
  if (payload.adminPassword2 !== undefined && payload.adminPassword2 !== adminPassword) {
    return { ok: false, error: 'Las contraseñas del administrador no coinciden.' };
  }
  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    return { ok: false, error: 'El puerto de PostgreSQL no es válido.' };
  }

  const info = getPostgresInfo();
  const superuser = (payload.superuser || '').trim() || info?.superuser || 'postgres';
  const superuserPassword = payload.superuserPassword || info?.password || '';
  if (!superuserPassword) {
    return {
      ok: false,
      needsSuperuserPassword: true,
      error:
        'Falta la contraseña del superusuario de PostgreSQL. Si PostgreSQL ya estaba instalado, escribe la contraseña del usuario postgres.',
    };
  }

  setupInProgress = true;
  setupState = { ...setupState, checking: false, needsSetup: true, error: null };
  sendSetupStatus();

  try {
    const appPassword = crypto.randomBytes(24).toString('base64url');
    const result = await runSetupScript('provision', {
      host,
      port,
      superuser,
      superuserPassword,
      database: DB_NAME,
      appUser: DB_USER,
      appPassword,
      adminName,
      adminUsername,
      adminPassword,
      storeName,
      storeCode,
    });

    if (!result.ok) {
      setupState = {
        ...setupState,
        checking: false,
        needsSetup: true,
        error: result.error || 'No se pudo preparar la base de datos.',
        reason: result.code === '28P01' ? 'superuser-auth' : setupState.reason,
      };
      sendSetupStatus();
      return result;
    }

    const databaseUrl =
      result.databaseUrl ||
      `postgresql://${encodeURIComponent(DB_USER)}:${encodeURIComponent(appPassword)}@${host}:${port}/${DB_NAME}?schema=public`;
    writeEnv(databaseUrl, DEFAULT_PORT);
    writeJsonFile(path.join(app.getPath('userData'), 'setup-complete.json'), {
      completedAt: new Date().toISOString(),
      adminUsername,
      database: DB_NAME,
    });

    serverPort = DEFAULT_PORT;
    setupState = {
      checking: false,
      needsSetup: false,
      adminCount: 1,
      postgresInstalledByUs: info?.installedByUs ?? false,
      hasStoredSuperuser: !!info?.password,
      port: info?.port ?? port,
      serviceName: info?.serviceName ?? null,
    };
    sendSetupStatus();
    startServer();
    return { ok: true, port: serverPort, adminUsername };
  } catch (error: any) {
    setupState = {
      ...setupState,
      checking: false,
      needsSetup: true,
      error: error.message,
    };
    sendSetupStatus();
    return { ok: false, error: error.message };
  } finally {
    setupInProgress = false;
  }
}

ipcMain.handle('server:start', () => {
  if (setupState.needsSetup || setupState.checking) {
    return { ok: false, error: 'Completa la configuración inicial del servidor.' };
  }
  startServer();
  return { ok: true, port: serverPort };
});

ipcMain.handle('server:stop', () => {
  stopServer();
  return { ok: true };
});

ipcMain.handle('server:restart', () => {
  if (setupState.needsSetup || setupState.checking) {
    return { ok: false, error: 'Completa la configuración inicial del servidor.' };
  }
  stopServer();
  setTimeout(() => startServer(), 1000);
  return { ok: true };
});

ipcMain.handle('server:status', () => {
  return { running: !!serverProcess, port: serverPort };
});

ipcMain.handle('setup:status', () => setupState);

ipcMain.handle('setup:retry', async () => {
  if (setupInProgress) {
    return { ok: false, error: 'La preparación del servidor ya está en curso.' };
  }
  await checkSetup();
  return { ok: true, state: setupState };
});

ipcMain.handle('setup:provision', async (_event, payload: SetupRequest) => {
  return provisionSetup(payload);
});

ipcMain.handle('config:credentials', () => {
  const databaseUrl = readEnvValue('DATABASE_URL');
  const info = getPostgresInfo();
  let app: {
    host: string;
    port: string;
    database: string;
    user: string;
    password: string;
  } | null = null;

  if (databaseUrl) {
    try {
      const parsed = new URL(databaseUrl);
      app = {
        host: parsed.hostname,
        port: parsed.port || '5432',
        database: parsed.pathname.replace(/^\//, ''),
        user: decodeURIComponent(parsed.username),
        password: decodeURIComponent(parsed.password),
      };
    } catch {
      app = null;
    }
  }

  return {
    databaseUrl,
    app,
    superuser: info?.superuser ?? 'postgres',
    superuserPassword: info?.password ?? null,
    serviceName: info?.serviceName ?? null,
    installedByUs: info?.installedByUs ?? false,
    dataDir: info?.dataDir ?? null,
  };
});

ipcMain.handle('config:openDataFolder', async () => {
  const result = await shell.openPath(app.getPath('userData'));
  return { ok: !result, error: result || null };
});

const gotLock = app.requestSingleInstanceLock();

if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    prepareEnv();
    createWindow();
    await checkSetup();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('before-quit', () => {
    stopServer();
  });

  app.on('window-all-closed', () => {
    stopServer();
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
