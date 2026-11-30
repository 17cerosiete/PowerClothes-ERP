// Types matching Prisma schema
export interface Usuario {
  id: string;
  nombre: string;
  nombreUsuario: string;
  rol: string;
}

export interface LoginResponse {
  token: string;
  expiraPorInactividadEnHoras: number;
  usuario: Usuario;
}

export type ConteoDenominaciones = Record<string, number>;

export interface CajaDiaria {
  id: string;
  cajaId: string;
  caja?: { codigo: string; nombre: string };
  fecha: string;
  saldoInicial: string;
  totalEfectivo: string;
  totalTarjeta: string;
  totalVales: string;
  totalGlobal: string;
  estado: string;
  aperturaAt: string;
  cierreAt?: string | null;
  denominacionesApertura?: ConteoDenominaciones | null;
  denominacionesCierre?: ConteoDenominaciones | null;
  efectivoEsperado?: string | null;
  efectivoContado?: string | null;
  diferenciaEfectivo?: string | null;
}

export interface ResumenCaja {
  saldoInicial: number;
  totalEfectivo: number;
  totalTarjeta: number;
  totalVales: number;
  totalGlobal: number;
  efectivoEsperado: number;
}

export interface Articulo {
  id: string;
  codigo: string;
  codigoBarras: string | null;
  codigoMadre: string | null;
  nombreModelo: string;
  descripcion: string | null;
  referencia: string | null;
  notas: string | null;
  precioCoste: string; // Decimal comes as string
  margenPct: string | null;
  precioVenta: string | null;
  precioRebaja: string | null;
  ivaPct: string;
  stockActual: number;
  activo: boolean;
  proveedor: string | null;
  fotoUrl: string | null;
  marca: string | null;
  colorFabricante: string | null;
  grupo: Catalogo;
  seccion: Catalogo;
  color: Catalogo;
  tipoTalla: Catalogo;
  tallaValor: { id: string; valor: string } | null;
  temporada: Catalogo;
  tallas?: ArticuloTalla[];
}

export interface ArticuloTalla {
  id: string;
  articuloId: string;
  tallaValorId: string;
  tallaValor?: { id: string; valor: string };
  codigo: string;
  codigoMadre: string | null;
  codigoBarras: string | null;
  stockActual: number;
  activo: boolean;
}

export interface FamiliaTallasArticulo {
  base: Articulo;
  tallas: string[];
  variantes: Articulo[];
}

export interface Catalogo {
  id: string;
  clave: string;
  nombre: string;
}

export interface CatalogoTemporada extends Catalogo {
  anio: number;
  periodo: number;
  frecuencia: number;
  activo: boolean;
  estacion?: 'VERANO' | 'INVIERNO' | null;
}

export interface Cliente {
  id: string;
  nombre: string;
  dni: string | null;
  direccion: string | null;
  telefono: string | null;
  email: string | null;
  descuentoPct: string;
  saldoVales: string;
  observaciones: string | null;
  activo: boolean;
}

export interface Caja {
  id: string;
  codigo: string;
  nombre: string;
  activa: boolean;
}

export interface Tienda {
  id: string;
  codigo: string;
  nombre: string;
  direccion?: string | null;
  telefono?: string | null;
  email?: string | null;
  cif?: string | null;
  pieTicket?: string | null;
  activa: boolean;
}

export interface Dependiente {
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
}

