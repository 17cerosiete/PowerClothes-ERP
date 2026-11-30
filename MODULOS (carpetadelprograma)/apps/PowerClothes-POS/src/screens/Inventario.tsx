import React, { useState, useEffect } from 'react';
import './Inventario.css';
import { toast } from '../components/ToastNotification';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';
import { useCambiosSinGuardar } from '../hooks/useCambiosSinGuardar';
import { articulos, type ArticuloTalla } from '../api/endpoints';

interface Movimiento {
  id: string;
  tipo: string;
  cantidad: number;
  motivo: string;
  fecha: string;
  articulo: string;
}

type VistaInventario = 'completo' | 'entradas' | 'salidas' | 'ajustes';

export const InventarioScreen: React.FC<{ vistaInicial?: VistaInventario }> = ({ vistaInicial = 'completo' }) => {
  const [vista] = useState<VistaInventario>(vistaInicial);
  const [datos, setDatos] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modalMovimiento, setModalMovimiento] = useState(false);

  useEffect(() => { cargar(); }, [vista]);

  const cargar = async () => {
    setCargando(true);
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };
      
      if (vista === 'completo') {
        const res = await fetch('/stock/resumen', { headers });
        setDatos(await res.json());
      } else {
        const tipo = vista === 'entradas' ? 'ENTRADA' : vista === 'salidas' ? 'SALIDA' : 'AJUSTE';
        const res = await fetch('/articulos', { headers });
        const arts = await res.json();
        const movimientos: Movimiento[] = [];
        for (const a of arts.slice(0, 50)) {
          const movRes = await fetch(`/stock/movimientos/${a.id}`, { headers });
          const movs = await movRes.json();
          movs.filter((m: any) => m.tipo === tipo).forEach((m: any) => {
            movimientos.push({ ...m, articulo: a.codigo });
          });
        }
        setDatos(movimientos);
      }
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setCargando(false);
    }
  };

  const handleNuevoMovimiento = async (tipo: string, articuloId: string, articuloTallaId: string | null, cantidad: number, motivo: string) => {
    try {
      const token = localStorage.getItem('token');
      await fetch('/stock/movimientos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ articuloId, articuloTallaId, tipo, cantidad, motivo }),
      });
      toast.success('Movimiento registrado');
      setModalMovimiento(false);
      cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const columnas: ColumnaListado<any>[] = vista === 'completo'
    ? [
      { clave: 'codigo', titulo: 'Código', valor: (fila) => fila.codigo || '', ancho: 120 },
      { clave: 'nombre', titulo: 'Nombre', valor: (fila) => fila.nombreModelo || '', ancho: 240 },
      { clave: 'stock', titulo: 'Stock', valor: (fila) => Number(fila.stockActual || 0), ancho: 100 },
      { clave: 'estado', titulo: 'Estado', valor: (fila) => fila.activo ? 'Activo' : 'Inactivo', ancho: 120 },
    ]
    : [
      { clave: 'fecha', titulo: 'Fecha', valor: (fila) => fila.fecha || '', render: (fila) => new Date(fila.fecha).toLocaleDateString('es-ES'), ancho: 130 },
      { clave: 'articulo', titulo: 'Artículo', valor: (fila) => fila.articulo || '', ancho: 140 },
      { clave: 'tipo', titulo: 'Tipo', valor: (fila) => fila.tipo || '', ancho: 120 },
      { clave: 'cantidad', titulo: 'Cantidad', valor: (fila) => Number(fila.cantidad || 0), ancho: 120 },
      { clave: 'motivo', titulo: 'Motivo', valor: (fila) => fila.motivo || '', ancho: 240 },
    ];

  return (
    <div className="inventario-container">
      <div className="inventario-toolbar">
        <button className="btn btn-primary" onClick={() => setModalMovimiento(true)}>Nuevo Movimiento <span className="kbd">F2</span></button>
        <button className="btn" onClick={cargar}>Actualizar <span className="kbd">F5</span></button>
      </div>

      <div className="inventario-grid-container">
        {cargando ? (
          <div className="inventario-empty">Cargando...</div>
        ) : datos.length === 0 ? (
          <div className="inventario-empty">No hay datos</div>
        ) : (
          <TablaVirtualizada
            filas={datos}
            columnas={columnas}
            claveFila={(fila) => String(fila.id ?? fila.codigo)}
            storageKey={`listado-inventario-${vista}`}
            onAnadir={() => setModalMovimiento(true)}
            onTodas={() => { void cargar(); }}
          />
        )}
      </div>

      {modalMovimiento && (
        <MovimientoModal onCerrar={() => setModalMovimiento(false)} onGuardar={handleNuevoMovimiento} />
      )}
    </div>
  );
};

const MovimientoModal: React.FC<{ onCerrar: () => void; onGuardar: (tipo: string, articuloId: string, articuloTallaId: string | null, cantidad: number, motivo: string) => void }> = ({ onCerrar, onGuardar }) => {
  const [tipo, setTipo] = useState('ENTRADA');
  const [busqueda, setBusqueda] = useState('');
  const [articuloId, setArticuloId] = useState('');
  const [tallas, setTallas] = useState<ArticuloTalla[]>([]);
  const [articuloTallaId, setArticuloTallaId] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [motivo, setMotivo] = useState('');
  const { solicitar, dialogo } = useCambiosSinGuardar({ tipo, busqueda, articuloId, articuloTallaId, cantidad, motivo }, onCerrar, true);

  const buscar = async (q: string) => {
    setBusqueda(q);
    if (!q) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/articulos/buscar?q=${encodeURIComponent(q)}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data) {
        setArticuloId(data.id);
        setBusqueda(data.nombreModelo);
        const opciones = await articulos.listarTallas(data.id);
        setTallas(opciones);
        setArticuloTallaId(opciones[0]?.id || '');
      }
    } catch {}
  };

  return (
    <>
    <div className="modal-overlay" onClick={() => solicitar(onCerrar)}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '450px' }}>
        <h2 className="modal-title">Nuevo Movimiento</h2>
        <div className="modal-form">
          <div className="form-row">
            <div className="form-group">
              <label>Tipo</label>
              <select className="input" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                <option value="ENTRADA">Entrada</option>
                <option value="SALIDA">Salida</option>
                <option value="AJUSTE">Ajuste</option>
              </select>
            </div>
            <div className="form-group">
              <label>Cantidad</label>
              <input className="input" type="number" value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group wide">
              <label>Artículo</label>
              <input className="input" placeholder="Buscar..." value={busqueda} onChange={(e) => buscar(e.target.value)} />
            </div>
          </div>
          {tallas.length > 0 && (
            <div className="form-row">
              <div className="form-group wide">
                <label>Talla</label>
                <select className="input" value={articuloTallaId} onChange={(e) => setArticuloTallaId(e.target.value)}>
                  {tallas.map((talla) => (
                    <option key={talla.id} value={talla.id}>{talla.tallaValor?.valor || talla.codigo} · {talla.stockActual} uds.</option>
                  ))}
                </select>
              </div>
            </div>
          )}
          <div className="form-row">
            <div className="form-group wide">
              <label>Motivo</label>
              <input className="input" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </div>
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={() => solicitar(onCerrar)}>Cancelar</button>
          <button className="btn btn-primary" onClick={() => onGuardar(tipo, articuloId, articuloTallaId || null, cantidad, motivo)}>Guardar</button>
        </div>
      </div>
    </div>
    {dialogo}
    </>
  );
};
