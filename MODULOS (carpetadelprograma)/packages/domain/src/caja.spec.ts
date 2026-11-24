import { describe, expect, it } from 'vitest';
import {
  calcularTotalDenominaciones,
  crearConteoDenominaciones,
  redondearImporte,
} from './caja.js';

describe('recuento de caja', () => {
  it('suma billetes y monedas en céntimos exactos', () => {
    const conteo = crearConteoDenominaciones({ '20.00': 2, '0.50': 3, '0.01': 5 });
    expect(calcularTotalDenominaciones(conteo)).toBe(41.55);
  });

  it('ignora cantidades no válidas', () => {
    const conteo = crearConteoDenominaciones({ '10.00': -2, '5.00': Number.NaN, '1.00': 4 });
    expect(calcularTotalDenominaciones(conteo)).toBe(4);
  });

  it('redondea diferencias a céntimos', () => {
    expect(redondearImporte(0.1 + 0.2)).toBe(0.3);
  });
});