export const tiendas = {
  listar: () => apiFetch<Tienda[]>('/tiendas'),
  porId: (id: string) => apiFetch<Tienda>(`/tiendas/${id}`),
  crear: (data: { codigo: string; nombre: string; direccion?: string; telefono?: string; email?: string; cif?: string; pieTicket?: string; activa?: boolean }) =>
    apiFetch<Tienda>('/tiendas', { method: 'POST', body: JSON.stringify(data) }),
  actualizar: (id: string, data: { nombre?: string; direccion?: string; telefono?: string; email?: string; cif?: string; pieTicket?: string; activa?: boolean }) =>
    apiFetch<Tienda>(`/tiendas/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
};

export const dependientes = {
  listar: () => apiFetch<Dependiente[]>('/dependientes'),
  porId: (id: string) => apiFetch<Dependiente>(`/dependientes/${id}`),
  crear: (data: { codigo: string; nombre: string; activo?: boolean }) =>
    apiFetch<Dependiente>('/dependientes', { method: 'POST', body: JSON.stringify(data) }),
  actualizar: (id: string, data: { nombre?: string; activo?: boolean }) =>
    apiFetch<Dependiente>(`/dependientes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
};

export interface Venta {
  id: string;
  cajaId: string | null;
  clienteId: string | null;
  total: string;
  ivaPct: string;
  descuentoPct: string;
  estado: string;
  serieTicket: string;
  numeroTicket: string | null;
  esRegalo: boolean;
  lineas: LineaVenta[];
  createdAt: string;
}

export interface LineaVenta {
  id: string;
  articuloId: string;
  cantidad: number;
  precioVenta: string;
  descuentoPct: string;
  articulo?: Articulo;
}

// Endpoint functions
import { apiFetch } from './client';

export const auth = {
  login: (nombreUsuario: string, password: string) =>
    apiFetch<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ nombreUsuario, password }) }),
  logout: () => apiFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' }),
  heartbeat: () => apiFetch<{ ok: boolean }>('/auth/heartbeat', { method: 'POST' }),
  sesion: () => apiFetch<Usuario>('/auth/sesion'),
};

export const articulos = {
  listar: (filtros?: { activo?: string; grupo?: string; seccion?: string; temporada?: string }) => {
    const params = new URLSearchParams();
    if (filtros) Object.entries(filtros).forEach(([k, v]) => { if (v !== undefined) params.set(k, v); });
    const qs = params.toString();
    return apiFetch<Articulo[]>(`/articulos${qs ? '?' + qs : ''}`);
  },
  porId: (id: string) => apiFetch<Articulo>(`/articulos/${id}`),
  filtrar: (params: { q?: string; grupo?: string; seccion?: string; temporada?: string; color?: string; marca?: string } = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([clave, valor]) => { if (valor !== undefined) query.set(clave, valor); });
    const sufijo = query.toString();
    return apiFetch<Articulo[]>(`/articulos/filtrar${sufijo ? '?' + sufijo : ''}`);
  },
  buscarPorCodigo: (codigo: string) =>
    apiFetch<Articulo>(`/articulos/buscar?q=${encodeURIComponent(codigo)}`).catch(() => null),
  buscarSeriePorCodigo: (codigo: string) =>
    apiFetch<FamiliaTallasArticulo>(`/articulos/buscar-serie?q=${encodeURIComponent(codigo)}`).catch(() => null),
  listarTallas: (id: string) => apiFetch<ArticuloTalla[]>(`/articulos/${id}/tallas`),
  crearTalla: (id: string, data: { tallaValorId: string; codigo: string; codigoMadre?: string | null; codigoBarras?: string | null; stockActual?: number }) =>
    apiFetch<ArticuloTalla>(`/articulos/${id}/tallas`, { method: 'POST', body: JSON.stringify(data) }),
  actualizarTalla: (id: string, tallaId: string, data: { codigo?: string; codigoMadre?: string | null; codigoBarras?: string | null }) =>
    apiFetch<ArticuloTalla>(`/articulos/${id}/tallas/${tallaId}`, { method: 'PUT', body: JSON.stringify(data) }),
  borrarTalla: (id: string, tallaId: string) => apiFetch<{ borrada?: boolean; bajada?: boolean }>(`/articulos/${id}/tallas/${tallaId}`, { method: 'DELETE' }),
};

export const ventas = {
  listar: () => apiFetch<Venta[]>('/ventas'),
  porId: (id: string) => apiFetch<Venta>(`/ventas/${id}`),
  crear: (data: { cajaId?: string; clienteId?: string; dependienteId?: string; ivaPct?: number; descuentoPct?: number; serieTicket?: string; esRegalo?: boolean; lineas: Array<{ articuloId: string; articuloTallaId?: string | null; cantidad: number; precioVenta: number; descuentoPct?: number }> }) =>
    apiFetch<Venta>('/ventas', { method: 'POST', body: JSON.stringify(data) }),
  validar: (
    id: string,
    cobro?: { metodoPago: 'efectivo' | 'tarjeta' | 'vale'; entregado?: number; codigoVale?: string },
  ) => apiFetch<Venta>(`/ventas/${id}/validar`, {
    method: 'PUT',
    ...(cobro ? { body: JSON.stringify(cobro) } : {}),
  }),
  anular: (id: string) => apiFetch<Venta>(`/ventas/${id}/anular`, { method: 'PUT' }),
  abonar: (id: string) => apiFetch<Venta>(`/ventas/${id}/abonar`, { method: 'PUT' }),
  ponerEnEspera: (id: string) => apiFetch<Venta>(`/ventas/${id}/espera`, { method: 'PUT' }),
  recuperarEspera: (id: string) => apiFetch<Venta>(`/ventas/${id}/recuperar`, { method: 'PUT' }),
  duplicar: (id: string) => apiFetch<Venta>(`/ventas/${id}/duplicar`, { method: 'POST' }),
  ticketRegalo: (id: string) => apiFetch<Venta>(`/ventas/${id}/ticket-regalo`, { method: 'PUT' }),
  documento: (id: string) => apiFetch<any>(`/ventas/documento/${id}`),
  filtrar: (params: { q?: string; modo?: string; clienteId?: string; fecha?: string }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined) qs.set(k, v); });
    return apiFetch<Venta[]>(`/ventas/filtrar?${qs.toString()}`);
  },
};

