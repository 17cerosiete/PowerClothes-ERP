import React, { useState, useEffect, useRef } from 'react';
import './Articulos.css';
import { articulos, catalogos, documentos, maestros, Articulo, ArticuloTalla, Catalogo } from '../api/endpoints';
import { toast } from '../components/ToastNotification';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { SectionCard } from '../components/common/SectionCard';
import { MensajeVacio } from '../components/common/MensajeVacio';
import { BadgeEstado } from '../components/common/BadgeEstado';
import { BtnIcon } from '../components/common/BtnIcon';
import { CampoCatalogo } from '../components/CampoCatalogo';
import { interpretarBusqueda, normalizarBusqueda } from '../services/busqueda';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';
import { ArticuloFicha } from './ArticuloFicha';
import { Dialogo } from '../components/Dialogo';
import { ImportarCsvModal } from '../components/ImportarCsvModal';
import { useCambiosSinGuardar } from '../hooks/useCambiosSinGuardar';

interface ArticulosScreenProps {
  onBack?: () => void;
}

interface ArticuloForm {
  codigo: string;
  codigoBarras: string;
  codigoMadre: string;
  nombreModelo: string;
  descripcion: string;
  referencia: string;
  notas: string;
  precioCoste: string;
  precioVenta: string;
  precioRebaja: string;
  ivaPct: string;
  stockInicial: string;
  proveedor: string;
  fotoUrl: string;
  marca: string;
  colorFabricante: string;
  grupo: string;
  seccion: string;
  color: string;
  tipoTalla: string;
  tallaValor: string;
  temporada: string;
}

const ARTICULO_UI_TEST: Articulo = {
  id: 'ui-test-articulo', codigo: 'ART-0001', codigoBarras: '840000000001', codigoMadre: 'CAMISA-MUESTRA', nombreModelo: 'Camisa de muestra',
  descripcion: 'Artículo de muestra para comparar la pantalla de ficha.', referencia: 'REF-0001', notas: 'Datos locales de comparación',
  precioCoste: '12.00', margenPct: '50', precioVenta: '24.00', precioRebaja: null, ivaPct: '21', stockActual: 8,
  activo: true, proveedor: 'Proveedor de muestra', fotoUrl: null, marca: 'Power Clothes', colorFabricante: 'Azul',
  grupo: { id: 'grupo-test', clave: 'CAM', nombre: 'Camisas' }, seccion: { id: 'seccion-test', clave: 'HOM', nombre: 'Hombre' },
  color: { id: 'color-test', clave: 'AZU', nombre: 'Azul' }, tipoTalla: { id: 'talla-test', clave: 'LETRA', nombre: 'Letras' },
  tallaValor: { id: 'valor-talla-test', valor: 'M' }, temporada: { id: 'temporada-test', clave: 'ACT', nombre: 'Actual' },
};

