import React, { useState, useEffect, useRef } from 'react';
import './Compras.css';
import { toast } from '../components/ToastNotification';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { SectionCard } from '../components/common/SectionCard';
import { MensajeVacio } from '../components/common/MensajeVacio';
import { BadgeEstado } from '../components/common/BadgeEstado';
import { BtnIcon } from '../components/common/BtnIcon';
import { articulos, catalogos, compras, documentos, proveedores, type Articulo, type CatalogoTemporada, type FamiliaTallasArticulo } from '../api/endpoints';
import { Barcode39 } from '../components/Barcode39';
import { TablaVirtualizada, type ColumnaListado } from '../components/TablaVirtualizada';
import { useCambiosSinGuardar } from '../hooks/useCambiosSinGuardar';

interface Compra {
  id: string;
  referencia: string;
  proveedor: string;
  total: string;
  estado: string;
  fecha: string;
  pedidas: number;
  recibido: number;
  pendientes: number;
  lineas: Array<{ codigo: string; nombre: string; cantidad: number; recibido: number; precioCoste: string }>;
}

interface LineaEtiquetaCompra {
  id: string;
  codigo: string;
  nombre: string;
  talla: string;
  tipoTallaClave: string;
  color: string;
  cantidad: number;
  recibido: number;
  pendiente: number;
  precioCoste: string;
}

interface LineaRecibirCompra {
  id: string;
  articuloId: string;
  codigo: string;
  nombre: string;
  talla: string;
  cantidad: number;
  recibido: number;
  recibirAhora: number;
  stockActual: number;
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

interface LineaEdicionCompra {
  id: string;
  articuloId: string;
  articuloTallaId?: string | null;
  cantidad: number;
  precioCoste: number;
  descuentoPct: number;
  temporadaId: string;
}

interface LineaCompraCaptura {
  id: string;
  codigo: string;
  codigoMadre: string;
  articuloBase: Articulo | null;
  tallas: string[];
  variantes: Record<string, Articulo>;
  cantidades: Record<string, number>;
  recibidos: Record<string, number>;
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
  recibidos: {},
  precioCoste: 0,
  buscando: false,
});

