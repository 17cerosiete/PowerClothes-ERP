import React, { useState, useEffect, useRef } from 'react';
import './DialogoCobro.css';
import { toast } from './ToastNotification';
import { ventas, Venta } from '../api/endpoints';
import { LineaVentaLocal } from '../hooks/useVentaState';
import { PanelTitulo } from '../components/common/PanelTitulo';

interface DialogoCobroProps {
  lineas: LineaVentaLocal[];
  ivaPct: number;
  descuentoGlobalPct: number;
  clienteId?: string | null;
  cajaId?: string | null;
  esRegalo: boolean;
  serieTicket: string;
  total: number;
  onClose: () => void;
  onComplete: (venta: Venta) => void;
}

export const DialogoCobro: React.FC<DialogoCobroProps> = ({
  lineas,
  ivaPct,
  descuentoGlobalPct,
  clienteId,
  cajaId,
  esRegalo,
  serieTicket,
  total,
  onClose,
  onComplete,
}) => {
  const [metodoPago, setMetodoPago] = useState<'METALICO' | 'TARJETA' | 'VALE'>('METALICO');
  const [entregado, setEntregado] = useState<string>(total.toFixed(2));
  const [codigoVale, setCodigoVale] = useState<string>('');
  const [isProcesando, setIsProcesando] = useState(false);

  const entregadoNum = parseFloat(entregado) || 0;
  const cambio = entregadoNum - total;

  const entregadoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (metodoPago === 'METALICO' && entregadoRef.current) {
      entregadoRef.current.focus();
      entregadoRef.current.select();
    }
  }, [metodoPago]);

  const handleConfirmar = async () => {
    if (metodoPago === 'METALICO' && entregadoNum < total) {
      toast.error('La cantidad entregada es menor al total');
      return;
    }
    if (metodoPago === 'VALE' && !codigoVale) {
      toast.error('Debe introducir el código del vale');
      return;
    }
    if (lineas.length === 0) {
      toast.error('No hay líneas en el ticket');
      return;
    }

    setIsProcesando(true);
    try {
      const creada = await ventas.crear({
        cajaId: cajaId ?? undefined,
        clienteId: clienteId ?? undefined,
        ivaPct,
        descuentoPct: descuentoGlobalPct,
        serieTicket,
        lineas: lineas.map(linea => ({
          articuloId: linea.articulo.id,
          cantidad: linea.cantidad,
          precioVenta: linea.precioVenta,
          descuentoPct: linea.descuentoPct,
        })),
      });
      const validada = await ventas.validar(creada.id);
      const numero = validada.numeroTicket ?? creada.numeroTicket ?? creada.id;
      toast.success(`Venta completada · Ticket ${numero}`);
      if (metodoPago === 'METALICO' && cambio > 0) {
        toast.info(`Cambio: ${cambio.toFixed(2).replace('.', ',')} €`);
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
      if (e.key === 'Escape' && !isProcesando) {
        e.preventDefault();
        onClose();
      }
      if (e.key === 'Enter' && !isProcesando) {
        handleConfirmar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <div className="cobro-overlay">
      <div className="cobro-card">
        <PanelTitulo
          titulo="Completar Pago"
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
            <span>TOTAL:</span>
            <span className="total-amount">{total.toFixed(2)} €</span>
          </div>
        </div>

        <div className="cobro-methods">
          <button
            className={`method-btn ${metodoPago === 'METALICO' ? 'active' : ''}`}
            onClick={() => setMetodoPago('METALICO')}
          >
            💵 Metálico
          </button>
          <button
            className={`method-btn ${metodoPago === 'TARJETA' ? 'active' : ''}`}
            onClick={() => setMetodoPago('TARJETA')}
          >
            💳 Tarjeta
          </button>
          <button
            className={`method-btn ${metodoPago === 'VALE' ? 'active' : ''}`}
            onClick={() => setMetodoPago('VALE')}
          >
            🎟️ Vale
          </button>
        </div>

        <div className="cobro-details">
          {metodoPago === 'METALICO' && (
            <>
              <div className="detail-group">
                <label>Entregado (€):</label>
                <input
                  ref={entregadoRef}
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
                  {cambio.toFixed(2)}
                </div>
              </div>
            </>
          )}

          {metodoPago === 'TARJETA' && (
            <div className="cobro-info-msg">
              Por favor, procese el pago en el datáfono.
            </div>
          )}

          {metodoPago === 'VALE' && (
            <div className="detail-group">
              <label>Código del Vale:</label>
              <input
                autoFocus
                type="text"
                className="cobro-input"
                placeholder="Escanee o escriba..."
                value={codigoVale}
                onChange={(e) => setCodigoVale(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="cobro-actions">
          <button className="btn-cancel" onClick={onClose} disabled={isProcesando}>
            Cancelar (Esc)
          </button>
          <button className="btn-confirm" onClick={handleConfirmar} disabled={isProcesando}>
            {isProcesando ? 'Procesando...' : 'Confirmar Pago (Intro)'}
          </button>
        </div>
      </div>
    </div>
  );
};
