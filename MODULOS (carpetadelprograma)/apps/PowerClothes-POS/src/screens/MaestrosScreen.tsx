import React, { useEffect, useMemo, useRef, useState } from 'react';
import './Maestros.css';
import { toast } from '../components/ToastNotification';
import { catalogos, maestros } from '../api/endpoints';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { BtnIcon } from '../components/common/BtnIcon';
import { MensajeVacio } from '../components/common/MensajeVacio';
import { BadgeEstado } from '../components/common/BadgeEstado';
import { Dialogo } from '../components/Dialogo';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';
import { useCambiosSinGuardar } from '../hooks/useCambiosSinGuardar';

export type EntidadMaestro =
  | 'grupos'
  | 'secciones'
  | 'colores'
  | 'temporadas'
  | 'tipos-talla'
  | 'valores-talla'
  | 'series-talla-valores'
  | 'codigos-rapidos';

interface CampoMaestro {
  clave: string;
  etiqueta: string;
  tipo?: 'text' | 'number' | 'select';
  opciones?: Array<{ valor: string; etiqueta: string }>;
}

const TITULOS: Record<EntidadMaestro, string> = {
  grupos: 'Catálogos · Grupos',
  secciones: 'Catálogos · Secciones',
  colores: 'Catálogos · Colores',
  temporadas: 'Catálogos · Temporadas',
  'tipos-talla': 'Series de tallas · Tipos de serie',
  'valores-talla': 'Series de tallas · Valores de talla',
  'series-talla-valores': 'Series de tallas · Etiquetas de serie',
  'codigos-rapidos': 'Catálogos · Códigos rápidos',
};

const estadoDe = (fila: any) => Boolean(fila?.activo ?? fila?.activa ?? false);
const nombreDe = (fila: any) => String(fila?.alias || fila?.clave || fila?.etiqueta || fila?.valor || fila?.nombre || fila?.id || '');

