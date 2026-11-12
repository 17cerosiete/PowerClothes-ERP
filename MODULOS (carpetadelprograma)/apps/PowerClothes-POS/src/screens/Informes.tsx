import React, { useState, useEffect } from 'react';
import './Informes.css';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { SectionCard } from '../components/common/SectionCard';
import { BtnIcon } from '../components/common/BtnIcon';
import { MensajeVacio } from '../components/common/MensajeVacio';
import { BadgeEstado } from '../components/common/BadgeEstado';
import { toast } from '../components/ToastNotification';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';

interface Estadisticas {
  totalArticulos: number;
  articulosActivos: number;
  totalStock: number;
  stockBajo: number;
  stockCero: number;
  valoracion: number;
  ventasHoy: number;
  ventasMes: number;
  comprasPendientes: number;
  ventasPendientes: number;
  totalVentasMes: number;
  totalComprasMes: number;
}

interface FilaInformeVenta {
  id: string;
  fecha: string;
  ticket: string;
  cliente: string;
  total: number;
  estado: string;
}

interface FilaInformeCompra {
  id: string;
  fecha: string;
  referencia: string;
  proveedor: string;
  total: number;
  estado: string;
}

interface FilaInformeStock {
  id: string;
  seccion: string;
  articulos: number;
  unidades: number;
  valor: number;
}

type VistaInforme = 'resumen' | 'ventas' | 'compras' | 'stock' | 'bigdata';

