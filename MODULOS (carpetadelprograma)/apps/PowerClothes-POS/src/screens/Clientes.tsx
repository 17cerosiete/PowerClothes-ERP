import React, { useState, useEffect, useRef } from 'react';
import { formatearImporteEuro } from '@powerclothes/domain';
import './Clientes.css';
import { toast } from '../components/ToastNotification';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { SectionCard } from '../components/common/SectionCard';
import { MensajeVacio } from '../components/common/MensajeVacio';
import { BadgeEstado } from '../components/common/BadgeEstado';
import { BtnIcon } from '../components/common/BtnIcon';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';
import { useCambiosSinGuardar } from '../hooks/useCambiosSinGuardar';

interface Cliente {
  id: string;
  nombre: string;
  dni: string | null;
  direccion: string | null;
  telefono: string | null;
  email: string | null;
  descuentoPct: string;
  saldoVales: string;
  observaciones: string | null;
  activo: boolean;
}

interface Reserva {
  id: string;
  descripcion: string;
  cantidad: number;
  estado: string;
  fechaReserva: string;
  articulo?: { codigo: string; nombreModelo: string };
}

interface Pago {
  id: string;
  importe: string;
  metodoPago: string;
  concepto: string;
  fecha: string;
}

export const ClientesScreen: React.FC = () => {
  const [lista, setLista] = useState<Cliente[]>([]);
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState<Cliente | null>(null);
  const [clienteDetalle, setClienteDetalle] = useState<Cliente | null>(null);
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const busquedaRef = useRef<HTMLInputElement>(null);

  useEffect(() => { cargar(); }, []);

  const cargar = async (todas = mostrarTodos) => {
    setCargando(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(todas ? '/clientes' : '/clientes?activo=true', { headers: { Authorization: `Bearer ${token}` } });
      setLista(await res.json());
    } catch (e: any) { toast.error('Error: ' + e.message); }
    finally { setCargando(false); }
  };

  const filtrados = lista.filter(c => {
    if (!busqueda) return true;
    const q = busqueda.toLowerCase();
    return c.nombre.toLowerCase().includes(q) || (c.dni || '').toLowerCase().includes(q) || (c.telefono || '').includes(q);
  });

  const columnas: ColumnaListado<Cliente>[] = [
    { clave: 'nombre', titulo: 'Nombre', valor: (cliente) => cliente.nombre, ancho: 220 },
    { clave: 'dni', titulo: 'DNI', valor: (cliente) => cliente.dni || '', ancho: 130 },
    { clave: 'telefono', titulo: 'Teléfono', valor: (cliente) => cliente.telefono || '', ancho: 140 },
    { clave: 'email', titulo: 'Email', valor: (cliente) => cliente.email || '', ancho: 220 },
    { clave: 'descuento', titulo: 'Desc.', valor: (cliente) => Number(cliente.descuentoPct), render: (cliente) => Number(cliente.descuentoPct) > 0 ? `${Number(cliente.descuentoPct)}%` : '-', ancho: 90 },
    { clave: 'saldoVales', titulo: 'Saldo vales', valor: (cliente) => Number(cliente.saldoVales), render: (cliente) => formatearImporteEuro(Number(cliente.saldoVales)), ancho: 120 },
  ];
  const columnasReservas: ColumnaListado<Reserva>[] = [
    { clave: 'descripcion', titulo: 'Descripción', valor: (reserva) => reserva.descripcion, ancho: 260 },
    { clave: 'cantidad', titulo: 'Cant.', valor: (reserva) => reserva.cantidad, ancho: 90 },
    { clave: 'estado', titulo: 'Estado', valor: (reserva) => reserva.estado, ancho: 120 },
    { clave: 'fecha', titulo: 'Fecha', valor: (reserva) => reserva.fechaReserva, render: (reserva) => new Date(reserva.fechaReserva).toLocaleDateString('es-ES'), ancho: 130 },
  ];
  const columnasPagos: ColumnaListado<Pago>[] = [
    { clave: 'concepto', titulo: 'Concepto', valor: (pago) => pago.concepto, ancho: 240 },
    { clave: 'importe', titulo: 'Importe', valor: (pago) => Number(pago.importe), render: (pago) => `${Number(pago.importe).toFixed(2)} €`, ancho: 120 },
    { clave: 'metodo', titulo: 'Método', valor: (pago) => pago.metodoPago, ancho: 140 },
    { clave: 'fecha', titulo: 'Fecha', valor: (pago) => pago.fecha, render: (pago) => new Date(pago.fecha).toLocaleDateString('es-ES'), ancho: 130 },
  ];

  const verDetalle = async (cliente: Cliente) => {
    setClienteDetalle(cliente);
    try {
      const token = localStorage.getItem('token');
      const h = { Authorization: `Bearer ${token}` };
      const [resReservas, resPagos] = await Promise.all([
        fetch(`/reservas?clienteId=${cliente.id}`, { headers: h }),
        fetch(`/pagos?clienteId=${cliente.id}`, { headers: h }),
      ]);
      setReservas(await resReservas.json());
      setPagos(await resPagos.json());
    } catch (e: any) { toast.error('Error cargando detalle'); }
  };

  const handleEliminar = async (c: Cliente) => {
    if (!window.confirm(`¿Desactivar cliente ${c.nombre}?`)) return;
    try {
      const token = localStorage.getItem('token');
      await fetch(`/clientes/${c.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      toast.success('Cliente desactivado');
      cargar();
    } catch (e: any) { toast.error('Error: ' + e.message); }
  };

  return (
    <div className="clientes-container">
      <PanelTitulo
        titulo="Clientes"
        tienda="01"
        caja="01"
        version="0.1.0"
      />

      <div className="clientes-toolbar">
        <input
          ref={busquedaRef}
          type="text"
          className="input clientes-busqueda"
          placeholder="Buscar por nombre, DNI, teléfono..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <BtnIcon
          icon="👤"
          label="Nuevo Cliente"
          shortcut="Insert"
          variant="primary"
          onClick={() => { setEditando(null); setModalAbierto(true); }}
        />
        <BtnIcon
          icon="🔄"
          label="Actualizar"
          shortcut="F5"
          variant="ghost"
          onClick={cargar}
        />
      </div>

      <div className="clientes-grid-container">
        {cargando ? (
          <div className="clientes-empty">Cargando clientes...</div>
        ) : filtrados.length === 0 ? (
          <MensajeVacio title={busqueda ? 'Sin resultados' : 'No hay clientes'} subtitle="No se encontraron clientes con esos criterios" />
        ) : (
          <TablaVirtualizada
            filas={filtrados}
            columnas={columnas}
            claveFila={(cliente) => cliente.id}
            storageKey="listado-clientes"
            onAbrir={verDetalle}
            onAnadir={() => { setEditando(null); setModalAbierto(true); }}
            onBorrar={handleEliminar}
            onBuscar={() => busquedaRef.current?.focus()}
            onTodas={() => {
              const todas = !mostrarTodos;
              setMostrarTodos(todas);
              void cargar(todas);
            }}
          />
        )}
      </div>

      {modalAbierto && (
        <div className="modal-overlay" onClick={() => setModalAbierto(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <h2 className="modal-title">{editando ? 'Editar Cliente' : 'Nuevo Cliente'}</h2>
            <ClienteModal
              cliente={editando}
              onCerrar={() => setModalAbierto(false)}
              onGuardado={() => { setModalAbierto(false); setEditando(null); cargar(); }}
            />
          </div>
        </div>
      )}

      {clienteDetalle && (
        <div className="modal-overlay" onClick={() => setClienteDetalle(null)}>
          <div className="modal-card cliente-detalle-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-title">{clienteDetalle.nombre}</h2>
            <div className="cliente-detalle-info">
              <p><strong>DNI:</strong> {clienteDetalle.dni || '-'}</p>
              <p><strong>Teléfono:</strong> {clienteDetalle.telefono || '-'}</p>
              <p><strong>Email:</strong> {clienteDetalle.email || '-'}</p>
              <p><strong>Dirección:</strong> {clienteDetalle.direccion || '-'}</p>
              <p><strong>Descuento:</strong> {Number(clienteDetalle.descuentoPct)}%</p>
              <p><strong>Saldo vales:</strong> {formatearImporteEuro(Number(clienteDetalle.saldoVales))}</p>
              <p><strong>Estado:</strong> {clienteDetalle.activo ? <BadgeEstado estado="Activo" color="activa" /> : <BadgeEstado estado="Inactivo" color="inactiva" />}</p>
            </div>

            <h3>Reservas</h3>
            <div className="cliente-reservas" style={{ height: 160 }}>
              <TablaVirtualizada filas={reservas} columnas={columnasReservas} claveFila={(reserva) => reserva.id} storageKey={`reservas-cliente-${clienteDetalle.id}`} focusOnMount={false} />
            </div>

            <h3>Pagos Realizados</h3>
            <div className="cliente-pagos" style={{ height: 160 }}>
              <TablaVirtualizada filas={pagos} columnas={columnasPagos} claveFila={(pago) => pago.id} storageKey={`pagos-cliente-${clienteDetalle.id}`} focusOnMount={false} />
            </div>

            <div className="modal-actions">
              <button className="btn" onClick={() => setClienteDetalle(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const ClienteModal: React.FC<{ cliente: Cliente | null; onCerrar: () => void; onGuardado: () => void }> = ({ cliente, onCerrar, onGuardado }) => {
  const [form, setForm] = useState({
    id: cliente?.id || '',
    nombre: cliente?.nombre || '',
    dni: cliente?.dni || '',
    direccion: cliente?.direccion || '',
    telefono: cliente?.telefono || '',
    email: cliente?.email || '',
    descuentoPct: cliente?.descuentoPct || '0',
    saldoVales: cliente?.saldoVales || '0',
    observaciones: cliente?.observaciones || '',
    activo: cliente?.activo ?? true,
  });

  const set = (campo: string, valor: string) => setForm(p => ({ ...p, [campo]: valor }));
  const { solicitar, dialogo } = useCambiosSinGuardar(form, onCerrar, true);

  const guardar = async () => {
    if (!form.nombre) { toast.error('Nombre obligatorio'); return; }
    try {
      const token = localStorage.getItem('token');
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
      if (form.id) {
        await fetch(`/clientes/${form.id}`, { method: 'PUT', headers, body: JSON.stringify(form) });
        toast.success('Cliente actualizado');
      } else {
        await fetch(`/clientes`, { method: 'POST', headers, body: JSON.stringify(form) });
        toast.success('Cliente creado');
      }
      onGuardado();
    } catch (e: any) { toast.error('Error: ' + e.message); }
  };

  return (
    <>
    <div className="modal-overlay" onClick={() => solicitar(onCerrar)}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px' }}>
        <h2 className="modal-title">{cliente ? 'Editar Cliente' : 'Nuevo Cliente'}</h2>
        <div className="modal-form">
          <div className="form-row"><div className="form-group wide"><label>Nombre *</label><input className="input" value={form.nombre} onChange={(e) => set('nombre', e.target.value)} /></div></div>
          <div className="form-row">
            <div className="form-group"><label>DNI</label><input className="input" value={form.dni} onChange={(e) => set('dni', e.target.value)} /></div>
            <div className="form-group"><label>Teléfono</label><input className="input" value={form.telefono} onChange={(e) => set('telefono', e.target.value)} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>Email</label><input className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></div>
            <div className="form-group"><label>Descuento %</label><input className="input" type="number" value={form.descuentoPct} onChange={(e) => set('descuentoPct', e.target.value)} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>Saldo vales (€)</label><input className="input" type="number" step="0.01" value={form.saldoVales} onChange={(e) => set('saldoVales', e.target.value)} /></div>
          </div>
          <div className="form-row"><div className="form-group wide"><label>Dirección</label><input className="input" value={form.direccion} onChange={(e) => set('direccion', e.target.value)} /></div></div>
          <div className="form-row"><div className="form-group wide"><label>Observaciones</label><input className="input" value={form.observaciones} onChange={(e) => set('observaciones', e.target.value)} /></div></div>
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={() => solicitar(onCerrar)}>Cancelar</button>
          <button className="btn btn-primary" onClick={guardar}>Guardar</button>
        </div>
      </div>
    </div>
    {dialogo}
    </>
  );
};
