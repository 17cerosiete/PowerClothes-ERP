import React, { useEffect, useState } from 'react';
import {
  calcularTotalDenominaciones,
  crearConteoDenominaciones,
  formatearImporteEuro,
  type ConteoDenominaciones as Conteo,
} from '@powerclothes/domain';
import { CajaDiaria, ResumenCaja } from '../api/endpoints';
import { ConteoDenominaciones } from './ConteoDenominaciones';
import { PanelTitulo } from './common/PanelTitulo';
import './DialogoCaja.css';

interface DialogoCajaProps {
  modo: 'abrir' | 'cerrar';
  cajaId: string;
  cajaCodigo?: string;
  diaria?: CajaDiaria | null;
  resumen?: ResumenCaja | null;
  ultimoCierre?: CajaDiaria | null;
  procesando?: boolean;
  onConfirmar: (conteo: Conteo) => void;
  onCancelar: () => void;
  onSaltar?: () => void;
}

export const DialogoCaja: React.FC<DialogoCajaProps> = ({
  modo,
  cajaId,
  cajaCodigo,
  diaria,
  resumen,
  ultimoCierre,
  procesando = false,
  onConfirmar,
  onCancelar,
  onSaltar,
}) => {
  const [conteo, setConteo] = useState<Conteo>(() => crearConteoDenominaciones());
  const totalContado = calcularTotalDenominaciones(conteo);

  useEffect(() => {
    const manejarTecla = (event: KeyboardEvent) => {
      if (procesando) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancelar();
      } else if (event.key === 'Enter' && !(event.target as HTMLElement)?.closest('button')) {
        event.preventDefault();
        onConfirmar(conteo);
      }
    };
    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [conteo, onCancelar, onConfirmar, procesando]);

  const usarConteoAnterior = () => {
    if (ultimoCierre?.denominacionesCierre) {
      setConteo(crearConteoDenominaciones(ultimoCierre.denominacionesCierre));
    }
  };

  const diferencia = resumen ? totalContado - resumen.efectivoEsperado : null;
  const estadoDiferencia = diferencia === null || diferencia === 0 ? 'cuadra' : diferencia > 0 ? 'sobra' : 'falta';

  return (
    <div className="caja-dialog__fondo" role="presentation" data-esc-handler>
      <div className="caja-dialog__card" role="dialog" aria-modal="true" aria-label={modo === 'abrir' ? 'Abrir caja' : 'Cerrar caja'}>
        <PanelTitulo
          titulo={modo === 'abrir' ? 'Apertura de Caja' : 'Cierre de Caja'}
          tienda="01"
          caja={cajaCodigo || cajaId}
          version="0.1.0"
        />

        <div className="caja-dialog__contenido">
          {modo === 'abrir' ? (
            <>
              <p className="caja-dialog__explicacion">
                Cuenta el dinero que dejas en la caja al empezar. Se guardará como saldo inicial real.
              </p>
              {ultimoCierre && (
                <div className="caja-dialog__anterior">
                  <div>
                    <span className="caja-dialog__etiqueta">Último cierre registrado</span>
                    <strong>
                      {new Date(ultimoCierre.cierreAt || ultimoCierre.fecha).toLocaleString('es-ES')}
                    </strong>
                    <small>
                      Contado: {formatearImporteEuro(Number(ultimoCierre.efectivoContado ?? ultimoCierre.totalEfectivo ?? 0))}
                      {' · '}
                      Diferencia: {formatearImporteEuro(Number(ultimoCierre.diferenciaEfectivo ?? 0))}
                    </small>
                  </div>
                  {ultimoCierre.denominacionesCierre && (
                    <button type="button" className="caja-dialog__btn caja-dialog__btn--neutral" onClick={usarConteoAnterior} disabled={procesando}>
                      Usar recuento anterior
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="caja-dialog__resumen">
              <div className="caja-dialog__resumen-fila">
                <span>Saldo inicial</span>
                <strong>{formatearImporteEuro(resumen?.saldoInicial ?? Number(diaria?.saldoInicial ?? 0))}</strong>
              </div>
              <div className="caja-dialog__resumen-fila">
                <span>Ventas en efectivo</span>
                <strong>{formatearImporteEuro(resumen?.totalEfectivo ?? 0)}</strong>
              </div>
              <div className="caja-dialog__resumen-fila caja-dialog__resumen-fila--destacado">
                <span>Efectivo esperado</span>
                <strong>{formatearImporteEuro(resumen?.efectivoEsperado ?? 0)}</strong>
              </div>
              <p className="caja-dialog__explicacion">
                Cuenta el dinero que hay ahora mismo en la caja. La diferencia se guardará con el cierre.
              </p>
            </div>
          )}

          <ConteoDenominaciones valor={conteo} onChange={setConteo} deshabilitado={procesando} />

          {modo === 'cerrar' && (
            <div className={`caja-dialog__diferencia caja-dialog__diferencia--${estadoDiferencia}`}>
              <span>Diferencia contado - esperado</span>
              <strong>{formatearImporteEuro(diferencia ?? 0)}</strong>
              <small>
                {estadoDiferencia === 'cuadra'
                  ? 'La caja cuadra con las ventas registradas.'
                  : estadoDiferencia === 'sobra'
                    ? 'Sobra dinero respecto a lo esperado.'
                    : 'Falta dinero respecto a lo esperado.'}
              </small>
            </div>
          )}
        </div>

        <div className="caja-dialog__acciones">
          {modo === 'abrir' && onSaltar && (
            <button type="button" className="caja-dialog__btn caja-dialog__btn--neutral" onClick={onSaltar} disabled={procesando}>
              Saltar ahora (pruebas)
            </button>
          )}
          <button type="button" className="caja-dialog__btn" onClick={onCancelar} disabled={procesando}>
            Cancelar
          </button>
          <button type="button" className="caja-dialog__btn caja-dialog__btn--primary" onClick={() => onConfirmar(conteo)} disabled={procesando}>
            {procesando ? 'Guardando...' : modo === 'abrir' ? 'Abrir caja' : 'Cerrar caja'}
          </button>
        </div>
      </div>
    </div>
  );
};
