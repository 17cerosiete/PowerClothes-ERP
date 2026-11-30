import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dialogo } from '../components/Dialogo';

type OpcionesConfirmacion = {
  mensaje?: string;
  textoAceptar?: string;
  textoCancelar?: string;
  /** Si la acción es guardar y puede fallar, mantiene el estado "sucio". */
  conservarCambios?: boolean;
};

type Pendiente = { continuar: () => void; opciones: OpcionesConfirmacion };

/**
 * Confirmación uniforme de cambios sin guardar.
 *
 * `valor` debe ser el objeto/array con todos los campos editables del formulario.
 * Se compara por JSON, sin necesidad de marcar cada input a mano.
 *
 * - `solicitar(continuar)` ejecuta `continuar` directamente si no hay cambios;
 *   si los hay, abre el diálogo antes de ejecutarlo.
 * - `escucharEsc=true` hace que Esc pase por esta confirmación en captura,
 *   antes de que la pantalla cierre el modal.
 * - `reiniciar(valor?)` iguala la referencia con el valor dado, o con el actual (tras guardar).
 */
export function useCambiosSinGuardar(valor: unknown, onCerrar: () => void, escucharEsc = false) {
  const referencia = useRef(JSON.stringify(valor));
  const [sucio, setSucio] = useState(false);
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const pendienteRef = useRef<Pendiente | null>(null);
  const solicitarRef = useRef<(continuar: () => void, opciones?: OpcionesConfirmacion) => void>(() => {});
  const valorRef = useRef(valor);

  useEffect(() => {
    valorRef.current = valor;
    setSucio(JSON.stringify(valor) !== referencia.current);
  }, [valor]);

  useEffect(() => {
    pendienteRef.current = pendiente;
  }, [pendiente]);

  const solicitar = useCallback((continuar: () => void, opciones: OpcionesConfirmacion = {}) => {
    if (!sucio) {
      continuar();
      return;
    }
    setPendiente({ continuar, opciones });
  }, [sucio]);

  solicitarRef.current = solicitar;

  useEffect(() => {
    if (!escucharEsc) return;
    const manejador = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || pendienteRef.current) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      solicitarRef.current(onCerrar);
    };
    window.addEventListener('keydown', manejador, true);
    return () => window.removeEventListener('keydown', manejador, true);
  }, [escucharEsc, onCerrar]);

  const reiniciar = useCallback((valorReferencia?: unknown) => {
    referencia.current = JSON.stringify(valorReferencia === undefined ? valorRef.current : valorReferencia);
    setSucio(false);
  }, []);

  const dialogo = pendiente ? (
    <Dialogo
      titulo="Cambios sin guardar"
      mensaje={pendiente.opciones.mensaje || 'Hay cambios sin guardar. ¿Descartarlos y salir?'}
      textoAceptar={pendiente.opciones.textoAceptar || 'Descartar'}
      textoCancelar={pendiente.opciones.textoCancelar || 'Seguir editando'}
      onCancelar={() => setPendiente(null)}
      onAceptar={() => {
        const accion = pendiente.continuar;
        if (!pendiente.opciones.conservarCambios) referencia.current = JSON.stringify(valorRef.current);
        setPendiente(null);
        accion();
      }}
    />
  ) : null;

  return { sucio, solicitar, reiniciar, dialogo };
}
