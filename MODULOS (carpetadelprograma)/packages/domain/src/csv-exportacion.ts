/** Parser de la exportación de 62 columnas: tabulador y cabecera en la línea 1.
 * Se admiten también los archivos antiguos sin cabecera para no romper importaciones previas. */

export type TallaExportacion = {
  talla: string;
  cantidad: number;
};

export type FilaExportacion62 = {
  numeroLinea: number;
  codigo: string;
  descripcion: string;
  nombreModelo: string;
  colorFabricante?: string;
  proveedor?: string;
  marca?: string;
  temporada: string;
  seccion: string;
  grupo: string;
  tipoTalla: string;
  color: string;
  ivaPct: number;
  precioCoste: number;
  descuentoPct: number;
  precioVenta?: number;
  precioConImpuestos?: number;
  referencia?: string;
  tallas: TallaExportacion[];
  stockTotal: number;
  fotoUrl?: string;
};

export type ResultadoExportacion62 = {
  filas: FilaExportacion62[];
  errores: string[];
  avisos: string[];
};

/** Orden fijo de las columnas 25 a 33 en la exportación del ERP. */
export const TALLAS_EXPORTACION = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'XXXXL'];

/** Cabecera de la línea 1, con los mismos 62 nombres que usa la plantilla del POS. */
export const CABECERA_EXPORTACION_62 = [
  'codigo', 'descripcion', 'articulo', 'color.fabricante', 'codigo.madre',
  'proveedor', 'marca', 'temporada', 'seccion', 'grupo', 'tipo.talla', 'color',
  'campo.13', 'campo.14', 'campo.15', 'iva', 'campo.17', 'precio.coste',
  'descuento', 'campo.20', 'campo.21', 'precio.venta', 'precio.con.impuestos', 'referencia',
  'talla.xxs', 'talla.xs', 'talla.s', 'talla.m', 'talla.l', 'talla.xl', 'talla.xxl', 'talla.xxxl', 'talla.xxxxl',
  'campo.34', 'campo.35', 'campo.36', 'campo.37', 'campo.38', 'campo.39', 'campo.40', 'campo.41', 'campo.42',
  'flag.43', 'campo.44', 'campo.45', 'importe.46', 'importe.47',
  'campo.48', 'campo.49', 'campo.50', 'campo.51', 'campo.52', 'campo.53', 'campo.54',
  'flag.55', 'campo.56', 'campo.57', 'campo.58', 'campo.59', 'campo.60', 'campo.61',
  'foto',
] as const;

export function textoCabeceraExportacion62(): string {
  return CABECERA_EXPORTACION_62.join('\t');
}

function numero(valor: string | undefined, porDefecto = 0): number {
  const texto = valor?.trim();
  if (!texto) return porDefecto;
  const limpio = texto.includes(',') ? texto.replace(/\./g, '').replace(',', '.') : texto;
  const resultado = Number(limpio);
  return Number.isFinite(resultado) ? resultado : Number.NaN;
}

function opcional(valor: string | undefined): string | undefined {
  const texto = valor?.trim();
  return texto ? texto : undefined;
}

function normalizar(valor: string | undefined): string {
  return valor?.trim().toLowerCase() ?? '';
}

function primeraLineaNoVacia(texto: string): { linea: string; indice: number } | null {
  const lineas = texto.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
  const indice = lineas.findIndex((linea) => linea.trim() !== '');
  return indice < 0 ? null : { linea: lineas[indice], indice };
}

/** Comprueba que una línea es la cabecera nueva de 62 nombres. */
export function esCabeceraExportacion62(linea: string): boolean {
  const columnas = linea.replace(/^\uFEFF/, '').split('\t');
  return columnas.length === 62
    && normalizar(columnas[0]) === 'codigo'
    && normalizar(columnas[3]) === 'color.fabricante'
    && normalizar(columnas[23]) === 'referencia'
    && normalizar(columnas[61]) === 'foto';
}

function esLineaDatos62(linea: string): boolean {
  const columnas = linea.split('\t');
  return columnas.length === 62 && Boolean(columnas[0]?.trim()) && columnas[0]?.trim() === columnas[4]?.trim();
}

/** Reconocimiento del formato, con o sin cabecera. */
export function esExportacion62(texto: string): boolean {
  const primera = primeraLineaNoVacia(texto);
  if (!primera) return false;
  if (esCabeceraExportacion62(primera.linea)) {
    const lineas = texto.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
    const primeraDatos = lineas.slice(primera.indice + 1).find((linea) => linea.trim() !== '');
    return Boolean(primeraDatos && esLineaDatos62(primeraDatos));
  }
  return esLineaDatos62(primera.linea);
}