export const ComprasScreen: React.FC = () => {
  const [lista, setLista] = useState<Compra[]>([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [seleccionada, setSeleccionada] = useState<Compra | null>(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [modalEtiquetas, setModalEtiquetas] = useState<{ abierto: boolean; compraId?: string; referencia?: string; lineas?: LineaEtiquetaCompra[] }>({ abierto: false });
  const [modalRecibirId, setModalRecibirId] = useState<string | null>(null);

  useEffect(() => { void cargar(); }, [busqueda]);

  const mapearCompra = (c: any): Compra => {
    const lineas = c.lineas?.map((l: any) => ({
      codigo: l.articulo?.codigo || '-',
      nombre: l.articulo?.nombreModelo || '-',
      cantidad: Number(l.cantidad),
      recibido: Number(l.recibido ?? (c.estado === 'pendiente' ? 0 : l.cantidad)),
      precioCoste: l.precioCoste,
    })) || [];
    const pedidas = lineas.reduce((total: number, linea: any) => total + linea.cantidad, 0);
    const recibido = lineas.reduce((total: number, linea: any) => total + linea.recibido, 0);
    return {
      id: c.id,
      referencia: c.referencia,
      proveedor: c.proveedor?.nombre || '-',
      total: c.total,
      estado: c.estado,
      fecha: c.createdAt,
      pedidas,
      recibido,
      pendientes: pedidas - recibido,
      lineas,
    };
  };

  const cargar = async () => {
    setCargando(true);
    try {
      const datos = busqueda.trim() ? await compras.filtrar({ q: busqueda }) : await compras.listar();
      const mapeadas = datos.map(mapearCompra);
      setLista(mapeadas);
      setSeleccionada((actual) => mapeadas.find((compra) => compra.id === actual?.id) || null);
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setCargando(false);
    }
  };

  const seleccionarCompra = (compra: Compra | null) => {
    setSeleccionada(compra);
    if (compra && compra.recibido > 0 && compra.pendientes > 0 && window.confirm('DESEA IMPRIMIR LAS ETIQUETAS DE LOS ARTICULOS RECIBIDOS SOLO DESDE LA ENTRADA EN LA COMPRA')) {
      void handleImprimirEtiquetas(compra.id, compra.referencia);
    }
  };

  const handleAnular = async (id: string) => {
    if (!window.confirm('¿Anular esta compra?')) return;
    try {
      await compras.anular(id);
      toast.success('Compra anulada');
      void cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const handleImprimirAlbaran = async (compra: Compra) => {
    try {
      await documentos.descargar(`/compras/${compra.id}/albaran.pdf`, `albaran-${compra.referencia}.pdf`);
      toast.success('Albarán generado');
    } catch (e: any) {
      toast.error('No se pudo imprimir el albarán: ' + e.message);
    }
  };

  const handleBorrar = async (compra: Compra) => {
    if (!window.confirm(`¿Borrar la compra ${compra.referencia}?`)) return;
    try {
      const resultado = await compras.eliminar(compra.id);
      toast.success(resultado.mensaje);
      setSeleccionada(null);
      void cargar();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const handleEditar = (compra: Compra) => {
    if (compra.estado !== 'pendiente') {
      toast.error('Solo se pueden editar compras pendientes');
      return;
    }
    setEditandoId(compra.id);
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
            recibido: Number(linea.recibido ?? (compra.estado === 'pendiente' ? 0 : linea.cantidad)),
            pendiente: Math.max(0, Number(linea.cantidad) - Number(linea.recibido ?? (compra.estado === 'pendiente' ? 0 : linea.cantidad))),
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
      case 'parcial': return 'var(--azul)';
      case 'recibida':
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
    { clave: 'recibido', titulo: 'Recibido', valor: (compra) => compra.recibido, render: (compra) => `${compra.recibido}/${compra.pedidas}`, ancho: 110 },
    {
      clave: 'acciones',
      titulo: 'Acciones',
      valor: () => '',
      render: (compra) => (
        <>
          <BtnIcon icon="📄" label="Albarán" variant="ghost" onClick={() => void handleImprimirAlbaran(compra)} />
          {compra.estado === 'pendiente' && <>
            <BtnIcon icon="✏️" label="Editar" variant="ghost" onClick={() => handleEditar(compra)} />
            <BtnIcon icon="📥" label="Recibir" variant="primary" onClick={() => setModalRecibirId(compra.id)} />
            <BtnIcon icon="❌" label="Anular" variant="danger" onClick={() => handleAnular(compra.id)} />
          </>}
          {compra.estado === 'parcial' && <>
            <BtnIcon icon="📥" label="Recibir" variant="primary" onClick={() => setModalRecibirId(compra.id)} />
            <BtnIcon icon="🏷️" label="Etiquetas" variant="ghost" onClick={() => handleImprimirEtiquetas(compra.id, compra.referencia)} />
            <BtnIcon icon="❌" label="Anular" variant="danger" onClick={() => handleAnular(compra.id)} />
          </>}
          {(compra.estado === 'recibida' || compra.estado === 'validada') && <>
            <BtnIcon icon="🏷️" label="Etiquetas" variant="ghost" onClick={() => handleImprimirEtiquetas(compra.id, compra.referencia)} />
            <BtnIcon icon="🌐" label="Mandar a la WEB" variant="primary" onClick={() => mandarWeb(compra.id)} />
          </>}
          <BtnIcon icon="🗑️" label="Borrar" variant="danger" onClick={() => void handleBorrar(compra)} />
        </>
      ),
      ancho: 420,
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
        <input
          type="text"
          className="input"
          placeholder="Buscar (@@texto@@ en cualquier campo)"
          value={busqueda}
          onChange={(event) => setBusqueda(event.target.value)}
          style={{ width: '300px' }}
          aria-label="Buscar compras"
        />
        <BtnIcon
          icon="🛒"
          label="Nueva Compra"
          shortcut="Insert"
          variant="primary"
          onClick={() => setModalAbierto(true)}
        />
        {seleccionada && <>
          <BtnIcon icon="📄" label="Albarán" variant="ghost" onClick={() => void handleImprimirAlbaran(seleccionada)} />
          {seleccionada.estado === 'pendiente' && (
            <BtnIcon icon="✏️" label="Editar" variant="ghost" onClick={() => handleEditar(seleccionada)} />
          )}
          {(seleccionada.estado === 'pendiente' || seleccionada.estado === 'parcial') && (
            <BtnIcon icon="📥" label="Recibir" variant="primary" onClick={() => setModalRecibirId(seleccionada.id)} />
          )}
          {(seleccionada.estado === 'parcial' || seleccionada.estado === 'recibida' || seleccionada.estado === 'validada') && (
            <BtnIcon icon="🏷️" label="Etiquetas" variant="ghost" onClick={() => handleImprimirEtiquetas(seleccionada.id, seleccionada.referencia)} />
          )}
          <BtnIcon icon="🗑️" label="Borrar" variant="danger" onClick={() => void handleBorrar(seleccionada)} />
        </>}
        <BtnIcon
          icon="🔄"
          label="Actualizar"
          shortcut="F5"
          variant="ghost"
          onClick={() => void cargar()}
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
            onSeleccion={seleccionarCompra}
            onAnadir={() => setModalAbierto(true)}
            onTodas={() => { void cargar(); }}
          />
        )}
      </div>

      {modalAbierto && (
        <NuevaCompraModal onCerrar={() => setModalAbierto(false)} onGuardado={() => { setModalAbierto(false); void cargar(); }} />
      )}

      {editandoId && (
        <EditarCompraModal
          compraId={editandoId}
          onCerrar={() => setEditandoId(null)}
          onGuardado={() => { setEditandoId(null); void cargar(); }}
        />
      )}

      {modalRecibirId && (
        <RecibirCompraModal
          compraId={modalRecibirId}
          onCerrar={() => setModalRecibirId(null)}
          onGuardado={() => { setModalRecibirId(null); void cargar(); }}
        />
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
    lineas.forEach((linea) => { inicial[linea.id] = linea.recibido; });
    return inicial;
  });
  const [empezarDesde, setEmpezarDesde] = useState(1);
  const [calibracionX, setCalibracionX] = useState(0);
  const [calibracionY, setCalibracionY] = useState(0);
  const [impresora, setImpresora] = useState('Predeterminada');
  const [imprimiendo, setImprimiendo] = useState(false);
  const [cargandoPlantillas, setCargandoPlantillas] = useState(true);
  const plantillaActiva = plantillas.find((plantilla) => plantilla.id === plantillaActivaId);
  const { solicitar, dialogo, reiniciar } = useCambiosSinGuardar(
    { plantillaActivaId, cantidadPorLinea, empezarDesde, calibracionX, calibracionY, impresora },
    onCerrar,
    true,
  );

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
      .catch((error: Error) => toast.error(error.message))
      .finally(() => { if (activa) setCargandoPlantillas(false); });
    return () => { activa = false; };
  }, []);

  useEffect(() => {
    if (!cargandoPlantillas) reiniciar();
  }, [cargandoPlantillas, reiniciar]);

  const totalEtiquetas = lineas.reduce((total, linea) => total + (cantidadPorLinea[linea.id] || 0) * (linea.tipoTallaClave === 'CAL' ? plantillaActiva?.etiquetasPorRegistro || 1 : 1), 0);
  const lineasConClave = lineas.map((linea) => ({ ...linea, claveFila: linea.id }));
  const columnasEtiquetas: ColumnaListado<(typeof lineasConClave)[number]>[] = [
    { clave: 'codigo', titulo: 'Código', valor: (linea) => linea.codigo, ancho: 120 },
    { clave: 'nombre', titulo: 'Artículo', valor: (linea) => linea.nombre, ancho: 240 },
    { clave: 'talla', titulo: 'Talla', valor: (linea) => linea.talla, ancho: 100 },
    {
      clave: 'cantidad', titulo: 'Pedidas / recibidas', valor: (linea) => linea.recibido, ancho: 180,
      render: (linea) => <span>{linea.cantidad} pedidas · {linea.recibido} recibidas · {linea.pendiente} pendientes</span>,
    },
    {
      clave: 'etiquetas', titulo: 'Registros a imprimir', valor: (linea) => cantidadPorLinea[linea.claveFila] || 0, ancho: 180,
      render: (linea) => <input className="input num-input" type="number" min={0} max={linea.recibido} value={cantidadPorLinea[linea.claveFila] || 0} onChange={(event) => setCantidadPorLinea((actual) => ({ ...actual, [linea.claveFila]: Math.min(linea.recibido, Math.max(0, Number(event.target.value))) }))} />,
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
    <>
    <div className="modal-overlay" onClick={() => solicitar(onCerrar)}>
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

          <SectionCard title={`Líneas de la compra ${referencia} (solo unidades recibidas)`}>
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
          <button className="btn" onClick={() => solicitar(onCerrar)}>Cancelar</button>
          <button className="btn" onClick={hojaDePrueba}>Hoja de prueba</button>
          <button className="btn btn-primary" onClick={imprimir} disabled={imprimiendo || totalEtiquetas === 0 || !plantillaActivaId}>
            {imprimiendo ? 'Generando...' : `🖨️ Imprimir ${totalEtiquetas} etiqueta(s)`}
          </button>
        </div>
      </div>
    </div>
    {dialogo}
    </>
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
  const [inicializando, setInicializando] = useState(true);
  const tablaLineasRef = useRef<HTMLDivElement>(null);
  const { solicitar, dialogo, reiniciar } = useCambiosSinGuardar(
    { proveedorId, temporadaId, frecuencia, anioGenerar, lineas },
    onCerrar,
    true,
  );

  useEffect(() => {
    void (async () => {
      await cargarProveedores();
      await cargarTemporadas();
      setInicializando(false);
    })();
  }, []);

  useEffect(() => {
    if (!inicializando) reiniciar();
  }, [inicializando, reiniciar]);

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
      const variantes = Object.fromEntries(familia.variantes.map((articulo) => [articulo.tallaValor?.valor || '', articulo]));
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
            recibidos: {},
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

  const manejarTeclaCelda = (event: React.KeyboardEvent<HTMLInputElement>, filaIndex: number, columnaIndex: number, filaId: string, columnaId: string, prefijo: 'talla' | 'recibido' = 'talla') => {
    const totalTallas = lineas[filaIndex]?.tallas.length ?? 0;
    if (event.key === 'F2') {
      event.preventDefault();
      event.currentTarget.focus();
    } else if (event.key === 'Tab' && prefijo === 'talla' && (columnaId === 'codigo' || columnaId === 'codigoMadre') && !event.shiftKey) {
      event.preventDefault();
      void buscarFamilia(filaId, columnaId === 'codigoMadre' ? 'codigoMadre' : 'codigo');
    } else if (event.key === 'Enter' || event.key === 'ArrowDown') {
      event.preventDefault();
      if (prefijo === 'talla') {
        enfocarCelda(filaId, `recibido-${columnaIndex}`);
      } else {
        const siguienteFila = lineas[filaIndex + 1];
        if (siguienteFila) enfocarCelda(siguienteFila.id, `talla-${columnaIndex}`);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (prefijo === 'recibido') {
        enfocarCelda(filaId, `talla-${columnaIndex}`);
      } else {
        const filaAnterior = lineas[filaIndex - 1];
        if (filaAnterior) enfocarCelda(filaAnterior.id, `recibido-${columnaIndex}`);
      }
    } else if (event.key === 'ArrowRight' && prefijo === 'talla' && columnaIndex === 0) {
      event.preventDefault();
      enfocarCelda(filaId, 'codigoMadre');
    } else if (event.key === 'ArrowRight' && prefijo === 'talla' && columnaIndex > 0 && columnaIndex <= totalTallas) {
      event.preventDefault();
      enfocarCelda(filaId, `talla-${columnaIndex - 1}`);
    } else if (event.key === 'ArrowRight' && prefijo === 'recibido' && columnaIndex < totalTallas - 1) {
      event.preventDefault();
      enfocarCelda(filaId, `recibido-${columnaIndex + 1}`);
    } else if (event.key === 'ArrowLeft' && prefijo === 'talla' && columnaIndex === 1) {
      event.preventDefault();
      enfocarCelda(filaId, 'codigo');
    } else if (event.key === 'ArrowLeft' && prefijo === 'talla' && columnaIndex > 1) {
      event.preventDefault();
      enfocarCelda(filaId, `talla-${columnaIndex - 2}`);
    } else if (event.key === 'ArrowLeft' && prefijo === 'recibido' && columnaIndex > 0) {
      event.preventDefault();
      enfocarCelda(filaId, `recibido-${columnaIndex - 1}`);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      solicitar(onCerrar);
    }
  };

  const actualizarCantidad = (filaId: string, talla: string, cantidad: number) => {
    setLineas((actuales) => actuales.map((linea) => {
      if (linea.id !== filaId) return linea;
      const nuevaCantidad = Math.max(0, Math.trunc(cantidad || 0));
      return {
        ...linea,
        cantidades: { ...linea.cantidades, [talla]: nuevaCantidad },
        recibidos: { ...linea.recibidos, [talla]: Math.min(linea.recibidos[talla] || 0, nuevaCantidad) },
      };
    }));
  };

  const actualizarRecibido = (filaId: string, talla: string, recibido: number) => {
    setLineas((actuales) => actuales.map((linea) => {
      if (linea.id !== filaId) return linea;
      const maximo = linea.cantidades[talla] || 0;
      return { ...linea, recibidos: { ...linea.recibidos, [talla]: Math.min(maximo, Math.max(0, Math.trunc(recibido || 0))) } };
    }));
  };

  const actualizarPrecioCoste = (filaId: string, precioCoste: number) => {
    setLineas((actuales) => actuales.map((linea) => linea.id === filaId ? { ...linea, precioCoste } : linea));
  };

  const lineasParaGuardar = () => lineas.flatMap((linea) => linea.tallas.flatMap((talla) => {
    const cantidad = linea.cantidades[talla] || 0;
    const recibido = linea.recibidos[talla] || 0;
    const articulo = linea.variantes[talla];
    if (!articulo || cantidad <= 0) return [];
    const varianteTalla = articulo.tallas?.find((item) => item.tallaValor?.valor === talla);
    return [{ articuloId: articulo.id, articuloTallaId: varianteTalla?.id ?? null, cantidad, recibido, precioCoste: linea.precioCoste, temporadaId }];
  }));

  const solicitarGuardado = (recibir: boolean) => {
    if (!proveedorId) { toast.error('Selecciona un proveedor'); return; }
    if (!temporadaId) { toast.error('Selecciona la temporada de la compra'); return; }
    const lineasValidas = lineasParaGuardar();
    if (lineasValidas.length === 0) { toast.error('Añade al menos una línea'); return; }
    if (lineasValidas.some((linea) => linea.recibido > linea.cantidad)) {
      toast.error('Las unidades recibidas no pueden superar las unidades pedidas');
      return;
    }
    if (recibir && !lineasValidas.some((linea) => linea.recibido > 0)) {
      toast.error('Indica las unidades recibidas o guarda la compra sin recibir');
      return;
    }
    solicitar(() => void guardarCompra(recibir, lineasValidas), {
      mensaje: recibir ? '¿Guardar la compra y sumar al stock las unidades recibidas?' : '¿Guardar la compra sin sumar stock todavía?',
      textoAceptar: 'Guardar',
      textoCancelar: 'Seguir editando',
      conservarCambios: true,
    });
  };

  const guardarCompra = async (recibir: boolean, lineasValidas: ReturnType<typeof lineasParaGuardar>) => {
    try {
      const compra = await compras.crear({
        proveedorId,
        referencia: `CMP-${Date.now()}`,
        ivaPct: 21,
        temporadaId,
        lineas: lineasValidas,
      });
      if (recibir) {
        const idsPorArticulo = new Map<string, string>((compra.lineas || []).map((linea: any) => [linea.articuloId, linea.id]));
        const unidades = lineasValidas
          .filter((linea) => linea.recibido > 0)
          .map((linea) => ({ lineaId: idsPorArticulo.get(linea.articuloId), cantidad: linea.recibido }))
          .filter((linea): linea is { lineaId: string; cantidad: number } => Boolean(linea.lineaId));
        if (unidades.length) await compras.recibir(compra.id, unidades);
      }
      toast.success(recibir ? 'Compra creada y unidades recibidas' : 'Compra guardada sin recibir');
      onGuardado();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  return (
    <div className="modal-overlay" data-esc-handler onClick={(event) => event.target === event.currentTarget && solicitar(onCerrar)}>
      <div className="modal-card compras-modal" onClick={(e) => e.stopPropagation()}>
        <PanelTitulo titulo="Nueva Compra" tienda="01" caja="01" version="0.1.0" />
        <button className="compras-modal__cerrar" type="button" aria-label="Salir" onClick={() => solicitar(onCerrar)}>×</button>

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
                  const stockTotal = linea.tallas.reduce((total, talla) => total + (linea.variantes[talla]?.stockActual ?? 0), 0);
                  return (
                    <section className="compra-familia" key={linea.id}>
                      <div className="compra-familia__cabecera" style={{ gridTemplateColumns: columnas }}>
                        <span>Código / EAN</span><span>Código madre</span><span>Modelo</span><span>Color</span><span>Proveedor</span><span>Coste</span>
                        {linea.tallas.map((talla) => <span key={talla}>{talla}</span>)}
                      </div>
                      <div className="compra-familia__rotulo" style={{ gridTemplateColumns: columnas }}>
                        <span>Unidades pedidas</span><span /><span /><span /><span /><span />
                        {linea.tallas.map((talla) => <span key={talla} />)}
                      </div>
                      <div className="compra-familia__fila" style={{ gridTemplateColumns: columnas }}>
                        <input className="input" data-fila={linea.id} data-columna="codigo" value={linea.codigo} placeholder="6xxxxx" onChange={(event) => setLineas((actuales) => actuales.map((item) => item.id === linea.id ? { ...item, codigo: event.target.value, articuloBase: null, tallas: [], variantes: {}, cantidades: {}, recibidos: {} } : item))} onKeyDown={(event) => manejarTeclaCelda(event, filaIndex, 0, linea.id, 'codigo')} />
                        <input className="input" data-fila={linea.id} data-columna="codigoMadre" value={linea.codigoMadre} placeholder="Madre (opcional)" title="Alfanumérico libre según marca. Permite localizar la familia sin duplicados." onChange={(event) => setLineas((actuales) => actuales.map((item) => item.id === linea.id ? { ...item, codigoMadre: event.target.value, articuloBase: null, tallas: [], variantes: {}, cantidades: {}, recibidos: {} } : item))} onKeyDown={(event) => manejarTeclaCelda(event, filaIndex, 1, linea.id, 'codigoMadre')} />
                        <span className="compra-familia__dato">{linea.articuloBase?.nombreModelo || (linea.buscando ? 'Buscando…' : '')}</span>
                        <span className="compra-familia__dato">{linea.articuloBase?.color.nombre || ''}</span>
                        <span className="compra-familia__dato">{linea.articuloBase?.proveedor || ''}</span>
                        <input className="input" type="number" step="0.01" value={linea.precioCoste} onChange={(event) => actualizarPrecioCoste(linea.id, Number(event.target.value))} />
                        {linea.tallas.map((talla, tallaIndex) => <input key={talla} className="input compra-familia__cantidad" data-fila={linea.id} data-columna={`talla-${tallaIndex}`} type="number" min={0} value={linea.cantidades[talla] || 0} disabled={!linea.variantes[talla]} aria-label={`${linea.articuloBase?.nombreModelo || 'Artículo'} talla ${talla} pedidas`} onChange={(event) => actualizarCantidad(linea.id, talla, Number(event.target.value))} onKeyDown={(event) => manejarTeclaCelda(event, filaIndex, tallaIndex + 1, linea.id, `talla-${tallaIndex}`)} />)}
                      </div>
                      <div className="compra-familia__rotulo compra-familia__rotulo--recibido" style={{ gridTemplateColumns: columnas }}>
                        <span>Unidades recibidas</span><span /><span /><span /><span /><span />
                        {linea.tallas.map((talla) => <span key={talla} />)}
                      </div>
                      <div className="compra-familia__fila compra-familia__fila--recibido" style={{ gridTemplateColumns: columnas }}>
                        <span /><span /><span /><span /><span /><span />
                        {linea.tallas.map((talla, tallaIndex) => <input key={talla} className="input compra-familia__cantidad" data-fila={linea.id} data-columna={`recibido-${tallaIndex}`} type="number" min={0} max={linea.cantidades[talla] || 0} value={linea.recibidos[talla] || 0} disabled={!linea.variantes[talla] || (linea.cantidades[talla] || 0) === 0} aria-label={`${linea.articuloBase?.nombreModelo || 'Artículo'} talla ${talla} recibidas`} onChange={(event) => actualizarRecibido(linea.id, talla, Number(event.target.value))} onKeyDown={(event) => manejarTeclaCelda(event, filaIndex, tallaIndex, linea.id, `recibido-${tallaIndex}`, 'recibido')} />)}
                      </div>
                      <div className="compra-familia__stock" style={{ gridTemplateColumns: columnas }}>
                        <span>Stock por talla</span><span /><span /><span /><span /><span />
                        {linea.tallas.map((talla) => <strong key={talla}>{linea.variantes[talla]?.stockActual ?? '—'}</strong>)}
                      </div>
                      <div className="compra-familia__total">Stock total del artículo: <strong>{stockTotal}</strong> unidades</div>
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
          <button className="btn" onClick={() => solicitar(onCerrar)}>Salir</button>
          <button className="btn" onClick={() => solicitarGuardado(false)}>Guardar sin recibir</button>
          <button className="btn btn-primary" onClick={() => solicitarGuardado(true)}>Recibir y salir</button>
        </div>
      </div>
      {dialogo}
    </div>
  );
};

/** Recepción parcial: suma al stock solo lo que el usuario indica ahora. */
const RecibirCompraModal: React.FC<{ compraId: string; onCerrar: () => void; onGuardado: () => void }> = ({ compraId, onCerrar, onGuardado }) => {
  const [referencia, setReferencia] = useState('');
  const [lineas, setLineas] = useState<LineaRecibirCompra[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const { solicitar, dialogo, reiniciar } = useCambiosSinGuardar({ lineas }, onCerrar, true);

  useEffect(() => {
    let activo = true;
    void (async () => {
      try {
        const compra = await compras.porId(compraId);
        if (!activo) return;
        setReferencia(compra.referencia || '');
        setLineas((compra.lineas || []).map((linea: any) => {
          const cantidad = Number(linea.cantidad);
          const recibido = Number(linea.recibido ?? (compra.estado === 'pendiente' ? 0 : cantidad));
          return {
            id: linea.id,
            articuloId: linea.articuloId,
            codigo: linea.articulo?.codigo || '',
            nombre: linea.articulo?.nombreModelo || '',
            talla: linea.articulo?.tallaValor?.valor || '',
            cantidad,
            recibido,
            recibirAhora: Math.max(0, cantidad - recibido),
            stockActual: Number(linea.articulo?.stockActual ?? 0),
          };
        }));
      } catch (e: any) {
        toast.error('No se pudo cargar la compra: ' + e.message);
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => { activo = false; };
  }, [compraId]);

  useEffect(() => {
    if (!cargando) reiniciar();
  }, [cargando, reiniciar]);

  const totalPedidas = lineas.reduce((total, linea) => total + linea.cantidad, 0);
  const totalRecibido = lineas.reduce((total, linea) => total + linea.recibido, 0);
  const totalRecibir = lineas.reduce((total, linea) => total + linea.recibirAhora, 0);
  const stockTotal = lineas.reduce((total, linea) => total + linea.stockActual, 0);

  const cambiarRecibir = (id: string, cantidad: number) => {
    setLineas((actuales) => actuales.map((linea) => {
      if (linea.id !== id) return linea;
      const pendiente = Math.max(0, linea.cantidad - linea.recibido);
      return { ...linea, recibirAhora: Math.min(pendiente, Math.max(0, Math.trunc(cantidad || 0))) };
    }));
  };

  const guardar = async () => {
    if (totalRecibir === 0) { toast.error('Indica al menos una unidad a recibir'); return; }
    setGuardando(true);
    try {
      await compras.recibir(compraId, lineas
        .filter((linea) => linea.recibirAhora > 0)
        .map((linea) => ({ lineaId: linea.id, cantidad: linea.recibirAhora })));
      toast.success(`${totalRecibir} unidad(es) sumadas al stock`);
      onGuardado();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(event) => event.target === event.currentTarget && solicitar(onCerrar)}>
      <div className="modal-card compras-modal" style={{ maxWidth: 980 }} onClick={(event) => event.stopPropagation()}>
        <PanelTitulo titulo="Recibir unidades de la compra" tienda="01" caja="01" version="0.1.0" />
        <button className="compras-modal__cerrar" type="button" aria-label="Salir" onClick={() => solicitar(onCerrar)}>×</button>
        {cargando ? (
          <div className="modal-form">Cargando compra...</div>
        ) : (
          <div className="modal-form">
            <div className="form-row">
              <div className="form-group"><label>Referencia</label><input className="input" value={referencia} readOnly /></div>
              <div className="form-group"><label>Pedidas</label><input className="input" value={totalPedidas} readOnly /></div>
              <div className="form-group"><label>Ya recibidas</label><input className="input" value={totalRecibido} readOnly /></div>
              <div className="form-group"><label>Pendientes</label><input className="input" value={totalPedidas - totalRecibido} readOnly /></div>
            </div>
            <SectionCard title="Unidades que se sumarán al stock">
              <div className="recibir-lineas">
                <div className="recibir-lineas__fila recibir-lineas__fila--cabecera">
                  <span>Artículo</span><span>Pedidas</span><span>Ya recibidas</span><span>Recibir ahora</span><span>Stock actual</span>
                </div>
                {lineas.map((linea) => (
                  <div className="recibir-lineas__fila" key={linea.id}>
                    <span>{linea.codigo} · {linea.nombre} · Talla {linea.talla}</span>
                    <span>{linea.cantidad}</span>
                    <span>{linea.recibido}</span>
                    <input className="input num-input" type="number" min={0} max={Math.max(0, linea.cantidad - linea.recibido)} value={linea.recibirAhora} onChange={(event) => cambiarRecibir(linea.id, Number(event.target.value))} aria-label={`Recibir ahora ${linea.codigo} talla ${linea.talla}`} />
                    <span>{linea.stockActual}</span>
                  </div>
                ))}
                <div className="recibir-lineas__total">Stock total de estos artículos: <strong>{stockTotal}</strong> unidades</div>
              </div>
            </SectionCard>
          </div>
        )}
        <div className="modal-actions">
          <button className="btn" type="button" onClick={() => solicitar(onCerrar)}>Salir</button>
          <button className="btn btn-primary" type="button" disabled={guardando || totalRecibir === 0} onClick={() => void guardar()}>
            {guardando ? 'Recibiendo...' : `📥 Recibir ${totalRecibir} unidad(es)`}
          </button>
        </div>
      </div>
      {dialogo}
    </div>
  );
};

/** Edición sencilla de una compra pendiente (la creación sigue siendo por familias de tallas). */
const EditarCompraModal: React.FC<{ compraId: string; onCerrar: () => void; onGuardado: () => void }> = ({ compraId, onCerrar, onGuardado }) => {
  const [proveedorId, setProveedorId] = useState('');
  const [proveedoresLista, setProveedoresLista] = useState<ProveedorSimple[]>([]);
  const [referencia, setReferencia] = useState('');
  const [ivaPct, setIvaPct] = useState(21);
  const [descuentoPct, setDescuentoPct] = useState(0);
  const [temporadaId, setTemporadaId] = useState('');
  const [temporadas, setTemporadas] = useState<CatalogoTemporada[]>([]);
  const [articulosLista, setArticulosLista] = useState<Articulo[]>([]);
  const [lineas, setLineas] = useState<LineaEdicionCompra[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const { solicitar, dialogo, reiniciar } = useCambiosSinGuardar(
    { proveedorId, referencia, ivaPct, descuentoPct, temporadaId, lineas },
    onCerrar,
    true,
  );

  useEffect(() => {
    if (!cargando) reiniciar();
  }, [cargando, reiniciar]);

  useEffect(() => {
    let activo = true;
    void (async () => {
      try {
        const [compra, listaProveedores, listaTemporadas, listaArticulos] = await Promise.all([
          compras.porId(compraId),
          proveedores.listar(),
          catalogos.temporadas(),
          articulos.listar(),
        ]);
        if (!activo) return;
        setProveedoresLista(listaProveedores);
        setTemporadas(listaTemporadas);
        setArticulosLista(listaArticulos);
        setProveedorId(compra.proveedorId || '');
        setReferencia(compra.referencia || '');
        setIvaPct(Number(compra.ivaPct ?? 21));
        setDescuentoPct(Number(compra.descuentoPct ?? 0));
        setTemporadaId(compra.temporadaId || '');
        setLineas((compra.lineas || []).map((linea: any) => ({
          id: linea.id,
          articuloId: linea.articuloId,
          articuloTallaId: linea.articuloTallaId ?? null,
          cantidad: Number(linea.cantidad),
          precioCoste: Number(linea.precioCoste),
          descuentoPct: Number(linea.descuentoPct ?? 0),
          temporadaId: linea.temporadaId || '',
        })));
      } catch (e: any) {
        toast.error('No se pudo cargar la compra: ' + e.message);
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => { activo = false; };
  }, [compraId]);

  const actualizarLinea = (id: string, cambios: Partial<LineaEdicionCompra>) => {
    setLineas((actuales) => actuales.map((linea) => linea.id === id ? { ...linea, ...cambios } : linea));
  };

  const guardar = async () => {
    if (!proveedorId) { toast.error('Selecciona un proveedor'); return; }
    if (lineas.length === 0) { toast.error('Añade al menos una línea'); return; }
    if (lineas.some((linea) => !linea.articuloId || linea.cantidad <= 0)) {
      toast.error('Revisa las líneas: artículo y cantidad son obligatorios');
      return;
    }
    setGuardando(true);
    try {
      await compras.actualizar(compraId, {
        proveedorId,
        referencia,
        ivaPct,
        descuentoPct,
        temporadaId: temporadaId || null,
        lineas: lineas.map((linea) => ({
          articuloId: linea.articuloId,
          articuloTallaId: linea.articuloTallaId ?? null,
          cantidad: linea.cantidad,
          precioCoste: linea.precioCoste,
          descuentoPct: linea.descuentoPct,
          temporadaId: linea.temporadaId || temporadaId || null,
        })),
      });
      toast.success('Compra actualizada');
      onGuardado();
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(event) => event.target === event.currentTarget && solicitar(onCerrar)}>
      <div className="modal-card compras-modal" onClick={(event) => event.stopPropagation()}>
        <PanelTitulo titulo="Editar compra pendiente" tienda="01" caja="01" version="0.1.0" />
        <button className="compras-modal__cerrar" type="button" aria-label="Salir" onClick={() => solicitar(onCerrar)}>×</button>
        {cargando ? (
          <div className="modal-form">Cargando compra...</div>
        ) : (
          <div className="modal-form">
            <div className="form-row">
              <div className="form-group">
                <label>Referencia</label>
                <input className="input" value={referencia} onChange={(event) => setReferencia(event.target.value)} />
              </div>
              <div className="form-group">
                <label>Proveedor</label>
                <select className="input" value={proveedorId} onChange={(event) => setProveedorId(event.target.value)}>
                  <option value="">Seleccionar...</option>
                  {proveedoresLista.map((proveedor) => <option key={proveedor.id} value={proveedor.id}>{proveedor.nombre}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Temporada</label>
                <select className="input" value={temporadaId} onChange={(event) => setTemporadaId(event.target.value)}>
                  <option value="">Sin temporada</option>
                  {temporadas.map((temporada) => <option key={temporada.id} value={temporada.id}>{temporada.nombre}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>IVA (%)</label>
                <input className="input" type="number" min={0} step="0.1" value={ivaPct} onChange={(event) => setIvaPct(Number(event.target.value))} />
              </div>
              <div className="form-group">
                <label>Descuento (%)</label>
                <input className="input" type="number" min={0} value={descuentoPct} onChange={(event) => setDescuentoPct(Number(event.target.value))} />
              </div>
            </div>
            <div className="form-group">
              <label>Líneas de la compra</label>
              <div className="compra-familia__tabla">
                {lineas.map((linea) => (
                  <div className="form-row" key={linea.id}>
                    <select className="input" value={linea.articuloId} aria-label="Artículo" onChange={(event) => actualizarLinea(linea.id, { articuloId: event.target.value })}>
                      <option value="">Seleccionar artículo...</option>
                      {articulosLista.map((articulo) => <option key={articulo.id} value={articulo.id}>{articulo.codigo} · {articulo.nombreModelo}</option>)}
                    </select>
                    <input className="input" type="number" min={1} value={linea.cantidad} aria-label="Cantidad" onChange={(event) => actualizarLinea(linea.id, { cantidad: Number(event.target.value) })} />
                    <input className="input" type="number" min={0} step="0.01" value={linea.precioCoste} aria-label="Precio de coste" onChange={(event) => actualizarLinea(linea.id, { precioCoste: Number(event.target.value) })} />
                    <input className="input" type="number" min={0} value={linea.descuentoPct} aria-label="Descuento de línea" onChange={(event) => actualizarLinea(linea.id, { descuentoPct: Number(event.target.value) })} />
                    <button className="btn btn-danger btn-sm" type="button" onClick={() => setLineas((actuales) => actuales.filter((item) => item.id !== linea.id))}>Quitar</button>
                  </div>
                ))}
              </div>
              <button
                className="btn"
                type="button"
                onClick={() => setLineas((actuales) => [...actuales, { id: crypto.randomUUID(), articuloId: '', articuloTallaId: null, cantidad: 1, precioCoste: 0, descuentoPct: 0, temporadaId }])}
              >
                + Añadir línea
              </button>
            </div>
          </div>
        )}
        <div className="modal-actions">
          <button className="btn" type="button" onClick={() => solicitar(onCerrar)}>Salir</button>
          <button className="btn btn-primary" type="button" disabled={guardando} onClick={() => void guardar()}>Guardar cambios</button>
        </div>
      </div>
      {dialogo}
    </div>
  );
};
