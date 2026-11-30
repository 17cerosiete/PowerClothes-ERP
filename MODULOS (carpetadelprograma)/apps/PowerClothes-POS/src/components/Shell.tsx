import React, { useState, useEffect, useMemo } from 'react';
import './Shell.css';
import { useHeartbeat } from '../hooks/useHeartbeat';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { auth } from '../api/endpoints';
import { ModuleButton } from '../components/common/ModuleButton';
import { Logo } from './Logo';
import { Dialogo } from './Dialogo';
import estructura from '../spec/estructura.json';
import {
  createInitialHistory,
  getCurrentEntry,
  popRoute,
  pushRoute,
} from '../navigation/navigationState';

// Pantallas de menú previo
import { PantallaMenu } from './PantallaMenu';

// Pantallas directas
import { PuntoDeVenta } from '../screens/PuntoDeVenta';
import { ArticulosScreen } from '../screens/Articulos';
import { ClientesScreen } from '../screens/Clientes';
import { ComprasScreen } from '../screens/Compras';
import { ConfiguracionScreen } from '../screens/Configuracion';
import { ConsolaScreen } from '../screens/Consola';
import { VentasScreen } from '../screens/Ventas';
import { InformesScreen } from '../screens/Informes';
import { GaleriaScreen } from '../screens/Galeria';
import { GestionCajasScreen } from '../screens/GestionCajas';
import { GestionVentasScreen } from '../screens/GestionVentas';
import { WebScreen } from '../screens/WebScreen';
import { EditorEtiquetasScreen } from '../screens/EditorEtiquetasScreen';
import { ProveedoresScreen } from '../screens/Proveedores';
import { InventarioScreen } from '../screens/Inventario';
import { ArticulosVendidosRecientes } from '../screens/ArticulosVendidosRecientes';
import { TiendasScreen } from '../screens/Tiendas';
import { DependientesScreen } from '../screens/Dependientes';
import { CatalogoTipologiaScreen } from '../screens/CatalogoTipologia';
import { MaestrosScreen } from '../screens/MaestrosScreen';

interface ShellProps {
  usuario: { id: string; nombre: string; nombreUsuario: string; rol: string };
  onLogout: () => void;
}

type Module = (typeof estructura.modulos)[number]['clave'];

