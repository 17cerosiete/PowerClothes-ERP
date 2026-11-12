import React, { useEffect, useState } from 'react';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { BtnIcon } from '../components/common/BtnIcon';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';
import { toast } from '../components/ToastNotification';

type Linea = { articuloId: string; articulo: string; modelo: string; color: string; fotoUrl?: string; codigoBarras?: string; stockActual: number; tallas: Record<string, number>; ultimaVenta: string; tienda: string; dependiente: string };
export const ArticulosVendidosRecientes: React.FC = () => {
  const [horas, setHoras] = useState(48); const [lineas, setLineas] = useState<Linea[]>([]); const [repuestos, setRepuestos] = useState<string[]>([]);
  const cargar = async () => { try { const r = await fetch(`/ventas/recientes/reposicion?horas=${horas}`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }); if (!r.ok) throw new Error('No se pudo cargar la reposición'); setLineas(await r.json()); } catch (e:any) { toast.error(e.message); } };
  useEffect(() => { cargar(); }, [horas]);
  const exportar = () => { const filas = lineas.filter(l => !repuestos.includes(l.articuloId)).map(l => `${l.articulo};${Object.entries(l.tallas).map(([t,c]) => `${t}: ${c}`).join(', ')};${l.stockActual}`).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`Artículo;Tallas vendidas;Stock actual\n${filas}`], { type: 'text/csv' })); a.download = 'reposicion.csv'; a.click(); };
  const columnas: ColumnaListado<Linea>[] = [
    { clave: 'articulo', titulo: 'Artículo', valor: (linea) => linea.articulo, ancho: 140 },
    { clave: 'modelo', titulo: 'Modelo', valor: (linea) => linea.modelo, ancho: 200 },
    { clave: 'color', titulo: 'Color', valor: (linea) => linea.color, ancho: 120 },
    { clave: 'tallas', titulo: 'Tallas vendidas', valor: (linea) => Object.entries(linea.tallas).map(([talla, cantidad]) => `${talla}: ${cantidad}`).join(', '), ancho: 220 },
    { clave: 'fecha', titulo: 'Última venta', valor: (linea) => linea.ultimaVenta, render: (linea) => new Date(linea.ultimaVenta).toLocaleString('es-ES'), ancho: 180 },
    { clave: 'tienda', titulo: 'Tienda', valor: (linea) => linea.tienda, ancho: 110 },
    { clave: 'dependiente', titulo: 'Dependiente', valor: (linea) => linea.dependiente, ancho: 150 },
    { clave: 'stock', titulo: 'Stock', valor: (linea) => linea.stockActual, ancho: 90 },
    {
      clave: 'reposicion', titulo: 'Reposición', valor: (linea) => repuestos.includes(linea.articuloId) ? 1 : 0, ancho: 160,
      render: (linea) => <button className="btn" onClick={() => setRepuestos(actual => actual.includes(linea.articuloId) ? actual.filter(id => id !== linea.articuloId) : [...actual, linea.articuloId])}>{repuestos.includes(linea.articuloId) ? 'Repuesto' : 'Marcar repuesto'}</button>,
    },
  ];
  return <div className="articulos-container"><PanelTitulo titulo="Artículos vendidos recientes" tienda="01" caja="01" version="0.1.0" />
    <div className="articulos-toolbar"><label>Últimas <input className="input" type="number" min="1" max="720" value={horas} onChange={e => setHoras(Number(e.target.value))} /> horas</label><BtnIcon icon="🖨️" label="Exportar reposición" variant="primary" onClick={exportar} /></div>
    <p className="web-info">Ventas válidas agrupadas por modelo y color; las anuladas y devoluciones quedan excluidas.</p>
    <div className="articulos-grid-container">
      <TablaVirtualizada filas={lineas} columnas={columnas} claveFila={linea => linea.articuloId} storageKey="listado-articulos-recientes" onTodas={() => { void cargar(); }} />
    </div>
  </div>;
};
