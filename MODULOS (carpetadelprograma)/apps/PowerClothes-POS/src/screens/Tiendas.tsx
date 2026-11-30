import React, { useState, useEffect, useRef } from 'react';
import './Tiendas.css';
import { toast } from '../components/ToastNotification';
import { tiendas, Tienda } from '../api/endpoints';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { BtnIcon } from '../components/common/BtnIcon';
import { MensajeVacio } from '../components/common/MensajeVacio';
import { BadgeEstado } from '../components/common/BadgeEstado';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';
import { useCambiosSinGuardar } from '../hooks/useCambiosSinGuardar';

export const TiendasScreen: React.FC = () => {
  const [lista, setLista] = useState<Tienda[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState<Tienda | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const busquedaRef = useRef<HTMLInputElement>(null);

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      setLista(await tiendas.listar());
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setCargando(false);
    }
  };

  const filtrados = lista.filter(t =>
    !busqueda ||
    t.codigo.toLowerCase().includes(busqueda.toLowerCase()) ||
    t.nombre.toLowerCase().includes(busqueda.toLowerCase())
  );

  const columnas: ColumnaListado<Tienda>[] = [
    { clave: 'codigo', titulo: 'Código', valor: (tienda) => tienda.codigo, ancho: 110 },
    { clave: 'nombre', titulo: 'Nombre', valor: (tienda) => tienda.nombre, ancho: 200 },
    { clave: 'direccion', titulo: 'Dirección', valor: (tienda) => tienda.direccion || '', ancho: 240 },
    { clave: 'telefono', titulo: 'Teléfono', valor: (tienda) => tienda.telefono || '', ancho: 130 },
    { clave: 'email', titulo: 'Email', valor: (tienda) => tienda.email || '', ancho: 220 },
    { clave: 'cif', titulo: 'CIF', valor: (tienda) => tienda.cif || '', ancho: 130 },
    { clave: 'estado', titulo: 'Estado', valor: (tienda) => tienda.activa ? 1 : 0, render: (tienda) => <BadgeEstado estado={tienda.activa ? 'Activa' : 'Inactiva'} color={tienda.activa ? 'activa' : 'inactiva'} />, ancho: 120 },
  ];

  const handleCrear = async () => {
    if (!form.codigo || !form.nombre) { toast.error('Código y nombre son obligatorios'); return; }
    try {
      await tiendas.crear({
        codigo: form.codigo,
        nombre: form.nombre,
        direccion: form.direccion,
        telefono: form.telefono,
        email: form.email,
        cif: form.cif,
        pieTicket: form.pieTicket,
        activa: form.activa,
      });
      toast.success('Tienda creada');
      setModalAbierto(false);
      cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const handleActualizar = async () => {
    if (!editando?.id) return;
    try {
      await tiendas.actualizar(editando.id, {
        nombre: form.nombre,
        direccion: form.direccion,
        telefono: form.telefono,
        email: form.email,
        cif: form.cif,
        pieTicket: form.pieTicket,
        activa: form.activa,
      });
      toast.success('Tienda actualizada');
      setModalAbierto(false);
      setEditando(null);
      cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const [form, setForm] = useState({
    codigo: editando?.codigo || '',
    nombre: editando?.nombre || '',
    direccion: editando?.direccion || '',
    telefono: editando?.telefono || '',
    email: editando?.email || '',
    cif: editando?.cif || '',
    pieTicket: editando?.pieTicket || '',
    activa: editando?.activa ?? true,
  });

  const set = (campo: string, valor: string) => setForm(p => ({ ...p, [campo]: valor }));
  const cerrarModal = () => { setModalAbierto(false); setEditando(null); };
  const { solicitar, dialogo, reiniciar } = useCambiosSinGuardar(form, cerrarModal, modalAbierto);

  useEffect(() => {
    if (!modalAbierto) return;
    const inicial = {
      codigo: editando?.codigo || '',
      nombre: editando?.nombre || '',
      direccion: editando?.direccion || '',
      telefono: editando?.telefono || '',
      email: editando?.email || '',
      cif: editando?.cif || '',
      pieTicket: editando?.pieTicket || '',
      activa: editando?.activa ?? true,
    };
    setForm(inicial);
    reiniciar(inicial);
  }, [editando, modalAbierto, reiniciar]);

  return (
    <div className="tiendas-container">
      <PanelTitulo titulo="Tiendas" tienda="01" caja="01" version="0.1.0" />

      <div className="tiendas-toolbar">
        <input ref={busquedaRef} type="text" className="input" placeholder="Buscar por código o nombre..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <BtnIcon icon="➕" label="Nueva Tienda" variant="primary" onClick={() => { setEditando(null); setModalAbierto(true); }} />
        <BtnIcon icon="🔄" label="Actualizar" variant="ghost" onClick={cargar} />
      </div>

      <div className="tiendas-grid-container">
        {cargando ? (
          <div className="tiendas-empty">Cargando tiendas...</div>
        ) : filtrados.length === 0 ? (
          <MensajeVacio title={busqueda ? 'Sin resultados' : 'No hay tiendas'} />
        ) : (
          <TablaVirtualizada
            filas={filtrados}
            columnas={columnas}
            claveFila={(tienda) => tienda.id}
            storageKey="listado-tiendas"
            onAbrir={(tienda) => { setEditando(tienda); setModalAbierto(true); }}
            onAnadir={() => { setEditando(null); setModalAbierto(true); }}
            onBuscar={() => busquedaRef.current?.focus()}
            onTodas={() => { void cargar(); }}
          />
        )}
      </div>

      {modalAbierto && (
        <div className="modal-overlay" onClick={() => solicitar(cerrarModal)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <h2 className="modal-title">{editando ? 'Editar Tienda' : 'Nueva Tienda'}</h2>
            <div className="modal-form">
              <div className="form-row">
                <div className="form-group">
                  <label>Código *</label>
                  <input className="input" value={form.codigo} onChange={(e) => set('codigo', e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Nombre *</label>
                  <input className="input" value={form.nombre} onChange={(e) => set('nombre', e.target.value)} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>Dirección</label><input className="input" value={form.direccion} onChange={(e) => set('direccion', e.target.value)} /></div>
                <div className="form-group"><label>Teléfono</label><input className="input" value={form.telefono} onChange={(e) => set('telefono', e.target.value)} /></div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>Email</label><input className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></div>
                <div className="form-group"><label>CIF</label><input className="input" value={form.cif} onChange={(e) => set('cif', e.target.value)} /></div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>Pie Ticket</label><input className="input" value={form.pieTicket} onChange={(e) => set('pieTicket', e.target.value)} /></div>
                <div className="form-group"><label>Activa</label><select className="input" value={String(form.activa)} onChange={(e) => set('activa', String(e.target.value === 'true'))}>
                  <option value="true">Sí</option>
                  <option value="false">No</option>
                </select></div>
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn" onClick={() => solicitar(cerrarModal)}>Cancelar</button>
              <button className="btn btn-primary" onClick={editando ? handleActualizar : handleCrear}>Guardar</button>
            </div>
          </div>
        </div>
      )}
      {dialogo}
    </div>
  );
};
