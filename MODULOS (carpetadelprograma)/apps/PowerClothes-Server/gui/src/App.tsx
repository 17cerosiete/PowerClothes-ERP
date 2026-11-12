import React, { useState, useEffect, useRef } from 'react';
import './App.css';

interface SesionActiva {
  id: string;
  usuario: { nombre: string; nombreUsuario: string; rol: string };
  pc: string | null;
  creadaEn: string;
  ultimaActividad: string;
  activa: boolean;
}

interface SetupState {
  checking: boolean;
  needsSetup: boolean;
  reason?: string;
  error?: string | null;
  adminCount?: number;
  postgresInstalledByUs?: boolean;
  hasStoredSuperuser?: boolean;
  port?: number;
  serviceName?: string | null;
}

interface Credentials {
  databaseUrl: string | null;
  app: {
    host: string;
    port: string;
    database: string;
    user: string;
    password: string;
  } | null;
  superuser: string;
  superuserPassword: string | null;
  serviceName: string | null;
  installedByUs: boolean;
  dataDir: string | null;
}

interface SetupForm {
  adminName: string;
  adminUsername: string;
  adminPassword: string;
  adminPassword2: string;
  storeName: string;
  storeCode: string;
  superuserPassword: string;
  superuser: string;
  host: string;
  port: string;
}

declare global {
  interface Window {
    serverApi?: {
      start: () => Promise<any>;
      stop: () => Promise<any>;
      restart: () => Promise<any>;
      status: () => Promise<{ running: boolean; port: number }>;
      setupStatus: () => Promise<SetupState>;
      setupRetry: () => Promise<any>;
      setupProvision: (payload: unknown) => Promise<any>;
      credentials: () => Promise<Credentials>;
      openDataFolder: () => Promise<any>;
      onLog: (callback: (log: string) => void) => void;
      onStatus: (callback: (status: { running: boolean; port: number }) => void) => void;
      onSetupStatus: (callback: (status: SetupState) => void) => void;
      onSetupLog: (callback: (log: string) => void) => void;
    };
  }
}

const initialForm: SetupForm = {
  adminName: 'Administrador',
  adminUsername: '',
  adminPassword: '',
  adminPassword2: '',
  storeName: 'Mi tienda',
  storeCode: 'TIENDA-01',
  superuserPassword: '',
  superuser: 'postgres',
  host: 'localhost',
  port: '5432',
};

function setupReason(reason?: string): string {
  switch (reason) {
    case 'env':
      return 'La base de datos todavía no está configurada.';
    case 'database-missing':
      return 'La base de datos no existe. Se creará al preparar el servidor.';
    case 'db-auth':
      return 'No se pudo conectar con la base de datos. Revisa la contraseña de PostgreSQL.';
    case 'db-unreachable':
      return 'No se pudo conectar con PostgreSQL. Comprueba que el servicio esté iniciado.';
    case 'schema':
      return 'La base de datos existe, pero faltan las tablas del programa.';
    case 'admin':
      return 'La base de datos no tiene ningún administrador.';
    case 'superuser-auth':
      return 'La contraseña del superusuario de PostgreSQL no es correcta.';
    default:
      return 'El servidor necesita preparar la base de datos antes de arrancar.';
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      return true;
    } catch {
      return false;
    }
  }
}

