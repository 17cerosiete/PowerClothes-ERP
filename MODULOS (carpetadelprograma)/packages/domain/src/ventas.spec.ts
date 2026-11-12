import { describe, expect, it } from 'vitest';
import { calcularSubtotalLineaVenta, calcularTotalVenta } from './ventas.js';

describe('ventas del dominio', () => {
  it('calcula el subtotal de una línea de venta', () => {
    expect(calcularSubtotalLineaVenta(2, 30, 10)).toBe(54);
  });

  it('calcula el total de una venta con IVA', () => {
    const total = calcularTotalVenta(
      [
        { cantidad: 2, precioVenta: 30 },
        { cantidad: 1, precioVenta: 40, descuentoPct: 10 },
      ],
      21,
      0,
    );

    expect(total).toBe(116.16);
  });
});