export const reservas = {
  listar: (clienteId?: string) => apiFetch<any[]>(`/reservas${clienteId ? '?clienteId=' + clienteId : ''}`),
  crear: (data: { clienteId: string; articuloId?: string; descripcion: string; cantidad?: number; notas?: string }) =>
    apiFetch<any>('/reservas', { method: 'POST', body: JSON.stringify(data) }),
  recoger: (id: string) => apiFetch<any>(`/reservas/${id}/recoger`, { method: 'PUT' }),
  cancelar: (id: string) => apiFetch<any>(`/reservas/${id}/cancelar`, { method: 'PUT' }),
};

export const pagos = {
  listar: (clienteId?: string) => apiFetch<any[]>(`/pagos${clienteId ? '?clienteId=' + clienteId : ''}`),
  pendientes: () => apiFetch<any[]>('/pagos/pendientes'),
  registrar: (data: { clienteId: string; ventaId?: string; importe: number; metodoPago?: string; concepto: string }) =>
    apiFetch<any>('/pagos', { method: 'POST', body: JSON.stringify(data) }),
};

export const cajaDiaria = {
  listar: (filtros?: { cajaId?: string; estado?: string }) => {
    const qs = new URLSearchParams();
    Object.entries(filtros ?? {}).forEach(([k, v]) => { if (v) qs.set(k, v); });
    const sufijo = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<CajaDiaria[]>(`/caja-diaria${sufijo}`);
  },
  obtenerAbierta: (cajaId: string) => apiFetch<CajaDiaria | null>(`/caja-diaria/abierta?cajaId=${cajaId}`),
  obtenerUltimaCerrada: (cajaId: string) => apiFetch<CajaDiaria | null>(`/caja-diaria/ultima-cerrada?cajaId=${cajaId}`),
  resumen: (id: string) => apiFetch<ResumenCaja>(`/caja-diaria/${id}/resumen`),
  abrir: (data: { cajaId: string; saldoInicial?: number; denominaciones?: ConteoDenominaciones }) =>
    apiFetch<CajaDiaria>('/caja-diaria', { method: 'POST', body: JSON.stringify(data) }),
  cerrar: (id: string, data?: { denominaciones?: ConteoDenominaciones }) =>
    apiFetch<CajaDiaria>(`/caja-diaria/${id}/cerrar`, { method: 'PUT', body: JSON.stringify(data ?? {}) }),
};

export const clientes = {
  listar: (activo?: boolean) => apiFetch<Cliente[]>(`/clientes${activo !== undefined ? '?activo=' + activo : ''}`),
  porId: (id: string) => apiFetch<Cliente>(`/clientes/${id}`),
};

export const cajas = {
  listar: () => apiFetch<Caja[]>('/cajas'),
};

type DatosCompra = {
  proveedorId: string;
  referencia?: string;
  ivaPct?: number;
  descuentoPct?: number;
  temporadaId?: string | null;
  lineas: Array<{ articuloId: string; articuloTallaId?: string | null; cantidad: number; precioCoste: number; descuentoPct?: number; temporadaId?: string | null }>;
};

