import { BadRequestException, Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

@Controller('pagos')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado', 'operador')
export class PagosController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async listar(@Query('clienteId') clienteId?: string) {
    const where: Prisma.PagoWhereInput = {};
    if (clienteId) where.clienteId = clienteId;

    return this.prisma.pago.findMany({
      where,
      include: { cliente: true, venta: true },
      orderBy: { fecha: 'desc' },
    });
  }

  @Get('pendientes')
  async pendientes() {
    // Clientes con ventas pendientes de pago
    const ventasPendientes = await this.prisma.venta.findMany({
      where: { estado: 'pendiente' },
      include: { cliente: true },
      orderBy: { createdAt: 'desc' },
    });
    return ventasPendientes;
  }

  @Get(':id')
  async obtener(@Param('id') id: string) {
    return this.prisma.pago.findUnique({
      where: { id },
      include: { cliente: true, venta: true },
    });
  }

  @Post()
  async registrar(@Body() body: { clienteId: string; ventaId?: string; importe: number; metodoPago?: string; concepto: string }) {
    if (!body.clienteId || !body.importe || !body.concepto) {
      throw new BadRequestException('clienteId, importe y concepto son obligatorios');
    }
    if (body.importe <= 0) {
      throw new BadRequestException('El importe debe ser mayor que cero');
    }
    return this.prisma.pago.create({
      data: {
        clienteId: body.clienteId,
        ventaId: body.ventaId,
        importe: new Prisma.Decimal(body.importe),
        metodoPago: body.metodoPago ?? 'efectivo',
        concepto: body.concepto,
      },
      include: { cliente: true, venta: true },
    });
  }
}
