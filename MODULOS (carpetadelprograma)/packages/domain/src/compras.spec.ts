import { describe, expect, it } from 'vitest';
import { calcularTotalCompra, calcularSubtotalLinea } from './compras.js';

describe('compras del dominio', () => {
  it('calcula el subtotal por línea', () => {
    expect(calcularSubtotalLinea(2, 10)).toBe(20);
  });

  it('calcula el total de una compra con IVA', () => {
    const total = calcularTotalCompra(
      [
        { cantidad: 2, precioCoste: 10 },
        { cantidad: 1, precioCoste: 15 },
      ],
      21,
      0,
    );

    expect(total).toBe(42.35);
  });
});
