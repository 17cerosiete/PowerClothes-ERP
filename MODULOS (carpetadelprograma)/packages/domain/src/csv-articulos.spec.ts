import { describe, expect, it } from 'vitest';
import { parsearCsvArticulos } from './csv-articulos.js';

describe('CSV de artículos', () => {
  it('acepta cabeceras en castellano y números europeos', () => {
    const resultado = parsearCsvArticulos('codigo;nombre_modelo;precio_coste;iva;grupo;seccion;color;tipo_talla;talla;temporada;stock\nCAZ-1;Cazadora;20,50;21;H;CAZ;NEG;LR;M;I26;4');
    expect(resultado.errores).toEqual([]);
    expect(resultado.filas[0]).toMatchObject({ codigo: 'CAZ-1', precioCoste: 20.5, stockInicial: 4, tallaValor: 'M' });
  });

  it('informa una fila con stock inválido', () => {
    const resultado = parsearCsvArticulos('codigo;nombre_modelo;precio_coste;iva;grupo;seccion;color;tipo_talla;talla;temporada;stock\nCAZ-1;Cazadora;20;21;H;CAZ;NEG;LR;M;I26;1,5');
    expect(resultado.errores[0]).toContain('stock');
  });
});
