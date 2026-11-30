import React, { useCallback, useEffect, useMemo, useState } from 'react';
import './Galeria.css';
import './CatalogoTipologia.css';
import { toast } from '../components/ToastNotification';
import { catalogos, catalogoTipologia, type Catalogo, type CatalogoTemporada } from '../api/endpoints';
import { useCambiosSinGuardar } from '../hooks/useCambiosSinGuardar';

type Estacion = 'VERANO' | 'INVIERNO';
type Vista = 'catalogo' | 'sin-clasificar' | 'revision';
type Origen = 'MANUAL' | 'CONSOLA';

interface Filtros {
  estacion: Estacion;
  temporadaId: string;
  seccionId: string;
  subtipoId: string;
  marca: string;
  busqueda: string;
  incluirAgotados: boolean;
  limite: number;
}

interface Articulo {
  id: string;
  codigo: string;
  nombreModelo: string;
  fotoUrl?: string | null;
  stockActual: number;
  seccionId?: string;
  temporadaId?: string;
  temporadaClave?: string;
  talla?: string | null;
  precio?: number;
  subtipoId?: string | null;
  longitudId?: string | null;
  esBasico?: boolean | null;
  origen?: Origen | 'IA' | null;
}

interface DatosCatalogo {
  resumen: { unidades: number; referencias: number; basicos: number; noBasicos: number; sinClasificar: number };
  secciones: any[];
  avisos: string[];
  meta: { proveedorIA: string; umbralIA: number; limite: number };
}

interface FormaClasificacion {
  articulo: Articulo;
  subtipoId: string;
  longitudId: string;
  esBasico: string;
  origen: Origen;
}

interface FormaSubtipo {
  id?: string;
  seccionId: string;
  nombre: string;
  clave: string;
}

interface FormaCorreccion {
  id: string;
  subtipoId: string;
  longitudId: string;
  esBasico: string;
}

const FILTROS_INICIALES: Filtros = {
  estacion: 'VERANO',
  temporadaId: '',
  seccionId: '',
  subtipoId: '',
  marca: '',
  busqueda: '',
  incluirAgotados: false,
  limite: 12,
};

const SIN_IMAGEN = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect fill="%23222" width="100" height="100"/><text fill="%23666" x="50" y="50" text-anchor="middle" font-size="12">Sin foto</text></svg>';

