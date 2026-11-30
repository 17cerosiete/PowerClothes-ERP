import React, { useState, useEffect, useRef } from 'react';
import './PuntoDeVenta.css';
import { calcularTotalDenominaciones, crearConteoDenominaciones, formatearImporteEuro } from '@powerclothes/domain';
import { DialogoCobro } from '../components/DialogoCobro';
import { DialogoCaja } from '../components/DialogoCaja';
import { ClientePicker } from '../components/ClientePicker';
import { toast } from '../components/ToastNotification';
import { useVentaState } from '../hooks/useVentaState';
import { articulos, cajaDiaria, cajas, dependientes, ventas, reservas, CajaDiaria, Cliente, Dependiente, ResumenCaja, Venta } from '../api/endpoints';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { Dialogo } from '../components/Dialogo';
import { useCambiosSinGuardar } from '../hooks/useCambiosSinGuardar';
import { Banknote, CalendarClock, CircleX, Gift, LogOut, PackageSearch, Pause, Percent, Printer, RotateCcw, Search, Ticket, Trash2, UserRound, Wallet, ZoomIn, ZoomOut } from 'lucide-react';

const COLUMNAS_VENTA = ['U', 'CÓDIGO', 'ARTÍCULO', 'TALLA', 'PVP', '%D', 'TOTAL', 'STOCK'] as const;
const ANCHOS_COLUMNAS_POR_DEFECTO = [64, 120, 220, 80, 90, 70, 100, 80];
const CLAVE_ANCHOS = 'powerclothes.pos.anchos-columnas';
const CLAVE_ZOOM = 'powerclothes.pos.zoom';

function claveAvisoCaja(cajaId: string): string {
  const hoy = new Date();
  const fecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  return `powerclothes.pos.aviso-apertura-caja.${fecha}.${cajaId}`;
}

function leerAnchosColumnas(): number[] {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_ANCHOS) || 'null');
    if (Array.isArray(guardado) && guardado.length === COLUMNAS_VENTA.length && guardado.every((n) => typeof n === 'number' && n > 0)) {
      return guardado;
    }
  } catch { /* se ignora un valor corrupto */ }
  return [...ANCHOS_COLUMNAS_POR_DEFECTO];
}

function leerZoom(): number {
  const guardado = Number(localStorage.getItem(CLAVE_ZOOM));
  return Number.isFinite(guardado) && guardado >= 80 && guardado <= 160 ? guardado : 100;
}

interface PuntoDeVentaProps {
  onSalir?: () => void;
}

interface CajaDisponible {
  id: string;
  codigo: string;
  nombre: string;
  activa: boolean;
}

