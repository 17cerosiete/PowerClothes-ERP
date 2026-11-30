import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TipoMovimientoStock } from '@powerclothes/domain';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { UsuarioAutenticado } from '../auth/current-user.decorator';
import { aplicarStock } from './stock.service';

@Controller('stock')
@UseGuards(SessionGuard)
export class StockController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('resumen')
  async resumen() {
    return this.prisma.articulo.findMany({
      orderBy: { nombreModelo: 'asc' },
      select: {
        id: true,
        codigo: true,
        nombreModelo: true,
        stockActual: true,
        activo: true,
        grupo: { select: { nombre: true } },
        seccion: { select: { nombre: true } },
      },
    });
  }

  @Get('movimientos/:articuloId')
  async movimientosPorArticulo(@Param('articuloId') articuloId: string) {
    return this.prisma.movimientoStock.findMany({
      where: { articuloId },
      orderBy: { createdAt: 'desc' },
      include: { articulo: true },
    });
  }

  @Post('movimientos')
  @RequireRoles('administrador', 'encargado')
  async registrarMovimiento(
    @Body()
    body: {
      articuloId: string;
      articuloTallaId?: string | null;
      tipo: TipoMovimientoStock;
      cantidad: number;
      motivo?: string;
      referencia?: string;
      precioCoste?: number;
      temporadaId?: string | null;
    },
    @CurrentUser() usuario: UsuarioAutenticado,
    @Headers('x-pc') pc?: string,
  ) {
    const cantidad = Number(body.cantidad);
    if (!Number.isInteger(cantidad)) {
      throw new BadRequestException('La cantidad debe ser un número entero');
    }

    if (cantidad === 0 || !['ENTRADA', 'SALIDA', 'AJUSTE', 'TRANSFERENCIA'].includes(body.tipo)) {
      throw new BadRequestException('Movimiento de stock no válido');
    }

    return this.prisma.$transaction(async (tx) => {
      const articulo = await tx.articulo.findUnique({
        where: { id: body.articuloId },
        select: { id: true },
      });
      if (!articulo) {
        throw new NotFoundException('Artículo no encontrado');
      }
      if (body.temporadaId) {
        const temporada = await tx.temporada.findUnique({ where: { id: body.temporadaId }, select: { id: true } });
        if (!temporada) throw new NotFoundException('Temporada no encontrada');
      }

      await aplicarStock(tx, {
        articuloId: body.articuloId,
        articuloTallaId: body.articuloTallaId ?? null,
        cantidad,
        tipo: body.tipo,
      });

      const movimiento = await tx.movimientoStock.create({
        data: {
          articuloId: body.articuloId,
          articuloTallaId: body.articuloTallaId ?? null,
          tipo: body.tipo,
          cantidad,
          motivo: body.motivo ?? body.tipo,
          referencia: body.referencia ?? `stock-${Date.now()}`,
          precioCoste: body.precioCoste === undefined ? null : new Prisma.Decimal(body.precioCoste),
          temporadaId: body.temporadaId ?? null,
        },
      });
      await tx.auditoria.create({
        data: {
          usuarioId: usuario.id,
          entidad: 'stock',
          entidadId: movimiento.id,
          accion: 'MOVIMIENTO',
          pc: pc ?? null,
          despues: { articuloId: body.articuloId, tipo: body.tipo, cantidad, motivo: body.motivo ?? body.tipo, referencia: body.referencia ?? null },
        },
      });
      return movimiento;
    });
  }
}
