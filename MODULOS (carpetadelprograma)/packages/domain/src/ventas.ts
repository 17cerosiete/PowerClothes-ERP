export type LineaVentaInput = {
  cantidad: number;
  precioVenta: number;
  descuentoPct?: number;
};

export function calcularSubtotalLineaVenta(cantidad: number, precioVenta: number, descuentoPct = 0): number {
  const qty = Number(cantidad);
  const price = Number(precioVenta);
  const discount = Number(descuentoPct) / 100;

  if (!Number.isFinite(qty) || !Number.isFinite(price)) {
    throw new Error('La línea de venta debe tener cantidad y precio válidos');
  }

  const subtotal = qty * price;
  return Number((subtotal * (1 - discount)).toFixed(2));
}

export function calcularTotalVenta(
  lineas: LineaVentaInput[],
  ivaPct: number,
  descuentoGeneralPct = 0,
): number {
  const base = lineas.reduce((sum, linea) => {
    return sum + calcularSubtotalLineaVenta(linea.cantidad, linea.precioVenta, linea.descuentoPct ?? 0);
  }, 0);

  const conDescuento = base * (1 - Number(descuentoGeneralPct) / 100);
  const iva = conDescuento * (Number(ivaPct) / 100);

  return Number((conDescuento + iva).toFixed(2));
}
