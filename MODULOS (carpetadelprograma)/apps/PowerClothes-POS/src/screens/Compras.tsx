import React, { useState, useEffect, useRef } from 'react';
import './Compras.css';
import { toast } from '../components/ToastNotification';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { SectionCard } from '../components/common/SectionCard';
import { MensajeVacio } from '../components/common/MensajeVacio';
import { BadgeEstado } from '../components/common/BadgeEstado';
import { BtnIcon } from '../components/common/BtnIcon';
import { articulos, catalogos, compras, proveedores, type Articulo, type CatalogoTemporada, type FamiliaTallasArticulo } from '../api/endpoints';
import { Barcode39 } from '../components/Barcode39';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';
import { Dialogo } from '../components/Dialogo';

interface Compra {
  id: string;
  referencia: string;
  proveedor: string;
  total: string;
  estado: string;
  fecha: string;
  lineas: Array<{ codigo: string; nombre: string; cantidad: number; precioCoste: string }>;
}

interface LineaEtiquetaCompra {
  id: string;
  codigo: string;
  nombre: string;
  talla: string;
  tipoTallaClave: string;
  color: string;
  cantidad: number;
  precioCoste: string;
}

interface PlantillaEtiquetaCompra {
  id: string;
  codigo: string;
  nombre: string;
  etiquetasPorRegistro: number;
}

interface ProveedorSimple {
  id: string;
  nombre: string;
}

interface LineaCompraCaptura {
  id: string;
  codigo: string;
  codigoMadre: string;
  articuloBase: Articulo | null;
  tallas: string[];
  variantes: Record<string, Articulo>;
  cantidades: Record<string, number>;
  precioCoste: number;
  buscando: boolean;
}

const crearLineaCompraCaptura = (): LineaCompraCaptura => ({
  id: crypto.randomUUID(),
  codigo: '',
  codigoMadre: '',
  articuloBase: null,
  tallas: [],
  variantes: {},
  cantidades: {},
  precioCoste: 0,
  buscando: false,
});