export const PuntoDeVenta: React.FC<PuntoDeVentaProps> = ({ onSalir }) => {
  const { state, actions } = useVentaState();
  const { lineas, cajaId, cliente, ivaPct, descuentoGlobalPct, esRegalo, serieTicket, total } = state;
  const { setCliente } = actions;

  const [barcodeInput, setBarcodeInput] = useState('');
  const [cantidadInput, setCantidadInput] = useState('1');
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const [isCobroOpen, setIsCobroOpen] = useState(false);
  const [isClienteOpen, setIsClienteOpen] = useState(false);
  const [reservaDesdePicker, setReservaDesdePicker] = useState(false);
  const [clienteReserva, setClienteReserva] = useState<Cliente | null>(null);
  const [confirmarReserva, setConfirmarReserva] = useState(false);
  const [procesandoReserva, setProcesandoReserva] = useState(false);
  const [dialogoCaja, setDialogoCaja] = useState<'abrir' | 'cerrar' | null>(null);
  const [procesandoCaja, setProcesandoCaja] = useState(false);
  const [cajaAbierta, setCajaAbierta] = useState<CajaDiaria | null>(null);
  const [ultimoCierre, setUltimoCierre] = useState<CajaDiaria | null>(null);
  const [resumenCaja, setResumenCaja] = useState<ResumenCaja | null>(null);
  const [isBuscando, setIsBuscando] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const [cajasList, setCajasList] = useState<CajaDisponible[]>([]);
  const [dependientesList, setDependientesList] = useState<Dependiente[]>([]);
  const [dependienteId, setDependienteId] = useState<string>(() => localStorage.getItem('powerclothes.pos.dependienteId') || '');
  const [creandoCajero, setCreandoCajero] = useState(false);
  const [nuevoCajeroCodigo, setNuevoCajeroCodigo] = useState('');
  const [nuevoCajeroNombre, setNuevoCajeroNombre] = useState('');
  const cerrarCajero = () => {
    setCreandoCajero(false);
    setNuevoCajeroCodigo('');
    setNuevoCajeroNombre('');
  };
  const { solicitar, dialogo, reiniciar } = useCambiosSinGuardar(
    { nuevoCajeroCodigo, nuevoCajeroNombre },
    cerrarCajero,
    creandoCajero,
  );
  const [galeriaArticuloId, setGaleriaArticuloId] = useState<string | null>(null);
  const [anchosColumnas, setAnchosColumnas] = useState<number[]>(leerAnchosColumnas);
  const [zoomGrid, setZoomGrid] = useState<number>(leerZoom);
  const arrastreColumna = useRef<{ indice: number; xInicial: number; anchoInicial: number; factorZoom: number } | null>(null);

  const barcodeRef = useRef<HTMLInputElement>(null);
  const qtyRef = useRef<HTMLInputElement>(null);

  const guardarZoom = (valor: number) => {
    const limitado = Math.max(80, Math.min(160, valor));
    setZoomGrid(limitado);
    localStorage.setItem(CLAVE_ZOOM, String(limitado));
  };

  const restablecerGrid = () => {
    const anchos = [...ANCHOS_COLUMNAS_POR_DEFECTO];
    setAnchosColumnas(anchos);
    localStorage.setItem(CLAVE_ANCHOS, JSON.stringify(anchos));
    guardarZoom(100);
  };

  const empezarArrastre = (indice: number, evento: React.MouseEvent) => {
    evento.preventDefault();
    evento.stopPropagation();
    document.body.style.userSelect = 'none';
    arrastreColumna.current = { indice, xInicial: evento.clientX, anchoInicial: anchosColumnas[indice], factorZoom: zoomGrid / 100 };
  };

  useEffect(() => {
    const mover = (evento: MouseEvent) => {
      const arrastre = arrastreColumna.current;
      if (!arrastre) return;
      const delta = (evento.clientX - arrastre.xInicial) / arrastre.factorZoom;
      const ancho = Math.max(50, Math.min(400, arrastre.anchoInicial + delta));
      setAnchosColumnas((actuales) => {
        const nuevos = [...actuales];
        nuevos[arrastre.indice] = ancho;
        localStorage.setItem(CLAVE_ANCHOS, JSON.stringify(nuevos));
        return nuevos;
      });
    };
    const soltar = () => {
      if (arrastreColumna.current) document.body.style.userSelect = '';
      arrastreColumna.current = null;
    };
    window.addEventListener('mousemove', mover);
    window.addEventListener('mouseup', soltar);
    return () => {
      window.removeEventListener('mousemove', mover);
      window.removeEventListener('mouseup', soltar);
    };
  }, []);

  useEffect(() => {
    cajas
      .listar()
      .then((cs) => {
        setCajasList(cs);
        const activa = cs.find((c) => c.activa);
        if (activa && !cajaId) actions.setCaja(activa.id);
      })
      .catch(() => toast.warning('No se pudo cargar la lista de cajas'));
  }, []);

  const seleccionarDependiente = (id: string) => {
    setDependienteId(id);
    localStorage.setItem('powerclothes.pos.dependienteId', id);
  };

  useEffect(() => {
    dependientes
      .listar()
      .then((lista) => {
        const activos = lista
          .filter((d) => d.activo)
          .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
        setDependientesList(activos);
        const guardado = localStorage.getItem('powerclothes.pos.dependienteId') || '';
        const elegido = activos.some((d) => d.id === guardado) ? guardado : (activos[0]?.id ?? '');
        setDependienteId(elegido);
        localStorage.setItem('powerclothes.pos.dependienteId', elegido);
      })
      .catch(() => toast.warning('No se pudo cargar la lista de cajeros'));
  }, []);

  const handleCrearCajero = async () => {
    const codigo = nuevoCajeroCodigo.trim().padStart(2, '0');
    const nombre = nuevoCajeroNombre.trim();
    const numero = Number(codigo);
    if (!/^\d{2}$/.test(codigo) || numero < 1 || numero > 13 || !nombre) {
      toast.error('Indica un número del 01 al 13 y el nombre');
      return;
    }
    if (dependientesList.some((d) => d.codigo === codigo)) {
      toast.error('Ese número de cajero ya existe');
      return;
    }
    try {
      const creado = await dependientes.crear({ codigo, nombre, activo: true });
      const activos = [...dependientesList, creado]
        .filter((d) => d.activo)
        .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
      setDependientesList(activos);
      seleccionarDependiente(creado.id);
      setCreandoCajero(false);
      setNuevoCajeroCodigo('');
      setNuevoCajeroNombre('');
      toast.success(`Cajero ${codigo} creado`);
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  useEffect(() => {
    if (!cajaId) return;
    let cancelado = false;
    void (async () => {
      try {
        const [abierta, cierre] = await Promise.all([
          cajaDiaria.obtenerAbierta(cajaId),
          cajaDiaria.obtenerUltimaCerrada(cajaId),
        ]);
        if (cancelado) return;
        setCajaAbierta(abierta ?? null);
        setUltimoCierre(cierre ?? null);
        if (!abierta && !localStorage.getItem(claveAvisoCaja(cajaId))) {
          localStorage.setItem(claveAvisoCaja(cajaId), '1');
          setDialogoCaja('abrir');
        }
      } catch {
        if (!cancelado) toast.warning('No se pudo comprobar el estado de la caja');
      }
    })();
    return () => { cancelado = true; };
  }, [cajaId]);

  useEffect(() => {
    if (!isCobroOpen && !isClienteOpen && !dialogoCaja && !confirmarSalida) {
      barcodeRef.current?.focus();
    }
  }, [isCobroOpen, isClienteOpen, dialogoCaja, confirmarSalida, lineas.length]);

  const buscarYAgregar = async (codigo: string) => {
    if (!codigo.trim()) return;
    setIsBuscando(true);
    try {
      const articulo = await articulos.buscarPorCodigo(codigo.trim());
      if (!articulo) {
        toast.error('Artículo no encontrado');
        return;
      }
      const qty = parseInt(cantidadInput) || 1;

      if (qty < 0) {
        actions.agregarDevolucion(articulo);
        setGaleriaArticuloId(articulo.id);
        toast.info(`Devolución añadida: ${articulo.nombreModelo}`);
        return;
      }

      if (qty === 0) {
        const existente = lineas.find((l) => l.articulo.id === articulo.id);
        if (!existente) {
          toast.error('No hay una línea de este artículo en el ticket para devolver');
          return;
        }
        const nueva = existente.cantidad + qty;
        if (nueva <= 0) {
          actions.quitarLinea(existente.id);
          setGaleriaArticuloId(null);
          toast.info(`Devuelta línea: ${articulo.nombreModelo}`);
        } else {
          actions.modificarCantidad(existente.id, nueva);
          setGaleriaArticuloId(articulo.id);
          toast.info(`Devolución parcial: ${articulo.nombreModelo} (quedan ${nueva})`);
        }
        return;
      }

      actions.agregarArticulo(articulo, qty);
      setGaleriaArticuloId(articulo.id);
      toast.success(`Añadido: ${articulo.nombreModelo} · Stock: ${articulo.stockActual ?? 0}`);
    } catch (err: any) {
      toast.error(err?.message || 'Artículo no encontrado');
    } finally {
      setIsBuscando(false);
      setBarcodeInput('');
      setCantidadInput('1');
      barcodeRef.current?.focus();
    }
  };

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    buscarYAgregar(barcodeInput);
  };

  const handleBorrarLinea = (index: number) => {
    const linea = lineas[index];
    if (!linea) return;
    actions.quitarLinea(linea.id);
    if (selectedIndex === index) setGaleriaArticuloId(null);
    setSelectedIndex((prev) => Math.max(-1, Math.min(prev, lineas.length - 2)));
  };

  const handleBorrarTicket = () => {
    if (window.confirm('¿Estás seguro de borrar el ticket actual?')) {
      actions.limpiar();
      setSelectedIndex(-1);
      setGaleriaArticuloId(null);
      setCliente(null);
      toast.info('Ticket borrado');
    }
  };

  const handleSalir = () => {
    setConfirmarSalida(true);
  };

  const handleDescuentoLinea = () => {
    if (selectedIndex < 0 || selectedIndex >= lineas.length) return;
    const dto = prompt('Introduce % de descuento para la línea:');
    const num = parseFloat(dto || '0');
    if (!isNaN(num) && num >= 0 && num <= 100) {
      actions.aplicarDescuentoLinea(lineas[selectedIndex].id, num);
    }
  };

  const handleDescuentoGlobal = () => {
    const dto = prompt('Introduce % de descuento global:');
    const num = parseFloat(dto || '0');
    if (!isNaN(num) && num >= 0 && num <= 100) {
      actions.aplicarDescuentoGlobal(num);
    }
  };

  const handleVentaCompletada = (venta: Venta) => {
    actions.limpiar();
    setSelectedIndex(-1);
    setGaleriaArticuloId(null);
    setCliente(null);
    const numero = venta.numeroTicket ?? venta.id;
    if (Number(venta.total) < 0) toast.success(`Devolución ${numero} registrada`);
    else toast.success(`Ticket ${numero} emitido`);
  };

  const handlePonerEnEspera = async () => {
    if (lineas.length === 0) {
      toast.warning('No hay artículos para poner en espera');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const h = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
      const creada = await ventas.crear({
        cajaId: cajaId ?? undefined,
        clienteId: cliente?.id ?? undefined,
        dependienteId: dependienteId || undefined,
        ivaPct,
        descuentoPct: descuentoGlobalPct,
        serieTicket,
        esRegalo,
        lineas: lineas.map(linea => ({
          articuloId: linea.articulo.id,
          articuloTallaId: linea.articulo.tallas?.find((variante) => variante.tallaValor?.valor === linea.articulo.tallaValor?.valor)?.id ?? null,
          cantidad: linea.cantidad,
          precioVenta: linea.precioVenta,
          descuentoPct: linea.descuentoPct,
        })),
      });
      await ventas.ponerEnEspera(creada.id);
      toast.success('Venta puesta en espera');
      actions.limpiar();
      setSelectedIndex(-1);
      setGaleriaArticuloId(null);
      setCliente(null);
    } catch (e: any) {
      toast.error('Error: ' + e.message);
    }
  };

  const crearReservasParaTicket = async (clienteSeleccionado: Cliente) => {
    if (procesandoReserva) return;
    const lineasReserva = lineas.filter((linea) => linea.cantidad > 0);
    if (lineasReserva.length === 0) {
      toast.warning('No hay artículos para reservar');
      return;
    }

    setProcesandoReserva(true);
    try {
      const importePrevisto = lineasReserva.reduce((sum, linea) => sum + Math.abs(linea.subtotal), 0);
      for (const linea of lineasReserva) {
        const talla = linea.articulo.tallaValor?.valor;
        const descripcion = `${linea.articulo.nombreModelo}${talla ? ` talla ${talla}` : ''}`.slice(0, 255);
        await reservas.crear({
          clienteId: clienteSeleccionado.id,
          articuloId: linea.articulo.id,
          descripcion,
          cantidad: linea.cantidad,
          notas: `Reserva creada desde F1${esRegalo ? ' con ticket regalo' : ''}. Importe previsto: ${formatearImporteEuro(importePrevisto)}.`,
        });
      }
      toast.success(`${lineasReserva.length} reserva(s) creada(s) para ${clienteSeleccionado.nombre}`);
    } catch (e: any) {
      toast.error('No se pudo crear la reserva: ' + e.message);
    } finally {
      setProcesandoReserva(false);
    }
  };

  const handleReservar = () => {
    if (!lineas.some((linea) => linea.cantidad > 0)) {
      toast.warning('Añade artículos antes de reservar');
      return;
    }
    if (cliente) {
      setClienteReserva(cliente);
      setConfirmarReserva(true);
    } else {
      setReservaDesdePicker(true);
      setIsClienteOpen(true);
    }
  };

  const handleAbrirCaja = async (conteo: Record<string, number>) => {
    if (!cajaId) return;
    setProcesandoCaja(true);
    try {
      const abierta = await cajaDiaria.abrir({
        cajaId,
        denominaciones: crearConteoDenominaciones(conteo),
      });
      setCajaAbierta(abierta);
      setDialogoCaja(null);
      toast.success(`Caja abierta con ${formatearImporteEuro(calcularTotalDenominaciones(conteo))}`);
    } catch (e: any) {
      toast.error('Error al abrir la caja: ' + e.message);
    } finally {
      setProcesandoCaja(false);
    }
  };

  const handleCerrarCaja = async (conteo: Record<string, number>) => {
    if (!cajaAbierta) return;
    setProcesandoCaja(true);
    try {
      const cerrada = await cajaDiaria.cerrar(cajaAbierta.id, {
        denominaciones: crearConteoDenominaciones(conteo),
      });
      setCajaAbierta(null);
      setUltimoCierre(cerrada);
      setDialogoCaja(null);
      const diferencia = Number(cerrada.diferenciaEfectivo ?? 0);
      toast.success(
        diferencia === 0
          ? 'Caja cerrada. El efectivo cuadra.'
          : `Caja cerrada. Diferencia: ${formatearImporteEuro(diferencia)}`,
      );
    } catch (e: any) {
      toast.error('Error al cerrar la caja: ' + e.message);
    } finally {
      setProcesandoCaja(false);
    }
  };

  const handleBotonCaja = async () => {
    if (!cajaId) {
      toast.error('Selecciona una caja antes de continuar');
      return;
    }
    try {
      if (cajaAbierta) {
        setResumenCaja(await cajaDiaria.resumen(cajaAbierta.id));
        setDialogoCaja('cerrar');
      } else {
        setUltimoCierre(await cajaDiaria.obtenerUltimaCerrada(cajaId));
        setDialogoCaja('abrir');
      }
    } catch (e: any) {
      toast.error('No se pudo preparar la caja: ' + e.message);
    }
  };

  const handleSaltarApertura = () => {
    if (cajaId) localStorage.setItem(claveAvisoCaja(cajaId), '1');
    setDialogoCaja(null);
    toast.info('Apertura saltada. Puedes abrir la caja desde el botón Caja.');
  };

  const handleAbrirMenuTicket = () => {
    if (lineas.length === 0) {
      toast.warning('No hay artículos en el ticket');
      return;
    }
    const opcion = window.prompt(
      'TICKET - Opciones:\n1. Buscar ticket pasado\n2. Reimprimir último\n3. Imprimir ticket regalo\n4. Borrar/Anular ticket\n\nElige número (1-4):'
    );
    if (!opcion) return;

    switch (opcion.trim()) {
      case '1':
        toast.info('Búsqueda de ticket - próximamente');
        break;
      case '2':
        toast.info('Reimprimiendo último ticket - próximamente');
        break;
      case '3':
        if (esRegalo) {
          toast.info('Ya es ticket regalo');
        } else {
          actions.setRegalo(true);
          toast.success('Ticket regalo activado');
        }
        break;
      case '4':
        handleBorrarTicket();
        break;
      default:
        toast.error('Opción no válida');
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isCobroOpen || isClienteOpen || dialogoCaja || confirmarSalida || confirmarReserva || creandoCajero) return;

      if (e.key === 'F12') {
        e.preventDefault();
        setCantidadInput('-1');
        toast.info('Modo devolución (-1): escanee el artículo a devolver');
        barcodeRef.current?.focus();
      }
      if (e.key === 'F8') {
        e.preventDefault();
        handleDescuentoLinea();
      }
      if (e.key === 'F9') {
        e.preventDefault();
        handleDescuentoGlobal();
      }
      if (e.key === 'F10') {
        e.preventDefault();
        actions.setRegalo(!esRegalo);
        toast.info(esRegalo ? 'Ticket regalo desactivado' : 'Ticket regalo activado');
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toast.info(`Stock sincronizado: ${lineas.length} líneas en el ticket`);
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setIsClienteOpen(true);
      }
      if (e.key === 'Delete' && !e.ctrlKey && selectedIndex >= 0 && selectedIndex < lineas.length) {
        handleBorrarLinea(selectedIndex);
      }
      if (e.ctrlKey && e.key === 'Delete') {
        e.preventDefault();
        handleBorrarTicket();
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        toast.info('Reimprimiendo último ticket');
      }
      if (e.key === 'Enter' && !e.ctrlKey && document.activeElement !== barcodeRef.current && document.activeElement !== qtyRef.current) {
        if (lineas.length > 0) {
          setIsCobroOpen(true);
        } else {
          toast.warning('No hay artículos para cobrar');
        }
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSalir();
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(0, prev - 1));
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(lineas.length - 1, prev + 1));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCobroOpen, isClienteOpen, dialogoCaja, confirmarSalida, confirmarReserva, creandoCajero, lineas, selectedIndex, esRegalo, onSalir]);

  const lineaSeleccionada = lineas[selectedIndex];
  const articuloGaleria = lineas.find(l => l.id === galeriaArticuloId)?.articulo;

  return (
    <div className="pos-container" data-esc-handler>
      <div className="pos-main">
        <PanelTitulo
          titulo="Punto de Venta"
          tienda="01"
          caja={cajaId || '01'}
          version="0.1.0"
        />

        <div className="pos-top-row">
          <div className="pos-header-panel">
            <div className="pos-header-item">
              <span className="pos-label">Tienda</span>
              <span className="pos-value">01</span>
            </div>
            <div className="pos-header-item">
              <span className="pos-label">Cajero</span>
              <div className="pos-cajero-control">
                <select
                  className="pos-input-dark"
                  value={dependienteId}
                  onChange={(e) => seleccionarDependiente(e.target.value)}
                  aria-label="Seleccionar cajero"
                >
                  <option value="">Sin cajero</option>
                  {dependientesList.map((d) => (
                    <option key={d.id} value={d.id}>{d.codigo} · {d.nombre}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="pos-cajero-nuevo"
                  onClick={() => {
                    setNuevoCajeroCodigo('');
                    setNuevoCajeroNombre('');
                    reiniciar({ nuevoCajeroCodigo: '', nuevoCajeroNombre: '' });
                    setCreandoCajero(true);
                  }}
                  title="Nuevo cajero"
                >+</button>
              </div>
            </div>
            <div className="pos-header-item">
              <span className="pos-label">Cliente (Ctrl+C)</span>
              <button className="pos-input-dark" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setIsClienteOpen(true)}>
                {cliente ? cliente.nombre : 'Cliente de contado'}
              </button>
            </div>
            <div className="pos-header-item">
              <span className="pos-label">% Dto Global</span>
              <span className="pos-value">{descuentoGlobalPct}%</span>
            </div>
            {cliente && Number(cliente.descuentoPct) > 0 && (
              <div className="pos-header-item">
                <span className="pos-label">Dto. Cliente</span>
                <span className="pos-value" style={{ color: 'var(--color-hex-ff9800)' }}>{cliente.descuentoPct}%</span>
              </div>
            )}
            <div className="pos-header-item pos-checkbox-item">
              <span className="pos-label">IVA ({ivaPct}%)</span>
              <input type="checkbox" checked={ivaPct === 21} onChange={(e) => actions.setIva(e.target.checked ? 21 : 0)} />
            </div>
            <div className="pos-header-item">
              <span className="pos-label">Caja</span>
              <select className="pos-input-dark" value={cajaId ?? ''} onChange={(e) => actions.setCaja(e.target.value || null)}>
                {cajasList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.codigo} · {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            {esRegalo && (
              <div className="pos-header-item">
                <span className="pos-value" style={{ color: 'var(--color-hex-ff4081)' }}>TICKET REGALO</span>
              </div>
            )}
            <div className="pos-header-item pos-header-total">
              <span className="pos-label">Total €</span>
              <span className="pos-total-value">{total.toFixed(2).replace('.', ',')}</span>
            </div>
          </div>

          <div className="pos-galeria">
            <div className="pos-galeria-header">Foto del Artículo</div>
            <div className="pos-galeria-content">
              {articuloGaleria && articuloGaleria.fotoUrl ? (
                <img
                  src={articuloGaleria.fotoUrl}
                  alt={articuloGaleria.nombreModelo}
                  className="pos-galeria-img"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              ) : (
                <div className="pos-galeria-empty">Sin foto disponible</div>
              )}
            </div>
          </div>
        </div>

        <div className="pos-sales-area">
          <div className="pos-sales-grid-container">
            <div className="pos-grid-toolbar">
              <span className="pos-grid-toolbar-label">Cuadrícula</span>
              <button type="button" className="pos-grid-tool-btn" onClick={() => guardarZoom(zoomGrid - 10)} title="Reducir zoom" aria-label="Reducir zoom"><ZoomOut size={16} /><span>−</span></button>
              <span className="pos-grid-zoom-value">{zoomGrid}%</span>
              <button type="button" className="pos-grid-tool-btn" onClick={() => guardarZoom(zoomGrid + 10)} title="Aumentar zoom" aria-label="Aumentar zoom"><ZoomIn size={16} /><span>+</span></button>
              <button type="button" className="pos-grid-tool-btn pos-grid-reset" onClick={restablecerGrid} title="Restablecer anchos y zoom">Restablecer</button>
            </div>
            <table className="pos-sales-table" style={{ fontSize: `${13 * zoomGrid / 100}px` }}>
              <colgroup>
                {anchosColumnas.map((ancho, indice) => <col key={indice} style={{ width: `${ancho * zoomGrid / 100}px` }} />)}
              </colgroup>
              <thead>
                <tr>
                  {COLUMNAS_VENTA.map((titulo, indice) => (
                    <th key={titulo}>
                      <span className="pos-col-title">{titulo}</span>
                      <span
                        className="pos-col-resize"
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`Ajustar ancho de ${titulo}`}
                        title="Arrastrar para ajustar el ancho"
                        onMouseDown={(e) => empezarArrastre(indice, e)}
                        onDoubleClick={() => {
                          const nuevos = [...anchosColumnas];
                          nuevos[indice] = ANCHOS_COLUMNAS_POR_DEFECTO[indice];
                          setAnchosColumnas(nuevos);
                          localStorage.setItem(CLAVE_ANCHOS, JSON.stringify(nuevos));
                        }}
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lineas.length === 0 ? (
                  <tr>
                    <td colSpan={COLUMNAS_VENTA.length} className="pos-empty-state">
                      Escanea un artículo para comenzar
                    </td>
                  </tr>
                ) : (
                  lineas.map((linea, index) => (
                    <tr
                      key={linea.id}
                      className={index === selectedIndex ? 'selected' : ''}
                      onClick={() => { setSelectedIndex(index); setGaleriaArticuloId(linea.articulo.id); }}
                    >
                      <td>{linea.cantidad}</td>
                      <td>{linea.articulo.codigo}</td>
                      <td>{linea.articulo.nombreModelo}</td>
                      <td>{linea.articulo.tallaValor?.valor ?? ''}</td>
                      <td>{linea.precioVenta.toFixed(2)}</td>
                      <td>{linea.descuentoPct}%</td>
                      <td>{linea.subtotal.toFixed(2)}</td>
                      <td>{linea.articulo.stockActual ?? 0}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <div className="pos-entry-bar">
              <form onSubmit={handleBarcodeSubmit} className="pos-entry-form">
                <div className="pos-entry-group">
                  <label>Cant.</label>
                  <input
                    ref={qtyRef}
                    type="number"
                    className="pos-qty-input"
                    value={cantidadInput}
                    onChange={(e) => setCantidadInput(e.target.value)}
                  />
                </div>
                <div className="pos-entry-group">
                  <label>F7</label>
                  <input
                    ref={barcodeRef}
                    type="text"
                    className="pos-barcode-input"
                    placeholder={isBuscando ? 'Buscando artículo...' : 'Código de barras o referencia...'}
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    disabled={isBuscando}
                  />
                </div>
                <button type="submit" style={{ display: 'none' }}>Add</button>
              </form>
            </div>
          </div>

          <div className="pos-actions-panel">
            <div className="pos-actions-header">Opciones y acciones</div>
            <div className="pos-actions-row" role="toolbar" aria-label="Acciones del punto de venta">
              <button className="pos-btn" onClick={() => toast.info(`Stock sincronizado: ${lineas.length} líneas`)}><Search size={36} /><span>Ver Stock</span><small className="kbd">Ctrl+D</small></button>
              <button className="pos-btn" onClick={() => { setCantidadInput('-1'); barcodeRef.current?.focus(); }}><RotateCcw size={36} /><span>Devolver</span><small className="kbd">F12</small></button>
              <button className="pos-btn" onClick={handleDescuentoLinea}><Percent size={36} /><span>Dto. Línea</span><small className="kbd">F8</small></button>
              <button className="pos-btn" onClick={handleDescuentoGlobal}><Percent size={36} /><span>Dto. Global</span><small className="kbd">F9</small></button>
              <button className="pos-btn" onClick={() => actions.setRegalo(!esRegalo)}><Gift size={36} /><span>Ticket Regalo</span><small className="kbd">F10</small></button>
              <button className="pos-btn" onClick={handleReservar} disabled={!lineas.some((linea) => linea.cantidad > 0)}><CalendarClock size={36} /><span>Reservar</span></button>
              <button className="pos-btn" onClick={() => setIsClienteOpen(true)}><UserRound size={36} /><span>Cliente</span><small className="kbd">Ctrl+C</small></button>
              <button className="pos-btn" onClick={() => void handlePonerEnEspera()}><Pause size={36} /><span>Espera</span></button>
              <button className="pos-btn" onClick={handleAbrirMenuTicket}><Ticket size={36} /><span>Ticket</span></button>
              <button className="pos-btn" onClick={() => handleBorrarLinea(selectedIndex)}><CircleX size={36} /><span>Borrar Línea</span><small className="kbd">Supr</small></button>
              <button className="pos-btn" onClick={handleBorrarTicket}><Trash2 size={36} /><span>Borrar Ticket</span><small className="kbd">Ctrl+Supr</small></button>
              <button className="pos-btn" onClick={() => void handleBotonCaja()}><Wallet size={36} /><span>{cajaAbierta ? 'Cerrar Caja' : 'Abrir Caja'}</span></button>
              <button className="pos-btn" onClick={() => toast.info('Reimprimiendo último ticket')}><Printer size={36} /><span>Reimprimir</span><small className="kbd">Ctrl+P</small></button>
              <button className="pos-btn pos-btn-pay" onClick={() => setIsCobroOpen(true)} disabled={lineas.length === 0}><Banknote size={36} /><span>Pagar</span><small className="kbd">Intro</small></button>
              <button className="pos-btn pos-btn-exit" onClick={handleSalir}><LogOut size={36} /><span>Salir</span><small className="kbd">Esc</small></button>
            </div>
          </div>
        </div>
      </div>

      {creandoCajero && (
        <div className="pos-cajero-modal-fondo" data-esc-handler onMouseDown={(evento) => evento.target === evento.currentTarget && solicitar(cerrarCajero)}>
          <section className="pos-cajero-modal" role="dialog" aria-modal="true" aria-label="Nuevo cajero">
            <h2>Nuevo cajero</h2>
            <p>Se crea como dependiente y queda asignado a su número.</p>
            <div className="pos-cajero-modal-campos">
              <label>
                Número (01–13)
                <input type="text" value={nuevoCajeroCodigo} onChange={(e) => setNuevoCajeroCodigo(e.target.value)} placeholder="10" />
              </label>
              <label>
                Nombre
                <input type="text" value={nuevoCajeroNombre} onChange={(e) => setNuevoCajeroNombre(e.target.value)} placeholder="Dependiente 10" />
              </label>
            </div>
            <footer>
              <button type="button" onClick={() => solicitar(cerrarCajero)}>Cancelar</button>
              <button type="button" className="primario" onClick={() => void handleCrearCajero()}>Crear</button>
            </footer>
          </section>
        </div>
      )}
      {dialogo}

      {isCobroOpen && (
        <DialogoCobro
          lineas={lineas}
          ivaPct={ivaPct}
          descuentoGlobalPct={descuentoGlobalPct}
          cliente={cliente}
          cajaId={cajaId}
          dependienteId={dependienteId}
          esRegalo={esRegalo}
          serieTicket={serieTicket}
          total={total}
          onClose={() => setIsCobroOpen(false)}
          onComplete={handleVentaCompletada}
        />
      )}

      {isClienteOpen && (
        <ClientePicker
          onSelect={(c) => {
            actions.setCliente(c);
            setIsClienteOpen(false);
            if (reservaDesdePicker) {
              setReservaDesdePicker(false);
              setClienteReserva(c);
              setConfirmarReserva(true);
            }
          }}
          onClear={() => { actions.setCliente(null); setIsClienteOpen(false); setReservaDesdePicker(false); }}
          onClose={() => { setIsClienteOpen(false); setReservaDesdePicker(false); }}
        />
      )}
      {dialogoCaja && (
        <DialogoCaja
          modo={dialogoCaja}
          cajaId={cajaId ?? ''}
          cajaCodigo={cajasList.find((c) => c.id === cajaId)?.codigo}
          diaria={cajaAbierta}
          resumen={dialogoCaja === 'cerrar' ? resumenCaja : null}
          ultimoCierre={ultimoCierre}
          procesando={procesandoCaja}
          onConfirmar={(conteo) => void (dialogoCaja === 'abrir' ? handleAbrirCaja(conteo) : handleCerrarCaja(conteo))}
          onCancelar={() => setDialogoCaja(null)}
          onSaltar={dialogoCaja === 'abrir' ? handleSaltarApertura : undefined}
        />
      )}
      {confirmarReserva && clienteReserva && (
        <Dialogo
          titulo="Crear reserva"
          mensaje={`¿Guardar ${lineas.filter((linea) => linea.cantidad > 0).length} línea(s) como reserva para ${clienteReserva.nombre}? Los artículos quedarán apartados sin cobrar.`}
          textoAceptar="Crear reserva"
          textoCancelar="Cancelar"
          onAceptar={() => {
            setConfirmarReserva(false);
            void crearReservasParaTicket(clienteReserva);
          }}
          onCancelar={() => { setConfirmarReserva(false); setClienteReserva(null); }}
        />
      )}
      {confirmarSalida && (
        <Dialogo
          titulo="Confirmar salida del TPV"
          mensaje="¿Estás seguro de salir cancelando los cambios?"
          textoAceptar="Sí, salir"
          textoCancelar="No"
          onAceptar={() => {
            actions.limpiar();
            actions.setCliente(null);
            setSelectedIndex(-1);
            setGaleriaArticuloId(null);
            setConfirmarSalida(false);
            onSalir?.();
          }}
          onCancelar={() => setConfirmarSalida(false)}
        />
      )}
    </div>
  );
};
