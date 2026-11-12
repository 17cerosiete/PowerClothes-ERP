export type TipoMovimientoStock = 'ENTRADA' | 'SALIDA' | 'AJUSTE' | 'TRANSFERENCIA';

export function validarMovimientoStock(
  stockActual: number,
  cantidad: number,
  tipo: TipoMovimientoStock,
): boolean {
  const qty = Number(cantidad);

  if (!Number.isFinite(qty) || qty === 0) {
    throw new Error('La cantidad del movimiento debe ser un número distinto de cero');
  }

  if (tipo === 'SALIDA' || tipo === 'TRANSFERENCIA') {
    if (stockActual < Math.abs(qty)) {
      throw new Error('No hay stock suficiente para ejecutar el movimiento');
    }
  }

  return true;
}

export function calcularStockFinal(
  stockActual: number,
  cantidad: number,
  tipo: TipoMovimientoStock,
): number {
  const qty = Number(cantidad);

  validarMovimientoStock(stockActual, qty, tipo);

  let resultado: number;
  switch (tipo) {
    case 'ENTRADA':
      resultado = stockActual + Math.abs(qty);
      break;
    case 'SALIDA':
      resultado = stockActual - Math.abs(qty);
      break;
    case 'AJUSTE':
      resultado = stockActual + qty;
      break;
    case 'TRANSFERENCIA':
      resultado = stockActual - Math.abs(qty);
      break;
    default:
      resultado = stockActual;
  }
  if (resultado < 0) throw new Error('No hay stock suficiente para ejecutar el movimiento');
  return resultado;
}
