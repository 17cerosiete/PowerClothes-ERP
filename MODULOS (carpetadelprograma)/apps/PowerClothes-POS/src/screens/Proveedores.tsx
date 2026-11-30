import React, { useState, useEffect, useRef } from 'react';
import './Proveedores.css';
import { toast } from '../components/ToastNotification';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';
import { useCambiosSinGuardar } from '../hooks/useCambiosSinGuardar';

interface Proveedor {
  id: string;
  nombre: string;
  telefono: string;
  email: string;
  personaContacto: string;
  direccion: string;
  observaciones: string;
  activo: boolean;
}

export const ProveedoresScreen: React.FC = () => {
  const [lista, setLista] = useState<Proveedor[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState<Proveedor | null>(null);
  const busquedaRef = useRef<HTMLInputElement>(null);

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/proveedores', { headers: { Authorization: `Bearer ${token}` } });
      setLista(await res.json());
    } catch (e: any) { toast.error('Error: ' + e.message); }
    finally { setCargando(false); }
  };

  const filtrados = lista.filter(p => {
    if (!busqueda) return true;
    const q = busqueda.toLowerCase();
    return p.nombre.toLowerCase().includes(q) || (p.telefono || '').includes(q) || (p.email || '').toLowerCase().includes(q);
  });

  const columnas: ColumnaListado<Proveedor>[] = [
    { clave: 'nombre', titulo: 'Nombre', valor: (proveedor) => proveedor.nombre, ancho: 220 },
    { clave: 'telefono', titulo: 'Teléfono', valor: (proveedor) => proveedor.telefono || '', ancho: 140 },
    { clave: 'email', titulo: 'Email', valor: (proveedor) => proveedor.email || '', ancho: 220 },
    { clave: 'contacto', titulo: 'Contacto', valor: (proveedor) => proveedor.personaContacto || '', ancho: 180 },
    { clave: 'direccion', titulo: 'Dirección', valor: (proveedor) => proveedor.direccion || '', ancho: 260 },
  ];

  return (
    <div className="proveedores-container">
      <div className="proveedores-toolbar">
        <input ref={busquedaRef} type="text" className="input" style={{ flex: 1, maxWidth: 400 }} placeholder="Buscar proveedor..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <button className="btn btn-primary" onClick={() => { setEditando(null); setModalAbierto(true); }}>Nuevo <span className="kbd">F2</span></button>
        <button className="btn" onClick={cargar}>Actualizar <span className="kbd">F5</span></button>
      </div>
      <div className="proveedores-grid-container">
        {cargando ? <div className="proveedores-empty">Cargando...</div> :
          filtrados.length === 0 ? <div className="proveedores-empty">{busqueda ? 'Sin resultados' : 'No hay proveedores'}</div> :
          <TablaVirtualizada
            filas={filtrados}
            columnas={columnas}
            claveFila={(proveedor) => proveedor.id}
            storageKey="listado-proveedores"
            onAbrir={(proveedor) => { setEditando(proveedor); setModalAbierto(true); }}
            onAnadir={() => { setEditando(null); setModalAbierto(true); }}
            onBuscar={() => busquedaRef.current?.focus()}
            onTodas={() => { void cargar(); }}
          />
        }
      </div>
      {modalAbierto && <ProveedorModal proveedor={editando} onCerrar={() => setModalAbierto(false)} onGuardado={() => { setModalAbierto(false); cargar(); }} />}
    </div>
  );
};

const ProveedorModal: React.FC<{ proveedor: Proveedor | null; onCerrar: () => void; onGuardado: () => void }> = ({ proveedor, onCerrar, onGuardado }) => {
  const [form, setForm] = useState({
    nombre: proveedor?.nombre || '', telefono: proveedor?.telefono || '', email: proveedor?.email || '',
    personaContacto: proveedor?.personaContacto || '', direccion: proveedor?.direccion || '', observaciones: proveedor?.observaciones || '',
  });
  const set = (c: string, v: string) => setForm(p => ({ ...p, [c]: v }));
  const { solicitar, dialogo } = useCambiosSinGuardar(form, onCerrar, true);

  const guardar = async () => {
    if (!form.nombre) { toast.error('Nombre obligatorio'); return; }
    try {
      const token = localStorage.getItem('token');
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
      if (proveedor) {
        await fetch(`/proveedores/${proveedor.id}`, { method: 'PUT', headers, body: JSON.stringify(form) });
        toast.success('Proveedor actualizado');
      } else {
        await fetch('/proveedores', { method: 'POST', headers, body: JSON.stringify(form) });
        toast.success('Proveedor creado');
      }
      onGuardado();
    } catch (e: any) { toast.error('Error: ' + e.message); }
  };

  return (
    <>
    <div className="modal-overlay" onClick={() => solicitar(onCerrar)}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px' }}>
        <h2 className="modal-title">{proveedor ? 'Editar Proveedor' : 'Nuevo Proveedor'}</h2>
        <div className="modal-form">
          <div className="form-row"><div className="form-group wide"><label>Nombre *</label><input className="input" value={form.nombre} onChange={(e) => set('nombre', e.target.value)} /></div></div>
          <div className="form-row">
            <div className="form-group"><label>Teléfono</label><input className="input" value={form.telefono} onChange={(e) => set('telefono', e.target.value)} /></div>
            <div className="form-group"><label>Email</label><input className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></div>
          </div>
          <div className="form-row"><div className="form-group wide"><label>Persona Contacto</label><input className="input" value={form.personaContacto} onChange={(e) => set('personaContacto', e.target.value)} /></div></div>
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
