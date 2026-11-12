import { describe, expect, it } from 'vitest';
import {
  aplicarIVA,
  calcularMargen,
  calcularPrecioCoste,
  calcularPrecioVenta,
  quitarIVA,
  redondear,
} from './calculo.js';

describe('motor de cálculo del dominio', () => {
  it('redondea a dos decimales y mantiene el ejemplo de referencia', () => {
    const coste = 20;
    const margen = 50;

    const venta = calcularPrecioVenta(coste, margen);

    expect(venta).toBe(30);
    expect(calcularPrecioCoste(venta, margen)).toBe(20);
    expect(calcularMargen(coste, venta)).toBe(50);
  });

  it('aplica y quita IVA correctamente', () => {
    const precioBase = 100;
    const iva = 21;

    expect(aplicarIVA(precioBase, iva)).toBe(121);
    expect(quitarIVA(121, iva)).toBe(100);
  });

  it('redondea con precisión', () => {
    expect(redondear(10.005, 2)).toBe(10.01);
  });
});