const App: React.FC = () => {
  const [status, setStatus] = useState({ running: false, port: 3001 });
  const [logs, setLogs] = useState<string[]>([]);
  const [sesiones, setSesiones] = useState<SesionActiva[]>([]);
  const [loading, setLoading] = useState(false);
  const [setup, setSetup] = useState<SetupState>({ checking: true, needsSetup: true });
  const [setupLogs, setSetupLogs] = useState<string[]>([]);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [setupBusy, setSetupBusy] = useState(false);
  const [form, setForm] = useState<SetupForm>(initialForm);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [showCredentials, setShowCredentials] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const portRef = useRef(3001);

  useEffect(() => {
    window.serverApi?.onLog((log: string) => {
      setLogs((prev) => [...prev.slice(-100), log]);
    });
    window.serverApi?.onStatus((s) => {
      portRef.current = s.port ?? portRef.current;
      setStatus((prev) => ({ ...prev, running: s.running, port: s.port ?? prev.port }));
    });
    window.serverApi?.onSetupStatus((s) => {
      setSetup(s);
      if (s.port) {
        setForm((prev) => ({ ...prev, port: String(s.port) }));
      }
    });
    window.serverApi?.onSetupLog((log: string) => {
      setSetupLogs((prev) => [...prev.slice(-200), log]);
    });
    checkStatus();
    loadSesiones();
    loadSetupStatus();
    const interval = setInterval(loadSesiones, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!setup.checking && !setup.needsSetup) {
      const timer = setTimeout(() => {
        checkStatus();
        loadSesiones();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [setup.checking, setup.needsSetup]);

  const checkStatus = async () => {
    const s = await window.serverApi?.status();
    if (s) {
      portRef.current = s.port ?? 3001;
      setStatus(s);
    }
  };

  const loadSetupStatus = async () => {
    const s = await window.serverApi?.setupStatus();
    if (s) {
      setSetup(s);
      if (s.port) {
        setForm((prev) => ({ ...prev, port: String(s.port) }));
      }
    }
  };

  const loadSesiones = async () => {
    try {
      const res = await fetch(`http://localhost:${portRef.current}/auth/monitor/sesiones`);
      if (res.ok) {
        const data = await res.json();
        setSesiones(data);
      }
    } catch {
      // El servidor puede estar detenido o pendiente de configuración.
    }
  };

  const handleStart = async () => {
    setLoading(true);
    await window.serverApi?.start();
    setTimeout(() => {
      setLoading(false);
      checkStatus();
    }, 1000);
  };

  const handleStop = async () => {
    setLoading(true);
    await window.serverApi?.stop();
    setTimeout(() => {
      setLoading(false);
      checkStatus();
    }, 500);
  };

  const handleRestart = async () => {
    setLoading(true);
    setLogs((prev) => [...prev, '\n[MONITOR] Reiniciando servidor...\n']);
    await window.serverApi?.restart();
    setTimeout(() => {
      setLoading(false);
      checkStatus();
      loadSesiones();
    }, 2000);
  };

  const updateForm = (field: keyof SetupForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSetupSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSetupError(null);
    setSetupLogs([]);

    if (form.adminUsername.trim().length < 3) {
      setSetupError('El usuario administrador debe tener al menos 3 caracteres.');
      return;
    }
    if (form.adminPassword.length < 6) {
      setSetupError('La contraseña del administrador debe tener al menos 6 caracteres.');
      return;
    }
    if (form.adminPassword !== form.adminPassword2) {
      setSetupError('Las contraseñas del administrador no coinciden.');
      return;
    }

    setSetupBusy(true);
    try {
      const result = await window.serverApi?.setupProvision({
        adminName: form.adminName,
        adminUsername: form.adminUsername.trim(),
        adminPassword: form.adminPassword,
        storeName: form.storeName,
        storeCode: form.storeCode,
        host: form.host,
        port: Number(form.port),
        superuser: form.superuser,
        superuserPassword: form.superuserPassword,
      });
      if (!result?.ok) {
        setSetupError(result?.error || 'No se pudo preparar el servidor.');
      } else {
        setSetup((prev) => ({ ...prev, checking: false, needsSetup: false }));
      }
    } catch (error: any) {
      setSetupError(error?.message || 'No se pudo preparar el servidor.');
    } finally {
      setSetupBusy(false);
    }
  };

  const handleRetry = async () => {
    setSetupError(null);
    setSetupLogs([]);
    setSetupBusy(true);
    try {
      const result = await window.serverApi?.setupRetry();
      if (result?.state) setSetup(result.state);
    } catch (error: any) {
      setSetupError(error?.message || 'No se pudo comprobar la configuración.');
    } finally {
      setSetupBusy(false);
    }
  };

  const openCredentials = async () => {
    const data = await window.serverApi?.credentials();
    if (data) {
      setCredentials(data);
      setShowCredentials(true);
      setCopied(null);
    }
  };

  const copyValue = async (key: string, value: string | null) => {
    if (!value) return;
    const ok = await copyText(value);
    setCopied(ok ? key : null);
    setTimeout(() => setCopied(null), 2000);
  };

  const renderSetup = () => {
    if (setup.checking) {
      return (
        <div className="setup-screen">
          <div className="setup-card">
            <h1 className="setup-title">PowerClothes-Server</h1>
            <p className="setup-subtitle">Comprobando la configuración del servidor...</p>
            <div className="setup-loading">Un momento.</div>
          </div>
        </div>
      );
    }

    return (
      <div className="setup-screen">
        <div className="setup-card">
          <h1 className="setup-title">Configuración inicial del servidor</h1>
          <p className="setup-subtitle">
            La base de datos se prepara una sola vez. Después, el servidor arrancará directamente.
          </p>

          <div className={`setup-status ${setupError ? 'error' : ''}`}>
            <strong>{setupReason(setup.reason)}</strong>
            {setupError ? <div className="setup-error-text">{setupError}</div> : null}
            {setup.reason === 'db-unreachable' ? (
              <div className="setup-hint">
                Abre <em>Servicios</em> de Windows, inicia el servicio de PostgreSQL y pulsa
                Reintentar. Si no existe, vuelve a ejecutar el instalador del servidor.
              </div>
            ) : null}
          </div>

          <form onSubmit={handleSetupSubmit} className="setup-form">
            <div className="setup-section-title">Administrador de la aplicación</div>
            <div className="setup-row">
              <div className="setup-field">
                <label>Nombre</label>
                <input
                  value={form.adminName}
                  onChange={(event) => updateForm('adminName', event.target.value)}
                  autoComplete="off"
                />
              </div>
              <div className="setup-field">
                <label>Usuario</label>
                <input
                  value={form.adminUsername}
                  onChange={(event) => updateForm('adminUsername', event.target.value)}
                  autoComplete="username"
                  placeholder="Ej. carlos"
                />
              </div>
            </div>

            <div className="setup-row">
              <div className="setup-field">
                <label>Contraseña</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={form.adminPassword}
                  onChange={(event) => updateForm('adminPassword', event.target.value)}
                  autoComplete="new-password"
                />
              </div>
              <div className="setup-field">
                <label>Repetir contraseña</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={form.adminPassword2}
                  onChange={(event) => updateForm('adminPassword2', event.target.value)}
                  autoComplete="new-password"
                />
              </div>
            </div>

            <label className="setup-check">
              <input
                type="checkbox"
                checked={showPasswords}
                onChange={(event) => setShowPasswords(event.target.checked)}
              />
              Mostrar contraseñas
            </label>

            <div className="setup-section-title">Datos iniciales</div>
            <div className="setup-row">
              <div className="setup-field">
                <label>Nombre de la tienda</label>
                <input
                  value={form.storeName}
                  onChange={(event) => updateForm('storeName', event.target.value)}
                />
              </div>
              <div className="setup-field">
                <label>Código de tienda</label>
                <input
                  value={form.storeCode}
                  onChange={(event) => updateForm('storeCode', event.target.value)}
                />
              </div>
            </div>

            <div className="setup-section-title">PostgreSQL</div>
            <div className="setup-field">
              <label>Contraseña del superusuario (usuario postgres)</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={form.superuserPassword}
                onChange={(event) => updateForm('superuserPassword', event.target.value)}
                autoComplete="off"
                placeholder={
                  setup.hasStoredSuperuser
                    ? 'Opcional: ya hay una contraseña guardada por el instalador'
                    : 'Obligatoria si PostgreSQL ya estaba instalado'
                }
              />
              <span className="setup-help">
                {setup.hasStoredSuperuser
                  ? 'El instalador guardó la contraseña. Puedes dejarla vacía.'
                  : 'Si instalaste PostgreSQL con este mismo instalador, prueba a dejarla vacía.'}
              </span>
            </div>

            <button
              type="button"
              className="advanced-toggle"
              onClick={() => setShowAdvanced((prev) => !prev)}
            >
              {showAdvanced ? 'Ocultar opciones avanzadas' : 'Opciones avanzadas'}
            </button>

            {showAdvanced ? (
              <div className="setup-row setup-advanced">
                <div className="setup-field">
                  <label>Servidor PostgreSQL</label>
                  <input
                    value={form.host}
                    onChange={(event) => updateForm('host', event.target.value)}
                  />
                </div>
                <div className="setup-field">
                  <label>Puerto</label>
                  <input
                    value={form.port}
                    onChange={(event) => updateForm('port', event.target.value)}
                  />
                </div>
                <div className="setup-field">
                  <label>Superusuario</label>
                  <input
                    value={form.superuser}
                    onChange={(event) => updateForm('superuser', event.target.value)}
                  />
                </div>
              </div>
            ) : null}

            <div className="setup-actions">
              <button type="submit" className="btn btn-primary" disabled={setupBusy}>
                {setupBusy ? 'Preparando servidor...' : 'Preparar servidor'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleRetry}
                disabled={setupBusy}
              >
                Reintentar
              </button>
            </div>
          </form>

          {setupLogs.length > 0 ? (
            <div className="setup-logs">
              {setupLogs.map((line, index) => (
                <div key={index} className="setup-log-line">
                  {line}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  const renderMonitor = () => (
    <div className="main">
      <div className="panel sesiones-panel">
        <h2 className="panel-title">Tiendas / Terminales Conectados</h2>
        <div className="sesiones-list">
          {sesiones.length === 0 ? (
            <div className="empty">Sin sesiones activas</div>
          ) : (
            sesiones.map((s) => (
              <div key={s.id} className={`sesion-item ${s.activa ? 'activa' : ''}`}>
                <div className="sesion-info">
                  <div className="sesion-user">
                    <span className="user-icon">👤</span>
                    <span className="user-name">{s.usuario.nombre}</span>
                    <span className="user-role">({s.usuario.rol})</span>
                  </div>
                  <div className="sesion-details">
                    <span>💻 {s.pc || 'Sin PC'}</span>
                    <span>🕒 Última actividad: {new Date(s.ultimaActividad).toLocaleTimeString()}</span>
                    <span className={`sesion-status ${s.activa ? 'ok' : 'warn'}`}>
                      {s.activa ? 'Conectado' : 'Inactivo'}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        <div className="panel-footer">
          <span>{sesiones.length} sesión(es) activa(s)</span>
          <button className="btn-small" onClick={loadSesiones}>Actualizar</button>
        </div>
      </div>

      <div className="panel logs-panel">
        <h2 className="panel-title">Logs del Servidor</h2>
        <div className="logs-container">
          {logs.map((log, i) => (
            <div key={i} className="log-line">{log}</div>
          ))}
          <div id="log-end" />
        </div>
      </div>
    </div>
  );

  const renderCredentials = () => {
    if (!showCredentials || !credentials) return null;
    const rows = [
      { key: 'host', label: 'Servidor', value: credentials.app?.host ?? null },
      { key: 'port', label: 'Puerto', value: credentials.app?.port ?? null },
      { key: 'database', label: 'Base de datos', value: credentials.app?.database ?? null },
      { key: 'user', label: 'Usuario de la app', value: credentials.app?.user ?? null },
      { key: 'password', label: 'Contraseña de la app', value: credentials.app?.password ?? null },
      { key: 'superuser', label: 'Superusuario PostgreSQL', value: credentials.superuser },
      {
        key: 'superuserPassword',
        label: 'Contraseña del superusuario',
        value: credentials.superuserPassword,
      },
      { key: 'serviceName', label: 'Servicio de Windows', value: credentials.serviceName },
    ];

    return (
      <div className="modal-overlay" onClick={() => setShowCredentials(false)}>
        <div className="modal" onClick={(event) => event.stopPropagation()}>
          <div className="modal-header">
            <h2>Credenciales de la base de datos</h2>
            <button className="modal-close" onClick={() => setShowCredentials(false)}>×</button>
          </div>
          <p className="modal-note">
            Solo se muestran en este equipo. No compartas estas credenciales.
          </p>
          <div className="modal-body">
            {rows.map((row) => (
              <div className="modal-row" key={row.key}>
                <span className="modal-label">{row.label}</span>
                <span className="modal-value">
                  {row.value || 'No guardada'}
                  {row.value ? (
                    <button
                      type="button"
                      className="btn-copy"
                      onClick={() => copyValue(row.key, row.value)}
                    >
                      {copied === row.key ? 'Copiado' : 'Copiar'}
                    </button>
                  ) : null}
                </span>
              </div>
            ))}
            <div className="modal-row">
              <span className="modal-label">URL de conexión</span>
              <span className="modal-value modal-url">
                {credentials.databaseUrl || 'No configurada'}
                {credentials.databaseUrl ? (
                  <button
                    type="button"
                    className="btn-copy"
                    onClick={() => copyValue('url', credentials.databaseUrl)}
                  >
                    {copied === 'url' ? 'Copiado' : 'Copiar'}
                  </button>
                ) : null}
              </span>
            </div>
            {credentials.installedByUs ? (
              <p className="modal-note">
                PostgreSQL fue instalado por PowerClothes-Server. Al desinstalar, se puede quitar el
                servicio sin borrar la base de datos.
              </p>
            ) : (
              <p className="modal-note">
                PostgreSQL ya estaba instalado en este equipo. PowerClothes-Server no lo quitará al
                desinstalarse.
              </p>
            )}
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => window.serverApi?.openDataFolder()}
            >
              Abrir carpeta de datos
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowCredentials(false)}
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="app">
      <header className="header">
        <div className="header-left">
          <span className="logo">⚡ PowerClothes-Server</span>
          <span className={`status-badge ${status.running ? 'running' : 'stopped'}`}>
            {status.running ? '● EN EJECUCIÓN' : '● DETENIDO'}
          </span>
          <span className="port">Puerto: {status.port}</span>
        </div>
        <div className="header-right">
          <button className="btn btn-database" onClick={openCredentials}>Base de datos</button>
          <button className="btn btn-start" onClick={handleStart} disabled={status.running || loading || setup.needsSetup}>Iniciar</button>
          <button className="btn btn-stop" onClick={handleStop} disabled={!status.running || loading}>Detener</button>
          <button className="btn btn-restart" onClick={handleRestart} disabled={!status.running || loading || setup.needsSetup}>Reiniciar</button>
        </div>
      </header>

      {setup.checking || setup.needsSetup ? renderSetup() : renderMonitor()}
      {renderCredentials()}
    </div>
  );
};

export default App;
