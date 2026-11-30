import React, { useState, useEffect } from 'react';
import { calcularTotalDenominaciones, crearConteoDenominaciones, formatearImporteEuro } from '@powerclothes/domain';
import './GestionCajas.css';
import { toast } from '../components/ToastNotification';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';
import { ConteoDenominaciones } from '../components/ConteoDenominaciones';
import { DialogoCaja } from '../components/DialogoCaja';
import { cajaDiaria, cajas as cajasApi, CajaDiaria, ResumenCaja } from '../api/endpoints';
import { useCambiosSinGuardar } from '../hooks/useCambiosSinGuardar';

interface Caja {
  id: string;
  codigo: string;
  nombre: string;
  activa: boolean;
}

export const GestionCajasScreen: React.FC = () => {
  const [cajasDiarias, setCajasDiarias] = useState<CajaDiaria[]>([]);
  const [cajas, setCajas] = useState<Caja[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modalAbrir, setModalAbrir] = useState(false);
  const [dialogoCerrar, setDialogoCerrar] = useState<CajaDiaria | null>(null);
  const [resumenCerrar, setResumenCerrar] = useState<ResumenCaja | null>(null);
  const [cajaSeleccionada, setCajaSeleccionada] = useState('');
  const [conteoApertura, setConteoApertura] = useState(() => crearConteoDenominaciones());
  const [conteoCierre, setConteoCierre] = useState(() => crearConteoDenominaciones());
  const [ultimoCierre, setUltimoCierre] = useState<CajaDiaria | null>(null);
  const [procesando, setProcesando] = useState(false);
  const cerrarModalApertura = () => setModalAbrir(false);
  const { solicitar, dialogo, reiniciar } = useCambiosSinGuardar(
    { cajaSeleccionada, conteoApertura },
    cerrarModalApertura,
    modalAbrir,
  );

  useEffect(() => { void cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const [diarias, listaCajas] = await Promise.all([
        cajaDiaria.listar(),
        cajasApi.listar(),
      ]);
      setCajasDiarias(Array.isArray(diarias) ? diarias : []);
      setCajas(Array.isArray(listaCajas) ? listaCajas : []);
    } catch {
      toast.error('Error cargando datos');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (!modalAbrir || !cajaSeleccionada) {
      setUltimoCierre(null);
      return;
    }
    void cajaDiaria.obtenerUltimaCerrada(cajaSeleccionada).then(setUltimoCierre).catch(() => setUltimoCierre(null));
  }, [modalAbrir, cajaSeleccionada]);

  const abrirModalApertura = () => {
    const conteo = crearConteoDenominaciones();
    const caja = cajas.find((c) => c.activa)?.id ?? '';
    setConteoApertura(conteo);
    setCajaSeleccionada(caja);
    reiniciar({ cajaSeleccionada: caja, conteoApertura: conteo });
    setModalAbrir(true);
  };

  const handleAbrirCaja = async () => {
    if (!cajaSeleccionada) { toast.error('Selecciona una caja'); return; }
    setProcesando(true);
    try {
      await cajaDiaria.abrir({
        cajaId: cajaSeleccionada,
        denominaciones: crearConteoDenominaciones(conteoApertura),
      });
      toast.success(`Caja abierta con ${formatearImporteEuro(calcularTotalDenominaciones(conteoApertura))}`);
      setModalAbrir(false);
      await cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setProcesando(false);
    }
  };

  const handlePrepararCierre = async (fila: CajaDiaria) => {
    try {
      setConteoCierre(crearConteoDenominaciones());
      setResumenCerrar(await cajaDiaria.resumen(fila.id));
      setDialogoCerrar(fila);
    } catch (e: any) {
      toast.error('No se pudo preparar el cierre: ' + e.message);
    }
  };

  const handleCerrarCaja = async (conteo: Record<string, number>) => {
    if (!dialogoCerrar) return;
    setProcesando(true);
    try {
      const cerrada = await cajaDiaria.cerrar(dialogoCerrar.id, {
        denominaciones: crearConteoDenominaciones(conteo),
      });
      const diferencia = Number(cerrada.diferenciaEfectivo ?? 0);
      toast.success(
        diferencia === 0
          ? 'Caja cerrada. El efectivo cuadra.'
          : `Caja cerrada. Diferencia: ${formatearImporteEuro(diferencia)}`,
      );
      setDialogoCerrar(null);
      await cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setProcesando(false);
    }
  };

  const estadoColor = (estado: string) => estado === 'abierta' ? 'var(--color-hex-4caf50)' : 'var(--color-hex-f44336)';
  const columnas: ColumnaListado<CajaDiaria>[] = [
    { clave: 'caja', titulo: 'Caja', valor: (fila) => fila.caja?.codigo || fila.cajaId, ancho: 110 },
    { clave: 'fecha', titulo: 'Fecha', valor: (fila) => fila.fecha, render: (fila) => new Date(fila.fecha).toLocaleDateString('es-ES'), ancho: 130 },
    { clave: 'saldo', titulo: 'Saldo inicial', valor: (fila) => Number(fila.saldoInicial), render: (fila) => formatearImporteEuro(Number(fila.saldoInicial)), ancho: 130 },
    { clave: 'esperado', titulo: 'Esperado', valor: (fila) => Number(fila.efectivoEsperado ?? 0), render: (fila) => fila.efectivoEsperado ? formatearImporteEuro(Number(fila.efectivoEsperado)) : '—', ancho: 120 },
    { clave: 'contado', titulo: 'Contado', valor: (fila) => Number(fila.efectivoContado ?? 0), render: (fila) => fila.efectivoContado ? formatearImporteEuro(Number(fila.efectivoContado)) : '—', ancho: 120 },
    { clave: 'diferencia', titulo: 'Diferencia', valor: (fila) => Number(fila.diferenciaEfectivo ?? 0), render: (fila) => fila.diferenciaEfectivo ? formatearImporteEuro(Number(fila.diferenciaEfectivo)) : '—', ancho: 120 },
    { clave: 'efectivo', titulo: 'Efectivo', valor: (fila) => Number(fila.totalEfectivo), render: (fila) => formatearImporteEuro(Number(fila.totalEfectivo)), ancho: 120 },
    { clave: 'tarjeta', titulo: 'Tarjeta', valor: (fila) => Number(fila.totalTarjeta), render: (fila) => formatearImporteEuro(Number(fila.totalTarjeta)), ancho: 120 },
    { clave: 'vales', titulo: 'Vales', valor: (fila) => Number(fila.totalVales), render: (fila) => formatearImporteEuro(Number(fila.totalVales)), ancho: 110 },
    { clave: 'total', titulo: 'Total', valor: (fila) => Number(fila.totalGlobal), render: (fila) => formatearImporteEuro(Number(fila.totalGlobal)), ancho: 120 },
    { clave: 'estado', titulo: 'Estado', valor: (fila) => fila.estado, render: (fila) => <span className="estado-badge" style={{ backgroundColor: estadoColor(fila.estado) }}>{fila.estado}</span>, ancho: 120 },
    { clave: 'accion', titulo: 'Acción', valor: () => '', render: (fila) => fila.estado === 'abierta' ? <button className="btn btn-sm btn-danger" onClick={() => void handlePrepararCierre(fila)}>Cerrar</button> : null, ancho: 100 },
  ];

  return (
    <div className="gestion-cajas-container">
      <div className="gestion-cajas-toolbar">
        <h2>Gestión de Cajas</h2>
        <button className="btn btn-primary" onClick={abrirModalApertura}>Abrir Caja <span className="kbd">Insert</span></button>
        <button className="btn" onClick={() => void cargar()}>Actualizar <span className="kbd">F5</span></button>
      </div>

      <div className="gestion-cajas-grid-container">
        {cargando ? (
          <div className="gestion-cajas-empty">Cargando...</div>
        ) : cajasDiarias.length === 0 ? (
          <div className="gestion-cajas-empty">No hay registros de caja</div>
        ) : (
          <TablaVirtualizada filas={cajasDiarias} columnas={columnas} claveFila={(fila) => fila.id} storageKey="listado-cajas-diarias" onAnadir={abrirModalApertura} onTodas={() => { void cargar(); }} />
        )}
      </div>

      {modalAbrir && (
        <div className="modal-overlay" onClick={() => solicitar(cerrarModalApertura)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '820px' }}>
            <h2 className="modal-title">Abrir Caja</h2>
            <div className="modal-form">
              <div className="form-row">
                <div className="form-group">
                  <label>Caja</label>
                  <select className="input" value={cajaSeleccionada} onChange={(e) => setCajaSeleccionada(e.target.value)}>
                    <option value="">Seleccionar...</option>
                    {cajas.map((c) => <option key={c.id} value={c.id}>{c.codigo} - {c.nombre}</option>)}
                  </select>
                </div>
              </div>
              {ultimoCierre && (
                <div className="caja-dialog__anterior">
                  <div>
                    <span className="caja-dialog__etiqueta">Último cierre registrado</span>
                    <strong>{new Date(ultimoCierre.cierreAt || ultimoCierre.fecha).toLocaleString('es-ES')}</strong>
                    <small>Contado: {formatearImporteEuro(Number(ultimoCierre.efectivoContado ?? ultimoCierre.totalEfectivo ?? 0))}</small>
                  </div>
                  {ultimoCierre.denominacionesCierre && (
                    <button className="btn" onClick={() => setConteoApertura(crearConteoDenominaciones(ultimoCierre.denominacionesCierre))}>
                      Usar recuento anterior
                    </button>
                  )}
                </div>
              )}
              <ConteoDenominaciones valor={conteoApertura} onChange={setConteoApertura} deshabilitado={procesando} />
            </div>
            <div className="modal-actions">
              <button className="btn" onClick={() => solicitar(cerrarModalApertura)}>Cancelar</button>
              <button className="btn btn-primary" onClick={() => void handleAbrirCaja()} disabled={procesando}>Abrir Caja</button>
            </div>
          </div>
        </div>
      )}

      {dialogoCerrar && (
        <DialogoCaja
          modo="cerrar"
          cajaId={dialogoCerrar.cajaId}
          cajaCodigo={dialogoCerrar.caja?.codigo}
          diaria={dialogoCerrar}
          resumen={resumenCerrar}
          procesando={procesando}
          onConfirmar={(conteo) => void handleCerrarCaja(conteo)}
          onCancelar={() => setDialogoCerrar(null)}
        />
      )}
      {dialogo}
    </div>
  );
};
