import React, { useState, useEffect } from 'react';
import './Configuracion.css';
import { toast } from '../components/ToastNotification';
import { Barcode39 } from '../components/Barcode39';
import { PantallaListado } from '../components/PantallaListado';
import { PantallaFicha } from '../components/PantallaFicha';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';

type VistaConfiguracion = 'iva' | 'usuarios' | 'empresa' | 'tiendas' | 'impresoras' | 'etiquetas';

export const ConfiguracionScreen: React.FC<{ vistaInicial: VistaConfiguracion }> = ({ vistaInicial }) => {
  const vista = vistaInicial;
  const [iva, setIva] = useState<Array<{ clave: string; nombre: string; porcentaje: number }>>([]);
  const [usuarios, setUsuarios] = useState<Array<any>>([]);
  const [empresas, setEmpresas] = useState<Array<any>>([]);
  const [tiendas, setTiendas] = useState<Array<any>>([]);
  const [impresoras, setImpresoras] = useState<Array<any>>([]);

  useEffect(() => { cargarTodo(); }, []);

  const cargarTodo = async () => {
    const token = localStorage.getItem('token');
    const h = { Authorization: `Bearer ${token}` };
    try {
      const [ivaRes, usersRes, empRes, tieRes, impRes] = await Promise.all([
        fetch('/configuracion/iva', { headers: h }),
        fetch('/usuarios', { headers: h }),
        fetch('/configuracion/empresas', { headers: h }),
        fetch('/configuracion/tiendas', { headers: h }),
        fetch('/configuracion/impresoras', { headers: h }),
      ]);
      if (ivaRes.ok) setIva(await ivaRes.json());
      if (usersRes.ok) setUsuarios(await usersRes.json());
      if (empRes.ok) setEmpresas(await empRes.json());
      if (tieRes.ok) setTiendas(await tieRes.json());
      if (impRes.ok) setImpresoras(await impRes.json());
    } catch (e: any) {
      toast.error('Error cargando configuración');
    }
  };

  const handleGuardarIva = async () => {
    try {
      const token = localStorage.getItem('token');
      for (const tipo of iva) {
        await fetch('/configuracion/iva', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(tipo),
        });
      }
      toast.success('IVA actualizado');
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const columnasUsuarios: ColumnaListado<any>[] = [
    { clave: 'usuario', titulo: 'Usuario', valor: (fila) => fila.nombreUsuario || '', ancho: 160 },
    { clave: 'nombre', titulo: 'Nombre', valor: (fila) => fila.nombre || '', ancho: 220 },
    { clave: 'rol', titulo: 'Rol', valor: (fila) => fila.rol || '', ancho: 140 },
    { clave: 'estado', titulo: 'Estado', valor: (fila) => fila.activo ? 'Activo' : 'Inactivo', ancho: 120 },
  ];
  const columnasEmpresa: ColumnaListado<any>[] = [
    { clave: 'nombre', titulo: 'Nombre', valor: (fila) => fila.nombre || '', ancho: 220 },
    { clave: 'cif', titulo: 'CIF', valor: (fila) => fila.cif || '', ancho: 140 },
    { clave: 'direccion', titulo: 'Dirección', valor: (fila) => fila.direccion || '', ancho: 240 },
    { clave: 'telefono', titulo: 'Teléfono', valor: (fila) => fila.telefono || '', ancho: 140 },
  ];
  const columnasTiendas: ColumnaListado<any>[] = [
    { clave: 'codigo', titulo: 'Código', valor: (fila) => fila.codigo || '', ancho: 120 },
    { clave: 'nombre', titulo: 'Nombre', valor: (fila) => fila.nombre || '', ancho: 220 },
    { clave: 'direccion', titulo: 'Dirección', valor: (fila) => fila.direccion || '', ancho: 240 },
    { clave: 'telefono', titulo: 'Teléfono', valor: (fila) => fila.telefono || '', ancho: 140 },
  ];
  const columnasImpresoras: ColumnaListado<any>[] = [
    { clave: 'codigo', titulo: 'Código', valor: (fila) => fila.codigo || '', ancho: 120 },
    { clave: 'nombre', titulo: 'Nombre', valor: (fila) => fila.nombre || '', ancho: 220 },
    { clave: 'tienda', titulo: 'Tienda', valor: (fila) => fila.tienda?.nombre || '', ancho: 180 },
    { clave: 'estado', titulo: 'Estado', valor: (fila) => fila.activa ? 'Activa' : 'Inactiva', ancho: 120 },
  ];

  return (
    <div className="configuracion-container">
      <div className="configuracion-content">
        {vista === 'iva' && (
          <PantallaListado titulo="Tipos de IVA" contador={`${iva.length}`} acciones={<button className="btn btn-primary" onClick={handleGuardarIva}>Guardar</button>}>
            <div className="config-section">
              <p className="config-desc">Configura los tipos de IVA disponibles. El valor por defecto es 21%.</p>
              <div className="iva-list">
                {iva.map((tipo, idx) => (
                  <div key={tipo.clave} className="iva-item">
                    <span className="iva-clave">{tipo.clave}</span>
                    <span className="iva-nombre">{tipo.nombre}</span>
                    <input className="input iva-valor" type="number" value={tipo.porcentaje} onChange={(e) => {
                      const nueva = [...iva];
                      nueva[idx] = { ...nueva[idx], porcentaje: Number(e.target.value) };
                      setIva(nueva);
                    }} />
                    <span className="iva-pct">%</span>
                  </div>
                ))}
              </div>
            </div>
          </PantallaListado>
        )}

        {vista === 'usuarios' && (
          <PantallaListado titulo="Usuarios" contador={`${usuarios.length}`}>
            <TablaVirtualizada filas={usuarios} columnas={columnasUsuarios} claveFila={(fila) => String(fila.id)} storageKey="listado-parametros-usuarios" onTodas={() => { void cargarTodo(); }} />
          </PantallaListado>
        )}

        {vista === 'empresa' && (
          <PantallaListado titulo="Empresa" contador={`${empresas.length}`}>
            <TablaVirtualizada filas={empresas} columnas={columnasEmpresa} claveFila={(fila) => String(fila.id)} storageKey="listado-parametros-empresa" onTodas={() => { void cargarTodo(); }} />
          </PantallaListado>
        )}

        {vista === 'tiendas' && (
          <PantallaListado titulo="Tiendas" contador={`${tiendas.length}`}>
            <TablaVirtualizada filas={tiendas} columnas={columnasTiendas} claveFila={(fila) => String(fila.id)} storageKey="listado-parametros-tiendas" onTodas={() => { void cargarTodo(); }} />
          </PantallaListado>
        )}

        {vista === 'impresoras' && (
          <PantallaListado titulo="Impresoras" contador={`${impresoras.length}`}>
            <TablaVirtualizada filas={impresoras} columnas={columnasImpresoras} claveFila={(fila) => String(fila.id)} storageKey="listado-parametros-impresoras" onTodas={() => { void cargarTodo(); }} />
          </PantallaListado>
        )}

        {vista === 'etiquetas' && (
          <PantallaFicha titulo="Etiquetas" acciones={<button className="btn btn-primary">Confirmar</button>}>
            <div className="config-section">
              <p className="config-desc">Diseñador de plantillas de etiquetas. Plantilla provisional "etiqueta 1 precio" pendiente de confirmar.</p>
              <div className="etiqueta-preview">
                <h3>Vista previa - Código de barras Code 39</h3>
                <Barcode39 value="659723" width={300} height={80} />
                <p style={{ marginTop: '10px', fontSize: '12px', color: 'var(--color-hex-666)' }}>
                  El código de barras se genera como SVG sin depender de fuentes instaladas. Delimitadores * añadidos automáticamente por la librería.
                </p>
              </div>
              <div className="etiqueta-hoja">
                <h3>Hoja A4 - 44 etiquetas (4×11)</h3>
                <p style={{ fontSize: '12px', color: 'var(--color-hex-666)' }}>
                  Medidas: 48,5 × 25,4 mm por etiqueta. Márgenes y separación editables. Calibración X/Y y "empezar desde la etiqueta N" disponibles.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '2px', maxWidth: '400px', marginTop: '10px' }}>
                  {Array.from({ length: 44 }).map((_, i) => (
                    <div key={i} style={{ border: '1px solid var(--color-hex-ccc)', padding: '4px', fontSize: '8px', textAlign: 'center', minHeight: '40px' }}>
                      {i + 1}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </PantallaFicha>
        )}
      </div>
    </div>
  );
};