export function parsearExportacion62(texto: string): ResultadoExportacion62 {
  const errores: string[] = [];
  const avisos: string[] = [];
  const filas: FilaExportacion62[] = [];
  const lineas = texto.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
  const primera = primeraLineaNoVacia(texto);
  const empiezaEn = primera && esCabeceraExportacion62(primera.linea) ? primera.indice + 1 : 0;

  lineas.forEach((linea, indice) => {
    if (indice < empiezaEn || linea.trim() === '') return;
    const columnas = linea.split('\t');
    const numeroLinea = indice + 1;
    if (columnas.length !== 62) {
      errores.push(`Línea ${numeroLinea}: se esperaban 62 columnas separadas por tabulador y tiene ${columnas.length}`);
      return;
    }

    const valor = (posicion: number) => columnas[posicion]?.trim() ?? '';
    const codigo = valor(0);
    const codigoRepetido = valor(4);
    const nombreModelo = valor(2);
    const ivaPct = numero(valor(15));
    const precioCoste = numero(valor(17));
    const descuentoPct = numero(valor(18));
    if (!codigo) errores.push(`Línea ${numeroLinea}: falta el código (columna 1)`);
    const pendientes: Array<[string, string]> = [
      ['temporada', valor(7)], ['sección', valor(8)], ['grupo', valor(9)],
      ['tallaje', valor(10)], ['color', valor(11)],
    ];
    for (const [nombre, contenido] of pendientes) {
      if (!contenido) avisos.push(`Línea ${numeroLinea}: ${nombre} vacío; se importará como SIN ASIGNAR y podrás completarlo en Artículos`);
    }
    if (codigo !== codigoRepetido) errores.push(`Línea ${numeroLinea}: el código de la columna 1 y el de la 5 deben coincidir`);
    if (!nombreModelo) errores.push(`Línea ${numeroLinea}: falta el estilo base (columna 3)`);
    if (!Number.isFinite(ivaPct) || ivaPct < 0) errores.push(`Línea ${numeroLinea}: el IVA de la columna 16 no es válido`);
    if (!Number.isFinite(precioCoste) || precioCoste < 0) errores.push(`Línea ${numeroLinea}: el precio de compra de la columna 18 no es válido`);
    if (!Number.isFinite(descuentoPct) || descuentoPct < 0 || descuentoPct > 100) errores.push(`Línea ${numeroLinea}: el descuento de la columna 19 no es válido`);

    const tallas: TallaExportacion[] = [];
    const tipoTalla = valor(10);
    const cantidades = TALLAS_EXPORTACION.map((talla, posicion) => ({ talla, cantidad: numero(valor(24 + posicion)), columna: 25 + posicion }));
    if (!tipoTalla) {
      if (cantidades.some((item) => Number.isFinite(item.cantidad) && item.cantidad > 0)) {
        avisos.push(`Línea ${numeroLinea}: sin tallaje; las cantidades de tallas se ignoran. Haz la compra desde el programa`);
      }
    } else {
      cantidades.forEach(({ talla, cantidad, columna }) => {
        if (!Number.isInteger(cantidad) || cantidad < 0) {
          errores.push(`Línea ${numeroLinea}: la cantidad de la talla ${talla} (columna ${columna}) debe ser un entero igual o mayor que cero`);
          return;
        }
        if (cantidad > 0) tallas.push({ talla, cantidad });
      });
    }

    if (errores.some((error) => error.startsWith(`Línea ${numeroLinea}:`))) return;

    filas.push({
      numeroLinea,
      codigo,
      descripcion: valor(1) || nombreModelo,
      nombreModelo,
      colorFabricante: opcional(valor(3)),
      proveedor: opcional(valor(5)),
      marca: opcional(valor(6)),
      temporada: valor(7),
      seccion: valor(8),
      grupo: valor(9),
      tipoTalla: valor(10),
      color: valor(11),
      ivaPct,
      precioCoste,
      descuentoPct,
      precioVenta: opcional(valor(21)) ? numero(valor(21)) : undefined,
      precioConImpuestos: opcional(valor(22)) ? numero(valor(22)) : undefined,
      referencia: opcional(valor(23)),
      tallas,
      stockTotal: tallas.reduce((suma, item) => suma + item.cantidad, 0),
      fotoUrl: opcional(valor(61)),
    });
  });

  if (!filas.length && !errores.length) errores.push('El archivo no contiene artículos');
  return { filas, errores, avisos };
}
