import React, { useState, useEffect, useRef } from 'react';
import './DialogoCobro.css';
import { formatearImporteEuro } from '@powerclothes/domain';
import { toast } from './ToastNotification';
import { ventas, Venta, Cliente } from '../api/endpoints';
import { LineaVentaLocal } from '../hooks/useVentaState';
import { PanelTitulo } from '../components/common/PanelTitulo';

type MetodoPago = 'efectivo' | 'tarjeta' | 'vale';

const METODOS: Array<{ clave: MetodoPago; tecla: string; etiqueta: string }> = [
  { clave: 'efectivo', tecla: '1', etiqueta: 'Efectivo' },
  { clave: 'tarjeta', tecla: '2', etiqueta: 'Tarjeta' },
  { clave: 'vale', tecla: '3', etiqueta: 'Vale' },
];

interface DialogoCobroProps {
  lineas: LineaVentaLocal[];
  ivaPct: number;
  descuentoGlobalPct: number;
  cliente?: Cliente | null;
  cajaId?: string | null;
  dependienteId?: string;
  esRegalo: boolean;
  serieTicket: string;
  total: number;
  onClose: () => void;
  onComplete: (venta: Venta) => void;
}

function esCampoEditable(objetivo: EventTarget | null): boolean {
  const elemento = objetivo as HTMLElement | null;
  if (!elemento) return false;
  return elemento.tagName === 'INPUT' || elemento.tagName === 'TEXTAREA' || elemento.isContentEditable;
}

