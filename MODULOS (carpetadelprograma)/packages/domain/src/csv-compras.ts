export type TipoOperacionCsv = 'COMPRA' | 'ABONO';

export type LineaCsvCompra = {
  numeroLinea: number;
  tipoOperacion: TipoOperacionCsv;
  referenciaDocumento: string;
  proveedorId: string;
  fecha?: Date;
  referenciaArticulo: string;
  cantidad: number;
  precioCoste: number;
  descuentoPct: number;
  ivaPct: number;
};

export type DocumentoCsvCompra = {
  tipoOperacion: TipoOperacionCsv;
  referenciaDocumento: string;
  proveedorId: string;
  fecha?: Date;
  descuentoPct: number;
  ivaPct: number;
  lineas: LineaCsvCompra[];
};

export type ResultadoCsvCompras = { documentos: DocumentoCsvCompra[]; errores: string[] };

function celdas(texto: string) {
  const separador = texto.split('\n')[0]?.includes(';') ? ';' : ',';
  const filas: string[][] = [];
  let fila: string[] = [], valor = '', comillas = false;
  for (let i = 0; i < texto.length; i += 1) {
    const caracter = texto[i];
    if (caracter === '"') {
      if (comillas && texto[i + 1] === '"') { valor += '"'; i += 1; } else comillas = !comillas;
    } else if (caracter === separador && !comillas) { fila.push(valor.trim()); valor = ''; }
    else if ((caracter === '\n' || caracter === '\r') && !comillas) {
      if (caracter === '\r' && texto[i + 1] === '\n') i += 1;
      fila.push(valor.trim()); valor = '';
      if (fila.some(Boolean)) filas.push(fila);
      fila = [];
    } else valor += caracter;
  }
  fila.push(valor.trim());
  if (fila.some(Boolean)) filas.push(fila);
  return filas;
}

function numero(valor?: string) {
  if (!valor?.trim()) return undefined;
  const texto = valor.includes(',') ? valor.replace(/\./g, '').replace(',', '.') : valor;
  const resultado = Number(texto);
  return Number.isFinite(resultado) ? resultado : undefined;
}

export function parsearCsvCompras(texto: string): ResultadoCsvCompras {
  const tabla = celdas(texto.replace(/^\uFEFF/, ''));
  if (tabla.length < 2) return { documentos: [], errores: ['El CSV debe incluir cabecera y al menos una línea'] };
  const nombres = tabla[0].map((valor) => valor.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s-]+/g, '_'));
  const requeridas = ['tipo_operacion', 'referencia_documento', 'proveedor', 'referencia_articulo', 'cantidad', 'precio_coste', 'iva'];
  const errores = requeridas.filter((nombre) => !nombres.includes(nombre)).map((nombre) => `Falta la columna obligatoria: ${nombre}`);
  const obtener = (fila: string[], nombre: string) => fila[nombres.indexOf(nombre)]?.trim();
  const lineas: LineaCsvCompra[] = [];

  tabla.slice(1).forEach((fila, indice) => {
    const tipo = obtener(fila, 'tipo_operacion')?.toUpperCase();
    const cantidad = numero(obtener(fila, 'cantidad'));
    const coste = numero(obtener(fila, 'precio_coste'));
    const iva = numero(obtener(fila, 'iva'));
    const descuento = numero(obtener(fila, 'descuento')) ?? 0;
    const fechaTexto = obtener(fila, 'fecha');
    const fecha = fechaTexto ? new Date(`${fechaTexto}T00:00:00`) : undefined;
    if (!['COMPRA', 'ABONO'].includes(tipo ?? '') || !obtener(fila, 'referencia_documento') || !obtener(fila, 'proveedor') || !obtener(fila, 'referencia_articulo') || !Number.isInteger(cantidad) || (cantidad ?? 0) <= 0 || !Number.isFinite(coste) || (coste ?? -1) < 0 || !Number.isFinite(iva) || !Number.isFinite(descuento) || descuento < 0 || descuento > 100 || (fecha && Number.isNaN(fecha.valueOf()))) {
      errores.push(`Línea ${indice + 2}: datos de compra/abono no válidos`);
      return;
    }
    lineas.push({ numeroLinea: indice + 2, tipoOperacion: tipo as TipoOperacionCsv, referenciaDocumento: obtener(fila, 'referencia_documento')!, proveedorId: obtener(fila, 'proveedor')!, fecha, referenciaArticulo: obtener(fila, 'referencia_articulo')!, cantidad: cantidad!, precioCoste: coste!, descuentoPct: descuento, ivaPct: iva! });
  });

  const mapa = new Map<string, DocumentoCsvCompra>();
  for (const linea of lineas) {
    const clave = `${linea.tipoOperacion}|${linea.referenciaDocumento}`;
    const documento = mapa.get(clave);
    if (!documento) mapa.set(clave, { tipoOperacion: linea.tipoOperacion, referenciaDocumento: linea.referenciaDocumento, proveedorId: linea.proveedorId, fecha: linea.fecha, descuentoPct: linea.descuentoPct, ivaPct: linea.ivaPct, lineas: [linea] });
    else if (documento.proveedorId !== linea.proveedorId || documento.descuentoPct !== linea.descuentoPct || documento.ivaPct !== linea.ivaPct) errores.push(`Línea ${linea.numeroLinea}: el documento ${linea.referenciaDocumento} tiene cabecera incoherente`);
    else documento.lineas.push(linea);
  }
  return { documentos: [...mapa.values()], errores };
}
