import { describe, expect, it } from 'vitest';
import { parsearCsvCompras } from './csv-compras.js';

describe('CSV de compras y abonos', () => {
  it('agrupa líneas por documento', () => {
    const csv = 'tipo_operacion;referencia_documento;proveedor;fecha;referencia_articulo;cantidad;precio_coste;descuento;iva\nCOMPRA;FAC-1;proveedor-1;2026-08-05;ART-1;2;10,50;0;21\nCOMPRA;FAC-1;proveedor-1;2026-08-05;ART-2;1;5;0;21';
    const resultado = parsearCsvCompras(csv);
    expect(resultado.errores).toEqual([]);
    expect(resultado.documentos[0].lineas).toHaveLength(2);
  });
});