export const Shell: React.FC<ShellProps> = ({ usuario, onLogout }) => {
  const [history, setHistory] = useState(() => createInitialHistory('punto-venta'));
  const current = getCurrentEntry(history);
  const activeModule = current.module as Module;
  const ruta = current.route;
  const [pcName, setPcName] = useState('CAJA-01');
  const [sinConexion, setSinConexion] = useState(false);
  const [dialogoSesion, setDialogoSesion] = useState(false);
  const [dialogoSalidaRuta, setDialogoSalidaRuta] = useState(false);

  // El heartbeat mantiene la sesión y comprueba el servidor de verdad.
  useHeartbeat(true, {
    onOk: () => setSinConexion(false),
    onError: () => setSinConexion(true),
  });

  // Load PC name
  useEffect(() => {
    if (window.electronAPI && window.electronAPI.getPCName) {
      const name = window.electronAPI.getPCName();
      setPcName(typeof name === 'string' && name ? name : 'CAJA-01');
    }
  }, []);

  // La conexión ya no se mira con navigator.onLine: la comprueba el heartbeat.

  // Module shortcuts (barra superior)
  const moduleShortcuts = useMemo(() => Object.fromEntries(
    estructura.modulos.map((modulo) => [modulo.atajo, () => setHistory(createInitialHistory(modulo.clave))]),
  ), []);
  useKeyboardShortcuts(moduleShortcuts);

  const handleEsc = () => {
    if (ruta) {
      setDialogoSalidaRuta(true);
      return;
    }

    if (activeModule !== 'punto-venta') {
      setHistory(() => createInitialHistory('punto-venta'));
      return;
    }

    setDialogoSesion(true);
  };

  // Esc asciende un nivel siempre que no lo haya consumido un diálogo o control interno.
  useEffect(() => {
    const alPulsar = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && ruta && !dialogoSesion && !dialogoSalidaRuta && !document.querySelector('[data-esc-handler]') && !(event.defaultPrevented)) {
        event.preventDefault();
        handleEsc();
      }
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [ruta, activeModule, dialogoSesion, dialogoSalidaRuta]);

  const handleLogout = async () => {
    try {
      await auth.logout();
    } catch (e) {
      console.error('Logout error:', e);
    } finally {
      onLogout();
    }
  };

  const reintentarConexion = async () => {
    try {
      await auth.heartbeat();
      setSinConexion(false);
    } catch (error: any) {
      // Un 401 significa sesión caducada; el cliente ya se encarga de ella.
      if (error?.status === 401) setSinConexion(false);
    }
  };

  const renderPantallaDirecta = () => {
    switch (ruta) {
      case 'pos/venta': return <PuntoDeVenta onSalir={() => setHistory((prev) => popRoute(prev))} />;
      case 'pos/ventas': return <GestionVentasScreen />;
      case 'pos/cajas': return <GestionCajasScreen />;
      case 'pos/recientes': return <ArticulosVendidosRecientes />;
      case 'clientes': return <ClientesScreen />;
      case 'almacen/articulos': return <ArticulosScreen />;
      case 'almacen/compras': case 'almacen/compras/nueva': case 'almacen/compras/etiquetas': return <ComprasScreen />;
      case 'almacen/proveedores': return <ProveedoresScreen />;
      case 'almacen/catalogo-tipologia': return <CatalogoTipologiaScreen rol={usuario.rol} />;
      case 'almacen/inventario/completo': return <InventarioScreen vistaInicial="completo" />;
      case 'almacen/inventario/entradas': return <InventarioScreen vistaInicial="entradas" />;
      case 'almacen/inventario/salidas': return <InventarioScreen vistaInicial="salidas" />;
      case 'almacen/inventario/ajustes': return <InventarioScreen vistaInicial="ajustes" />;
      case 'informes': return <InformesScreen vistaInicial="resumen" />;
      case 'informes/ventas': return <InformesScreen vistaInicial="ventas" />;
      case 'informes/compras': return <InformesScreen vistaInicial="compras" />;
      case 'informes/stock': return <InformesScreen vistaInicial="stock" />;
      case 'consola': return <ConsolaScreen />;
      case 'web': case 'web/articulos': case 'web/preparar': return <WebScreen />;
      case 'galeria': return <GaleriaScreen />;
      case 'parametros/tiendas': return <TiendasScreen />;
      case 'parametros/dependientes': return <DependientesScreen />;
      case 'parametros/impresoras': return <ConfiguracionScreen vistaInicial="impresoras" />;
      case 'parametros/etiquetas': return <EditorEtiquetasScreen onSalir={handleEsc} />;
      case 'parametros/iva': return <ConfiguracionScreen vistaInicial="iva" />;
      case 'parametros/usuarios': return <ConfiguracionScreen vistaInicial="usuarios" />;
      case 'parametros/empresa': return <ConfiguracionScreen vistaInicial="empresa" />;
      case 'parametros/catalogos/grupos': return <MaestrosScreen entidad="grupos" />;
      case 'parametros/catalogos/secciones': return <MaestrosScreen entidad="secciones" />;
      case 'parametros/catalogos/colores': return <MaestrosScreen entidad="colores" />;
      case 'parametros/catalogos/temporadas': return <MaestrosScreen entidad="temporadas" />;
      case 'parametros/catalogos/codigos': return <MaestrosScreen entidad="codigos-rapidos" />;
      case 'parametros/series': return <MaestrosScreen entidad="tipos-talla" />;
      case 'parametros/series/valores': return <MaestrosScreen entidad="valores-talla" />;
      case 'parametros/series/etiquetas': return <MaestrosScreen entidad="series-talla-valores" />;
      default: return <ConfiguracionScreen vistaInicial="iva" />;
    }
  };

  return (
    <div className="shell-container">
      <header className="shell-header">
        <button className="shell-brand" type="button" aria-label="Inicio" onClick={() => setHistory(createInitialHistory('punto-venta'))}>
          <Logo size="compact" />
        </button>

        <nav className="shell-nav">
          {estructura.modulos.map((modulo) => (
            <ModuleButton
              key={modulo.clave}
              icon={modulo.icono}
              label={modulo.titulo}
              shortcut={modulo.atajo}
              active={activeModule === modulo.clave}
              onClick={() => setHistory(createInitialHistory(modulo.clave))}
            />
          ))}
        </nav>

        <div className="shell-user-actions">
          <button className="logout-btn" onClick={() => ruta ? handleEsc() : setDialogoSesion(true)} title={ruta ? 'Salir de la pantalla' : 'Cerrar sesión'}>
            Salir
          </button>
        </div>
      </header>

      {ruta ? renderPantallaDirecta() : (
        <PantallaMenu
          modulo={activeModule}
          indiceSeleccionado={current.selectedIndex}
          menuPath={current.menuPath}
          conectado={!sinConexion}
          onAbrir={(nextRoute, selectedIndex, menuPath) => setHistory((prev) => pushRoute(prev, nextRoute, selectedIndex, menuPath))}
          onVolverInicio={() => activeModule === 'punto-venta' ? setDialogoSesion(true) : setHistory(createInitialHistory('punto-venta'))}
        />
      )}

      <footer className="shell-statusbar">
        <div className="statusbar-left">
          <span className="status-item">PC: {pcName}</span>
        </div>
      </footer>
      {sinConexion && (
        <Dialogo
          titulo="Sin conexión con el servidor"
          mensaje="No se puede contactar con el servidor. Comprueba que esté encendido."
          textoAceptar="Reiniciar conexión"
          textoCancelar="Salir"
          onAceptar={() => void reintentarConexion()}
          onCancelar={() => void handleLogout()}
        />
      )}
      {dialogoSesion && (
        <Dialogo
          titulo="Cerrar sesión"
          mensaje="¿Cerrar sesión?"
          textoAceptar="Sí"
          textoCancelar="No"
          onAceptar={() => { setDialogoSesion(false); void handleLogout(); }}
          onCancelar={() => setDialogoSesion(false)}
        />
      )}
      {dialogoSalidaRuta && (
        <Dialogo
          titulo="Confirmar salida"
          mensaje="¿Estás seguro de salir cancelando los cambios?"
          textoAceptar="Sí, salir"
          textoCancelar="No"
          onAceptar={() => { setDialogoSalidaRuta(false); setHistory((prev) => popRoute(prev)); }}
          onCancelar={() => setDialogoSalidaRuta(false)}
        />
      )}
    </div>
  );
};