export const ComprasScreen: React.FC = () => {
  const [lista, setLista] = useState<Compra[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalEtiquetas, setModalEtiquetas] = useState<{ abierto: boolean; compraId?: string; referencia?: string; lineas?: LineaEtiquetaCompra[] }>({ abierto: false });

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/compras', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setLista(data.map((c: any) => ({
        id: c.id,
        referencia: c.referencia,
        proveedor: c.proveedor?.nombre || '-',
        total: c.total,
        estado: c.estado,
        fecha: c.createdAt,
        lineas: c.lineas?.map((l: any) => ({ codigo: l.articulo?.codigo || '-', nombre: l.articulo?.nombreModelo || '-', cantidad: l.cantidad, precioCoste: l.precioCoste })) || [],
      })));
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setCargando(false);
    }
  };

  const handleValidar = async (id: string) => {
    if (!window.confirm('¿Validar esta compra? Se incrementará el stock.')) return;
    try {
      const token = localStorage.getItem('token');
      await fetch(`/compras/${id}/validar`, { method: 'PUT', headers: { Authorization: `Bearer ${token}` } });
      toast.success('Compra validada');
      cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const handleAnular = async (id: string) => {
    if (!window.confirm('¿Anular esta compra?')) return;
    try {
      const token = localStorage.getItem('token');
      await fetch(`/compras/${id}/anular`, { method: 'PUT', headers: { Authorization: `Bearer ${token}` } });
      toast.success('Compra anulada');
      cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const handleImprimirEtiquetas = async (id: string, referencia: string) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/compras/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const compra = await res.json();
        setModalEtiquetas({
          abierto: true,
          compraId: id,
          referencia,
          lineas: (compra.lineas || []).map((linea: any) => ({
            id: linea.id,
            codigo: linea.articulo?.codigo || '',
            nombre: linea.articulo?.nombreModelo || '',
            talla: linea.articulo?.tallaValor?.valor || '',
            tipoTallaClave: linea.articulo?.tipoTalla?.clave || '',
            color: linea.articulo?.color?.nombre || '',
            cantidad: Number(linea.cantidad),
            precioCoste: String(linea.precioCoste || ''),
          })),
        });
        return;
      }
    } catch (e: any) {
      // fallback
    }
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/compras/${id}/etiquetas.pdf`, { headers: { Authorization: `Bearer ${token}` } });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast.success('Etiquetas generadas');
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const mandarWeb = async (id: string) => {
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };
      const [websRes, compraRes] = await Promise.all([fetch('/web/webs', { headers }), fetch(`/compras/${id}`, { headers })]);
      const webs = await websRes.json(); const compra = await compraRes.json();
      const opciones = webs.map((w: any, i: number) => `${i + 1}. ${w.nombre}`).join('\n');
      const eleccion = window.prompt(`¿A qué WEB?\n${opciones}`, '1'); const web = webs[Number(eleccion) - 1];
      if (!web) return;
      const secciones = web.secciones || []; const seccionEleccion = secciones.length ? window.prompt(`Sección (opcional):\n${secciones.map((s: any, i: number) => `${i + 1}. ${s.nombre}`).join('\n')}`, '') : '';
      const seccion = secciones[Number(seccionEleccion) - 1];
      await fetch('/web/preparar', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ articuloIds: compra.lineas.map((l: any) => l.articuloId), webId: web.id, seccionWebId: seccion?.id, estado: 'borrador' }) });
      toast.success('Compra preparada en WEB como borrador');
    } catch (e: any) { toast.error('Error preparando WEB: ' + e.message); }
  };

  const estadoColor = (estado: string) => {
    switch (estado) {
      case 'pendiente': return 'var(--color-hex-ff9800)';
      case 'validada': return 'var(--color-hex-4caf50)';
      case 'anulada': return 'var(--color-hex-f44336)';
      case 'abonada': return 'var(--color-hex-9c27b0)';
      default: return 'var(--color-hex-888)';
    }
  };

  const columnas: ColumnaListado<Compra>[] = [
    { clave: 'referencia', titulo: 'Referencia', valor: (compra) => compra.referencia, ancho: 150 },
    { clave: 'proveedor', titulo: 'Proveedor', valor: (compra) => compra.proveedor, ancho: 220 },
    { clave: 'total', titulo: 'Total', valor: (compra) => Number(compra.total), render: (compra) => `${Number(compra.total).toFixed(2)} €`, ancho: 110 },
    { clave: 'estado', titulo: 'Estado', valor: (compra) => compra.estado, render: (compra) => <BadgeEstado estado={compra.estado} color={compra.estado as any} />, ancho: 120 },
    { clave: 'fecha', titulo: 'Fecha', valor: (compra) => compra.fecha, render: (compra) => new Date(compra.fecha).toLocaleDateString('es-ES'), ancho: 130 },
    { clave: 'lineas', titulo: 'Líneas', valor: (compra) => compra.lineas.length, ancho: 80 },
    {
      clave: 'acciones',
      titulo: 'Acciones',
      valor: () => '',
      render: (compra) => (
        <>
          {compra.estado === 'pendiente' && <>
            <BtnIcon icon="✅" label="Validar" variant="primary" onClick={() => handleValidar(compra.id)} />
            <BtnIcon icon="❌" label="Anular" variant="danger" onClick={() => handleAnular(compra.id)} />
          </>}
          {compra.estado === 'validada' && <>
            <BtnIcon icon="🏷️" label="Etiquetas" variant="ghost" onClick={() => handleImprimirEtiquetas(compra.id, compra.referencia)} />
            <BtnIcon icon="🌐" label="Mandar a la WEB" variant="primary" onClick={() => mandarWeb(compra.id)} />
          </>}
        </>
      ),
      ancho: 240,
    },
  ];

  return (
    <div className="compras-container">
      <PanelTitulo
        titulo="Compras"
        tienda="01"
        caja="01"
        version="0.1.0"
      />

      <div className="compras-toolbar">
        <BtnIcon
          icon="🛒"
          label="Nueva Compra"
          shortcut="Insert"
          variant="primary"
          onClick={() => setModalAbierto(true)}
        />
        <BtnIcon
          icon="🔄"
          label="Actualizar"
          shortcut="F5"
          variant="ghost"
          onClick={cargar}
        />
      </div>

      <div className="compras-grid-container">
        {cargando ? (
          <div className="compras-empty">Cargando compras...</div>
        ) : lista.length === 0 ? (
          <MensajeVacio title="No hay compras" subtitle="No se encontraron compras registradas" />
        ) : (
          <TablaVirtualizada
            filas={lista}
            columnas={columnas}
            claveFila={(compra) => compra.id}
            storageKey="listado-compras"
            onAnadir={() => setModalAbierto(true)}
            onTodas={() => { void cargar(); }}
          />
        )}
      </div>

      {modalAbierto && (
        <NuevaCompraModal onCerrar={() => setModalAbierto(false)} onGuardado={() => { setModalAbierto(false); cargar(); }} />
      )}

      {modalEtiquetas.abierto && modalEtiquetas.compraId && (
        <ImprimirEtiquetasModal
          compraId={modalEtiquetas.compraId}
          referencia={modalEtiquetas.referencia || ''}
          lineas={modalEtiquetas.lineas || []}
          onCerrar={() => setModalEtiquetas({ abierto: false })}
        />
      )}
    </div>
  );
};

const ImprimirEtiquetasModal: React.FC<{ compraId: string; referencia: string; lineas: LineaEtiquetaCompra[]; onCerrar: () => void }> = ({ compraId, referencia, lineas, onCerrar }) => {
  const [plantillas, setPlantillas] = useState<PlantillaEtiquetaCompra[]>([]);
  const [plantillaActivaId, setPlantillaActivaId] = useState('');
  const [cantidadPorLinea, setCantidadPorLinea] = useState<Record<string, number>>(() => {
    const inicial: Record<string, number> = {};
    lineas.forEach((linea) => { inicial[linea.id] = linea.cantidad; });
    return inicial;
  });
  const [empezarDesde, setEmpezarDesde] = useState(1);
  const [calibracionX, setCalibracionX] = useState(0);
  const [calibracionY, setCalibracionY] = useState(0);
  const [impresora, setImpresora] = useState('Predeterminada');
  const [imprimiendo, setImprimiendo] = useState(false);
  const plantillaActiva = plantillas.find((plantilla) => plantilla.id === plantillaActivaId);

  useEffect(() => {
    let activa = true;
    fetch('/etiquetas/plantillas', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error('No se pudieron cargar las plantillas');
        return response.json() as Promise<PlantillaEtiquetaCompra[]>;
      })
      .then((data) => {
        if (!activa) return;
        setPlantillas(data);
        setPlantillaActivaId(data[0]?.id || '');
      })
      .catch((error: Error) => toast.error(error.message));
    return () => { activa = false; };
  }, []);

  const totalEtiquetas = lineas.reduce((total, linea) => total + (cantidadPorLinea[linea.id] || 0) * (linea.tipoTallaClave === 'CAL' ? plantillaActiva?.etiquetasPorRegistro || 1 : 1), 0);
  const lineasConClave = lineas.map((linea) => ({ ...linea, claveFila: linea.id }));
  const columnasEtiquetas: ColumnaListado<(typeof lineasConClave)[number]>[] = [
    { clave: 'codigo', titulo: 'Código', valor: (linea) => linea.codigo, ancho: 120 },
    { clave: 'nombre', titulo: 'Artículo', valor: (linea) => linea.nombre, ancho: 240 },
    { clave: 'talla', titulo: 'Talla', valor: (linea) => linea.talla, ancho: 100 },
    { clave: 'cantidad', titulo: 'Stock/Compra', valor: (linea) => linea.cantidad, ancho: 120 },
    {
      clave: 'etiquetas', titulo: 'Registros a imprimir', valor: (linea) => cantidadPorLinea[linea.claveFila] || 0, ancho: 180,
      render: (linea) => <input className="input num-input" type="number" min={0} max={linea.cantidad} value={cantidadPorLinea[linea.claveFila] || 0} onChange={(event) => setCantidadPorLinea((actual) => ({ ...actual, [linea.claveFila]: Number(event.target.value) }))} />,
    },
  ];

  const imprimir = async () => {
    setImprimiendo(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/compras/${compraId}/etiquetas.pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ plantillaId: plantillaActivaId, cantidadesPorLinea: cantidadPorLinea }),
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const win = window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 15000);
      toast.success('Etiquetas generadas. Se abrirá para imprimir.');
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setImprimiendo(false);
    }
  };

  const hojaDePrueba = () => {
    toast.info('Hoja de prueba generada (vista previa en la misma hoja)');
    imprimir();
  };

  return (
    <div className="modal-overlay" onClick={onCerrar}>
      <div className="modal-card compras-modal" style={{ maxWidth: 900 }} onClick={(e) => e.stopPropagation()}>
        <PanelTitulo titulo="Imprimir Etiquetas" tienda="01" caja="01" version="0.1.0" />

        <div className="modal-form">
          <div className="form-row">
            <div className="form-group" style={{ flex: 2 }}>
              <label>Plantilla</label>
                      <select className="input" value={plantillaActivaId} onChange={(e) => setPlantillaActivaId(e.target.value)}>
                        {plantillas.map((plantilla) => <option key={plantilla.id} value={plantilla.id}>{plantilla.nombre}</option>)}
                      </select>
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Impresora</label>
              <select className="input" value={impresora} onChange={(e) => setImpresora(e.target.value)}>
                <option value="Predeterminada">Predeterminada del sistema</option>
                <option value="Zebra">Zebra</option>
                <option value="A4">A4</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Empezar desde etiqueta N</label>
              <input className="input" type="number" min={1} max={44} value={empezarDesde} onChange={(e) => setEmpezarDesde(Number(e.target.value))} />
            </div>
            <div className="form-group">
              <label>Calibración X (mm)</label>
              <input className="input" type="number" step="0.1" value={calibracionX} onChange={(e) => setCalibracionX(Number(e.target.value))} />
            </div>
            <div className="form-group">
              <label>Calibración Y (mm)</label>
              <input className="input" type="number" step="0.1" value={calibracionY} onChange={(e) => setCalibracionY(Number(e.target.value))} />
            </div>
            <div className="form-group">
              <label>Total etiquetas</label>
              <input className="input" value={totalEtiquetas} readOnly />
            </div>
          </div>

          <SectionCard title={`Líneas de la compra ${referencia}`}>
            <div className="lineas-etiquetas-grid"><TablaVirtualizada filas={lineasConClave} columnas={columnasEtiquetas} claveFila={(linea) => linea.claveFila} storageKey={`lineas-etiquetas-${compraId}`} focusOnMount={false} /></div>
          </SectionCard>

          <SectionCard title="Vista previa (hoja A4 4x11 - 48,5 x 25,4 mm)">
            <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <div style={{ width: 200, height: 106, border: '2px solid var(--color-hex-333)', position: 'relative', background: 'white' }}>
                <div style={{ position: 'absolute', left: 8 + calibracionX * 4, top: 4 + calibracionY * 4, fontSize: 9, fontWeight: 'bold' }}>TALLA</div>
                <div style={{ position: 'absolute', left: 8 + calibracionX * 4, top: 28 + calibracionY * 4, fontSize: 6 }}>1234567890</div>
                <div style={{ position: 'absolute', left: 8 + calibracionX * 4, top: 44 + calibracionY * 4, fontSize: 7 }}>ARTÍCULO</div>
                <div style={{ position: 'absolute', left: 8 + calibracionX * 4, top: 76 + calibracionY * 4, fontSize: 10, fontWeight: 'bold' }}>29.99€</div>
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-hex-666)', lineHeight: 1.6 }}>
                <p><strong>Formato:</strong> 4 columnas × 11 filas = 44 etiquetas por hoja</p>
                <p><strong>Medidas:</strong> 48,5 × 25,4 mm</p>
                <p><strong>Empezar desde:</strong> Etiqueta {empezarDesde}</p>
                <p><strong>Calibración:</strong> X={calibracionX}mm, Y={calibracionY}mm</p>
                <p><strong>Impresora:</strong> {impresora}</p>
              </div>
            </div>
          </SectionCard>
        </div>

        <div className="modal-actions">
          <button className="btn" onClick={onCerrar}>Cancelar</button>
          <button className="btn" onClick={hojaDePrueba}>Hoja de prueba</button>
          <button className="btn btn-primary" onClick={imprimir} disabled={imprimiendo || totalEtiquetas === 0 || !plantillaActivaId}>
            {imprimiendo ? 'Generando...' : `🖨️ Imprimir ${totalEtiquetas} etiqueta(s)`}
          </button>
        </div>
      </div>
    </div>
  );
};

const NuevaCompraModal: React.FC<{ onCerrar: () => void; onGuardado: () => void }> = ({ onCerrar, onGuardado }) => {
  const [proveedorId, setProveedorId] = useState('');
  const [proveedores, setProveedores] = useState<ProveedorSimple[]>([]);
  const [temporadas, setTemporadas] = useState<CatalogoTemporada[]>([]);
  const [temporadaId, setTemporadaId] = useState('');
  const [frecuencia, setFrecuencia] = useState<2 | 4 | 12>(2);
  const [anioGenerar, setAnioGenerar] = useState(new Date().getFullYear());
  const [lineas, setLineas] = useState<LineaCompraCaptura[]>([crearLineaCompraCaptura()]);
  const [dialogoSalida, setDialogoSalida] = useState<'aceptar' | 'cancelar' | null>(null);
  const tablaLineasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cargarProveedores();
    void cargarTemporadas();
  }, []);

  useEffect(() => {
    if (dialogoSalida) return;
    const manejarEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setDialogoSalida('cancelar');
    };
    window.addEventListener('keydown', manejarEscape);
    return () => window.removeEventListener('keydown', manejarEscape);
  }, [dialogoSalida]);

  const cargarProveedores = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/proveedores', { headers: { Authorization: `Bearer ${token}` } });
      setProveedores(await res.json());
    } catch (e: any) {
      toast.error('Error cargando proveedores');
    }
  };

  const cargarTemporadas = async (frecuenciaActual: number = frecuencia) => {
    try {
      const actual = await catalogos.temporadaActual(frecuenciaActual);
      const lista = await catalogos.temporadas();
      setTemporadas(lista);
      setTemporadaId((idActual) => idActual || actual.id);
    } catch (e: any) {
      toast.error(e.message || 'Error cargando temporadas');
    }
  };

  const cambiarFrecuencia = async (valor: number) => {
    const nuevaFrecuencia = Number(valor) as 2 | 4 | 12;
    setFrecuencia(nuevaFrecuencia);
    setTemporadaId('');
    await cargarTemporadas(nuevaFrecuencia);
  };

  const generarTemporadas = async () => {
    try {
      const generadas = await catalogos.generarTemporadas(anioGenerar, frecuencia);
      setTemporadas(await catalogos.temporadas());
      toast.success(`${generadas.length} temporadas disponibles para ${anioGenerar}`);
      if (!temporadaId && generadas.length) setTemporadaId(generadas[0].id);
    } catch (e: any) {
      toast.error(e.message || 'No se pudieron generar las temporadas');
    }
  };

  const buscarFamilia = async (filaId: string, campo: 'codigo' | 'codigoMadre' = 'codigo') => {
    const fila = lineas.find((linea) => linea.id === filaId);
    const termino = (campo === 'codigoMadre' ? fila?.codigoMadre : fila?.codigo)?.trim();
    if (!termino) return;
    setLineas((actuales) => actuales.map((linea) => linea.id === filaId ? { ...linea, buscando: true } : linea));
    try {
      const familia: FamiliaTallasArticulo | null = await articulos.buscarSeriePorCodigo(termino);
      if (!familia) {
        toast.error(`No se encontró el artículo ${termino}`);
        setLineas((actuales) => actuales.map((linea) => linea.id === filaId ? { ...linea, buscando: false } : linea));
        return;
      }
      const variantes = Object.fromEntries(familia.variantes.map((articulo) => [articulo.tallaValor.valor, articulo]));
      const tallas = familia.tallas;
      setLineas((actuales) => actuales.map((linea) => linea.id === filaId
        ? {
            ...linea,
            codigo: familia.base.codigoBarras || familia.base.codigo,
            codigoMadre: familia.base.codigoMadre || linea.codigoMadre,
            articuloBase: familia.base,
            tallas,
            variantes,
            cantidades: {},
            precioCoste: Number(familia.base.precioCoste),
            buscando: false,
          }
        : linea));
      requestAnimationFrame(() => tablaLineasRef.current?.querySelector<HTMLInputElement>(`[data-fila="${filaId}"][data-columna="talla-0"]`)?.focus());
    } catch (error: any) {
      toast.error(error.message || `No se pudo buscar el artículo ${termino}`);
      setLineas((actuales) => actuales.map((linea) => linea.id === filaId ? { ...linea, buscando: false } : linea));
    }
  };

  const agregarLinea = () => {
    setLineas((actuales) => [...actuales, crearLineaCompraCaptura()]);
  };

  const enfocarCelda = (filaId: string, columna: string) => {
    requestAnimationFrame(() => tablaLineasRef.current?.querySelector<HTMLInputElement>(`[data-fila="${filaId}"][data-columna="${columna}"]`)?.focus());
  };

  const manejarTeclaCelda = (event: React.KeyboardEvent<HTMLInputElement>, filaIndex: number, columnaIndex: number, filaId: string, columnaId: string) => {
    if (event.key === 'F2') {
      event.preventDefault();
      event.currentTarget.focus();
    } else if (event.key === 'Tab' && columnaIndex <= 1 && !event.shiftKey) {
      event.preventDefault();
      void buscarFamilia(filaId, columnaId === 'codigoMadre' ? 'codigoMadre' : 'codigo');
    } else if (event.key === 'Enter' || event.key === 'ArrowDown') {
      event.preventDefault();
      const siguienteFila = lineas[filaIndex + 1];
      if (siguienteFila) enfocarCelda(siguienteFila.id, columnaId);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const filaAnterior = lineas[filaIndex - 1];
      if (filaAnterior) enfocarCelda(filaAnterior.id, columnaId);
    } else if (event.key === 'ArrowRight' && columnaIndex === 0) {
      event.preventDefault();
      enfocarCelda(filaId, 'codigoMadre');
    } else if (event.key === 'ArrowRight' && columnaIndex > 0 && columnaIndex <= (lineas[filaIndex]?.tallas.length ?? 0)) {
      event.preventDefault();
      enfocarCelda(filaId, `talla-${columnaIndex - 1}`);
    } else if (event.key === 'ArrowLeft' && columnaIndex === 1) {
      event.preventDefault();
      enfocarCelda(filaId, 'codigo');
    } else if (event.key === 'ArrowLeft' && columnaIndex > 1) {
      event.preventDefault();
      enfocarCelda(filaId, `talla-${columnaIndex - 2}`);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setDialogoSalida('cancelar');
    }
  };

  const actualizarCantidad = (filaId: string, talla: string, cantidad: number) => {
    setLineas((actuales) => actuales.map((linea) => linea.id === filaId
      ? { ...linea, cantidades: { ...linea.cantidades, [talla]: Math.max(0, Math.trunc(cantidad || 0)) } }
      : linea));
  };

  const actualizarPrecioCoste = (filaId: string, precioCoste: number) => {
    setLineas((actuales) => actuales.map((linea) => linea.id === filaId ? { ...linea, precioCoste } : linea));
  };

  const solicitarGuardado = () => {
    if (!proveedorId) { toast.error('Selecciona un proveedor'); return; }
    if (!temporadaId) { toast.error('Selecciona la temporada de la compra'); return; }
    const lineasValidas = lineas.flatMap((linea) => linea.tallas.flatMap((talla) => {
      const cantidad = linea.cantidades[talla] || 0;
      const articulo = linea.variantes[talla];
      return articulo && cantidad > 0 ? [{ articuloId: articulo.id, cantidad, precioCoste: linea.precioCoste }] : [];
    }));
    if (lineasValidas.length === 0) { toast.error('Añade al menos una línea'); return; }
    setDialogoSalida('aceptar');
  };

  const guardarCompra = async () => {
    const lineasValidas = lineas.flatMap((linea) => linea.tallas.flatMap((talla) => {
      const cantidad = linea.cantidades[talla] || 0;
      const articulo = linea.variantes[talla];
      return articulo && cantidad > 0 ? [{ articuloId: articulo.id, cantidad, precioCoste: linea.precioCoste, temporadaId }] : [];
    }));
    try {
      await compras.crear({
        proveedorId,
        referencia: `CMP-${Date.now()}`,
        ivaPct: 21,
        temporadaId,
        lineas: lineasValidas,
      });
      toast.success('Compra creada');
      onGuardado();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  return (
    <div className="modal-overlay" data-esc-handler onClick={(event) => event.target === event.currentTarget && setDialogoSalida('cancelar')}>
      <div className="modal-card compras-modal" onClick={(e) => e.stopPropagation()}>
        <PanelTitulo titulo="Nueva Compra" tienda="01" caja="01" version="0.1.0" />
        <button className="compras-modal__cerrar" type="button" aria-label="Salir" onClick={() => setDialogoSalida('cancelar')}>×</button>

        <div className="modal-form">
          <div className="form-row">
            <div className="form-group">
              <label>Proveedor</label>
              <select className="input" value={proveedorId} onChange={(e) => setProveedorId(e.target.value)}>
                <option value="">Seleccionar...</option>
                {proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Temporada de la compra</label>
              <select className="input" value={temporadaId} onChange={(e) => setTemporadaId(e.target.value)}>
                <option value="">Seleccionar...</option>
                {temporadas.map(t => <option key={t.id} value={t.id}>{t.nombre} ({t.clave}) · {t.frecuencia}/año</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Periodos al año</label>
              <select className="input" value={frecuencia} onChange={(e) => void cambiarFrecuencia(Number(e.target.value))}>
                <option value={2}>2 · Semestres</option>
                <option value={4}>4 · Trimestres</option>
                <option value={12}>12 · Meses</option>
              </select>
            </div>
            <div className="form-group">
              <label>Año</label>
              <input className="input" type="number" min={2000} max={2100} value={anioGenerar} onChange={(e) => setAnioGenerar(Number(e.target.value))} />
            </div>
            <div className="form-group">
              <label>&nbsp;</label>
              <button className="btn" type="button" onClick={() => void generarTemporadas()}>Generar</button>
            </div>
          </div>

          <div className="lineas-section">
            <h3>Líneas de artículos</h3>
            <div className="lineas-captura-scroll">
              <div className="lineas-captura" ref={tablaLineasRef}>
                {lineas.map((linea, filaIndex) => {
                  const columnas = `minmax(150px, 1.1fr) minmax(150px, 1.1fr) minmax(180px, 1.4fr) minmax(110px, .8fr) minmax(120px, .8fr) minmax(100px, .7fr) repeat(${linea.tallas.length}, minmax(72px, .55fr))`;
                  return (
                    <section className="compra-familia" key={linea.id}>
                      <div className="compra-familia__cabecera" style={{ gridTemplateColumns: columnas }}>
                        <span>Código / EAN</span><span>Código madre</span><span>Modelo</span><span>Color</span><span>Proveedor</span><span>Coste</span>
                        {linea.tallas.map((talla) => <span key={talla}>{talla}</span>)}
                      </div>
                      <div className="compra-familia__fila" style={{ gridTemplateColumns: columnas }}>
                        <input className="input" data-fila={linea.id} data-columna="codigo" value={linea.codigo} placeholder="6xxxxx" onChange={(event) => setLineas((actuales) => actuales.map((item) => item.id === linea.id ? { ...item, codigo: event.target.value, articuloBase: null, tallas: [], variantes: {}, cantidades: {} } : item))} onKeyDown={(event) => manejarTeclaCelda(event, filaIndex, 0, linea.id, 'codigo')} />
                        <input className="input" data-fila={linea.id} data-columna="codigoMadre" value={linea.codigoMadre} placeholder="Madre (opcional)" title="Alfanumérico libre según marca. Permite localizar la familia sin duplicados." onChange={(event) => setLineas((actuales) => actuales.map((item) => item.id === linea.id ? { ...item, codigoMadre: event.target.value, articuloBase: null, tallas: [], variantes: {}, cantidades: {} } : item))} onKeyDown={(event) => manejarTeclaCelda(event, filaIndex, 1, linea.id, 'codigoMadre')} />
                        <span className="compra-familia__dato">{linea.articuloBase?.nombreModelo || (linea.buscando ? 'Buscando…' : '')}</span>
                        <span className="compra-familia__dato">{linea.articuloBase?.color.nombre || ''}</span>
                        <span className="compra-familia__dato">{linea.articuloBase?.proveedor || ''}</span>
                        <input className="input" type="number" step="0.01" value={linea.precioCoste} onChange={(event) => actualizarPrecioCoste(linea.id, Number(event.target.value))} />
                        {linea.tallas.map((talla, tallaIndex) => <input key={talla} className="input compra-familia__cantidad" data-fila={linea.id} data-columna={`talla-${tallaIndex}`} type="number" min={0} value={linea.cantidades[talla] || 0} disabled={!linea.variantes[talla]} aria-label={`${linea.articuloBase?.nombreModelo || 'Artículo'} talla ${talla}`} onChange={(event) => actualizarCantidad(linea.id, talla, Number(event.target.value))} onKeyDown={(event) => manejarTeclaCelda(event, filaIndex, tallaIndex + 1, linea.id, `talla-${tallaIndex}`)} />)}
                      </div>
                      <div className="compra-familia__stock" style={{ gridTemplateColumns: columnas }}>
                        <span>Stock disponible</span><span /><span /><span /><span /><span />
                        {linea.tallas.map((talla) => <strong key={talla}>{linea.variantes[talla]?.stockActual ?? '—'}</strong>)}
                      </div>
                      <div className="compra-familia__pie">
                        <span>{linea.articuloBase ? `${linea.articuloBase.tipoTalla.nombre} · ${linea.tallas.length} tallas · Madre: ${linea.articuloBase.codigoMadre || '-'}` : 'Escanea código, EAN o código madre y pulsa Tab'}</span>
                        <button className="btn btn-danger btn-sm" onClick={() => setLineas((actuales) => actuales.filter((item) => item.id !== linea.id))}>Eliminar fila</button>
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
            <button className="btn" onClick={agregarLinea}>+ Añadir línea</button>
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={() => setDialogoSalida('cancelar')}>Salir</button>
          <button className="btn btn-primary" onClick={solicitarGuardado}>Validar y salir</button>
        </div>
      </div>
      {dialogoSalida && (
        <Dialogo
          titulo="Confirmar salida"
          mensaje={dialogoSalida === 'aceptar' ? '¿Estás seguro de salir aceptando los cambios?' : '¿Estás seguro de salir cancelando los cambios?'}
          textoAceptar="Sí"
          textoCancelar="No"
          onAceptar={() => {
            const modo = dialogoSalida;
            setDialogoSalida(null);
            if (modo === 'aceptar') void guardarCompra();
            else onCerrar();
          }}
          onCancelar={() => setDialogoSalida(null)}
        />
      )}
    </div>
  );
};
