import React, { useState, useEffect } from 'react';
import './Ventas.css';
import { ventas, Venta } from '../api/endpoints';
import { toast } from '../components/ToastNotification';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';

export const VentasScreen: React.FC = () => {
  const [lista, setLista] = useState<Venta[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState<'todas' | 'pendiente' | 'validada' | 'anulada'>('todas');
  const [busqueda, setBusqueda] = useState('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const data = await ventas.listar();
      setLista(data);
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setCargando(false);
    }
  };

  const filtradas = lista.filter(v => {
    if (filtro !== 'todas' && v.estado !== filtro) return false;
    if (busqueda) {
      const q = busqueda.toLowerCase();
      const matchTicket = (v.numeroTicket || '').toLowerCase().includes(q);
      const matchId = v.id.toLowerCase().includes(q);
      if (!matchTicket && !matchId) return false;
    }
    if (fechaDesde && new Date(v.createdAt) < new Date(fechaDesde)) return false;
    if (fechaHasta && new Date(v.createdAt) > new Date(fechaHasta + 'T23:59:59')) return false;
    return true;
  });

  const totalVentas = filtradas.filter(v => v.estado === 'validada').reduce((sum, v) => sum + Number(v.total), 0);
  const numVentas = filtradas.filter(v => v.estado === 'validada').length;

  const handleAnular = async (id: string) => {
    if (!window.confirm('¿Anular esta venta?')) return;
    try {
      await ventas.anular(id);
      toast.success('Venta anulada');
      cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const handleDuplicar = async (id: string) => {
    try {
      await ventas.duplicar(id);
      toast.success('Venta duplicada como borrador');
      cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const handleTicketRegalo = async (id: string) => {
    try {
      await ventas.ticketRegalo(id);
      toast.success('Ticket regalo activado');
      cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const estadoColor = (estado: string) => {
    switch (estado) {
      case 'pendiente': return 'var(--color-hex-ff9800)';
      case 'validada': return 'var(--color-hex-4caf50)';
      case 'anulada': return 'var(--color-hex-f44336)';
      case 'abonada': return 'var(--color-hex-9c27b0)';
      default: return 'var(--color-hex-888)';
    }
  };

  const columnas: ColumnaListado<Venta>[] = [
    { clave: 'ticket', titulo: 'Ticket', valor: (venta) => venta.numeroTicket || '', ancho: 140 },
    { clave: 'fecha', titulo: 'Fecha', valor: (venta) => venta.createdAt, render: (venta) => new Date(venta.createdAt).toLocaleString('es-ES'), ancho: 190 },
    { clave: 'total', titulo: 'Total', valor: (venta) => Number(venta.total), render: (venta) => `${Number(venta.total).toFixed(2)} €`, ancho: 110 },
    { clave: 'iva', titulo: 'IVA', valor: (venta) => Number(venta.ivaPct), render: (venta) => `${venta.ivaPct}%`, ancho: 80 },
    { clave: 'estado', titulo: 'Estado', valor: (venta) => venta.estado, render: (venta) => <span className="estado-badge" style={{ backgroundColor: estadoColor(venta.estado) }}>{venta.estado}</span>, ancho: 120 },
    { clave: 'regalo', titulo: 'Regalo', valor: (venta) => venta.esRegalo ? 1 : 0, render: (venta) => venta.esRegalo ? 'Sí' : '-', ancho: 80 },
    { clave: 'lineas', titulo: 'Líneas', valor: (venta) => venta.lineas.length, ancho: 80 },
    {
      clave: 'acciones', titulo: 'Acciones', valor: () => '', ancho: 200,
      render: (venta) => <>
        {venta.estado === 'pendiente' && <button className="btn btn-sm btn-danger" onClick={() => handleAnular(venta.id)}>Anular</button>}
        {venta.estado === 'validada' && <>
          <button className="btn btn-sm" onClick={() => handleDuplicar(venta.id)}>Duplicar</button>
          {!venta.esRegalo && <button className="btn btn-sm" onClick={() => handleTicketRegalo(venta.id)}>Ticket regalo</button>}
        </>}
      </>,
    },
  ];

  return (
    <div className="ventas-container">
      <div className="ventas-toolbar">
        <div className="ventas-filtros">
          <button className={`filtro-btn ${filtro === 'todas' ? 'active' : ''}`} onClick={() => setFiltro('todas')}>Todas</button>
          <button className={`filtro-btn ${filtro === 'pendiente' ? 'active' : ''}`} onClick={() => setFiltro('pendiente')}>Pendientes</button>
          <button className={`filtro-btn ${filtro === 'validada' ? 'active' : ''}`} onClick={() => setFiltro('validada')}>Validadas</button>
          <button className={`filtro-btn ${filtro === 'anulada' ? 'active' : ''}`} onClick={() => setFiltro('anulada')}>Anuladas</button>
        </div>
        <input type="text" className="input" placeholder="Buscar por ticket o ID..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} style={{ width: '200px' }} />
        <input type="date" className="input" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} />
        <input type="date" className="input" value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)} />
        <button className="btn" onClick={cargar}>Actualizar <span className="kbd">F5</span></button>
      </div>

      <div className="ventas-resumen">
        <div className="resumen-card">
          <span className="resumen-label">Ventas</span>
          <span className="resumen-valor">{numVentas}</span>
        </div>
        <div className="resumen-card">
          <span className="resumen-label">Total</span>
          <span className="resumen-valor">{totalVentas.toFixed(2)} €</span>
        </div>
        <div className="resumen-card">
          <span className="resumen-label">Tickets</span>
          <span className="resumen-valor">{filtradas.length}</span>
        </div>
      </div>

      <div className="ventas-grid-container">
        {cargando ? (
          <div className="ventas-empty">Cargando...</div>
        ) : filtradas.length === 0 ? (
          <div className="ventas-empty">No hay ventas</div>
        ) : (
          <TablaVirtualizada
            filas={filtradas}
            columnas={columnas}
            claveFila={(venta) => venta.id}
            storageKey="listado-ventas"
            onBuscar={() => document.querySelector<HTMLInputElement>('.ventas-toolbar input[type="text"]')?.focus()}
            onTodas={() => { void cargar(); }}
          />
        )}
      </div>
    </div>
  );
};
