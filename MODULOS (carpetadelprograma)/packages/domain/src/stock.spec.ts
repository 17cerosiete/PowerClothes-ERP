import { describe, expect, it } from 'vitest';
import { calcularStockFinal, validarMovimientoStock } from './stock.js';

describe('stock del dominio', () => {
  it('incrementa el stock con una entrada', () => {
    expect(calcularStockFinal(10, 5, 'ENTRADA')).toBe(15);
  });

  it('no permite salida por encima del stock disponible', () => {
    expect(() => validarMovimientoStock(8, 10, 'SALIDA')).toThrowError(
      'No hay stock suficiente para ejecutar el movimiento',
    );
  });

  it('ajusta el stock con un valor negativo', () => {
    expect(calcularStockFinal(20, -3, 'AJUSTE')).toBe(17);
  });

  it('no permite un ajuste que deje stock negativo', () => {
    expect(() => calcularStockFinal(2, -3, 'AJUSTE')).toThrowError('No hay stock suficiente para ejecutar el movimiento');
  });
});
