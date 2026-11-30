export type FilaCsvArticulo = {
  numeroLinea: number;
  codigo: string;
  codigoBarras?: string;
  codigoMadre?: string;
  nombreModelo: string;
  descripcion?: string;
  referencia?: string;
  notas?: string;
  precioCoste: number;
  margenPct?: number;
  precioVenta?: number;
  precioRebaja?: number;
  ivaPct: number;
  stockInicial?: number;
  activo: boolean;
  proveedor?: string;
  fotoUrl?: string;
  marca?: string;
  colorFabricante?: string;
  grupo: string;
  seccion: string;
  color: string;
  tipoTalla: string;
  tallaValor: string;
  temporada: string;
};

export type ResultadoParseoCsv = { filas: FilaCsvArticulo[]; errores: string[] };

const cabeceras: Record<string, keyof FilaCsvArticulo> = {
  codigo: 'codigo', codigo_barras: 'codigoBarras', codigobarras: 'codigoBarras', nombre_modelo: 'nombreModelo', nombremodelo: 'nombreModelo', modelo: 'nombreModelo',
  descripcion: 'descripcion', ref: 'referencia', referencia: 'referencia', notas: 'notas', nota: 'notas',
  precio_coste: 'precioCoste', preciocoste: 'precioCoste', precio_compra: 'precioCoste', preciocompra: 'precioCoste',
  margen: 'margenPct', margen_pct: 'margenPct',
  precio_venta: 'precioVenta', precioventa: 'precioVenta',
  precio_rebaja: 'precioRebaja', preciorebaja: 'precioRebaja', rebaja: 'precioRebaja',
  iva: 'ivaPct', iva_pct: 'ivaPct', stock: 'stockInicial', stock_actual: 'stockInicial',
  activo: 'activo', proveedor: 'proveedor', foto: 'fotoUrl', foto_url: 'fotoUrl', ruta_foto: 'fotoUrl', madre: 'codigoMadre', codigo_madre: 'codigoMadre',
  marca: 'marca', color: 'color', color_fabricante: 'colorFabricante', colorfabricante: 'colorFabricante',
  grupo: 'grupo', seccion: 'seccion', sección: 'seccion', series: 'tipoTalla', serie: 'tipoTalla', tipo_talla: 'tipoTalla', tallaje: 'tipoTalla',
  talla: 'tallaValor', talla_valor: 'tallaValor', temporada: 'temporada',
};

function normalizarCabecera(valor: string) {
  return valor.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s-]+/g, '_');
}

function leerLineas(texto: string, separador: string): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = '';
  let entreComillas = false;
  for (let i = 0; i < texto.length; i += 1) {
    const caracter = texto[i];
    if (caracter === '"') {
      if (entreComillas && texto[i + 1] === '"') { celda += '"'; i += 1; } else entreComillas = !entreComillas;
    } else if (caracter === separador && !entreComillas) {
      fila.push(celda.trim()); celda = '';
    } else if ((caracter === '\n' || caracter === '\r') && !entreComillas) {
      if (caracter === '\r' && texto[i + 1] === '\n') i += 1;
      fila.push(celda.trim()); celda = '';
      if (fila.some((valor) => valor !== '')) filas.push(fila);
      fila = [];
    } else celda += caracter;
  }
  fila.push(celda.trim());
  if (fila.some((valor) => valor !== '')) filas.push(fila);
  return filas;
}

function numero(valor: string | undefined): number | undefined {
  if (!valor?.trim()) return undefined;
  const original = valor.trim();
  const limpio = original.includes(',') ? original.replace(/\./g, '').replace(',', '.') : original;
  const resultado = Number(limpio);
  return Number.isFinite(resultado) ? resultado : undefined;
}

function booleano(valor: string | undefined): boolean | undefined {
  if (!valor?.trim()) return undefined;
  const limpio = valor.trim().toLowerCase();
  if (['true', '1', 'si', 'sí', 'x'].includes(limpio)) return true;
  if (['false', '0', 'no'].includes(limpio)) return false;
  return undefined;
}

export function parsearCsvArticulos(texto: string): ResultadoParseoCsv {
  const separador = texto.split('\n')[0]?.includes(';') ? ';' : ',';
  const tabla = leerLineas(texto.replace(/^\uFEFF/, ''), separador);
  if (tabla.length < 2) return { filas: [], errores: ['El CSV debe incluir cabecera y al menos una fila'] };

  const indices = tabla[0].map((columna) => cabeceras[normalizarCabecera(columna)]);
  const requeridas: Array<keyof FilaCsvArticulo> = ['codigo', 'nombreModelo', 'precioCoste', 'ivaPct', 'grupo', 'seccion', 'color', 'tipoTalla', 'tallaValor', 'temporada'];
  const errores = requeridas.filter((campo) => !indices.includes(campo)).map((campo) => `Falta la columna obligatoria: ${campo}`);
  const filas: FilaCsvArticulo[] = [];

  tabla.slice(1).forEach((valores, indiceFila) => {
    const valor = (campo: keyof FilaCsvArticulo) => valores[indices.indexOf(campo)]?.trim();
    const coste = numero(valor('precioCoste'));
    const iva = numero(valor('ivaPct'));
    const activo = booleano(valor('activo'));
    const fila: FilaCsvArticulo = {
      numeroLinea: indiceFila + 2, codigo: valor('codigo') ?? '', codigoBarras: valor('codigoBarras') || undefined, codigoMadre: valor('codigoMadre') || undefined, nombreModelo: valor('nombreModelo') ?? '',
      precioCoste: coste ?? Number.NaN, ivaPct: iva ?? Number.NaN, activo: activo ?? true,
      grupo: valor('grupo') ?? '', seccion: valor('seccion') ?? '', color: valor('color') ?? '',
      tipoTalla: valor('tipoTalla') ?? '', tallaValor: valor('tallaValor') ?? '', temporada: valor('temporada') ?? '',
      descripcion: valor('descripcion') || undefined, referencia: valor('referencia') || undefined, notas: valor('notas') || undefined,
      margenPct: numero(valor('margenPct')), precioVenta: numero(valor('precioVenta')), precioRebaja: numero(valor('precioRebaja')),
      stockInicial: numero(valor('stockInicial')), proveedor: valor('proveedor') || undefined, fotoUrl: valor('fotoUrl') || undefined,
      marca: valor('marca') || undefined, colorFabricante: valor('colorFabricante') || undefined,
    };
    const obligatorios = [fila.codigo, fila.nombreModelo, fila.grupo, fila.seccion, fila.color, fila.tipoTalla, fila.tallaValor, fila.temporada];
    if (obligatorios.some((campo) => !campo) || !Number.isFinite(fila.precioCoste) || fila.precioCoste < 0 || !Number.isFinite(fila.ivaPct)) {
      errores.push(`Línea ${fila.numeroLinea}: faltan datos obligatorios o los precios/IVA no son válidos`);
    } else if (fila.stockInicial !== undefined && (!Number.isInteger(fila.stockInicial) || fila.stockInicial < 0)) {
      errores.push(`Línea ${fila.numeroLinea}: el stock debe ser un entero igual o mayor que cero`);
    } else filas.push(fila);
  });
  return { filas, errores };
}