export const DialogoCobro: React.FC<DialogoCobroProps> = ({
  lineas,
  ivaPct,
  descuentoGlobalPct,
  cliente,
  cajaId,
  dependienteId,
  esRegalo,
  serieTicket,
  total,
  onClose,
  onComplete,
}) => {
  const esDevolucion = total < 0;
  const importe = Math.abs(total);
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('efectivo');
  const [entregado, setEntregado] = useState<string>(esDevolucion ? '0' : total.toFixed(2));
  const [codigoVale, setCodigoVale] = useState<string>('');
  const [isProcesando, setIsProcesando] = useState(false);

  const entregadoNum = parseFloat(entregado) || 0;
  const cambio = esDevolucion ? 0 : entregadoNum - total;
  const saldoVales = cliente ? Number(cliente.saldoVales ?? 0) : 0;
  const saldoRestante = saldoVales - total;

  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.focus();
  }, []);

  const cambiarMetodo = (paso: number) => {
    setMetodoPago((actual) => {
      const indice = METODOS.findIndex((metodo) => metodo.clave === actual);
      const siguiente = (indice + paso + METODOS.length) % METODOS.length;
      return METODOS[siguiente].clave;
    });
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };

  const handleConfirmar = async () => {
    if (isProcesando) return;

    if (!esDevolucion && metodoPago === 'efectivo' && entregadoNum < total) {
      toast.error('La cantidad entregada es menor al total');
      return;
    }
    if (metodoPago === 'vale') {
      if (!cliente) {
        toast.error('Seleccione un cliente antes de pagar con vale (Ctrl+C)');
        return;
      }
      if (!codigoVale.trim()) {
        toast.error('Debe introducir el código del vale');
        return;
      }
      if (!esDevolucion && saldoVales < total) {
        toast.error(`Saldo de vale insuficiente. Disponible: ${formatearImporteEuro(saldoVales)}`);
        return;
      }
    }
    if (lineas.length === 0) {
      toast.error('No hay líneas en el ticket');
      return;
    }

    setIsProcesando(true);
    try {
      const creada = await ventas.crear({
        cajaId: cajaId ?? undefined,
        clienteId: cliente?.id ?? undefined,
        dependienteId: dependienteId || undefined,
        ivaPct,
        descuentoPct: descuentoGlobalPct,
        serieTicket: esDevolucion ? 'DEV' : serieTicket,
        esRegalo: esRegalo && !esDevolucion,
        lineas: lineas.map((linea) => ({
          articuloId: linea.articulo.id,
          cantidad: linea.cantidad,
          precioVenta: linea.precioVenta,
          descuentoPct: linea.descuentoPct,
        })),
      });
      const validada = await ventas.validar(creada.id, {
        metodoPago,
        entregado: metodoPago === 'efectivo' && !esDevolucion ? entregadoNum : undefined,
        codigoVale: metodoPago === 'vale' ? codigoVale.trim() : undefined,
      });
      const numero = validada.numeroTicket ?? creada.numeroTicket ?? creada.id;
      const etiqueta = METODOS.find((metodo) => metodo.clave === metodoPago)?.etiqueta ?? metodoPago;
      toast.success(`${esDevolucion ? 'Devolución completada' : 'Venta completada'} · Ticket ${numero} · ${etiqueta}`);
      if (!esDevolucion && metodoPago === 'efectivo' && cambio > 0) {
        toast.info(`Cambio: ${formatearImporteEuro(cambio)}`);
      }
      onComplete(validada);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Error al procesar el pago');
    } finally {
      setIsProcesando(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isProcesando) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        cambiarMetodo(-1);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        cambiarMetodo(1);
        return;
      }
      if (!esCampoEditable(e.target) && ['1', '2', '3'].includes(e.key)) {
        e.preventDefault();
        setMetodoPago(METODOS[Number(e.key) - 1].clave);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        void handleConfirmar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <div className="cobro-overlay">
      <div className="cobro-card" ref={cardRef} tabIndex={-1}>
        <PanelTitulo
          titulo={esDevolucion ? 'Completar Devolución' : 'Completar Pago'}
          tienda="01"
          caja={cajaId || '01'}
          version="0.1.0"
        />

        <div className="cobro-summary">
          <div className="summary-row">
            <span>Artículos:</span>
            <span>{lineas.length}</span>
          </div>
          <div className="summary-row">
            <span>Descuento Global:</span>
            <span>{descuentoGlobalPct}%</span>
          </div>
          <div className="summary-row">
            <span>IVA:</span>
            <span>{ivaPct}%</span>
          </div>
          {esRegalo && (
            <div className="summary-row ticket-regalo">
              <span>Incluir Ticket Regalo</span>
              <span>Sí</span>
            </div>
          )}
          <div className="summary-total">
            <span>{esDevolucion ? 'A DEVOLVER:' : 'TOTAL:'}</span>
            <span className="total-amount">{formatearImporteEuro(importe)}</span>
          </div>
        </div>

        <div className="cobro-methods">
          {METODOS.map((metodo) => (
            <button
              key={metodo.clave}
              className={`method-btn ${metodoPago === metodo.clave ? 'active' : ''}`}
              onClick={() => setMetodoPago(metodo.clave)}
            >
              <span className="method-key">{metodo.tecla}</span>
              {metodo.etiqueta}
            </button>
          ))}
        </div>
        <p className="cobro-ayuda">Pulse 1, 2 o 3. También puede cambiar con ↑ y ↓.</p>

        <div className="cobro-details">
          {metodoPago === 'efectivo' && (
            esDevolucion ? (
              <div className="cobro-info-msg">
                Devolver {formatearImporteEuro(importe)}. El importe se descuenta de la caja y el stock vuelve al almacén.
              </div>
            ) : (
              <>
                <div className="detail-group">
                  <label htmlFor="entregado">Entregado (€):</label>
                  <input
                    id="entregado"
                    type="number"
                    step="0.01"
                    className="cobro-input"
                    value={entregado}
                    onChange={(e) => setEntregado(e.target.value)}
                  />
                </div>
                <div className="detail-group">
                  <label>Cambio (€):</label>
                  <div className={`cambio-display ${cambio >= 0 ? 'positive' : 'negative'}`}>
                    {formatearImporteEuro(cambio)}
                  </div>
                </div>
              </>
            )
          )}

          {metodoPago === 'tarjeta' && (
            <div className="cobro-info-msg">
              Por favor, procese el pago en el datáfono.
            </div>
          )}

          {metodoPago === 'vale' && (
            <>
              <div className="detail-group">
                <label>Cliente:</label>
                <strong>{cliente?.nombre ?? 'Sin cliente seleccionado'}</strong>
              </div>
              <div className="detail-group">
                <label>Saldo disponible:</label>
                <strong>{formatearImporteEuro(saldoVales)}</strong>
              </div>
              <div className="detail-group">
                <label>{esDevolucion ? 'Saldo tras devolución:' : 'Saldo restante:'}</label>
                <strong className={!esDevolucion && saldoRestante < 0 ? 'saldo-insuficiente' : ''}>
                  {formatearImporteEuro(saldoRestante)}
                </strong>
              </div>
              <div className="detail-group">
                <label htmlFor="codigoVale">Código del vale:</label>
                <input
                  id="codigoVale"
                  type="text"
                  className="cobro-input"
                  placeholder="Escanee o escriba..."
                  value={codigoVale}
                  onChange={(e) => setCodigoVale(e.target.value)}
                />
              </div>
              {!cliente && (
                <p className="cobro-ayuda">Seleccione un cliente con Ctrl+C antes de continuar.</p>
              )}
              {cliente && !esDevolucion && saldoRestante < 0 && (
                <p className="cobro-error">El saldo del cliente no cubre el total del ticket.</p>
              )}
            </>
          )}
        </div>

        <div className="cobro-actions">
          <button className="btn-cancel" onClick={onClose} disabled={isProcesando}>
            Cancelar (Esc)
          </button>
          <button className="btn-confirm" onClick={() => void handleConfirmar()} disabled={isProcesando}>
            {isProcesando ? 'Procesando...' : esDevolucion ? 'Confirmar Devolución (Intro)' : 'Confirmar Pago (Intro)'}
          </button>
        </div>
      </div>
    </div>
  );
};
