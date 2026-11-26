import React, { useEffect, useMemo, useState } from 'react';
import spec from '../spec/estructura.json';
import { Logo } from './Logo';
import './PantallaMenu.css';

type Entrada = { tecla: string; titulo: string; ruta?: string; submenu?: Entrada[]; pendiente?: boolean };
type Modulo = { clave: string; titulo: string; imagen: string; menu: Entrada[] };

const indicesSeleccionables = (items: Entrada[]) => items.map((item, index) => item.titulo && !item.pendiente ? index : -1).filter((index) => index >= 0);

function crearPilaMenu(menu: Entrada[], rutaMenu: number[], indiceSeleccionado: number) {
  const pila: { items: Entrada[]; selectedIndex: number }[] = [];
  let items = menu;
  for (const indice of rutaMenu) {
    pila.push({ items, selectedIndex: indice });
    const entrada = items.filter((item) => item.titulo)[indice];
    if (!entrada?.submenu) break;
    items = entrada.submenu;
  }
  const disponibles = indicesSeleccionables(items);
  const seleccionado = disponibles.includes(indiceSeleccionado) ? indiceSeleccionado : (disponibles[0] ?? 0);
  pila.push({ items, selectedIndex: seleccionado });
  return pila;
}

export const PantallaMenu: React.FC<{ modulo: string; indiceSeleccionado?: number; menuPath?: number[]; onAbrir: (ruta: string, indice: number, menuPath: number[]) => void; onVolverInicio: () => void; conectado?: boolean }> = ({ modulo, indiceSeleccionado = 0, menuPath = [], onAbrir, onVolverInicio, conectado = true }) => {
  const actual = (spec.modulos as Modulo[]).find(m => m.clave === modulo) || spec.modulos[0] as Modulo;
  const [pila, setPila] = useState(() => crearPilaMenu(actual.menu, menuPath, indiceSeleccionado));
  const [imagenMenuFallida, setImagenMenuFallida] = useState(false);
  const [fotoTiendaFallida, setFotoTiendaFallida] = useState(false);
  const nivelActual = pila[pila.length - 1];
  const entradas = useMemo(() => nivelActual.items, [nivelActual.items]);

  useEffect(() => {
    setPila(crearPilaMenu(actual.menu, menuPath, indiceSeleccionado));
    setImagenMenuFallida(false);
  }, [actual.clave, indiceSeleccionado, menuPath]);

  const abrirEntrada = (entrada: Entrada | undefined, index?: number) => {
    if (!entrada) return;
    if (index !== undefined) {
      setPila(prev => prev.map((nivel, idx) => idx === prev.length - 1 ? { ...nivel, selectedIndex: index } : nivel));
    }
    if (entrada.submenu) setPila(prev => [...prev, { items: entrada.submenu!, selectedIndex: 0 }]);
    else if (entrada.ruta) onAbrir(entrada.ruta, index ?? entradas.indexOf(entrada), pila.slice(0, -1).map((nivel) => nivel.selectedIndex));
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const index = nivelActual.selectedIndex;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const opcionesValidas = indicesSeleccionables(entradas);
        const siguiente = opcionesValidas.find(i => i > index) ?? opcionesValidas[0] ?? 0;
        setPila(prev => prev.map((nivel, idx) => idx === prev.length - 1 ? { ...nivel, selectedIndex: siguiente } : nivel));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const opcionesValidas = indicesSeleccionables(entradas);
        const anterior = [...opcionesValidas].reverse().find(i => i < index) ?? opcionesValidas.at(-1) ?? 0;
        setPila(prev => prev.map((nivel, idx) => idx === prev.length - 1 ? { ...nivel, selectedIndex: anterior } : nivel));
      } else if (e.key === 'Home') {
        e.preventDefault();
        const primera = indicesSeleccionables(entradas)[0] ?? 0;
        setPila(prev => prev.map((nivel, idx) => idx === prev.length - 1 ? { ...nivel, selectedIndex: primera } : nivel));
      } else if (e.key === 'End') {
        e.preventDefault();
        const max = indicesSeleccionables(entradas).at(-1) ?? 0;
        setPila(prev => prev.map((nivel, idx) => idx === prev.length - 1 ? { ...nivel, selectedIndex: max } : nivel));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (pila.length > 1) setPila(prev => prev.slice(0, -1));
        else onVolverInicio();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        abrirEntrada(entradas[index]?.pendiente ? undefined : entradas[index], index);
      } else {
        const entrada = entradas.find(x => !x.pendiente && x.tecla === e.key.toUpperCase());
        if (entrada) {
          e.preventDefault();
            abrirEntrada(entrada, entradas.indexOf(entrada));
        }
      }
    };

    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [entradas, nivelActual.selectedIndex, onAbrir, onVolverInicio, pila.length]);

  const imagen = actual.imagen;
  return (
    <main className="pantalla-menu">
      <section className="pantalla-menu__cabecera">
        <span>{pila.length > 1 ? `${actual.titulo} ›` : actual.titulo}</span>
      </section>
      <section className="pantalla-menu__toolbar">
        <button type="button" onClick={onVolverInicio} aria-label="Salir, Esc">
          <span className="pantalla-menu__salir-icono" aria-hidden="true">↪</span>
          <span>Salir</span>
          <small>Esc</small>
        </button>
      </section>
      <section className="pantalla-menu__cuerpo">
        <nav className="pantalla-menu__lineas">
          {Array.from({ length: 13 }).map((_, i) => {
              const entrada = entradas[i];
            return (
              <button key={i} disabled={!entrada || entrada.pendiente} className={i === nivelActual.selectedIndex ? 'seleccionada' : ''} onClick={() => abrirEntrada(entrada, i)}>
                {entrada && !entrada.pendiente && <>{entrada.tecla} {entrada.titulo}{entrada.submenu ? ' >' : ''}</>}
              </button>
            );
          })}
        </nav>
        <div className="pantalla-menu__imagen">
          <img src={imagen} onLoad={() => setImagenMenuFallida(false)} onError={(event) => { event.currentTarget.style.display = 'none'; setImagenMenuFallida(true); }} />
          {imagenMenuFallida && <span>Imagen: {actual.imagen}</span>}
        </div>
        <aside className="pantalla-menu__panel">
          <div className="pantalla-menu__recuadro">
            {fotoTiendaFallida ? (
              <span>Foto de la tienda</span>
            ) : (
              <img src="/assets/tienda/foto-tienda.png" alt="Foto de la tienda" onError={() => setFotoTiendaFallida(true)} />
            )}
          </div>
          <time>{new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</time>
          <small className={`pantalla-menu__conexion ${conectado ? '' : 'sin-conexion'}`}>
            {conectado ? 'Servidor conectado' : 'Servidor sin conexión'}
          </small>
          <Logo size="menu" />
          <small>F: {new Date().toLocaleDateString('es-ES')} V: 0.1.0</small>
        </aside>
      </section>
    </main>
  );
};