export const CatalogoTipologiaScreen: React.FC<{ rol: string }> = ({ rol }) => {
  const esGestor = rol === 'administrador' || rol === 'encargado';
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_INICIALES);
  const [datos, setDatos] = useState<DatosCatalogo | null>(null);
  const [temporadas, setTemporadas] = useState<CatalogoTemporada[]>([]);
  const [secciones, setSecciones] = useState<Catalogo[]>([]);
  const [subtipos, setSubtipos] = useState<any[]>([]);
  const [longitudes, setLongitudes] = useState<any[]>([]);
  const [vista, setVista] = useState<Vista>('catalogo');
  const [sinClasificar, setSinClasificar] = useState<any[]>([]);
  const [revision, setRevision] = useState<any[]>([]);
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [lote, setLote] = useState({ subtipoId: '', longitudId: '', esBasico: '' });
  const [foto, setFoto] = useState<Articulo | null>(null);
  const [ficha, setFicha] = useState<FormaClasificacion | null>(null);
  const [formaSubtipo, setFormaSubtipo] = useState<FormaSubtipo | null>(null);
  const [correccion, setCorreccion] = useState<FormaCorreccion | null>(null);
  const [previewIA, setPreviewIA] = useState<any>(null);
  const [cargando, setCargando] = useState(false);

  const cerrarModalesEdicion = () => {
    setFicha(null);
    setFormaSubtipo(null);
    setCorreccion(null);
  };
  const valorEdicion = ficha
    ? {tipo: 'ficha', ...ficha}
    : formaSubtipo
      ? {tipo: 'subtipo', ...formaSubtipo}
      : correccion
        ? {tipo: 'correccion', ...correccion}
        : null;
  const claveEdicion = ficha
    ? `ficha:${ficha.articulo.id}`
    : formaSubtipo
      ? `subtipo:${formaSubtipo.id || 'nuevo'}`
      : correccion
        ? `correccion:${correccion.id}`
        : '';
  const { solicitar, dialogo, reiniciar } = useCambiosSinGuardar(valorEdicion, cerrarModalesEdicion, Boolean(claveEdicion));

  useEffect(() => {
    if (claveEdicion) reiniciar(valorEdicion);
  }, [claveEdicion, reiniciar]);

  const cambiar = <K extends keyof Filtros>(clave: K, valor: Filtros[K]) => {
    setFiltros((prev) => ({ ...prev, [clave]: valor, ...(clave === 'estacion' ? { temporadaId: '' } : {}) }));
  };

  const cargarCatalogo = useCallback(async () => {
    setCargando(true);
    try {
      const respuesta = await catalogoTipologia.ver({
        estacion: filtros.estacion,
        temporadaId: filtros.temporadaId || undefined,
        seccionId: filtros.seccionId || undefined,
        subtipoId: filtros.subtipoId || undefined,
        marca: filtros.marca || undefined,
        busqueda: filtros.busqueda || undefined,
        incluirAgotados: filtros.incluirAgotados,
        limite: filtros.limite,
      });
      setDatos(respuesta);
    } catch (error: any) {
      toast.error(error?.message || 'No se pudo cargar el catálogo');
    } finally {
      setCargando(false);
    }
  }, [filtros]);

  const cargarSinClasificar = useCallback(async () => {
    try {
      const filas = await catalogoTipologia.sinClasificar({
        seccionId: filtros.seccionId || undefined,
        temporadaId: filtros.temporadaId || undefined,
      });
      setSinClasificar(filas);
    } catch (error: any) {
      toast.error(error?.message || 'No se pudo cargar la bandeja de sin clasificar');
    }
  }, [filtros.seccionId, filtros.temporadaId]);

  const cargarRevision = useCallback(async () => {
    try {
      setRevision(await catalogoTipologia.revision());
    } catch (error: any) {
      toast.error(error?.message || 'No se pudo cargar la revisión de IA');
    }
  }, []);

  useEffect(() => {
    void Promise.all([
      catalogos.temporadas(),
      catalogos.secciones(),
      catalogoTipologia.subtipos(),
      catalogoTipologia.longitudes(),
    ]).then(([temps, secs, subs, longs]) => {
      setTemporadas(temps as CatalogoTemporada[]);
      setSecciones(secs);
      setSubtipos(subs);
      setLongitudes(longs);
    }).catch((error: any) => toast.error(error?.message || 'No se pudieron cargar los catálogos base'));
  }, []);

  useEffect(() => {
    const temporizador = window.setTimeout(() => { void cargarCatalogo(); }, 200);
    return () => window.clearTimeout(temporizador);
  }, [cargarCatalogo]);

  useEffect(() => {
    if (vista === 'sin-clasificar') void cargarSinClasificar();
    if (vista === 'revision') void cargarRevision();
  }, [vista, cargarSinClasificar, cargarRevision]);

  const recargar = async () => {
    await cargarCatalogo();
    if (vista === 'sin-clasificar') await cargarSinClasificar();
    if (vista === 'revision') await cargarRevision();
    setSubtipos(await catalogoTipologia.subtipos());
  };

  const temporadasVisibles = useMemo(
    () => temporadas.filter((temporada) => temporada.estacion === filtros.estacion && temporada.activo),
    [temporadas, filtros.estacion],
  );

  const subtiposVisibles = useMemo(
    () => subtipos.filter((subtipo) => !filtros.seccionId || subtipo.seccionId === filtros.seccionId),
    [subtipos, filtros.seccionId],
  );

  const seleccionadas = sinClasificar.filter((articulo) => seleccion.has(articulo.id));
  const seccionesLote = new Set(seleccionadas.map((articulo) => articulo.seccionId));
  const subtiposLote = seccionesLote.size === 1
    ? subtipos.filter((subtipo) => subtipo.seccionId === [...seccionesLote][0])
    : [];

  const alternarSeleccion = (id: string) => {
    setSeleccion((prev) => {
      const siguiente = new Set(prev);
      if (siguiente.has(id)) siguiente.delete(id); else siguiente.add(id);
      return siguiente;
    });
  };

  const aplicarClasificacion = async (
    items: Array<{ articuloId: string; subtipoId?: string | null; longitudId?: string | null; esBasico?: boolean | null; origen?: Origen }>,
  ) => {
    if (!esGestor) {
      toast.error('Tu perfil no puede clasificar artículos');
      return;
    }
    try {
      const resultado = await catalogoTipologia.clasificar(items);
      toast.success(`Clasificados ${resultado.aplicados} artículos`);
      if (resultado.omitidos.length > 0) {
        toast.error(`${resultado.omitidos.length} clasificaciones manuales se han protegido`);
      }
      setFicha(null);
      setSeleccion(new Set());
      await recargar();
    } catch (error: any) {
      toast.error(error?.message || 'No se pudo guardar la clasificación');
    }
  };

  const abrirFicha = (articulo: Articulo) => {
    setFicha({
      articulo,
      subtipoId: articulo.subtipoId ?? '',
      longitudId: articulo.longitudId ?? '',
      esBasico: articulo.esBasico === null || articulo.esBasico === undefined ? '' : String(articulo.esBasico),
      origen: 'MANUAL',
    });
  };

  const guardarFicha = async () => {
    if (!ficha) return;
    await aplicarClasificacion([{
      articuloId: ficha.articulo.id,
      subtipoId: ficha.subtipoId || null,
      longitudId: ficha.longitudId || null,
      esBasico: ficha.esBasico === '' ? null : ficha.esBasico === 'true',
      origen: ficha.origen,
    }]);
  };

  const aplicarLote = async () => {
    if (seleccion.size === 0) { toast.error('Selecciona al menos un artículo'); return; }
    if (seccionesLote.size !== 1) { toast.error('El lote debe ser de una sola sección'); return; }
    await aplicarClasificacion([...seleccion].map((articuloId) => ({
      articuloId,
      subtipoId: lote.subtipoId || null,
      longitudId: lote.longitudId || null,
      esBasico: lote.esBasico === '' ? null : lote.esBasico === 'true',
      origen: 'MANUAL' as Origen,
    })));
  };

  const guardarSubtipo = async () => {
    if (!formaSubtipo || !esGestor) return;
    try {
      if (formaSubtipo.id) {
        await catalogoTipologia.actualizarSubtipo(formaSubtipo.id, { nombre: formaSubtipo.nombre });
      } else {
        await catalogoTipologia.crearSubtipo({
          seccionId: formaSubtipo.seccionId,
          nombre: formaSubtipo.nombre,
          clave: formaSubtipo.clave || undefined,
        });
      }
      toast.success('Subtipo guardado');
      setFormaSubtipo(null);
      await recargar();
    } catch (error: any) {
      toast.error(error?.message || 'No se pudo guardar el subtipo');
    }
  };

  const desactivarSubtipo = async (id: string) => {
    if (!esGestor) return;
    try {
      await catalogoTipologia.actualizarSubtipo(id, { activo: false });
      toast.success('Subtipo desactivado');
      await recargar();
    } catch (error: any) {
      toast.error(error?.message || 'No se pudo desactivar el subtipo');
    }
  };

  const verPreviaIA = async () => {
    try {
      setPreviewIA(await catalogoTipologia.vistaPreviaIA({ soloSinClasificar: true }));
    } catch (error: any) {
      toast.error(error?.message || 'No se pudo generar la vista previa de IA');
    }
  };

  const ejecutarIA = async () => {
    if (!esGestor) { toast.error('Tu perfil no puede clasificar con IA'); return; }
    try {
      const resultado = await catalogoTipologia.clasificarIA({ soloSinClasificar: true });
      toast.success(`IA: ${resultado.aplicadas} aplicadas y ${resultado.pendientes} en revisión`);
      setPreviewIA(null);
      await recargar();
    } catch (error: any) {
      toast.error(error?.message || 'No se pudo ejecutar la clasificación IA');
    }
  };

  const revisarPropuesta = async (id: string, aceptar: boolean, correccion?: FormaCorreccion) => {
    try {
      await catalogoTipologia.revisar(id, {
        aceptar,
        ...(correccion ? {
          subtipoId: correccion.subtipoId || null,
          longitudId: correccion.longitudId || null,
          esBasico: correccion.esBasico === '' ? null : correccion.esBasico === 'true',
        } : {}),
      });
      toast.success(aceptar ? 'Propuesta aceptada' : 'Propuesta rechazada');
      setCorreccion(null);
      await recargar();
    } catch (error: any) {
      toast.error(error?.message || 'No se pudo revisar la propuesta');
    }
  };

  const resumen = datos?.resumen;

  return (
    <div className="galeria-container">
      <div className="catalogo-toolbar">
        <div className="catalogo-toolbar-row">
          <strong>Catálogo por tipología</strong>
          <span className="catalogo-resumen">
            {resumen ? `${resumen.referencias} referencias · ${resumen.unidades} unidades · ${resumen.sinClasificar} sin clasificar` : 'Cargando...'}
          </span>
          <div className="catalogo-vistas">
            <button className={`btn ${vista === 'catalogo' ? 'activo' : ''}`} onClick={() => setVista('catalogo')}>Catálogo</button>
            <button className={`btn ${vista === 'sin-clasificar' ? 'activo' : ''}`} onClick={() => setVista('sin-clasificar')}>Sin clasificar</button>
            <button className={`btn ${vista === 'revision' ? 'activo' : ''}`} onClick={() => setVista('revision')}>Revisión IA {revision.length > 0 ? `(${revision.length})` : ''}</button>
          </div>
          <button className="btn" onClick={() => void recargar()}>Actualizar</button>
        </div>

        <div className="catalogo-toolbar-row">
          <label>Estación
            <select value={filtros.estacion} onChange={(e) => cambiar('estacion', e.target.value as Estacion)}>
              <option value="VERANO">Verano</option>
              <option value="INVIERNO">Invierno</option>
            </select>
          </label>
          <label>Temporada
            <select value={filtros.temporadaId} onChange={(e) => cambiar('temporadaId', e.target.value)}>
              <option value="">Todas</option>
              {temporadasVisibles.map((temporada) => (
                <option key={temporada.id} value={temporada.id}>{temporada.nombre || temporada.clave}</option>
              ))}
            </select>
          </label>
          <label>Sección
            <select value={filtros.seccionId} onChange={(e) => { cambiar('seccionId', e.target.value); setFiltros((p) => ({ ...p, seccionId: e.target.value, subtipoId: '' })); }}>
              <option value="">Todas</option>
              {secciones.map((seccion) => <option key={seccion.id} value={seccion.id}>{seccion.nombre}</option>)}
            </select>
          </label>
          <label>Subtipo
            <select value={filtros.subtipoId} onChange={(e) => cambiar('subtipoId', e.target.value)}>
              <option value="">Todos</option>
              <option value="SIN_CLASIFICAR">Sin clasificar</option>
              {subtiposVisibles.map((subtipo) => <option key={subtipo.id} value={subtipo.id}>{subtipo.nombre}</option>)}
            </select>
          </label>
          <label>Marca
            <input type="text" value={filtros.marca} onChange={(e) => cambiar('marca', e.target.value)} placeholder="Marca" />
          </label>
          <label>Buscar
            <input type="text" value={filtros.busqueda} onChange={(e) => cambiar('busqueda', e.target.value)} placeholder="Referencia o modelo" />
          </label>
          <label><input type="checkbox" checked={filtros.incluirAgotados} onChange={(e) => cambiar('incluirAgotados', e.target.checked)} /> Incluir agotados</label>
          <label>Tienda <select value="" disabled><option>Todas</option></select></label>
          {esGestor && (
            <>
              <button className="btn" onClick={() => void verPreviaIA()}>Vista previa IA</button>
              <button className="btn" onClick={() => void ejecutarIA()}>Clasificar con IA</button>
            </>
          )}
        </div>
        <div className="catalogo-avisos">
          No hay stock por tienda: se muestra el stock global. {datos?.avisos.join(' ')}
          {datos?.meta?.proveedorIA ? ` · IA: ${datos.meta.proveedorIA} (umbral ${datos.meta.umbralIA})` : ''}
        </div>
      </div>

      {vista === 'catalogo' && (
        <div className="catalogo-contenido">
          {cargando && !datos ? <div className="catalogo-vacio">Cargando catálogo...</div> : (
            datos?.secciones.length === 0 ? <div className="catalogo-vacio">No hay artículos con los filtros elegidos.</div> : (
              datos?.secciones.map((seccion) => (
                <section key={seccion.seccionId} className="catalogo-seccion">
                  <div className="catalogo-seccion-header">
                    {seccion.fotoRepresentativa && <img src={seccion.fotoRepresentativa} alt="" />}
                    <div>
                      <div className="catalogo-seccion-titulo">{seccion.nombre}</div>
                      <div className="catalogo-seccion-meta">{seccion.unidades} unidades · {seccion.referencias} referencias</div>
                    </div>
                    {esGestor && <button className="btn" onClick={() => setFormaSubtipo({ seccionId: seccion.seccionId, nombre: '', clave: '' })}>Nuevo subtipo</button>}
                  </div>
                  <div className="catalogo-barra"><span style={{ width: `${Math.min(100, seccion.subtipos.reduce((t: number, s: any) => t + s.porcentaje, 0))}%` }} /></div>
                  {seccion.subtipos.map((grupo: any) => (
                    <div key={grupo.subtipoId ?? 'sin'} className="catalogo-subtipo">
                      <div className="catalogo-subtipo-header">
                        <span><strong>{grupo.nombre}</strong> · {grupo.unidades} uds · {grupo.referencias} refs · {grupo.porcentaje.toFixed(0)}%</span>
                        <span>
                          {grupo.subtipoId && esGestor && (
                            <button className="btn" onClick={() => setFormaSubtipo({ id: grupo.subtipoId, seccionId: seccion.seccionId, nombre: grupo.nombre, clave: grupo.clave })}>Editar</button>
                          )}
                          {grupo.subtipoId && esGestor && (
                            <button className="btn" onClick={() => void desactivarSubtipo(grupo.subtipoId)}>Desactivar</button>
                          )}
                          {!grupo.subtipoId && esGestor && <span className="catalogo-chip">Clasifica desde la ficha del artículo</span>}
                        </span>
                      </div>
                      <div className="catalogo-grid">
                        {grupo.articulos.map((articulo: Articulo) => (
                          <div key={articulo.id} className="galeria-item catalogo-card" onClick={() => abrirFicha(articulo)}>
                            <div className="galeria-img-container" onClick={(event) => { event.stopPropagation(); setFoto(articulo); }}>
                              <img src={articulo.fotoUrl || SIN_IMAGEN} alt={articulo.nombreModelo} onError={(e) => { (e.target as HTMLImageElement).src = SIN_IMAGEN; }} />
                            </div>
                            <div className="galeria-info">
                              <span className="galeria-codigo">{articulo.codigo}</span>
                              <span className="galeria-nombre">{articulo.nombreModelo}</span>
                              <span className="catalogo-temporada">{articulo.temporadaClave}{articulo.talla ? ` · ${articulo.talla}` : ''}</span>
                              <span className="galeria-stock">Stock: {articulo.stockActual}{articulo.precio ? ` · ${articulo.precio.toFixed(2)} €` : ''}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                      {grupo.hayMas && (
                        <button className="btn" onClick={() => { cambiar('limite', filtros.limite + 12); }}>Ver más ({grupo.totalArticulos - grupo.articulos.length})</button>
                      )}
                    </div>
                  ))}
                </section>
              ))
            )
          )}
        </div>
      )}

      {vista === 'sin-clasificar' && (
        <div className="catalogo-lista">
          <div className="catalogo-acciones-lista">
            <span>{sinClasificar.length} artículos · seleccionados {seleccion.size}</span>
            <button className="btn" onClick={() => setSeleccion(new Set(sinClasificar.map((a) => a.id)))}>Seleccionar todo</button>
            <select value={lote.subtipoId} onChange={(e) => setLote({ ...lote, subtipoId: e.target.value })} disabled={!esGestor || subtiposLote.length === 0}>
              <option value="">Subtipo...</option>
              {subtiposLote.map((subtipo) => <option key={subtipo.id} value={subtipo.id}>{subtipo.nombre}</option>)}
            </select>
            <select value={lote.longitudId} onChange={(e) => setLote({ ...lote, longitudId: e.target.value })} disabled={!esGestor}>
              <option value="">Sin longitud</option>
              {longitudes.map((longitud) => <option key={longitud.id} value={longitud.id}>{longitud.nombre}</option>)}
            </select>
            <select value={lote.esBasico} onChange={(e) => setLote({ ...lote, esBasico: e.target.value })} disabled={!esGestor}>
              <option value="">Básico: no indicar</option>
              <option value="true">Básico</option>
              <option value="false">No básico</option>
            </select>
            <button className="btn" onClick={() => void aplicarLote()} disabled={!esGestor}>Aplicar a seleccionados</button>
          </div>
          {seleccion.size > 0 && seccionesLote.size !== 1 && <div className="catalogo-avisos">Selecciona artículos de una sola sección para clasificar en lote.</div>}
          <table>
            <thead><tr><th></th><th>Foto</th><th>Referencia</th><th>Modelo</th><th>Sección</th><th>Temporada</th><th>Stock</th><th></th></tr></thead>
            <tbody>
              {sinClasificar.map((articulo) => (
                <tr key={articulo.id}>
                  <td><input type="checkbox" checked={seleccion.has(articulo.id)} onChange={() => alternarSeleccion(articulo.id)} /></td>
                  <td><img className="catalogo-mini" src={articulo.fotoUrl || SIN_IMAGEN} alt="" /></td>
                  <td className="galeria-codigo">{articulo.codigo}</td>
                  <td>{articulo.nombreModelo}</td>
                  <td>{articulo.seccion?.nombre}</td>
                  <td>{articulo.temporada?.clave}{articulo.temporada?.estacion ? ` (${articulo.temporada.estacion})` : ''}</td>
                  <td>{articulo.stockActual}</td>
                  <td><button className="btn" onClick={() => abrirFicha(articulo)} disabled={!esGestor}>Clasificar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {sinClasificar.length === 0 && <div className="catalogo-vacio">No hay artículos sin clasificar con estos filtros.</div>}
        </div>
      )}

      {vista === 'revision' && (
        <div className="catalogo-lista">
          <table>
            <thead><tr><th>Referencia</th><th>Modelo</th><th>Propuesta</th><th>Confianza</th><th>Acciones</th></tr></thead>
            <tbody>
              {revision.map((propuesta) => (
                <tr key={propuesta.id}>
                  <td className="galeria-codigo">{propuesta.articulo.codigo}</td>
                  <td>{propuesta.articulo.nombreModelo}</td>
                  <td>
                    {propuesta.subtipo?.nombre || 'Sin subtipo'}
                    {propuesta.longitud ? ` · ${propuesta.longitud.nombre}` : ''}
                    {propuesta.esBasico !== null ? ` · ${propuesta.esBasico ? 'Básico' : 'No básico'}` : ''}
                  </td>
                  <td>{propuesta.confianza}</td>
                  <td>
                    <button className="btn" onClick={() => void revisarPropuesta(propuesta.id, true)} disabled={!esGestor}>Aceptar</button>
                    <button className="btn" onClick={() => setCorreccion({
                      id: propuesta.id,
                      subtipoId: propuesta.subtipoId || '',
                      longitudId: propuesta.longitudId || '',
                      esBasico: propuesta.esBasico === null || propuesta.esBasico === undefined ? '' : String(propuesta.esBasico),
                    })} disabled={!esGestor}>Corregir</button>
                    <button className="btn" onClick={() => void revisarPropuesta(propuesta.id, false)} disabled={!esGestor}>Rechazar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {revision.length === 0 && <div className="catalogo-vacio">No hay propuestas pendientes de revisión.</div>}
        </div>
      )}

      {foto && (
        <div className="galeria-modal" onClick={() => setFoto(null)}>
          <div className="galeria-modal-content" onClick={(event) => event.stopPropagation()}>
            <button className="galeria-close" onClick={() => setFoto(null)}>✕</button>
            <img src={foto.fotoUrl || SIN_IMAGEN} alt={foto.nombreModelo} />
            <div className="galeria-modal-info">
              <h3>{foto.nombreModelo}</h3>
              <p>Código: <span className="mono">{foto.codigo}</span></p>
              <p>Temporada: {foto.temporadaClave || '-'} · Stock: {foto.stockActual}</p>
            </div>
          </div>
        </div>
      )}

      {ficha && (
        <div className="catalogo-modal-overlay" onClick={() => solicitar(cerrarModalesEdicion)}>
          <div className="catalogo-modal" onClick={(event) => event.stopPropagation()}>
            <h3>Clasificar {ficha.articulo.codigo}</h3>
            <p className="catalogo-seccion-meta">{ficha.articulo.nombreModelo}</p>
            <label className="catalogo-campo">Subtipo
              <select value={ficha.subtipoId} onChange={(e) => setFicha({ ...ficha, subtipoId: e.target.value })}>
                <option value="">Sin subtipo</option>
                {subtipos.filter((s) => s.seccionId === ficha.articulo.seccionId).map((subtipo) => (
                  <option key={subtipo.id} value={subtipo.id}>{subtipo.nombre}</option>
                ))}
              </select>
            </label>
            <label className="catalogo-campo">Longitud
              <select value={ficha.longitudId} onChange={(e) => setFicha({ ...ficha, longitudId: e.target.value })}>
                <option value="">Sin longitud</option>
                {longitudes.map((longitud) => <option key={longitud.id} value={longitud.id}>{longitud.nombre}</option>)}
              </select>
            </label>
            <label className="catalogo-campo">Básico
              <select value={ficha.esBasico} onChange={(e) => setFicha({ ...ficha, esBasico: e.target.value })}>
                <option value="">No indicar</option>
                <option value="true">Básico</option>
                <option value="false">No básico</option>
              </select>
            </label>
            <label className="catalogo-campo">Origen
              <select value={ficha.origen} onChange={(e) => setFicha({ ...ficha, origen: e.target.value as Origen })}>
                <option value="MANUAL">Manual</option>
                <option value="CONSOLA">Consola</option>
              </select>
            </label>
            <div className="catalogo-acciones">
              <button className="btn" onClick={() => solicitar(cerrarModalesEdicion)}>Cancelar</button>
              <button className="btn" onClick={() => void guardarFicha()}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      {formaSubtipo && (
        <div className="catalogo-modal-overlay" onClick={() => solicitar(cerrarModalesEdicion)}>
          <div className="catalogo-modal" onClick={(event) => event.stopPropagation()}>
            <h3>{formaSubtipo.id ? 'Editar subtipo' : 'Nuevo subtipo'}</h3>
            <label className="catalogo-campo">Sección
              <select value={formaSubtipo.seccionId} onChange={(e) => setFormaSubtipo({ ...formaSubtipo, seccionId: e.target.value })} disabled={Boolean(formaSubtipo.id)}>
                {secciones.map((seccion) => <option key={seccion.id} value={seccion.id}>{seccion.nombre}</option>)}
              </select>
            </label>
            <label className="catalogo-campo">Nombre
              <input type="text" value={formaSubtipo.nombre} onChange={(e) => setFormaSubtipo({ ...formaSubtipo, nombre: e.target.value })} />
            </label>
            {!formaSubtipo.id && (
              <label className="catalogo-campo">Clave (opcional)
                <input type="text" value={formaSubtipo.clave} onChange={(e) => setFormaSubtipo({ ...formaSubtipo, clave: e.target.value })} />
              </label>
            )}
            <div className="catalogo-acciones">
              <button className="btn" onClick={() => solicitar(cerrarModalesEdicion)}>Cancelar</button>
              <button className="btn" onClick={() => void guardarSubtipo()}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      {correccion && (
        <div className="catalogo-modal-overlay" onClick={() => solicitar(cerrarModalesEdicion)}>
          <div className="catalogo-modal" onClick={(event) => event.stopPropagation()}>
            <h3>Corregir propuesta IA</h3>
            <label className="catalogo-campo">Subtipo
              <select value={correccion.subtipoId} onChange={(e) => setCorreccion({ ...correccion, subtipoId: e.target.value })}>
                <option value="">Sin subtipo</option>
                {subtipos.map((subtipo) => <option key={subtipo.id} value={subtipo.id}>{subtipo.seccion?.nombre} / {subtipo.nombre}</option>)}
              </select>
            </label>
            <label className="catalogo-campo">Longitud
              <select value={correccion.longitudId} onChange={(e) => setCorreccion({ ...correccion, longitudId: e.target.value })}>
                <option value="">Sin longitud</option>
                {longitudes.map((longitud) => <option key={longitud.id} value={longitud.id}>{longitud.nombre}</option>)}
              </select>
            </label>
            <label className="catalogo-campo">Básico
              <select value={correccion.esBasico} onChange={(e) => setCorreccion({ ...correccion, esBasico: e.target.value })}>
                <option value="">No indicar</option>
                <option value="true">Básico</option>
                <option value="false">No básico</option>
              </select>
            </label>
            <div className="catalogo-acciones">
              <button className="btn" onClick={() => solicitar(cerrarModalesEdicion)}>Cancelar</button>
              <button className="btn" onClick={() => void revisarPropuesta(correccion.id, true, correccion)}>Guardar y aceptar</button>
            </div>
          </div>
        </div>
      )}

      {previewIA && (
        <div className="catalogo-modal-overlay" onClick={() => setPreviewIA(null)}>
          <div className="catalogo-modal" onClick={(event) => event.stopPropagation()}>
            <h3>Vista previa IA · {previewIA.procesados} artículos</h3>
            <div className="catalogo-seccion-meta">Proveedor {previewIA.proveedor} · umbral {previewIA.umbral} · modo simulación</div>
            {previewIA.propuestas.map((propuesta: any) => (
              <div key={propuesta.articuloId} className="catalogo-campo">
                <span>{propuesta.codigo} · {propuesta.nombreModelo} · confianza {propuesta.confianza} · {propuesta.destino}</span>
                <span className="catalogo-chip">{propuesta.motivo}</span>
              </div>
            ))}
            <div className="catalogo-acciones">
              <button className="btn" onClick={() => setPreviewIA(null)}>Cerrar</button>
              <button className="btn" onClick={() => void ejecutarIA()} disabled={!esGestor}>Aplicar ahora</button>
            </div>
          </div>
        </div>
      )}
      {dialogo}
    </div>
  );
};