export const InformesScreen: React.FC<{ vistaInicial?: VistaInforme }> = ({ vistaInicial = 'resumen' }) => {
  const [stats, setStats] = useState<Estadisticas | null>(null);
  const [cargando, setCargando] = useState(true);
  const [vista] = useState<VistaInforme>(vistaInicial);
  const ventasInforme: FilaInformeVenta[] = [
    { id: 'TIC-GENERAL-00000001', fecha: '01/08/2026', ticket: 'TIC-GENERAL-00000001', cliente: 'Cliente de contado', total: 72.6, estado: 'validada' },
    { id: 'TIC-GENERAL-00000002', fecha: '01/08/2026', ticket: 'TIC-GENERAL-00000002', cliente: 'Cliente de contado', total: 32.67, estado: 'validada' },
  ];
  const comprasInforme: FilaInformeCompra[] = [
    { id: 'CMP-001', fecha: '01/08/2026', referencia: 'CMP-001', proveedor: 'Proveedor Ejemplo', total: 500, estado: 'validada' },
  ];
  const stockInforme: FilaInformeStock[] = [
    { id: 'CAZ', seccion: 'CAZ - Cazadora', articulos: 5, unidades: 45, valor: 1350 },
    { id: 'CAM', seccion: 'CAM - Camisa', articulos: 8, unidades: 120, valor: 2400 },
    { id: 'PNT', seccion: 'PNT - Pantalón', articulos: 6, unidades: 80, valor: 1600 },
  ];
  const columnasVentas: ColumnaListado<FilaInformeVenta>[] = [
    { clave: 'fecha', titulo: 'Fecha', valor: (fila) => fila.fecha, ancho: 130 },
    { clave: 'ticket', titulo: 'Ticket', valor: (fila) => fila.ticket, ancho: 220 },
    { clave: 'cliente', titulo: 'Cliente', valor: (fila) => fila.cliente, ancho: 220 },
    { clave: 'total', titulo: 'Total', valor: (fila) => fila.total, render: (fila) => `${fila.total.toFixed(2)} €`, ancho: 120 },
    { clave: 'estado', titulo: 'Estado', valor: (fila) => fila.estado, render: (fila) => <BadgeEstado estado={fila.estado} color="validada" />, ancho: 120 },
  ];
  const columnasCompras: ColumnaListado<FilaInformeCompra>[] = [
    { clave: 'fecha', titulo: 'Fecha', valor: (fila) => fila.fecha, ancho: 130 },
    { clave: 'referencia', titulo: 'Referencia', valor: (fila) => fila.referencia, ancho: 160 },
    { clave: 'proveedor', titulo: 'Proveedor', valor: (fila) => fila.proveedor, ancho: 220 },
    { clave: 'total', titulo: 'Total', valor: (fila) => fila.total, render: (fila) => `${fila.total.toFixed(2)} €`, ancho: 120 },
    { clave: 'estado', titulo: 'Estado', valor: (fila) => fila.estado, render: (fila) => <BadgeEstado estado={fila.estado} color="validada" />, ancho: 120 },
  ];
  const columnasStock: ColumnaListado<FilaInformeStock>[] = [
    { clave: 'seccion', titulo: 'Sección', valor: (fila) => fila.seccion, ancho: 220 },
    { clave: 'articulos', titulo: 'Artículos', valor: (fila) => fila.articulos, ancho: 120 },
    { clave: 'unidades', titulo: 'Unidades', valor: (fila) => fila.unidades, ancho: 120 },
    { clave: 'valor', titulo: 'Valor', valor: (fila) => fila.valor, render: (fila) => `${fila.valor.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €`, ancho: 140 },
  ];

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const token = localStorage.getItem('token');
      const h = { Authorization: `Bearer ${token}` };

      const [resumenStock, ventasRes, comprasRes] = await Promise.all([
        fetch('/stock/resumen', { headers: h }),
        fetch('/ventas', { headers: h }),
        fetch('/compras', { headers: h }),
      ]);

      const stockData = await resumenStock.json();
      const ventasData = await ventasRes.json();
      const comprasData = await comprasRes.json();

      const hoy = new Date().toDateString();
      const mesActual = new Date().toISOString().slice(0, 7); // YYYY-MM

      const ventasHoy = ventasData.filter((v: any) => new Date(v.createdAt).toDateString() === hoy && v.estado === 'validada').length;
      const ventasMes = ventasData.filter((v: any) => v.createdAt.startsWith(mesActual) && v.estado === 'validada').length;
      const comprasMes = comprasData.filter((c: any) => c.createdAt.startsWith(mesActual)).length;

      const stockBajo = stockData.filter((a: any) => a.stockActual > 0 && a.stockActual < 5).length;
      const stockCero = stockData.filter((a: any) => a.stockActual <= 0).length;
      const totalStock = stockData.reduce((sum: number, a: any) => sum + (a.stockActual || 0), 0);
      const valoracion = stockData.reduce((sum: number, a: any) => sum + (a.stockActual || 0) * (a.precioCoste || 0), 0);
      const totalVentasMes = ventasData.filter((v: any) => v.createdAt.startsWith(mesActual) && v.estado === 'validada')
        .reduce((sum: number, v: any) => sum + Number(v.total), 0);
      const totalComprasMes = comprasData.filter((c: any) => c.createdAt.startsWith(mesActual))
        .reduce((sum: number, c: any) => sum + Number(c.total), 0);

      setStats({
        totalArticulos: stockData.length,
        articulosActivos: stockData.filter((a: any) => a.activo).length,
        totalStock,
        stockBajo,
        stockCero,
        valoracion,
        ventasHoy,
        ventasMes,
        comprasPendientes: comprasData.filter((c: any) => c.estado === 'pendiente').length,
        ventasPendientes: ventasData.filter((v: any) => v.estado === 'pendiente').length,
        totalVentasMes,
        totalComprasMes,
      });
    } catch (e: any) {
      toast.error('Error cargando estadísticas');
    } finally {
      setCargando(false);
    }
  };

  if (cargando) return <div className="informes-container"><div className="informes-empty">Cargando informes...</div></div>;
  if (!stats) return <div className="informes-container"><div className="informes-empty">Sin datos</div></div>;

  return (
    <div className="informes-container">
      <PanelTitulo
        titulo="Informes - Panel de Control"
        tienda="01"
        caja="01"
        version="0.1.0"
      />

      <div className="informes-toolbar">
        <button className={`btn ${vista === 'resumen' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => window.location.reload()}>Resumen</button>
        <button className={`btn ${vista === 'ventas' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => {}}>Ventas</button>
        <button className={`btn ${vista === 'compras' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => {}}>Compras</button>
        <button className={`btn ${vista === 'stock' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => {}}>Stock</button>
        <button className="btn btn-primary">📊 BIG DATA</button>
        <BtnIcon icon="🔄" label="Actualizar" shortcut="F5" variant="ghost" onClick={cargar} />
      </div>

      {vista === 'resumen' && (
        <div className="informes-grid">
          <SectionCard title="Artículos Activos" accent={true}>
            <div className="info-content">
              <span className="info-icon">📦</span>
              <div>
                <span className="info-label">Total</span>
                <span className="info-valor">{stats.totalArticulos}</span>
              </div>
              <span className="info-valor-activos">{stats.articulosActivos} activos</span>
            </div>
          </SectionCard>
          <SectionCard title="Stock Total">
            <div className="info-content">
              <span className="info-icon">📊</span>
              <div>
                <span className="info-label">Unidades</span>
                <span className="info-valor">{stats.totalStock}</span>
              </div>
            </div>
          </SectionCard>
          <SectionCard title="Stock Bajo">
            <div className="info-content">
              <span className="info-icon">⚠️</span>
              <div>
                <span className="info-label">Artículos</span>
                <span className="info-valor">{stats.stockBajo}</span>
              </div>
            </div>
          </SectionCard>
          <SectionCard title="Sin Stock">
            <div className="info-content">
              <span className="info-icon">🚫</span>
              <div>
                <span className="info-label">Artículos</span>
                <span className="info-valor">{stats.stockCero}</span>
              </div>
            </div>
          </SectionCard>
          <SectionCard title="Valoración Stock">
            <div className="info-content">
              <span className="info-icon">💰</span>
              <div>
                <span className="info-label">Valor total</span>
                <span className="info-valor">{stats.valoracion.toFixed(2)} €</span>
              </div>
            </div>
          </SectionCard>
          <SectionCard title="Ventas Hoy">
            <div className="info-content">
              <span className="info-icon">🛒</span>
              <div>
                <span className="info-label">Nº ventas</span>
                <span className="info-valor">{stats.ventasHoy}</span>
              </div>
            </div>
          </SectionCard>
          <SectionCard title="Ventas Mes">
            <div className="info-content">
              <span className="info-icon">📈</span>
              <div>
                <span className="info-label">Total facturado</span>
                <span className="info-valor">{stats.totalVentasMes.toFixed(2)} €</span>
              </div>
            </div>
          </SectionCard>
          <SectionCard title="Compras Mes">
            <div className="info-content">
              <span className="info-icon">📥</span>
              <div>
                <span className="info-label">Total comprado</span>
                <span className="info-valor">{stats.totalComprasMes.toFixed(2)} €</span>
              </div>
            </div>
          </SectionCard>
        </div>
      )}

      {vista === 'ventas' && (
        <div className="informes-tabla">
          <SectionCard title="Ventas del Mes">
            <div style={{ height: 240 }}><TablaVirtualizada filas={ventasInforme} columnas={columnasVentas} claveFila={(fila) => fila.id} storageKey="informe-ventas" /></div>
          </SectionCard>
        </div>
      )}

      {vista === 'compras' && (
        <div className="informes-tabla">
          <SectionCard title="Compras del Mes">
            <div style={{ height: 240 }}><TablaVirtualizada filas={comprasInforme} columnas={columnasCompras} claveFila={(fila) => fila.id} storageKey="informe-compras" /></div>
          </SectionCard>
        </div>
      )}

      {vista === 'stock' && (
        <div className="informes-tabla">
          <SectionCard title="Stock por Sección">
            <div style={{ height: 240 }}><TablaVirtualizada filas={stockInforme} columnas={columnasStock} claveFila={(fila) => fila.id} storageKey="informe-stock" /></div>
          </SectionCard>
        </div>
      )}

      <div className="informes-grid" style={{ marginTop: '20px' }}>
        <SectionCard title="📊 BIG DATA - Panel Inteligente" accent={true}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', padding: '10px' }}>
            <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '16px', borderRadius: '8px', color: 'white' }}>
              <div style={{ fontSize: '12px', opacity: 0.9 }}>VENTAS HOY</div>
              <div style={{ fontSize: '32px', fontWeight: 'bold', margin: '8px 0' }}>{stats.ventasHoy}</div>
              <div style={{ fontSize: '11px', opacity: 0.8 }}>Tickets validados</div>
            </div>
            <div style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)', padding: '16px', borderRadius: '8px', color: 'white' }}>
              <div style={{ fontSize: '12px', opacity: 0.9 }}>VENTAS MES</div>
              <div style={{ fontSize: '32px', fontWeight: 'bold', margin: '8px 0' }}>{stats.totalVentasMes.toFixed(2)}€</div>
              <div style={{ fontSize: '11px', opacity: 0.8 }}>{stats.ventasMes} ventas</div>
            </div>
            <div style={{ background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)', padding: '16px', borderRadius: '8px', color: 'white' }}>
              <div style={{ fontSize: '12px', opacity: 0.9 }}>COMPRAS MES</div>
              <div style={{ fontSize: '32px', fontWeight: 'bold', margin: '8px 0' }}>{stats.totalComprasMes.toFixed(2)}€</div>
              <div style={{ fontSize: '11px', opacity: 0.8 }}>Margen aprox: {(stats.totalVentasMes - stats.totalComprasMes).toFixed(2)}€</div>
            </div>
            <div style={{ background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)', padding: '16px', borderRadius: '8px', color: 'white' }}>
              <div style={{ fontSize: '12px', opacity: 0.9 }}>VALORACIÓN STOCK</div>
              <div style={{ fontSize: '32px', fontWeight: 'bold', margin: '8px 0' }}>{stats.valoracion.toFixed(2)}€</div>
              <div style={{ fontSize: '11px', opacity: 0.8 }}>{stats.totalStock} unidades</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '16px', padding: '10px', marginTop: '16px' }}>
            <div style={{ background: '#f9f9f9', padding: '16px', borderRadius: '8px', border: '1px solid #e0e0e0' }}>
              <h3 style={{ marginBottom: '12px', color: '#333' }}>🔥 TOP MARCAS / SECCIONES</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {stockInforme.slice(0, 4).map((s, i) => (
                  <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: i === 0 ? '#ffd700' : i === 1 ? '#c0c0c0' : i === 2 ? '#cd7f32' : '#666', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '12px', fontWeight: 'bold' }}>{i + 1}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: '600', color: '#333' }}>{s.seccion}</div>
                      <div style={{ fontSize: '11px', color: '#666' }}>{s.articulos} artículos • {s.unidades} uds</div>
                    </div>
                    <div style={{ fontWeight: 'bold', color: '#007bff' }}>{s.valor.toFixed(0)}€</div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ background: '#f9f9f9', padding: '16px', borderRadius: '8px', border: '1px solid #e0e0e0' }}>
              <h3 style={{ marginBottom: '12px', color: '#333' }}>💡 CONSEJOS INTELIGENTES</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {stats.stockBajo > 0 && (
                  <div style={{ padding: '10px', background: '#fff3cd', borderLeft: '4px solid #ffc107', borderRadius: '4px' }}>
                    <strong>⚠️ Reabastecer:</strong> {stats.stockBajo} artículos con stock bajo (&lt; 5 uds)
                  </div>
                )}
                {stats.stockCero > 0 && (
                  <div style={{ padding: '10px', background: '#f8d7da', borderLeft: '4px solid #dc3545', borderRadius: '4px' }}>
                    <strong>🚨 Urgente:</strong> {stats.stockCero} artículos sin stock
                  </div>
                )}
                {stats.totalVentasMes > stats.totalComprasMes * 2 && (
                  <div style={{ padding: '10px', background: '#d4edda', borderLeft: '4px solid #28a745', borderRadius: '4px' }}>
                    <strong>✅ Buen ritmo:</strong> Ventas duplican las compras este mes
                  </div>
                )}
                <div style={{ padding: '10px', background: '#d1ecf1', borderLeft: '4px solid #17a2b8', borderRadius: '4px' }}>
                  <strong>📊 Rotación:</strong> Valor stock {stats.valoracion.toFixed(0)}€ • Margen potencial positivo
                </div>
              </div>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
};
