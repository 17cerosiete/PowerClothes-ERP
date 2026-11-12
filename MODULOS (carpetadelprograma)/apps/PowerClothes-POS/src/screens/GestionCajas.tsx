import React, { useState, useEffect } from 'react';
import './GestionCajas.css';
import { toast } from '../components/ToastNotification';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';

interface CajaDiaria {
  id: string;
  cajaId: string;
  caja?: { codigo: string; nombre: string };
  fecha: string;
  saldoInicial: string;
  totalEfectivo: string;
  totalTarjeta: string;
  totalVales: string;
  totalGlobal: string;
  estado: string;
  aperturaAt: string;
  cierreAt?: string;
}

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
  const [cajaSeleccionada, setCajaSeleccionada] = useState('');
  const [saldoInicial, setSaldoInicial] = useState('0');

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const token = localStorage.getItem('token');
      const h = { Authorization: `Bearer ${token}` };
      const [diariasRes, cajasRes] = await Promise.all([
        fetch('/caja-diaria', { headers: h }),
        fetch('/cajas', { headers: h }),
      ]);
      setCajasDiarias(await diariasRes.json());
      setCajas(await cajasRes.json());
    } catch (e: any) {
      toast.error('Error cargando datos');
    } finally {
      setCargando(false);
    }
  };

  const handleAbrirCaja = async () => {
    if (!cajaSeleccionada) { toast.error('Selecciona una caja'); return; }
    const saldo = parseFloat(saldoInicial);
    if (isNaN(saldo) || saldo < 0) { toast.error('Saldo inicial inválido'); return; }

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/caja-diaria', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ cajaId: cajaSeleccionada, saldoInicial: saldo }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(Array.isArray(err.message) ? err.message.join(', ') : err.message);
      }
      toast.success('Caja abierta correctamente');
      setModalAbrir(false);
      setSaldoInicial('0');
      cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const handleCerrarCaja = async (id: string) => {
    if (!window.confirm('¿Cerrar caja? Se calcularán los totales del día.')) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/caja-diaria/${id}/cerrar`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(Array.isArray(err.message) ? err.message.join(', ') : err.message);
      }
      toast.success('Caja cerrada correctamente');
      cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const estadoColor = (estado: string) => estado === 'abierta' ? 'var(--color-hex-4caf50)' : 'var(--color-hex-f44336)';
  const columnas: ColumnaListado<CajaDiaria>[] = [
    { clave: 'caja', titulo: 'Caja', valor: (fila) => fila.caja?.codigo || fila.cajaId, ancho: 110 },
    { clave: 'fecha', titulo: 'Fecha', valor: (fila) => fila.fecha, render: (fila) => new Date(fila.fecha).toLocaleDateString('es-ES'), ancho: 130 },
    { clave: 'saldo', titulo: 'Saldo inicial', valor: (fila) => Number(fila.saldoInicial), render: (fila) => `${Number(fila.saldoInicial).toFixed(2)} €`, ancho: 130 },
    { clave: 'efectivo', titulo: 'Efectivo', valor: (fila) => Number(fila.totalEfectivo), render: (fila) => `${Number(fila.totalEfectivo).toFixed(2)} €`, ancho: 120 },
    { clave: 'tarjeta', titulo: 'Tarjeta', valor: (fila) => Number(fila.totalTarjeta), render: (fila) => `${Number(fila.totalTarjeta).toFixed(2)} €`, ancho: 120 },
    { clave: 'vales', titulo: 'Vales', valor: (fila) => Number(fila.totalVales), render: (fila) => `${Number(fila.totalVales).toFixed(2)} €`, ancho: 110 },
    { clave: 'total', titulo: 'Total', valor: (fila) => Number(fila.totalGlobal), render: (fila) => `${Number(fila.totalGlobal).toFixed(2)} €`, ancho: 120 },
    { clave: 'estado', titulo: 'Estado', valor: (fila) => fila.estado, render: (fila) => <span className="estado-badge" style={{ backgroundColor: estadoColor(fila.estado) }}>{fila.estado}</span>, ancho: 120 },
    { clave: 'accion', titulo: 'Acción', valor: () => '', render: (fila) => fila.estado === 'abierta' ? <button className="btn btn-sm btn-danger" onClick={() => handleCerrarCaja(fila.id)}>Cerrar</button> : null, ancho: 100 },
  ];

  return (
    <div className="gestion-cajas-container">
      <div className="gestion-cajas-toolbar">
        <h2>Gestión de Cajas</h2>
        <button className="btn btn-primary" onClick={() => setModalAbrir(true)}>Abrir Caja <span className="kbd">Insert</span></button>
        <button className="btn" onClick={cargar}>Actualizar <span className="kbd">F5</span></button>
      </div>

      <div className="gestion-cajas-grid-container">
        {cargando ? (
          <div className="gestion-cajas-empty">Cargando...</div>
        ) : cajasDiarias.length === 0 ? (
          <div className="gestion-cajas-empty">No hay registros de caja</div>
        ) : (
          <TablaVirtualizada filas={cajasDiarias} columnas={columnas} claveFila={(fila) => fila.id} storageKey="listado-cajas-diarias" onAnadir={() => setModalAbrir(true)} onTodas={() => { void cargar(); }} />
        )}
      </div>

      {modalAbrir && (
        <div className="modal-overlay" onClick={() => setModalAbrir(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px' }}>
            <h2 className="modal-title">Abrir Caja</h2>
            <div className="modal-form">
              <div className="form-row">
                <div className="form-group">
                  <label>Caja</label>
                  <select className="input" value={cajaSeleccionada} onChange={(e) => setCajaSeleccionada(e.target.value)}>
                    <option value="">Seleccionar...</option>
                    {cajas.map(c => <option key={c.id} value={c.id}>{c.codigo} - {c.nombre}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Saldo Inicial (€)</label>
                  <input className="input" type="number" step="0.01" value={saldoInicial} onChange={(e) => setSaldoInicial(e.target.value)} />
                  <small>Dinero de cambio/monedas al iniciar el día</small>
                </div>
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn" onClick={() => setModalAbrir(false)}>Cancelar</button>
              <button className="btn btn-primary" onClick={handleAbrirCaja}>Abrir Caja</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
