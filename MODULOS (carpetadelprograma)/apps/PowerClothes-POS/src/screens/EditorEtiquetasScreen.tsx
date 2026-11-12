import React, { useEffect, useState } from 'react';
import { Barcode39 } from '../components/Barcode39';
import { Dialogo } from '../components/Dialogo';
import { PantallaFicha } from '../components/PantallaFicha';
import { toast } from '../components/ToastNotification';
import './EditorEtiquetasScreen.css';

interface ElementoEtiqueta {
  id: string;
  tipo: 'TEXTO' | 'CODIGO_BARRAS';
  campoEnlazado: string | null;
  textoEstatico: string | null;
  posXMM: number;
  posYMM: number;
  anchoMM?: number | null;
  altoMM?: number | null;
  tamano: number;
  negrita: boolean;
  alineacion: 'izquierda' | 'centro' | 'derecha';
}

interface PlantillaEtiqueta {
  id: string;
  codigo: string;
  nombre: string;
  anchoMM: number;
  altoMM: number;
  margenXMM: number;
  margenYMM: number;
  etiquetasPorRegistro: number;
  fuentePrincipal: string;
  columnas: number;
  filas: number;
  elementos: ElementoEtiqueta[];
}

interface EditorEtiquetasScreenProps {
  onSalir: () => void;
}

const FUENTES = ['Arial', 'Times New Roman', 'Courier New', 'Verdana'];
const ESCALA_PREVIEW = 5;
const DATOS_MUESTRA: Record<string, string> = {
  codigo: 'CAZ-NEG-I26-00001',
  codigoBarras: '659723',
  nombreModelo: 'Cazadora Básica',
  marca: 'Power Clothes',
  colorFabricante: 'Negro',
  talla: 'M',
  precioVenta: '30.00',
};

