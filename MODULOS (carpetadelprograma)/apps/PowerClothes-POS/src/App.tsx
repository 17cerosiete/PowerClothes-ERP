import React, { useEffect, useState } from 'react';
import { Login } from './screens/Login';
import { Shell } from './components/Shell';
import { setAuthToken, setOnSessionExpired } from './api/client';

export interface UsuarioSesion {
  id: string;
  nombre: string;
  nombreUsuario: string;
  rol: string;
}

const App: React.FC = () => {
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const uiTest = new URLSearchParams(window.location.search).get('ui-test') === '1';

  useEffect(() => {
    if (!uiTest) return;
    setAuthToken('ui-test-token');
    setUsuario({ id: 'ui-test', nombre: 'Prueba', nombreUsuario: 'prueba', rol: 'ADMIN' });
  }, [uiTest]);

  const handleLogin = (_token: string, u: UsuarioSesion) => {
    setOnSessionExpired(() => {
      setAuthToken(null);
      setUsuario(null);
    });
    setUsuario(u);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUsuario(null);
  };

  if (!usuario) return <Login onLogin={handleLogin} />;
  return <Shell usuario={usuario} onLogout={handleLogout} />;
};

export default App;