export const MaestrosScreen: React.FC<{ entidad: EntidadMaestro }> = ({ entidad }) => {
  const [lista, setLista] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState<any | null>(null);
  const [borrando, setBorrando] = useState<any | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [form, setForm] = useState<Record<string, any>>({});
  const [tiposTalla, setTiposTalla] = useState<any[]>([]);
  const busquedaRef = useRef<HTMLInputElement>(null);
  const cerrarModal = () => { setModalAbierto(false); setEditando(null); };
  const { solicitar, dialogo, reiniciar } = useCambiosSinGuardar(form, cerrarModal, modalAbierto);

  const cargar = async () => {
    setCargando(true);
    try {
      setLista(await maestros.listar(entidad));
    } catch (e: any) {
      toast.error('Error al cargar: ' + e.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { void cargar(); }, [entidad]);

  useEffect(() => {
    if (entidad === 'valores-talla' || entidad === 'series-talla-valores') {
      catalogos.tiposTalla()
        .then((datos) => setTiposTalla(datos.filter((t: any) => t.activo !== false)))
        .catch((e: any) => toast.error('Error al cargar tipos de talla: ' + e.message));
    }
  }, [entidad]);

  const campos: CampoMaestro[] = useMemo(() => {
    const opcionesTalla = tiposTalla.map((t) => ({ valor: t.id, etiqueta: `${t.clave} · ${t.nombre}` }));
    switch (entidad) {
      case 'temporadas':
        return [
          { clave: 'clave', etiqueta: 'Clave' },
          { clave: 'nombre', etiqueta: 'Nombre' },
          { clave: 'anio', etiqueta: 'Año', tipo: 'number' },
          { clave: 'periodo', etiqueta: 'Periodo', tipo: 'number' },
          { clave: 'frecuencia', etiqueta: 'Frecuencia (2, 4 o 12)', tipo: 'number' },
          { clave: 'estacion', etiqueta: 'Estación', tipo: 'select', opciones: [
            { valor: '', etiqueta: 'Sin estación' },
            { valor: 'INVIERNO', etiqueta: 'INVIERNO' },
            { valor: 'VERANO', etiqueta: 'VERANO' },
          ] },
          { clave: 'activo', etiqueta: 'Activo', tipo: 'select', opciones: [
            { valor: 'true', etiqueta: 'Sí' }, { valor: 'false', etiqueta: 'No' },
          ] },
        ];
      case 'valores-talla':
        return [
          { clave: 'tipoTallaId', etiqueta: 'Serie de talla', tipo: 'select', opciones: opcionesTalla },
          { clave: 'valor', etiqueta: 'Valor (S, M, 38...)' },
          { clave: 'activo', etiqueta: 'Activo', tipo: 'select', opciones: [
            { valor: 'true', etiqueta: 'Sí' }, { valor: 'false', etiqueta: 'No' },
          ] },
        ];
      case 'series-talla-valores':
        return [
          { clave: 'tipoTallaId', etiqueta: 'Serie de talla', tipo: 'select', opciones: opcionesTalla },
          { clave: 'etiqueta', etiqueta: 'Etiqueta de la serie' },
          { clave: 'orden', etiqueta: 'Orden', tipo: 'number' },
          { clave: 'activa', etiqueta: 'Activa', tipo: 'select', opciones: [
            { valor: 'true', etiqueta: 'Sí' }, { valor: 'false', etiqueta: 'No' },
          ] },
        ];
      case 'codigos-rapidos':
        return [
          { clave: 'alias', etiqueta: 'Código abreviado (CMT, CAMIS...)' },
          { clave: 'campo', etiqueta: 'Campo que rellena' },
          { clave: 'valor', etiqueta: 'Valor que escribe' },
          { clave: 'descripcion', etiqueta: 'Descripción' },
          { clave: 'activo', etiqueta: 'Activo', tipo: 'select', opciones: [
            { valor: 'true', etiqueta: 'Sí' }, { valor: 'false', etiqueta: 'No' },
          ] },
        ];
      default:
        return [
          { clave: 'clave', etiqueta: 'Clave' },
          { clave: 'nombre', etiqueta: 'Nombre' },
          { clave: 'activo', etiqueta: 'Activo', tipo: 'select', opciones: [
            { valor: 'true', etiqueta: 'Sí' }, { valor: 'false', etiqueta: 'No' },
          ] },
        ];
    }
  }, [entidad, tiposTalla]);

  const columnas: ColumnaListado<any>[] = useMemo(() => {
    const estado: ColumnaListado<any> = {
      clave: 'estado',
      titulo: 'Estado',
      valor: (fila) => estadoDe(fila) ? 1 : 0,
      render: (fila) => <BadgeEstado estado={estadoDe(fila) ? 'Activo' : 'Inactivo'} color={estadoDe(fila) ? 'activa' : 'inactiva'} />,
      ancho: 110,
    };
    switch (entidad) {
      case 'temporadas':
        return [
          { clave: 'clave', titulo: 'Clave', valor: (f) => f.clave, ancho: 140 },
          { clave: 'nombre', titulo: 'Nombre', valor: (f) => f.nombre, ancho: 220 },
          { clave: 'anio', titulo: 'Año', valor: (f) => f.anio, ancho: 80 },
          { clave: 'periodo', titulo: 'Periodo', valor: (f) => f.periodo, ancho: 90 },
          { clave: 'estacion', titulo: 'Estación', valor: (f) => f.estacion || '-', ancho: 120 },
          estado,
        ];
      case 'valores-talla':
        return [
          { clave: 'serie', titulo: 'Serie', valor: (f) => tiposTalla.find((t) => t.id === f.tipoTallaId)?.clave || '-', ancho: 140 },
          { clave: 'valor', titulo: 'Valor', valor: (f) => f.valor, ancho: 160 },
          estado,
        ];
      case 'series-talla-valores':
        return [
          { clave: 'serie', titulo: 'Serie', valor: (f) => tiposTalla.find((t) => t.id === f.tipoTallaId)?.clave || '-', ancho: 140 },
          { clave: 'etiqueta', titulo: 'Etiqueta', valor: (f) => f.etiqueta, ancho: 200 },
          { clave: 'orden', titulo: 'Orden', valor: (f) => f.orden, ancho: 80 },
          estado,
        ];
      case 'codigos-rapidos':
        return [
          { clave: 'alias', titulo: 'Código', valor: (f) => f.alias, ancho: 150 },
          { clave: 'campo', titulo: 'Campo', valor: (f) => f.campo, ancho: 150 },
          { clave: 'valor', titulo: 'Valor', valor: (f) => f.valor, ancho: 260 },
          { clave: 'descripcion', titulo: 'Descripción', valor: (f) => f.descripcion || '', ancho: 220 },
          estado,
        ];
      default:
        return [
          { clave: 'clave', titulo: 'Clave', valor: (f) => f.clave, ancho: 160 },
          { clave: 'nombre', titulo: 'Nombre', valor: (f) => f.nombre, ancho: 340 },
          estado,
        ];
    }
  }, [entidad, tiposTalla]);

  const filtrados = lista.filter((fila) => {
    if (!busqueda.trim()) return true;
    const aguja = busqueda.trim().toLowerCase();
    return Object.values(fila).some((valor) => String(valor ?? '').toLowerCase().includes(aguja));
  });

  const inicial = (fila: any | null): Record<string, any> => {
    const activo = fila?.activo ?? true;
    const activa = fila?.activa ?? true;
    switch (entidad) {
      case 'temporadas':
        return {
          clave: fila?.clave || '',
          nombre: fila?.nombre || '',
          anio: fila?.anio ?? new Date().getFullYear(),
          periodo: fila?.periodo ?? 1,
          frecuencia: fila?.frecuencia ?? 2,
          estacion: fila?.estacion || '',
          activo,
        };
      case 'valores-talla':
        return {
          tipoTallaId: fila?.tipoTallaId || tiposTalla[0]?.id || '',
          valor: fila?.valor || '',
          activo,
        };
      case 'series-talla-valores':
        return {
          tipoTallaId: fila?.tipoTallaId || tiposTalla[0]?.id || '',
          etiqueta: fila?.etiqueta || '',
          orden: fila?.orden ?? 0,
          activa,
        };
      case 'codigos-rapidos':
        return {
          alias: fila?.alias || '',
          campo: fila?.campo || '',
          valor: fila?.valor || '',
          descripcion: fila?.descripcion || '',
          activo,
        };
      default:
        return {
          clave: fila?.clave || '',
          nombre: fila?.nombre || '',
          activo,
        };
    }
  };

  const abrir = (fila: any | null) => {
    const valorInicial = inicial(fila);
    setEditando(fila);
    setForm(valorInicial);
    reiniciar(valorInicial);
    setModalAbierto(true);
  };

  const poner = (campo: string, valor: any) => setForm((actual) => ({ ...actual, [campo]: valor }));

  const guardar = async () => {
    const obligatorios = ['clave', 'nombre', 'alias', 'campo', 'valor', 'etiqueta', 'tipoTallaId'];
    const falta = obligatorios.find((campo) => campos.some((c) => c.clave === campo) && (form[campo] === '' || form[campo] === undefined || form[campo] === null));
    if (falta) {
      toast.error('Falta un dato obligatorio');
      return;
    }
    const data: Record<string, any> = {};
    campos.forEach((campo) => { data[campo.clave] = form[campo.clave]; });
    try {
      if (editando) await maestros.actualizar(entidad, editando.id, data);
      else await maestros.crear(entidad, data);
      toast.success(editando ? 'Maestro actualizado' : 'Maestro creado');
      setModalAbierto(false);
      setEditando(null);
      void cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const confirmarBaja = async () => {
    if (!borrando) return;
    try {
      const resultado = await maestros.bajar(entidad, borrando.id);
      const dadoDeBaja = resultado?.activo === false || resultado?.activa === false;
      toast.success(dadoDeBaja ? 'Dado de baja porque está en uso' : 'Borrado');
      setBorrando(null);
      void cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  return (
    <div className="maestros-container">
      <PanelTitulo titulo={TITULOS[entidad]} tienda="01" caja="01" version="0.1.0" />

      <div className="maestros-toolbar">
        <input
          ref={busquedaRef}
          type="text"
          className="input"
          placeholder="Buscar en este maestro..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <BtnIcon icon="+" label="Nuevo" variant="primary" onClick={() => abrir(null)} />
        <BtnIcon icon="R" label="Actualizar" variant="ghost" onClick={() => void cargar()} />
      </div>

      <div className="maestros-grid-container">
        {cargando ? (
          <div className="maestros-empty">Cargando...</div>
        ) : filtrados.length === 0 ? (
          <MensajeVacio title={busqueda ? 'Sin resultados' : 'No hay datos'} subtitle="Pulsa Nuevo para crear el primero" />
        ) : (
          <TablaVirtualizada
            filas={filtrados}
            columnas={columnas}
            claveFila={(fila) => fila.id}
            storageKey={`maestros-${entidad}`}
            onAbrir={(fila) => abrir(fila)}
            onAnadir={() => abrir(null)}
            onBorrar={(fila) => setBorrando(fila)}
            onBuscar={() => busquedaRef.current?.focus()}
            onTodas={() => void cargar()}
          />
        )}
      </div>

      {modalAbierto && (
        <div className="maestros-modal-overlay" onClick={() => solicitar(cerrarModal)}>
          <div className="maestros-modal-card" onClick={(e) => e.stopPropagation()}>
            <h2 className="maestros-modal-title">{editando ? 'Editar' : 'Nuevo'} · {TITULOS[entidad]}</h2>
            <div className="maestros-form">
              {campos.map((campo) => (
                <div className="maestros-form-group" key={campo.clave}>
                  <label className="maestros-label">{campo.etiqueta}</label>
                  {campo.tipo === 'select' ? (
                    <select
                      className="input"
                      value={String(form[campo.clave] ?? '')}
                      onChange={(e) => poner(campo.clave, e.target.value === 'true' ? true : e.target.value === 'false' ? false : e.target.value)}
                    >
                      {(campo.opciones || []).map((opcion) => (
                        <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      className="input"
                      type={campo.tipo === 'number' ? 'number' : 'text'}
                      value={form[campo.clave] ?? ''}
                      onChange={(e) => poner(campo.clave, e.target.value)}
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="maestros-actions">
              <button className="btn" onClick={() => solicitar(cerrarModal)}>Cancelar</button>
              <button className="btn btn-primary" onClick={() => void guardar()}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      {borrando && (
        <Dialogo
          titulo="Borrar maestro"
          mensaje={`¿Borrar "${nombreDe(borrando)}"? Si ya está en uso se dará de baja y no se borrará.`}
          textoAceptar="Borrar"
          textoCancelar="Cancelar"
          onAceptar={() => void confirmarBaja()}
          onCancelar={() => setBorrando(null)}
        />
      )}
      {dialogo}
    </div>
  );
};
