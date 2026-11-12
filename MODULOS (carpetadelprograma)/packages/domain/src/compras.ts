export type LineaCompraInput = {
  cantidad: number;
  precioCoste: number;
  descuentoPct?: number;
};

export function calcularSubtotalLinea(cantidad: number, precioCoste: number, descuentoPct = 0): number {
  const qty = Number(cantidad);
  const price = Number(precioCoste);
  const discount = Number(descuentoPct) / 100;

  if (!Number.isFinite(qty) || !Number.isFinite(price)) {
    throw new Error('La línea de compra debe tener cantidad y precio válidos');
  }

  const subtotal = qty * price;
  return Number((subtotal * (1 - discount)).toFixed(2));
}

export function calcularTotalCompra(
  lineas: LineaCompraInput[],
  ivaPct: number,
  descuentoGeneralPct = 0,
): number {
  const base = lineas.reduce((sum, linea) => {
    return sum + calcularSubtotalLinea(linea.cantidad, linea.precioCoste, linea.descuentoPct ?? 0);
  }, 0);

  const conDescuento = base * (1 - Number(descuentoGeneralPct) / 100);
  const iva = conDescuento * (Number(ivaPct) / 100);

  return Number((conDescuento + iva).toFixed(2));
}