export const compras = {
  listar: () => apiFetch<any[]>('/compras'),
  filtrar: (params: { q?: string; estado?: string } = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([clave, valor]) => { if (valor !== undefined) query.set(clave, valor); });
    const sufijo = query.toString();
    return apiFetch<any[]>(`/compras/filtrar${sufijo ? '?' + sufijo : ''}`);
  },
  porId: (id: string) => apiFetch<any>(`/compras/${id}`),
  crear: (data: DatosCompra) =>
    apiFetch<any>('/compras', { method: 'POST', body: JSON.stringify(data) }),
  actualizar: (id: string, data: DatosCompra) =>
    apiFetch<any>(`/compras/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  eliminar: (id: string) => apiFetch<{ borrada: boolean; mensaje: string }>(`/compras/${id}`, { method: 'DELETE' }),
  validar: (id: string) => apiFetch<any>(`/compras/${id}/validar`, { method: 'PUT' }),
  recibir: (id: string, lineas: Array<{ lineaId: string; cantidad: number }>) =>
    apiFetch<any>(`/compras/${id}/recibir`, { method: 'POST', body: JSON.stringify({ lineas }) }),
  anular: (id: string) => apiFetch<any>(`/compras/${id}/anular`, { method: 'PUT' }),
};

export const proveedores = {
  listar: () => apiFetch<any[]>('/proveedores'),
};

export const catalogos = {
  grupos: () => apiFetch<Catalogo[]>('/catalogos/grupos'),
  secciones: () => apiFetch<Catalogo[]>('/catalogos/secciones'),
  colores: () => apiFetch<Catalogo[]>('/catalogos/colores'),
  temporadas: () => apiFetch<CatalogoTemporada[]>('/catalogos/temporadas'),
  temporadaActual: (frecuencia: number = 2) => apiFetch<CatalogoTemporada>(`/catalogos/temporadas/actual?frecuencia=${frecuencia}`),
  generarTemporadas: (anio: number, frecuencia: number) => apiFetch<CatalogoTemporada[]>('/catalogos/temporadas/generar', { method: 'POST', body: JSON.stringify({ anio, frecuencia }) }),
  tiposTalla: () => apiFetch<Catalogo[]>('/catalogos/tipos-talla'),
};

/** Maestros configurables desde Parámetros: grupos, secciones, colores, tallas, temporadas y códigos rápidos. */
export const maestros = {
  listar: (entidad: string) => apiFetch<any[]>(`/catalogos/maestros/${entidad}`),
  crear: (entidad: string, data: Record<string, unknown>) =>
    apiFetch<any>(`/catalogos/maestros/${entidad}`, { method: 'POST', body: JSON.stringify(data) }),
  actualizar: (entidad: string, id: string, data: Record<string, unknown>) =>
    apiFetch<any>(`/catalogos/maestros/${entidad}/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  bajar: (entidad: string, id: string) =>
    apiFetch<any>(`/catalogos/maestros/${entidad}/${id}`, { method: 'DELETE' }),
};

