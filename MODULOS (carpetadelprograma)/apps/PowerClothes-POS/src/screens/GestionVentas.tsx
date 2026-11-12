import React, { useState, useEffect } from 'react';
import './GestionVentas.css';
import { toast } from '../components/ToastNotification';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';

interface VentaDetalle {
  id: string;
  createdAt: string;
  numeroTicket?: string;
  total: string;
  ivaPct: string;
  descuentoPct: string;
  estado: string;
  esRegalo: boolean;
  cliente?: { nombre: string };
  caja?: { codigo: string };
  lineas: Array<{
    articulo: { codigo: string; nombreModelo: string };
    cantidad: number;
    precioVenta: string;
    descuentoPct: string;
  }>;
}

export const GestionVentasScreen: React.FC = () => {
  const [ventas, setVentas] = useState<VentaDetalle[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState<'todas' | 'hoy'>('hoy');
  const [ventaExpandida, setVentaExpandida] = useState<string | null>(null);

  useEffect(() => { cargar(); }, [filtro]);

  const cargar = async () => {
    setCargando(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/ventas', { headers: { Authorization: `Bearer ${token}` } });
      let data = await res.json();

      if (filtro === 'hoy') {
        const hoy = new Date().toDateString();
        data = data.filter((v: VentaDetalle) => new Date(v.createdAt).toDateString() === hoy);
      }

      // Obtener detalles completos de cada venta
      const conDetalles = await Promise.all(
        data.map(async (v: VentaDetalle) => {
          const detRes = await fetch(`/ventas/${v.id}`, { headers: { Authorization: `Bearer ${token}` } });
          return detRes.json();
        })
      );

      setVentas(conDetalles);
    } catch (e: any) {
      toast.error('Error cargando ventas');
    } finally {
      setCargando(false);
    }
  };

  const totalVentas = ventas.filter(v => v.estado === 'validada').reduce((sum, v) => sum + Number(v.total), 0);
  const numVentas = ventas.filter(v => v.estado === 'validada').length;
  const ventaSeleccionada = ventas.find((venta) => venta.id === ventaExpandida);
  const columnasVentas: ColumnaListado<VentaDetalle>[] = [
    { clave: 'ticket', titulo: 'Ticket', valor: (venta) => venta.numeroTicket || '', ancho: 140 },
    { clave: 'fecha', titulo: 'Fecha', valor: (venta) => venta.createdAt, render: (venta) => new Date(venta.createdAt).toLocaleString('es-ES'), ancho: 190 },
    { clave: 'cliente', titulo: 'Cliente', valor: (venta) => venta.cliente?.nombre || 'Contado', ancho: 180 },
    { clave: 'articulos', titulo: 'Artículos', valor: (venta) => venta.lineas?.length || 0, ancho: 100 },
    { clave: 'total', titulo: 'Total', valor: (venta) => Number(venta.total), render: (venta) => `${Number(venta.total).toFixed(2)} €`, ancho: 120 },
    { clave: 'estado', titulo: 'Estado', valor: (venta) => venta.estado, ancho: 120 },
  ];
  const columnasLineas: ColumnaListado<VentaDetalle['lineas'][number]>[] = [
    { clave: 'codigo', titulo: 'Código', valor: (linea) => linea.articulo.codigo, ancho: 130 },
    { clave: 'articulo', titulo: 'Artículo', valor: (linea) => linea.articulo.nombreModelo, ancho: 260 },
    { clave: 'cantidad', titulo: 'Cantidad', valor: (linea) => linea.cantidad, ancho: 100 },
    { clave: 'precio', titulo: 'Precio', valor: (linea) => Number(linea.precioVenta), render: (linea) => `${Number(linea.precioVenta).toFixed(2)} €`, ancho: 120 },
    { clave: 'descuento', titulo: 'Desc.', valor: (linea) => Number(linea.descuentoPct), render: (linea) => Number(linea.descuentoPct) ? `${linea.descuentoPct}%` : '-', ancho: 100 },
    { clave: 'subtotal', titulo: 'Subtotal', valor: (linea) => linea.cantidad * Number(linea.precioVenta) * (1 - Number(linea.descuentoPct) / 100), render: (linea) => `${(linea.cantidad * Number(linea.precioVenta) * (1 - Number(linea.descuentoPct) / 100)).toFixed(2)} €`, ancho: 130 },
  ];

  return (
    <div className="gestion-ventas-container">
      <div className="gestion-ventas-toolbar">
        <h2>Gestión de Ventas</h2>
        <div className="filtros">
          <button className={`filtro-btn ${filtro === 'hoy' ? 'active' : ''}`} onClick={() => setFiltro('hoy')}>Hoy</button>
          <button className={`filtro-btn ${filtro === 'todas' ? 'active' : ''}`} onClick={() => setFiltro('todas')}>Todas</button>
        </div>
        <button className="btn" onClick={cargar}>Actualizar <span className="kbd">F5</span></button>
      </div>

      <div className="gestion-ventas-resumen">
        <div className="resumen-card">
          <span className="resumen-label">Ventas</span>
          <span className="resumen-valor">{numVentas}</span>
        </div>
        <div className="resumen-card">
          <span className="resumen-label">Total</span>
          <span className="resumen-valor">{totalVentas.toFixed(2)} €</span>
        </div>
      </div>

      <div className="gestion-ventas-grid-container">
        {cargando ? (
          <div className="gestion-ventas-empty">Cargando...</div>
        ) : ventas.length === 0 ? (
          <div className="gestion-ventas-empty">No hay ventas</div>
        ) : (
          <div className={ventaSeleccionada ? 'gestion-ventas-grids con-lineas' : 'gestion-ventas-grids'}>
            <div className="gestion-ventas-listado-principal">
              <TablaVirtualizada filas={ventas} columnas={columnasVentas} claveFila={(venta) => venta.id} storageKey="listado-gestion-ventas" onAbrir={(venta) => setVentaExpandida(actual => actual === venta.id ? null : venta.id)} onTodas={() => { void cargar(); }} />
            </div>
            {ventaSeleccionada && <div className="gestion-ventas-listado-lineas"><TablaVirtualizada filas={ventaSeleccionada.lineas || []} columnas={columnasLineas} claveFila={(linea) => `${linea.articulo.codigo}-${linea.articulo.nombreModelo}`} storageKey={`lineas-venta-${ventaSeleccionada.id}`} /></div>}
          </div>
        )}
      </div>
    </div>
  );
};
