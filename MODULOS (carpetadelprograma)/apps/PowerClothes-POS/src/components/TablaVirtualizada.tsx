import React, { useEffect, useMemo, useRef, useState } from 'react';
import './TablaVirtualizada.css';

export interface ColumnaListado<T> {
  clave: string;
  titulo: string;
  valor: (fila: T) => string | number;
  render?: (fila: T) => React.ReactNode;
  ancho?: number;
}

type Densidad = 'fina' | 'normal' | 'gruesa';

interface TablaVirtualizadaProps<T> {
  filas: T[];
  columnas: ColumnaListado<T>[];
  claveFila: (fila: T) => string;
  storageKey: string;
  onAbrir?: (fila: T) => void;
  onSeleccion?: (fila: T | null) => void;
  onAnadir?: () => void;
  onBorrar?: (fila: T) => void;
  onBuscar?: () => void;
  onOrden?: () => void;
  onListar?: () => void;
  onTodas?: () => void;
  focusOnMount?: boolean;
}

const ALTURAS: Record<Densidad, number> = { fina: 22, normal: 29, gruesa: 36 };

export function TablaVirtualizada<T>({
  filas,
  columnas,
  claveFila,
  storageKey,
  onAbrir,
  onSeleccion,
  onAnadir,
  onBorrar,
  onBuscar,
  onOrden,
  onListar,
  onTodas,
  focusOnMount = true,
}: TablaVirtualizadaProps<T>) {
  const [densidad, setDensidad] = useState<Densidad>(() =>
    (localStorage.getItem(`${storageKey}:densidad`) as Densidad) || 'normal',
  );
  const [anchuras, setAnchuras] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem(`${storageKey}:anchuras`) || '{}');
    } catch {
      return {};
    }
  });
  const [seleccion, setSeleccion] = useState(() => Number(localStorage.getItem(`${storageKey}:seleccion`) || 0));
  const [scrollTop, setScrollTop] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [altoViewport, setAltoViewport] = useState(420);
  const [orden, setOrden] = useState<{ clave: string; ascendente: boolean } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const altoFila = ALTURAS[densidad];
  // Una respuesta de error no debe llegar aquí como si fuera una lista.
  const filasSeguras = Array.isArray(filas) ? filas : [];

  useEffect(() => {
    localStorage.setItem(`${storageKey}:densidad`, densidad);
  }, [densidad, storageKey]);

  useEffect(() => {
    localStorage.setItem(`${storageKey}:anchuras`, JSON.stringify(anchuras));
  }, [anchuras, storageKey]);

  useEffect(() => {
    localStorage.setItem(`${storageKey}:seleccion`, String(seleccion));
  }, [seleccion, storageKey]);

  useEffect(() => {
    const posicion = Number(localStorage.getItem(`${storageKey}:scroll`) || 0);
    if (scrollRef.current) scrollRef.current.scrollTop = posicion;
    setScrollTop(posicion);
  }, [storageKey, filasSeguras.length]);

  useEffect(() => {
    setSeleccion((actual) => Math.min(actual, Math.max(0, filasSeguras.length - 1)));
  }, [filasSeguras.length]);

  const filasOrdenadas = useMemo(() => {
    if (!orden) return filasSeguras;
    const columna = columnas.find((item) => item.clave === orden.clave);
    if (!columna) return filasSeguras;
    return [...filasSeguras].sort((a, b) => {
      const izquierda = columna.valor(a);
      const derecha = columna.valor(b);
      const comparacion = typeof izquierda === 'number' && typeof derecha === 'number'
        ? izquierda - derecha
        : String(izquierda).localeCompare(String(derecha), 'es', { numeric: true, sensitivity: 'base' });
      return orden.ascendente ? comparacion : -comparacion;
    });
  }, [columnas, filasSeguras, orden]);

  const visibleStart = Math.max(0, Math.floor(scrollTop / altoFila) - 4);
  const visibleCount = Math.ceil(altoViewport / altoFila) + 8;
  const visibles = filasOrdenadas.slice(visibleStart, visibleStart + visibleCount);

  const cambiarSeleccion = (indice: number) => {
    const siguiente = Math.max(0, Math.min(filasOrdenadas.length - 1, indice));
    setSeleccion(siguiente);
    onSeleccion?.(filasOrdenadas[siguiente] ?? null);
    const contenedor = scrollRef.current;
    if (contenedor) {
      const filaTop = siguiente * altoFila;
      if (filaTop < contenedor.scrollTop) contenedor.scrollTop = filaTop;
      else if (filaTop + altoFila > contenedor.scrollTop + contenedor.clientHeight) {
        contenedor.scrollTop = filaTop + altoFila - contenedor.clientHeight;
      }
    }
  };

  const manejarTeclas = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey && event.key.toLowerCase() === 'f') {
      event.preventDefault();
      onBuscar?.();
    } else if (event.ctrlKey && event.key.toLowerCase() === 'o') {
      event.preventDefault();
      if (onOrden) onOrden();
      else setOrden((actual) => ({ clave: actual?.clave ?? columnas[0]?.clave ?? '', ascendente: actual?.clave === undefined ? true : !actual.ascendente }));
    } else if (event.ctrlKey && event.key.toLowerCase() === 'p') {
      event.preventDefault();
      if (onListar) onListar();
      else window.print();
    } else if (event.ctrlKey && event.key.toLowerCase() === 't') {
      event.preventDefault();
      onTodas?.();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      cambiarSeleccion(seleccion + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      cambiarSeleccion(seleccion - 1);
    } else if (event.key === 'PageDown') {
      event.preventDefault();
      cambiarSeleccion(seleccion + Math.floor(altoViewport / altoFila));
    } else if (event.key === 'PageUp') {
      event.preventDefault();
      cambiarSeleccion(seleccion - Math.floor(altoViewport / altoFila));
    } else if (event.key === 'Home') {
      event.preventDefault();
      cambiarSeleccion(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      cambiarSeleccion(filasOrdenadas.length - 1);
    } else if (event.key === 'Enter' && filasOrdenadas[seleccion]) {
      event.preventDefault();
      onAbrir?.(filasOrdenadas[seleccion]);
    } else if (event.key === 'Insert') {
      event.preventDefault();
      onAnadir?.();
    } else if (event.key === 'Delete' && filasOrdenadas[seleccion]) {
      event.preventDefault();
      onBorrar?.(filasOrdenadas[seleccion]);
    }
  };

  const comenzarRedimension = (event: React.PointerEvent<HTMLSpanElement>, clave: string, anchoInicial: number) => {
    event.preventDefault();
    const inicioX = event.clientX;
    const mover = (pointerEvent: PointerEvent) => {
      setAnchuras((actuales) => ({ ...actuales, [clave]: Math.max(60, anchoInicial + pointerEvent.clientX - inicioX) }));
    };
    const terminar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', terminar);
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', terminar, { once: true });
  };

  const estiloColumnas = columnas.map((columna) => `${anchuras[columna.clave] ?? columna.ancho ?? 140}px`).join(' ');
  const anchoTotal = columnas.reduce((total, columna) => total + (anchuras[columna.clave] ?? columna.ancho ?? 140), 0);

  return (
    <section className="tabla-virtualizada" data-listado={storageKey}>
      <div className="tabla-virtualizada__cabecera-viewport">
        <div className="tabla-virtualizada__cabecera" style={{ gridTemplateColumns: estiloColumnas, transform: `translateX(-${scrollLeft}px)` }}>
          {columnas.map((columna) => {
            const ancho = anchuras[columna.clave] ?? columna.ancho ?? 140;
            return (
              <button
                className="tabla-virtualizada__columna"
                key={columna.clave}
                type="button"
                onClick={() => setOrden((actual) => ({ clave: columna.clave, ascendente: actual?.clave === columna.clave ? !actual.ascendente : true }))}
                title={`Ordenar por ${columna.titulo}`}
              >
                {columna.titulo}{orden?.clave === columna.clave ? (orden.ascendente ? ' ▲' : ' ▼') : ''}
                <span className="tabla-virtualizada__tirador" onPointerDown={(event) => { event.stopPropagation(); comenzarRedimension(event, columna.clave, ancho); }} onClick={(event) => event.stopPropagation()} />
              </button>
            );
          })}
        </div>
      </div>
      <div
        className="tabla-virtualizada__scroll"
        ref={scrollRef}
        tabIndex={0}
        autoFocus={focusOnMount}
        onKeyDown={manejarTeclas}
        onScroll={(event) => {
          const elemento = event.currentTarget;
          setScrollTop(elemento.scrollTop);
          setScrollLeft(elemento.scrollLeft);
          setAltoViewport(elemento.clientHeight);
          localStorage.setItem(`${storageKey}:scroll`, String(elemento.scrollTop));
        }}
      >
        {filasOrdenadas.length === 0 ? (
          <div className="tabla-virtualizada__vacio">No hay registros</div>
        ) : (
          <div style={{ height: filasOrdenadas.length * altoFila, position: 'relative', width: `max(100%, ${anchoTotal}px)` }}>
            {visibles.map((fila, indiceVisible) => {
              const indice = visibleStart + indiceVisible;
              return (
                <div
                  className={`tabla-virtualizada__fila${indice === seleccion ? ' seleccionada' : ''}${indice % 2 ? ' alterna' : ''}`}
                  key={claveFila(fila)}
                  role="row"
                  aria-selected={indice === seleccion}
                  style={{ gridTemplateColumns: estiloColumnas, height: altoFila, transform: `translateY(${indice * altoFila}px)` }}
                  onClick={() => cambiarSeleccion(indice)}
                  onDoubleClick={() => onAbrir?.(fila)}
                >
                  {columnas.map((columna, indiceColumna) => (
                    <div className={`tabla-virtualizada__celda${indiceColumna === 0 ? ' codigo' : ''}`} key={columna.clave}>
                      {columna.render ? columna.render(fila) : columna.valor(fila)}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
      <footer className="tabla-virtualizada__pie">
        <label htmlFor={`${storageKey}-densidad`}>Densidad</label>
        <select id={`${storageKey}-densidad`} value={densidad} onChange={(event) => setDensidad(event.target.value as Densidad)}>
          <option value="fina">Fina (22 px)</option>
          <option value="normal">Normal (29 px)</option>
          <option value="gruesa">Gruesa (36 px)</option>
        </select>
        <span className="tabla-virtualizada__total">{filasOrdenadas.length.toLocaleString('es-ES')} registros</span>
      </footer>
    </section>
  );
}