export const catalogoTipologia = {
  ver: (filtros: Record<string, string | number | boolean | undefined> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filtros).forEach(([k, v]) => { if (v !== undefined) params.set(k, String(v)); });
    const qs = params.toString();
    return apiFetch<any>(`/catalogo/tipologia${qs ? '?' + qs : ''}`);
  },
  subtipos: () => apiFetch<any[]>('/catalogo/subtipos'),
  longitudes: () => apiFetch<any[]>('/catalogo/longitudes'),
  crearSubtipo: (data: { seccionId: string; nombre: string; clave?: string }) =>
    apiFetch<any>('/catalogo/subtipos', { method: 'POST', body: JSON.stringify(data) }),
  actualizarSubtipo: (id: string, data: { nombre?: string; activo?: boolean }) =>
    apiFetch<any>(`/catalogo/subtipos/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  sinClasificar: (filtros: { seccionId?: string; temporadaId?: string } = {}) => {
    const params = new URLSearchParams();
    Object.entries(filtros).forEach(([k, v]) => { if (v) params.set(k, v); });
    const qs = params.toString();
    return apiFetch<any[]>(`/catalogo/sin-clasificar${qs ? '?' + qs : ''}`);
  },
  clasificar: (items: Array<{ articuloId: string; subtipoId?: string | null; longitudId?: string | null; esBasico?: boolean | null; origen?: 'MANUAL' | 'CONSOLA' }>) =>
    apiFetch<any>('/catalogo/clasificar', { method: 'POST', body: JSON.stringify({ items }) }),
  vistaPreviaIA: (filtros: Record<string, string | boolean | undefined> = {}) =>
    apiFetch<any>('/catalogo/clasificar/ia/vista-previa', { method: 'POST', body: JSON.stringify(filtros) }),
  clasificarIA: (filtros: Record<string, string | boolean | undefined> = {}) =>
    apiFetch<any>('/catalogo/clasificar/ia', { method: 'POST', body: JSON.stringify(filtros) }),
  revision: () => apiFetch<any[]>('/catalogo/revision'),
  revisar: (id: string, data: { aceptar: boolean; subtipoId?: string | null; longitudId?: string | null; esBasico?: boolean | null }) =>
    apiFetch<any>(`/catalogo/revision/${id}`, { method: 'POST', body: JSON.stringify(data) }),
};

export const stock = {
  resumen: () => apiFetch<any[]>('/stock/resumen'),
  movimientos: (articuloId: string) => apiFetch<any[]>(`/stock/movimientos/${articuloId}`),
};

export const web = {
  webs: () => apiFetch<any[]>('/web/webs'),
  publicaciones: (webId?: string) => apiFetch<any[]>(`/web/publicaciones${webId ? `?webId=${webId}` : ''}`),
  preparar: (data: { articuloIds: string[]; webId: string; seccionWebId?: string; estado?: 'borrador' | 'preparado' }) => apiFetch<any[]>('/web/preparar', { method: 'POST', body: JSON.stringify(data) }),
};

export const consola = {
  listarComandos: () => apiFetch<Array<{ codigo: string; nombre: string; descripcion: string }>>('/consola/comandos'),
  ejecutar: (comando: string) => apiFetch<{ comando: string; resultado: any }>('/consola/ejecutar', { method: 'POST', body: JSON.stringify({ comando }) }),
  backup: () => apiFetch<any>('/consola/backup', { method: 'GET' }),
  restaurar: (archivoBase64: string) => apiFetch<any>('/consola/restaurar', { method: 'POST', body: JSON.stringify({ file: archivoBase64 }) }),
};

export const automatizaciones = {
  estado: () => apiFetch<any>('/automatizaciones/estado'),
  ejecutar: () => apiFetch<any>('/automatizaciones/ejecutar-ahora', { method: 'POST' }),
};

export const csv = {
  previsualizar: (csv: string) => apiFetch<any>('/csv/articulos/previsualizar', { method: 'POST', body: JSON.stringify({ csv }) }),
  importar: (csv: string) => apiFetch<any>('/csv/articulos/importar', { method: 'POST', body: JSON.stringify({ csv }) }),
  previsualizarArchivo: (archivoBase64: string) => apiFetch<any>('/csv/articulos/previsualizar-archivo', { method: 'POST', body: JSON.stringify({ archivoBase64 }) }),
  importarArchivo: (archivoBase64: string) => apiFetch<any>('/csv/articulos/importar-archivo', { method: 'POST', body: JSON.stringify({ archivoBase64 }) }),
  importarExcel: (archivoBase64: string) => apiFetch<any>('/csv/articulos/importar-excel', { method: 'POST', body: JSON.stringify({ archivoBase64 }) }),
  previsualizarCompras: (csv: string) => apiFetch<any>('/csv/compras/previsualizar', { method: 'POST', body: JSON.stringify({ csv }) }),
  importarCompras: (csv: string) => apiFetch<any>('/csv/compras/importar', { method: 'POST', body: JSON.stringify({ csv }) }),
  exportarArticulos: (formato: string) => apiFetch<any>(`/csv/articulos/exportar?formato=${formato}`),
  exportarClientes: (formato: string) => apiFetch<any>(`/csv/clientes/exportar?formato=${formato}`),
  exportarVentas: (formato: string) => apiFetch<any>(`/csv/ventas/exportar?formato=${formato}`),
  exportarCompras: (formato: string) => apiFetch<any>(`/csv/compras/exportar?formato=${formato}`),
};

/** Descargar PDFs (albarán, stock...) conservando la sesión y el servidor configurado. */
export const documentos = {
  descargar: async (ruta: string, nombreArchivo: string) => {
    // window.fetch ya añade la base del servidor y el token de la sesión.
    const respuesta = await fetch(ruta);
    if (!respuesta.ok) {
      const detalle = await respuesta.text().catch(() => '');
      throw new Error(detalle || `No se pudo generar el documento (${respuesta.status})`);
    }
    const blob = await respuesta.blob();
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
  },
};
