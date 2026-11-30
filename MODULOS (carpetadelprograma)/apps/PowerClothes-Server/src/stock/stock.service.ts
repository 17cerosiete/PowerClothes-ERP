import { ConflictException } from '@nestjs/common';

type AplicarStockParams = {
  articuloId: string;
  articuloTallaId?: string | null;
  cantidad: number;
  tipo: string;
};

/**
 * Actualiza el stock total del artículo y, cuando se indica, el de su talla.
 * Se usa dentro de una transacción de Prisma.
 */
export async function aplicarStock(tx: any, params: AplicarStockParams): Promise<void> {
  const unidades = Math.abs(params.cantidad);
  if (!Number.isInteger(unidades) || unidades === 0) return;

  const resta = params.tipo === 'SALIDA' || params.tipo === 'TRANSFERENCIA' || (params.tipo === 'AJUSTE' && params.cantidad < 0);
  const delta = resta ? -unidades : params.tipo === 'ENTRADA' ? unidades : params.cantidad;

  if (delta < 0) {
    const total = await tx.articulo.updateMany({
      where: { id: params.articuloId, stockActual: { gte: unidades } },
      data: { stockActual: { increment: delta } },
    });
    if (total.count !== 1) throw new ConflictException('No hay stock suficiente para ejecutar el movimiento');

    if (params.articuloTallaId) {
      const variante = await tx.articuloTalla.updateMany({
        where: { id: params.articuloTallaId, stockActual: { gte: unidades } },
        data: { stockActual: { increment: delta } },
      });
      if (variante.count !== 1) throw new ConflictException('No hay stock suficiente en esa talla');
      return;
    }

    const primera = await tx.articuloTalla.findFirst({ where: { articuloId: params.articuloId }, orderBy: { createdAt: 'asc' } });
    if (primera) {
      const variante = await tx.articuloTalla.updateMany({
        where: { id: primera.id, stockActual: { gte: unidades } },
        data: { stockActual: { increment: delta } },
      });
      if (variante.count !== 1) throw new ConflictException('No hay stock suficiente en esa talla');
    }
    return;
  }

  await tx.articulo.update({
    where: { id: params.articuloId },
    data: { stockActual: { increment: delta } },
  });

  if (params.articuloTallaId) {
    await tx.articuloTalla.update({
      where: { id: params.articuloTallaId },
      data: { stockActual: { increment: delta } },
    });
    return;
  }

  const primera = await tx.articuloTalla.findFirst({ where: { articuloId: params.articuloId }, orderBy: { createdAt: 'asc' } });
  if (primera) {
    await tx.articuloTalla.update({
      where: { id: primera.id },
      data: { stockActual: { increment: delta } },
    });
  }
}
