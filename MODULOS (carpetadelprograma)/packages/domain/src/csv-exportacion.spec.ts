import { describe, expect, it } from 'vitest';
import { CABECERA_EXPORTACION_62, esCabeceraExportacion62, esExportacion62, parsearExportacion62, textoCabeceraExportacion62 } from './csv-exportacion.js';

function linea(cambios: Record<number, string> = {}): string {
  const columnas = Array.from({ length: 62 }, () => '');
  const base: Record<number, string> = {
    0: '660839',
    1: 'LV04RJ200G-SUDA(5FA) GRI CAL',
    2: 'LV04RJ200G-SUDA',
    3: '(5FA)',
    4: '660839',
    5: 'CALVIN KLEIN',
    6: 'CALVIN KLEIN',
    7: 'INVIERNO 2026',
    8: 'SUDADERA',
    9: 'HOMBRE',
    10: 'LR',
    11: 'GRIS CLARO',
    15: '26,2',
    17: '38,3',
    19: '0',
    21: '89,9',
    22: '48,33',
    23: 'SUDA',
    61: 'C:\\FOTOS-PS\\660839.JPG',
  };
  Object.entries(base).forEach(([indice, valor]) => { columnas[Number(indice)] = valor; });
  Object.entries(cambios).forEach(([indice, valor]) => { columnas[Number(indice)] = valor; });
  return columnas.join('\t');
}

describe('parsearExportacion62', () => {
  it('lee una línea de exportación sin cabecera', () => {
    const resultado = parsearExportacion62(linea());
    expect(resultado.errores).toEqual([]);
    expect(resultado.filas).toHaveLength(1);
    expect(resultado.filas[0]).toMatchObject({
      codigo: '660839',
      nombreModelo: 'LV04RJ200G-SUDA',
      colorFabricante: '(5FA)',
      proveedor: 'CALVIN KLEIN',
      marca: 'CALVIN KLEIN',
      temporada: 'INVIERNO 2026',
      seccion: 'SUDADERA',
      grupo: 'HOMBRE',
      tipoTalla: 'LR',
      color: 'GRIS CLARO',
      ivaPct: 26.2,
      precioCoste: 38.3,
      precioVenta: 89.9,
      precioConImpuestos: 48.33,
      referencia: 'SUDA',
      stockTotal: 0,
      tallas: [],
      fotoUrl: 'C:\\FOTOS-PS\\660839.JPG',
    });
  });

  it('suma el stock de las tallas rellenas y descarta las que están a 0', () => {
    const resultado = parsearExportacion62(linea({ 25: '2', 26: '3' }));
    expect(resultado.errores).toEqual([]);
    expect(resultado.filas[0].tallas).toEqual([
      { talla: 'XS', cantidad: 2 },
      { talla: 'S', cantidad: 3 },
    ]);
    expect(resultado.filas[0].stockTotal).toBe(5);
  });

  it('avisa si una línea no tiene 62 columnas', () => {
    const resultado = parsearExportacion62(linea().split('\t').slice(0, 61).join('\t'));
    expect(resultado.errores[0]).toContain('62 columnas');
  });

  it('reconoce el formato por la primera línea', () => {
    expect(esExportacion62(linea())).toBe(true);
    expect(esExportacion62('codigo;nombre_modelo;precio_coste\n1;CAMISETA;20')).toBe(false);
  });

  it('la cabecera nueva tiene exactamente 62 nombres', () => {
    expect(CABECERA_EXPORTACION_62).toHaveLength(62);
    expect(textoCabeceraExportacion62().split('\t')).toHaveLength(62);
    expect(esCabeceraExportacion62(textoCabeceraExportacion62())).toBe(true);
  });

  it('lee la cabecera de la línea 1 y deja los datos a partir de la línea 2', () => {
    const archivo = `${textoCabeceraExportacion62()}\r\n${linea({ 25: '2', 26: '3' })}`;
    const resultado = parsearExportacion62(archivo);
    expect(resultado.errores).toEqual([]);
    expect(resultado.filas).toHaveLength(1);
    expect(resultado.filas[0].numeroLinea).toBe(2);
    expect(resultado.filas[0].stockTotal).toBe(5);
    expect(esExportacion62(archivo)).toBe(true);
  });

  it('avisa de maestros vacíos pero importa la fila', () => {
    const resultado = parsearExportacion62(linea({ 7: '', 8: '', 9: '', 10: 'LR', 11: '' }));
    expect(resultado.errores).toEqual([]);
    expect(resultado.avisos.some((aviso) => aviso.includes('temporada vacío'))).toBe(true);
    expect(resultado.filas).toHaveLength(1);
  });

  it('sin tallaje ignora las cantidades de tallas', () => {
    const resultado = parsearExportacion62(linea({ 10: '', 25: '2', 26: '3' }));
    expect(resultado.errores).toEqual([]);
    expect(resultado.filas[0].tallas).toEqual([]);
    expect(resultado.filas[0].stockTotal).toBe(0);
    expect(resultado.avisos.some((aviso) => aviso.includes('cantidades de tallas se ignoran'))).toBe(true);
  });
});