export const ArticulosScreen: React.FC<ArticulosScreenProps> = ({ onBack }) => {
  const uiTest = new URLSearchParams(window.location.search).get('ui-test') === '1';
  const [lista, setLista] = useState<Articulo[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalImportar, setModalImportar] = useState(false);
  const [editando, setEditando] = useState<Articulo | null>(null);
  const [articuloSeleccionado, setArticuloSeleccionado] = useState<Articulo | null>(null);
  const [articuloEnFila, setArticuloEnFila] = useState<Articulo | null>(null);
  const [articuloParaDesactivar, setArticuloParaDesactivar] = useState<Articulo | null>(null);
  const [catalogosData, setCatalogosData] = useState<{
    grupos: Catalogo[];
    secciones: Catalogo[];
    colores: Catalogo[];
    temporadas: Catalogo[];
    tiposTalla: Catalogo[];
  }>({ grupos: [], secciones: [], colores: [], temporadas: [], tiposTalla: [] });

  const busquedaRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    cargarCatalogos();
  }, []);

  // @@texto@@ se resuelve en el servidor para poder buscar en TODOS los campos,
  // no solo en los que ya están cargados en la pantalla.
  useEffect(() => {
    if (uiTest) return;
    let activo = true;
    if (!busqueda.trim().startsWith('@@')) {
      void cargarArticulos();
      return () => { activo = false; };
    }
    setCargando(true);
    void articulos.filtrar({ q: busqueda })
      .then((datos) => { if (activo) { setLista(datos); setArticuloEnFila(null); } })
      .catch((error: any) => toast.error('Error buscando artículos: ' + error.message))
      .finally(() => { if (activo) setCargando(false); });
    return () => { activo = false; };
  }, [busqueda, mostrarTodos]);

  useEffect(() => {
    const manejarEsc = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (articuloParaDesactivar) {
        event.preventDefault();
        setArticuloParaDesactivar(null);
      } else if (modalAbierto) {
        event.preventDefault();
        setModalAbierto(false);
        setEditando(null);
      } else if (modalImportar) {
        event.preventDefault();
        setModalImportar(false);
      } else if (articuloSeleccionado) {
        event.preventDefault();
        setArticuloSeleccionado(null);
      }
    };
    window.addEventListener('keydown', manejarEsc);
    return () => window.removeEventListener('keydown', manejarEsc);
  }, [articuloParaDesactivar, articuloSeleccionado, modalAbierto, modalImportar]);

  const cargarArticulos = async (todas = mostrarTodos) => {
    if (uiTest) {
      setLista([ARTICULO_UI_TEST]);
      setCargando(false);
      return;
    }
    setCargando(true);
    try {
      const data = await articulos.listar(todas ? {} : { activo: 'true' });
      setLista(data);
      setArticuloEnFila(null);
    } catch (e: any) {
      toast.error('Error cargando artículos: ' + e.message);
    } finally {
      setCargando(false);
    }
  };

  const cargarCatalogos = async () => {
    if (uiTest) return;
    try {
      const [grupos, secciones, colores, temporadas, tiposTalla] = await Promise.all([
        catalogos.grupos(),
        catalogos.secciones(),
        catalogos.colores(),
        catalogos.temporadas(),
        catalogos.tiposTalla(),
      ]);
      setCatalogosData({ grupos, secciones, colores, temporadas, tiposTalla });
    } catch (e: any) {
      toast.error('Error cargando catálogos');
    }
  };

  const filtrados = lista.filter(a => {
    if (!busqueda) return true;
    const { texto, contiene } = interpretarBusqueda(busqueda);
    const valores = [a.codigo, a.codigoBarras, a.codigoMadre, a.referencia, a.nombreModelo, a.descripcion, a.marca, a.proveedor, a.color?.nombre, a.seccion?.nombre, a.temporada?.nombre].map(v => normalizarBusqueda(v || ''));
    return valores.some(v => contiene ? v.includes(texto) : v.startsWith(texto));
  });

  const handleNuevo = () => {
    setEditando(null);
    setModalAbierto(true);
  };

  const handleEditar = (articulo: Articulo) => {
    setEditando(articulo);
    setModalAbierto(true);
  };

  const handleVerFicha = (articulo: Articulo) => {
    setArticuloSeleccionado(articulo);
  };

  const handleImprimirStock = async (articulo: Articulo) => {
    try {
      await documentos.descargar(`/articulos/${articulo.id}/stock.pdf`, `stock-${articulo.codigo}.pdf`);
      toast.success('Informe de stock generado');
    } catch (e: any) {
      toast.error('No se pudo imprimir el stock: ' + e.message);
    }
  };

  const handleEliminar = (articulo: Articulo) => {
    setArticuloParaDesactivar(articulo);
  };

  const confirmarDesactivacion = async () => {
    if (!articuloParaDesactivar) return;
    const articulo = articuloParaDesactivar;
    setArticuloParaDesactivar(null);
    try {
      const token = localStorage.getItem('token');
      const respuesta = await fetch(`/articulos/${articulo.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()).catch(() => ({ borrada: true }));
      toast.success(respuesta.bajada ? 'Artículo dado de baja' : 'Artículo borrado');
      if (articuloSeleccionado?.id === articulo.id) setArticuloSeleccionado(null);
      cargarArticulos();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  useEffect(() => {
    if (!articuloSeleccionado) return;
    const manejarTecla = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'F4') {
        event.preventDefault();
        setArticuloSeleccionado(null);
      } else if (event.key === 'F1') {
        event.preventDefault();
        handleEditar(articuloSeleccionado);
      } else if (event.key === 'F2') {
        event.preventDefault();
        void handleEliminar(articuloSeleccionado);
      }
    };
    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [articuloSeleccionado]);

  const fotoUrlCompleta = (codigoBarras: string | null) => {
    if (!codigoBarras) return '';
    return `file:///C:/Fotos-PS/${codigoBarras}.JPG`;
  };

  const getFotoDisplay = (articulo: Articulo) => {
    if (articulo.fotoUrl) return articulo.fotoUrl;
    if (articulo.codigoBarras) return fotoUrlCompleta(articulo.codigoBarras);
    return '';
  };

  const columnas: ColumnaListado<Articulo>[] = [
    { clave: 'codigo', titulo: 'Código', valor: (a) => a.codigo, ancho: 110 },
    { clave: 'barras', titulo: 'Código barras', valor: (a) => a.codigoBarras || '', ancho: 150 },
    { clave: 'madre', titulo: 'Código madre', valor: (a) => a.codigoMadre || '', ancho: 160 },
    { clave: 'modelo', titulo: 'Modelo', valor: (a) => a.nombreModelo, ancho: 220 },
    { clave: 'grupo', titulo: 'Grupo', valor: (a) => a.grupo?.clave || '', ancho: 100 },
    { clave: 'seccion', titulo: 'Sección', valor: (a) => a.seccion?.clave || '', ancho: 110 },
    { clave: 'color', titulo: 'Color', valor: (a) => a.color?.clave || '', ancho: 100 },
    { clave: 'talla', titulo: 'Talla', valor: (a) => a.tallaValor?.valor || '', ancho: 90 },
    { clave: 'pvp', titulo: 'PVP', valor: (a) => Number(a.precioVenta || 0), render: (a) => `${Number(a.precioVenta || 0).toFixed(2)} €`, ancho: 100 },
    { clave: 'stock', titulo: 'Stock', valor: (a) => a.stockActual || 0, ancho: 90 },
  ];

  return (
    <div className="articulos-container">
      <div className="articulos-listado-view" hidden={Boolean(articuloSeleccionado)}>
      <PanelTitulo
        titulo="Artículos"
        tienda="01"
        caja="01"
        version="0.1.0"
      />

      <div className="articulos-toolbar">
        <strong className="articulos-counter">{filtrados.length.toLocaleString('es-ES')}</strong>
        <input
          ref={busquedaRef}
          type="text"
          className="input articulos-busqueda"
          placeholder="Buscar… use @@texto@@ para contener"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <BtnIcon
          icon="📦"
          label="Nuevo Artículo"
          shortcut="Insert"
          variant="primary"
          onClick={handleNuevo}
        />
        <BtnIcon
          icon="🔄"
          label="Actualizar"
          shortcut="F5"
          variant="ghost"
          onClick={cargarArticulos}
        />
        <BtnIcon
          icon="📥"
          label="Importar CSV"
          shortcut=""
          variant="ghost"
          onClick={() => setModalImportar(true)}
        />
        <BtnIcon
          icon="🖨️"
          label="Imprimir stock"
          shortcut=""
          variant="ghost"
          onClick={() => {
            if (!articuloEnFila) { toast.error('Selecciona un artículo en la lista'); return; }
            void handleImprimirStock(articuloEnFila);
          }}
        />
      </div>

      <div className="articulos-grid-container">
        {cargando ? (
          <div className="articulos-empty">Cargando artículos...</div>
        ) : filtrados.length === 0 ? (
          <MensajeVacio title={busqueda ? 'Sin resultados' : 'No hay artículos'} subtitle="No se encontraron artículos con esos criterios" />
        ) : (
          <TablaVirtualizada
            filas={filtrados}
            columnas={columnas}
            claveFila={(articulo) => articulo.id}
            storageKey="listado-articulos"
            onAbrir={handleVerFicha}
            onSeleccion={setArticuloEnFila}
            onAnadir={handleNuevo}
            onBorrar={handleEliminar}
            onBuscar={() => busquedaRef.current?.focus()}
            onTodas={() => {
              const todas = !mostrarTodos;
              setMostrarTodos(todas);
              void cargarArticulos(todas);
            }}
          />
        )}
      </div>
      </div>

      {articuloSeleccionado && (
        <div className="articulos-ficha-view">
          <div className="articulos-toolbar">
            <BtnIcon
              icon="🖨️"
              label="Imprimir stock"
              shortcut=""
              variant="ghost"
              onClick={() => void handleImprimirStock(articuloSeleccionado)}
            />
          </div>
          <ArticuloFicha
            articulo={articuloSeleccionado}
            foto={getFotoDisplay(articuloSeleccionado)}
            onEditar={() => handleEditar(articuloSeleccionado)}
            onDesactivar={() => { void handleEliminar(articuloSeleccionado); }}
            onVolver={() => setArticuloSeleccionado(null)}
          />
        </div>
      )}

      {modalAbierto && (
        <div className="modal-overlay" onClick={() => setModalAbierto(false)}>
          {
            <ArticuloModal
              articulo={editando}
              catalogos={catalogosData}
              onCerrar={() => { setModalAbierto(false); setEditando(null); }}
              onGuardado={() => { setModalAbierto(false); setEditando(null); setArticuloSeleccionado(null); cargarArticulos(); }}
            />
          }
        </div>
      )}

      {articuloParaDesactivar && (
        <Dialogo
          titulo="Desactivar artículo"
          mensaje={`¿Desactivar el artículo ${articuloParaDesactivar.codigo}?`}
          textoAceptar="Desactivar"
          textoCancelar="Cancelar"
          onAceptar={() => { void confirmarDesactivacion(); }}
          onCancelar={() => setArticuloParaDesactivar(null)}
        />
      )}

      {modalImportar && (
        <ImportarCsvModal
          tipo="articulos"
          onCerrar={() => setModalImportar(false)}
          onImportado={() => { void cargarArticulos(); void cargarCatalogos(); }}
        />
      )}
    </div>
  );
};

const ArticuloModal: React.FC<{ articulo: Articulo | null; catalogos: any; onCerrar: () => void; onGuardado: () => void }> = ({ articulo, catalogos, onCerrar, onGuardado }) => {
  const [form, setForm] = useState<ArticuloForm>({
    codigo: articulo?.codigo || '',
    codigoBarras: articulo?.codigoBarras || '',
    codigoMadre: articulo?.codigoMadre || '',
    nombreModelo: articulo?.nombreModelo || '',
    descripcion: articulo?.descripcion || '',
    referencia: articulo?.referencia || '',
    notas: articulo?.notas || '',
    precioCoste: articulo?.precioCoste || '',
    precioVenta: articulo?.precioVenta || '',
    precioRebaja: articulo?.precioRebaja || '',
    ivaPct: articulo?.ivaPct || '26.2',
    stockInicial: '0',
    proveedor: articulo?.proveedor || '',
    fotoUrl: articulo?.fotoUrl || '',
    marca: articulo?.marca || '',
    colorFabricante: articulo?.colorFabricante || '',
    grupo: articulo?.grupo.clave || '',
    seccion: articulo?.seccion.clave || '',
    color: articulo?.color.clave || '',
    tipoTalla: articulo?.tipoTalla.clave || '',
    tallaValor: articulo?.tallaValor?.valor || '',
    temporada: articulo?.temporada.clave || '',
  });
  const [rapidos, setRapidos] = useState<any[]>([]);
  const [codigoRapido, setCodigoRapido] = useState('');
  const [tallas, setTallas] = useState<ArticuloTalla[]>([]);
  const [tallasEliminadas, setTallasEliminadas] = useState<string[]>([]);
  const [valoresTalla, setValoresTalla] = useState<any[]>([]);
  const { solicitar, dialogo } = useCambiosSinGuardar({ form, codigoRapido, tallas }, onCerrar, true);

  useEffect(() => {
    maestros.listar('codigos-rapidos')
      .then((datos) => setRapidos(datos.filter((d) => d.activo !== false)))
      .catch(() => setRapidos([]));
    maestros.listar('valores-talla')
      .then((datos) => setValoresTalla(datos.filter((d) => d.activo !== false)))
      .catch(() => setValoresTalla([]));
  }, []);

  useEffect(() => {
    setTallasEliminadas([]);
    if (!articulo) { setTallas([]); return; }
    void articulos.listarTallas(articulo.id)
      .then((datos) => setTallas(datos))
      .catch(() => setTallas([]));
  }, [articulo?.id]);

  const handleChange = (campo: string, valor: string) => {
    setForm(prev => ({ ...prev, [campo]: valor }));
  };

  const tipoTallaId = (catalogos.tiposTalla as Catalogo[]).find((tipo) => tipo.clave === form.tipoTalla)?.id || '';
  const valoresDelTipo = valoresTalla.filter((valor) => valor.tipoTallaId === tipoTallaId);

  const agregarTalla = () => {
    const valor = valoresDelTipo[0];
    if (!valor) { toast.error('Crea primero los valores de esa talla en Maestros'); return; }
    if (tallas.some((talla) => talla.tallaValorId === valor.id)) { toast.error('Esa talla ya está en el artículo'); return; }
    setTallas((actuales) => [...actuales, {
      id: '', articuloId: articulo?.id || '', tallaValorId: valor.id, tallaValor: { id: valor.id, valor: valor.valor },
      codigo: `${form.codigo}-${valor.valor}`, codigoMadre: form.codigo || null, codigoBarras: null,
      stockActual: 0, activo: true,
    }]);
  };

  const cambiarTalla = (indice: number, campo: keyof ArticuloTalla, valor: any) => {
    setTallas((actuales) => actuales.map((talla, i) => i === indice ? { ...talla, [campo]: valor } : talla));
  };

  const quitarTalla = (indice: number) => {
    const talla = tallas[indice];
    if (!talla) return;
    if (talla.id) setTallasEliminadas((actuales) => [...actuales, talla.id]);
    setTallas((actuales) => actuales.filter((_, i) => i !== indice));
  };

  const aplicarCodigoRapido = (valor: string) => {
    const alias = valor.trim().toUpperCase();
    setCodigoRapido(alias);
    if (!alias) return;
    const filas = rapidos.filter((d) => d.alias.toUpperCase() === alias);
    if (filas.length === 0) return;
    const destinos: Record<string, string> = {
      seccion: 'seccion', nombre: 'nombreModelo', marca: 'marca', color: 'color',
      grupo: 'grupo', tipoTalla: 'tipoTalla', talla: 'tallaValor', tallaValor: 'tallaValor',
      temporada: 'temporada', codigoBarras: 'codigoBarras', referencia: 'referencia',
      descripcion: 'descripcion', observaciones: 'notas',
    };
    setForm((prev) => {
      const siguiente = { ...prev };
      filas.forEach((fila) => {
        const destino = destinos[fila.campo] || fila.campo;
        if (destino in siguiente) (siguiente as any)[destino] = fila.valor;
      });
      return siguiente;
    });
    toast.success(`Código ${alias} aplicado`);
  };

  const handleGuardar = async () => {
    if (!form.codigo || !form.nombreModelo || !form.precioCoste) {
      toast.error('Código, nombre y precio coste son obligatorios');
      return;
    }

    const data = {
      codigo: form.codigo,
      codigoBarras: form.codigoBarras || null,
      codigoMadre: form.codigoMadre.trim().toUpperCase() || null,
      nombreModelo: form.nombreModelo,
      descripcion: form.descripcion || null,
      referencia: form.referencia || null,
      notas: form.notas || null,
      precioCoste: Number(form.precioCoste),
      precioVenta: form.precioVenta ? Number(form.precioVenta) : null,
      precioRebaja: form.precioRebaja ? Number(form.precioRebaja) : null,
      ivaPct: Number(form.ivaPct),
      proveedor: form.proveedor || null,
      fotoUrl: form.fotoUrl || null,
      marca: form.marca || null,
      colorFabricante: form.colorFabricante || null,
      grupo: { connect: { clave: form.grupo } },
      seccion: { connect: { clave: form.seccion } },
      color: { connect: { clave: form.color } },
      tipoTalla: { connect: { clave: form.tipoTalla } },
      temporada: { connect: { clave: form.temporada } },
    };

    try {
      const token = localStorage.getItem('token');
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
      const url = articulo ? `/articulos/${articulo.id}` : '/articulos';
      const respuesta = await fetch(url, { method: articulo ? 'PUT' : 'POST', headers, body: JSON.stringify(data) });
      if (!respuesta.ok) {
        const error = await respuesta.json().catch(() => ({}));
        throw new Error(error.message || 'No se pudo guardar el artículo');
      }
      const guardado = await respuesta.json();
      const idArticulo: string = articulo?.id || guardado.id;
      for (const tallaId of tallasEliminadas) await articulos.borrarTalla(idArticulo, tallaId);
      for (const talla of tallas) {
        if (talla.id) {
          await articulos.actualizarTalla(idArticulo, talla.id, { codigo: talla.codigo, codigoMadre: talla.codigoMadre });
        } else {
          await articulos.crearTalla(idArticulo, {
            tallaValorId: talla.tallaValorId,
            codigo: talla.codigo,
            codigoMadre: talla.codigoMadre,
            stockActual: talla.stockActual,
          });
        }
      }
      toast.success(articulo ? 'Artículo actualizado' : 'Artículo creado');
      onGuardado();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  return (
    <>
    <div className="modal-overlay" onClick={() => solicitar(onCerrar)}>
      <div className="modal-card ficha-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ficha-header">
          <h2 className="ficha-titulo">{articulo ? 'Editar Artículo' : 'Nuevo Artículo'}</h2>
          <span className="ficha-codigo">{form.codigo || 'Nuevo'}</span>
        </div>

        <div className="ficha-contenido">
          <div className="ficha-form">
            <div className="form-row">
              <div className="form-group">
                <label>Código rápido</label>
                <input
                  className="input"
                  list="codigos-rapidos"
                  value={codigoRapido}
                  placeholder="CMT, CAMIS, LR, TR..."
                  onChange={(e) => aplicarCodigoRapido(e.target.value)}
                />
                <datalist id="codigos-rapidos">
                  {rapidos.map((d) => <option key={d.id} value={d.alias}>{d.descripcion || d.campo + ': ' + d.valor}</option>)}
                </datalist>
                <small>Escribe el código y se rellenan los campos</small>
              </div>
              <div className="form-group">
                <label>Código *</label>
                <input className="input" value={form.codigo} onChange={(e) => handleChange('codigo', e.target.value)} />
              </div>
              <div className="form-group">
                <label>Código Barras</label>
                <input className="input" value={form.codigoBarras} onChange={(e) => handleChange('codigoBarras', e.target.value)} />
              </div>
              <div className="form-group">
                <label>Código Madre</label>
                <input className="input" value={form.codigoMadre} onChange={(e) => handleChange('codigoMadre', e.target.value)} placeholder="Ej. ABC123" title="Alfanumérico libre: letras y números, longitud según cada marca. No puede repetirse." />
                <small>Libre según marca · no repetido</small>
              </div>
              <div className="form-group wide">
                <label>Modelo *</label>
                <input className="input" value={form.nombreModelo} onChange={(e) => handleChange('nombreModelo', e.target.value)} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Referencia</label>
                <input className="input" value={form.referencia} onChange={(e) => handleChange('referencia', e.target.value)} placeholder="REF-001" />
              </div>
              <div className="form-group">
                <label>Precio Compra *</label>
                <input className="input" type="number" step="0.01" value={form.precioCoste} onChange={(e) => handleChange('precioCoste', e.target.value)} />
              </div>
              <div className="form-group">
                <label>Precio Venta</label>
                <input className="input" type="number" step="0.01" value={form.precioVenta} onChange={(e) => handleChange('precioVenta', e.target.value)} />
              </div>
              <div className="form-group">
                <label>Precio Rebaja</label>
                <input className="input" type="number" step="0.01" value={form.precioRebaja} onChange={(e) => handleChange('precioRebaja', e.target.value)} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>IVA % (def: 26.2)</label>
                <input className="input" type="number" step="0.1" value={form.ivaPct} onChange={(e) => handleChange('ivaPct', e.target.value)} />
              </div>
              {!articulo && (
                <div className="form-group">
                  <label>Stock Inicial</label>
                  <input className="input" type="number" value={form.stockInicial} onChange={(e) => handleChange('stockInicial', e.target.value)} />
                </div>
              )}
              <div className="form-group">
                <label>Proveedor</label>
                <input className="input" value={form.proveedor} onChange={(e) => handleChange('proveedor', e.target.value)} />
              </div>
              <div className="form-group">
                <label>Marca</label>
                <input className="input" value={form.marca} onChange={(e) => handleChange('marca', e.target.value)} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group wide">
                <label>Notas</label>
                <input className="input" value={form.notas} onChange={(e) => handleChange('notas', e.target.value)} placeholder="Notas libres..." />
              </div>
              <div className="form-group wide">
                <label>Ruta Foto</label>
                <input className="input" value={form.fotoUrl} onChange={(e) => handleChange('fotoUrl', e.target.value)} placeholder="C:\Fotos-PS\<codigo>.JPG" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group wide">
                <label>Descripción</label>
                <input className="input" value={form.descripcion} onChange={(e) => handleChange('descripcion', e.target.value)} />
              </div>
              <div className="form-group">
                <label>Color Fabricante</label>
                <input className="input" value={form.colorFabricante} onChange={(e) => handleChange('colorFabricante', e.target.value)} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Color</label>
                <CampoCatalogo value={form.color} opciones={catalogos.colores} onChange={v => handleChange('color', v)} onSelect={c => handleChange('color', c.clave || c.nombre)} />
              </div>
              <div className="form-group">
                <label>Grupo</label>
                <CampoCatalogo value={form.grupo} opciones={catalogos.grupos} onChange={v => handleChange('grupo', v)} onSelect={g => handleChange('grupo', g.clave || g.nombre)} />
              </div>
              <div className="form-group">
                <label>Sección</label>
                <CampoCatalogo value={form.seccion} opciones={catalogos.secciones} onChange={v => handleChange('seccion', v)} onSelect={s => handleChange('seccion', s.clave || s.nombre)} />
              </div>
              <div className="form-group">
                <label>Series</label>
                <CampoCatalogo value={form.tipoTalla} opciones={catalogos.tiposTalla} onChange={v => handleChange('tipoTalla', v)} onSelect={t => handleChange('tipoTalla', t.clave || t.nombre)} />
              </div>
              <div className="form-group">
                <label>Temporada</label>
                <CampoCatalogo value={form.temporada} opciones={catalogos.temporadas} onChange={v => handleChange('temporada', v)} onSelect={t => handleChange('temporada', t.clave || t.nombre)} />
              </div>
            </div>

            <div className="tallas-bloque">
              <div className="tallas-cabecera">
                <strong>Tallas del artículo</strong>
                <button type="button" className="btn" onClick={agregarTalla}>Añadir talla</button>
              </div>
              <table className="tallas-tabla">
                <thead>
                  <tr><th>Talla</th><th>Código</th><th>Código madre</th><th>Stock</th><th></th></tr>
                </thead>
                <tbody>
                  {tallas.length === 0 && (
                    <tr><td colSpan={5}>Sin tallas. El stock queda a 0.</td></tr>
                  )}
                  {tallas.map((talla, indice) => (
                    <tr key={talla.id || `${talla.tallaValorId}-${indice}`}>
                      <td>{talla.tallaValor?.valor || valoresTalla.find((valor) => valor.id === talla.tallaValorId)?.valor || ''}</td>
                      <td><input className="input" value={talla.codigo} onChange={(e) => cambiarTalla(indice, 'codigo', e.target.value)} /></td>
                      <td><input className="input" value={talla.codigoMadre || ''} onChange={(e) => cambiarTalla(indice, 'codigoMadre', e.target.value)} /></td>
                      <td>
                        <input
                          className="input"
                          type="number"
                          min="0"
                          disabled={Boolean(talla.id)}
                          title={talla.id ? 'El stock se cambia con movimientos' : 'Stock inicial de esta talla'}
                          value={talla.stockActual}
                          onChange={(e) => cambiarTalla(indice, 'stockActual', Number(e.target.value))}
                        />
                      </td>
                      <td><button type="button" className="btn" onClick={() => quitarTalla(indice)}>Quitar</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <small>El stock total del artículo es la suma de todas las tallas.</small>
            </div>
          </div>

          <div className="ficha-foto">
            <div className="foto-container">
              {form.fotoUrl ? (
                <img
                  src={form.fotoUrl}
                  alt={form.nombreModelo}
                  className="foto-img"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              ) : (
                <div className="foto-placeholder">Sin foto</div>
              )}
            </div>
            <div className="foto-ruta">
              <small>Ruta: {form.fotoUrl || 'No definida'}</small>
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button className="btn" onClick={() => solicitar(onCerrar)}>Cancelar (Esc)</button>
          <button className="btn btn-primary" onClick={handleGuardar}><span className="icon">💾</span> Guardar (Intro)</button>
        </div>
      </div>
    </div>
    {dialogo}
    </>
  );
};
