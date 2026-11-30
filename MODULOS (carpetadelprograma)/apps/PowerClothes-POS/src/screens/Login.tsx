import React, { useState, useEffect } from 'react';
import './Login.css';
import { auth } from '../api/endpoints';
import { getApiBase, setApiBase, setAuthToken } from '../api/client';
import { Logo } from '../components/Logo';
import { useCambiosSinGuardar } from '../hooks/useCambiosSinGuardar';

interface LoginProps {
  onLogin: (token: string, usuario: { id: string; nombre: string; nombreUsuario: string; rol: string }) => void;
}

export const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pcName, setPcName] = useState('Buscando...');
  const [serverUrl, setServerUrl] = useState('http://localhost:3001');
  const [serverEditOpen, setServerEditOpen] = useState(false);
  const [serverDraft, setServerDraft] = useState('');
  const [serverGuardando, setServerGuardando] = useState(false);
  const [serverMensaje, setServerMensaje] = useState('');
  const [serverMensajeTipo, setServerMensajeTipo] = useState<'ok' | 'error'>('ok');
  const cerrarEditorServidor = () => {
    setServerEditOpen(false);
    setServerDraft(serverUrl);
    setServerMensaje('');
  };
  const { solicitar, dialogo, reiniciar } = useCambiosSinGuardar({ serverDraft }, cerrarEditorServidor, serverEditOpen);

  useEffect(() => {
    const prevBodyBg = document.body.style.background;
    const prevHtmlBg = document.documentElement.style.background;
    document.body.style.background = 'linear-gradient(135deg, var(--color-hex-f7f8fa), var(--color-hex-ffffff), var(--color-hex-e8ebf0))';
    document.documentElement.style.background = 'var(--color-hex-f7f8fa)';
    return () => {
      document.body.style.background = prevBodyBg;
      document.documentElement.style.background = prevHtmlBg;
    };
  }, []);

  useEffect(() => {
    if (window.electronAPI && window.electronAPI.getPCName) {
      const name = window.electronAPI.getPCName();
      setPcName(typeof name === 'string' && name ? name : 'CAJA-01');
    } else {
      setPcName('CAJA-01');
    }
  }, []);

  useEffect(() => {
    let activo = true;
    void getApiBase().then((base) => {
      if (!activo) return;
      setServerUrl(base);
      setServerDraft(base);
    });
    return () => { activo = false; };
  }, []);

  const toggleEditorServidor = () => {
    if (serverEditOpen) {
      solicitar(cerrarEditorServidor);
      return;
    }
    setServerDraft(serverUrl);
    setServerMensaje('');
    reiniciar(serverUrl);
    setServerEditOpen(true);
  };

  const guardarServidor = async () => {
    if (serverGuardando) return;
    setServerMensaje('');
    setServerGuardando(true);
    try {
      const base = await setApiBase(serverDraft);
      setServerUrl(base);
      setServerDraft(base);
      reiniciar(base);
      setServerEditOpen(false);
      try {
        const res = await fetch(`${base}/health`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setServerMensajeTipo('ok');
        setServerMensaje('Servidor guardado y conectado.');
      } catch {
        setServerMensajeTipo('error');
        setServerMensaje('Servidor guardado, pero no responde. Revisa la IP, el puerto y el firewall.');
      }
    } catch (err: any) {
      setServerMensajeTipo('error');
      setServerMensaje(err?.message || 'No se pudo guardar la dirección del servidor.');
    } finally {
      setServerGuardando(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!nombreUsuario.trim() || !password) {
      setError('Por favor, ingrese usuario y contraseña.');
      return;
    }

    setIsLoading(true);

    try {
      const response = await auth.login(nombreUsuario.trim(), password);
      if (response && response.token && response.usuario) {
        setAuthToken(response.token);
        onLogin(response.token, response.usuario);
      } else {
        setError('Credenciales inválidas. Por favor intente nuevamente.');
      }
    } catch (err: any) {
      console.error('Login error:', err);
      const mensaje = String(err?.message ?? '');
      if (err instanceof TypeError || mensaje === 'Failed to fetch' || mensaje.includes('fetch')) {
        setError('No se puede conectar con el servidor. Comprueba la dirección en "Servidor" y que el servidor esté iniciado (INICIAR_SERVIDOR.bat).');
      } else {
        setError(mensaje || 'Error de conexión con el servidor.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <Logo size="login" />
          <p className="login-subtitle">ERP de Retail</p>
        </div>
        
        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="username">Nombre de usuario</label>
            <input
              id="username"
              type="text"
              value={nombreUsuario}
              onChange={(e) => setNombreUsuario(e.target.value)}
              placeholder="Ingrese su usuario"
              disabled={isLoading}
              autoFocus
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="password">Contraseña</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ingrese su contraseña"
              disabled={isLoading}
            />
          </div>

          <div className="form-group pc-info-group">
            <label>Terminal / Equipo</label>
            <div className="pc-name-display">{pcName}</div>
          </div>

          <div className="form-group server-config-group">
            <label>Servidor</label>
            <div className="server-config-display">
              <span className="server-url" title={serverUrl}>{serverUrl}</span>
              <button
                type="button"
                className="server-config-toggle"
                onClick={toggleEditorServidor}
                disabled={isLoading || serverGuardando}
              >
                {serverEditOpen ? 'Cancelar' : 'Cambiar'}
              </button>
            </div>
            {serverEditOpen && (
              <>
                <div className="server-config-editor">
                  <input
                    type="text"
                    value={serverDraft}
                    onChange={(e) => setServerDraft(e.target.value)}
                    placeholder="http://192.168.1.50:3001"
                    aria-label="Dirección del servidor"
                    disabled={serverGuardando || isLoading}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void guardarServidor();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="server-config-save"
                    onClick={() => void guardarServidor()}
                    disabled={serverGuardando || isLoading}
                  >
                    {serverGuardando ? 'Probando...' : 'Guardar'}
                  </button>
                </div>
                <small className="server-config-hint">
                  Incluye el puerto, por ejemplo :3001.
                </small>
              </>
            )}
            {serverMensaje && (
              <div className={`server-config-message ${serverMensajeTipo}`}>{serverMensaje}</div>
            )}
          </div>

          {error && <div className="login-error">{error}</div>}

          <button 
            type="submit" 
            className={`login-button ${isLoading ? 'loading' : ''}`}
            disabled={isLoading}
          >
            {isLoading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
          </button>
        </form>
        
        <div className="login-footer">
          <span className="login-version">v0.1.0</span>
        </div>
      </div>
      {dialogo}
    </div>
  );
};
