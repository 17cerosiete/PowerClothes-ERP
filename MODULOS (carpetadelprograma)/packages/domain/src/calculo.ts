export type DecimalInput = number | string;

export function redondear(value: DecimalInput, decimals = 2): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    throw new Error('El valor no es un número válido');
  }

  return Number(numeric.toFixed(decimals));
}

export function aplicarIVA(precio: DecimalInput, ivaPct: DecimalInput): number {
  const value = Number(precio);
  const iva = Number(ivaPct) / 100;
  return redondear(value * (1 + iva));
}

export function quitarIVA(precioConIva: DecimalInput, ivaPct: DecimalInput): number {
  const value = Number(precioConIva);
  const iva = Number(ivaPct) / 100;
  return redondear(value / (1 + iva));
}

export function aplicarDescuento(precio: DecimalInput, descuentoPct: DecimalInput): number {
  const value = Number(precio);
  const porcentaje = Number(descuentoPct) / 100;
  return redondear(value * (1 - porcentaje));
}

export function aplicarRecargo(precio: DecimalInput, recargoPct: DecimalInput): number {
  const value = Number(precio);
  const porcentaje = Number(recargoPct) / 100;
  return redondear(value * (1 + porcentaje));
}

export function calcularPrecioVenta(precioCoste: DecimalInput, margenPct: DecimalInput): number {
  const coste = Number(precioCoste);
  const margen = Number(margenPct) / 100;
  return redondear(coste * (1 + margen));
}

export function calcularPrecioCoste(precioVenta: DecimalInput, margenPct: DecimalInput): number {
  const venta = Number(precioVenta);
  const margen = Number(margenPct) / 100;
  return redondear(venta / (1 + margen));
}

export function calcularMargen(precioCoste: DecimalInput, precioVenta: DecimalInput): number {
  const coste = Number(precioCoste);
  const venta = Number(precioVenta);
  if (coste <= 0) {
    throw new Error('El coste debe ser mayor que cero');
  }

  return redondear(((venta - coste) / coste) * 100, 4);
}

export function calcularMargenDesdeVenta(precioVenta: DecimalInput, precioCoste: DecimalInput): number {
  return calcularMargen(precioCoste, precioVenta);
}

export function aplicarDescuentoAbsoluto(precio: DecimalInput, descuento: DecimalInput): number {
  return redondear(Number(precio) - Number(descuento));
}