export const EditorEtiquetasScreen: React.FC<EditorEtiquetasScreenProps> = ({ onSalir }) => {
  const [plantilla, setPlantilla] = useState<PlantillaEtiqueta | null>(null);
  const [confirmacion, setConfirmacion] = useState<'aceptar' | 'cancelar' | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorCarga, setErrorCarga] = useState(false);

  useEffect(() => {
    let activa = true;
    const cargar = async () => {
      try {
        const respuesta = await fetch('/etiquetas/plantillas', {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        if (!respuesta.ok) throw new Error('No se pudieron cargar las plantillas');
        const plantillas: PlantillaEtiqueta[] = await respuesta.json();
        if (activa && plantillas.length) setPlantilla(plantillas[0]);
        else if (activa) setErrorCarga(true);
      } catch (error: any) {
        if (activa) {
          setErrorCarga(true);
          toast.error(error.message || 'No se pudieron cargar las plantillas');
        }
      }
    };
    void cargar();
    return () => { activa = false; };
  }, []);

  useEffect(() => {
    if (confirmacion) return;
    const manejarEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setConfirmacion('cancelar');
    };
    window.addEventListener('keydown', manejarEscape, true);
    return () => window.removeEventListener('keydown', manejarEscape, true);
  }, [confirmacion]);

  const actualizar = (campo: keyof PlantillaEtiqueta, valor: string | number) => {
    setPlantilla((actual) => actual ? { ...actual, [campo]: valor } : actual);
  };

  const guardarYSalir = async () => {
    if (!plantilla) return;
    setGuardando(true);
    try {
      const respuesta = await fetch(`/etiquetas/plantillas/${plantilla.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({
          margenXMM: Number(plantilla.margenXMM),
          margenYMM: Number(plantilla.margenYMM),
          etiquetasPorRegistro: Number(plantilla.etiquetasPorRegistro),
          fuentePrincipal: plantilla.fuentePrincipal,
        }),
      });
      if (!respuesta.ok) throw new Error((await respuesta.json()).message || 'No se pudo guardar la plantilla');
      toast.success('Cambios de etiqueta guardados');
      setConfirmacion(null);
      onSalir();
    } catch (error: any) {
      toast.error(error.message || 'No se pudieron guardar los cambios');
      setConfirmacion(null);
    } finally {
      setGuardando(false);
    }
  };

  const confirmarSalida = () => {
    const decision = confirmacion;
    setConfirmacion(null);
    if (decision === 'aceptar') void guardarYSalir();
    else onSalir();
  };

  const ajustarMargenConFlechas = (event: React.KeyboardEvent<HTMLInputElement>, campo: 'margenXMM' | 'margenYMM') => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const direccion = event.key === 'ArrowUp' ? 1 : -1;
    actualizar(campo, Math.max(0, Math.round((Number(plantilla?.[campo] || 0) + direccion * 0.5) * 10) / 10));
  };

  const obtenerTexto = (elemento: ElementoEtiqueta) => {
    if (elemento.textoEstatico) return elemento.textoEstatico;
    return elemento.campoEnlazado ? DATOS_MUESTRA[elemento.campoEnlazado] || '' : '';
  };

  return (
    <main className="etiquetas-sencillo" data-esc-handler>
      <div className="etiquetas-sencillo__toolbar">
        <span>Plantilla: {plantilla?.nombre || 'Cargando…'}</span>
        <button type="button" aria-label="Salir cancelando cambios" onClick={() => setConfirmacion('cancelar')}>×</button>
      </div>
      <PantallaFicha titulo="Diseñador de etiquetas" acciones={(
        <button className="btn btn-primary" type="button" disabled={!plantilla || guardando} onClick={() => setConfirmacion('aceptar')}>
          {guardando ? 'Guardando…' : 'Validar y salir'}
        </button>
      )}>
        {!plantilla && <p className="etiquetas-sencillo__error">{errorCarga ? 'No hay una plantilla disponible.' : 'Cargando plantilla…'}</p>}
        {plantilla && (
          <div className="etiquetas-sencillo__workspace">
            <section className="etiquetas-sencillo__canvas-area" aria-label="Vista previa de impresión">
              <div
                className="etiquetas-sencillo__canvas"
                style={{
                  width: `${plantilla.anchoMM * ESCALA_PREVIEW}px`,
                  height: `${plantilla.altoMM * ESCALA_PREVIEW}px`,
                  fontFamily: plantilla.fuentePrincipal,
                  padding: `${plantilla.margenYMM * ESCALA_PREVIEW}px ${plantilla.margenXMM * ESCALA_PREVIEW}px`,
                }}
              >
                <div className="etiquetas-sencillo__sample">
                  <strong>{DATOS_MUESTRA.nombreModelo}</strong>
                  <span>{DATOS_MUESTRA.marca} · {DATOS_MUESTRA.colorFabricante}</span>
                  <div className="etiquetas-sencillo__sample-row"><b>Talla {DATOS_MUESTRA.talla}</b><b>{DATOS_MUESTRA.precioVenta} €</b></div>
                  <Barcode39 value={DATOS_MUESTRA.codigoBarras} width={plantilla.anchoMM * ESCALA_PREVIEW * 0.78} height={plantilla.altoMM * ESCALA_PREVIEW * 0.32} showText />
                </div>
              </div>
              <small>{plantilla.anchoMM} × {plantilla.altoMM} mm · A4 {plantilla.columnas} × {plantilla.filas}</small>
            </section>
            <section className="etiquetas-sencillo__controles" aria-label="Ajustes de etiqueta">
              <label>
                Margen horizontal (mm)
                <input type="number" min="0" max="20" step="0.5" value={plantilla.margenXMM} onChange={(event) => actualizar('margenXMM', Number(event.target.value))} onKeyDown={(event) => ajustarMargenConFlechas(event, 'margenXMM')} />
              </label>
              <label>
                Margen vertical (mm)
                <input type="number" min="0" max="20" step="0.5" value={plantilla.margenYMM} onChange={(event) => actualizar('margenYMM', Number(event.target.value))} onKeyDown={(event) => ajustarMargenConFlechas(event, 'margenYMM')} />
              </label>
              <label>
                Fuente
                <select value={plantilla.fuentePrincipal} onChange={(event) => actualizar('fuentePrincipal', event.target.value)}>
                  {FUENTES.map((fuente) => <option key={fuente} value={fuente}>{fuente}</option>)}
                </select>
              </label>
              <label>
                Etiquetas por registro de calzado
                <input type="number" min="1" max="20" step="1" value={plantilla.etiquetasPorRegistro} onChange={(event) => actualizar('etiquetasPorRegistro', Number(event.target.value))} />
              </label>
            </section>
          </div>
        )}
      </PantallaFicha>
      {confirmacion && (
        <Dialogo
          titulo="Confirmar salida"
          mensaje={confirmacion === 'aceptar' ? '¿Estás seguro de salir aceptando los cambios?' : '¿Estás seguro de salir cancelando los cambios?'}
          textoAceptar="Sí"
          textoCancelar="No"
          onAceptar={confirmarSalida}
          onCancelar={() => setConfirmacion(null)}
        />
      )}
    </main>
  );
};
