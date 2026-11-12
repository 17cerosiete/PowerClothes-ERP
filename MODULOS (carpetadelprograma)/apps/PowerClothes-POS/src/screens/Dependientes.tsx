import React, { useState, useEffect, useRef } from 'react';
import './Dependientes.css';
import { toast } from '../components/ToastNotification';
import { dependientes, Dependiente } from '../api/endpoints';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { BtnIcon } from '../components/common/BtnIcon';
import { MensajeVacio } from '../components/common/MensajeVacio';
import { BadgeEstado } from '../components/common/BadgeEstado';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';

export const DependientesScreen: React.FC = () => {
  const [lista, setLista] = useState<Dependiente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState<Dependiente | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const busquedaRef = useRef<HTMLInputElement>(null);

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      setLista(await dependientes.listar());
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setCargando(false);
    }
  };

  const filtrados = lista.filter(d =>
    !busqueda ||
    d.codigo.toLowerCase().includes(busqueda.toLowerCase()) ||
    d.nombre.toLowerCase().includes(busqueda.toLowerCase())
  );

  const columnas: ColumnaListado<Dependiente>[] = [
    { clave: 'codigo', titulo: 'Código', valor: (dependiente) => dependiente.codigo, ancho: 120 },
    { clave: 'nombre', titulo: 'Nombre', valor: (dependiente) => dependiente.nombre, ancho: 240 },
    { clave: 'estado', titulo: 'Estado', valor: (dependiente) => dependiente.activo ? 1 : 0, render: (dependiente) => <BadgeEstado estado={dependiente.activo ? 'Activo' : 'Inactivo'} color={dependiente.activo ? 'activa' : 'inactiva'} />, ancho: 120 },
  ];

  const handleCrear = async () => {
    if (!form.codigo || !form.nombre) { toast.error('Código y nombre son obligatorios'); return; }
    try {
      await dependientes.crear({
        codigo: form.codigo,
        nombre: form.nombre,
        activo: form.activo,
      });
      toast.success('Dependiente creado');
      setModalAbierto(false);
      cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const handleActualizar = async () => {
    if (!editando?.id || !form.nombre) { toast.error('Código y nombre son obligatorios'); return; }
    try {
      await dependientes.actualizar(editando.id, {
        nombre: form.nombre,
        activo: form.activo,
      });
      toast.success('Dependiente actualizado');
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
    activo: editando?.activo ?? true,
  });

  const set = (campo: string, valor: string) => setForm(p => ({ ...p, [campo]: valor }));

  return (
    <div className="dependientes-container">
      <PanelTitulo titulo="Dependientes" tienda="01" caja="01" version="0.1.0" />

      <div className="dependientes-toolbar">
        <input ref={busquedaRef} type="text" className="input" placeholder="Buscar por código o nombre..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <BtnIcon icon="➕" label="Nuevo Dependiente" variant="primary" onClick={() => { setEditando(null); setModalAbierto(true); }} />
        <BtnIcon icon="🔄" label="Actualizar" variant="ghost" onClick={cargar} />
      </div>

      <div className="dependientes-grid-container">
        {cargando ? (
          <div className="dependientes-empty">Cargando dependientes...</div>
        ) : filtrados.length === 0 ? (
          <MensajeVacio title={busqueda ? 'Sin resultados' : 'No hay dependientes'} />
        ) : (
          <TablaVirtualizada
            filas={filtrados}
            columnas={columnas}
            claveFila={(dependiente) => dependiente.id}
            storageKey="listado-dependientes"
            onAbrir={(dependiente) => { setEditando(dependiente); setModalAbierto(true); }}
            onAnadir={() => { setEditando(null); setModalAbierto(true); }}
            onBuscar={() => busquedaRef.current?.focus()}
            onTodas={() => { void cargar(); }}
          />
        )}
      </div>

      {modalAbierto && (
        <div className="modal-overlay" onClick={() => setModalAbierto(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <h2 className="modal-title">{editando ? 'Editar Dependiente' : 'Nuevo Dependiente'}</h2>
            <div className="modal-form">
              <div className="form-row">
                <div className="form-group"><label>Código *</label><input className="input" value={form.codigo} onChange={(e) => set('codigo', e.target.value)} /></div>
                <div className="form-group"><label>Nombre *</label><input className="input" value={form.nombre} onChange={(e) => set('nombre', e.target.value)} /></div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>Activo</label><select className="input" value={String(form.activo)} onChange={(e) => set('activo', String(e.target.value === 'true'))}>
                  <option value="true">Sí</option>
                  <option value="false">No</option>
                </select></div>
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn" onClick={() => setModalAbierto(false)}>Cancelar</button>
              <button className="btn btn-primary" onClick={handleCrear}>Guardar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
