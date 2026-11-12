import { BadRequestException, Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

@Controller('caja-diaria')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado', 'operador')
export class CajaDiariaController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async listar(@Query('cajaId') cajaId?: string, @Query('estado') estado?: string) {
    const where: Prisma.CajaDiariaWhereInput = {};
    if (cajaId) where.cajaId = cajaId;
    if (estado) where.estado = estado;

    return this.prisma.cajaDiaria.findMany({
      where,
      include: { caja: true },
      orderBy: { fecha: 'desc' },
    });
  }

  @Get('abierta')
  async obtenerAbierta(@Query('cajaId') cajaId: string) {
    if (!cajaId) throw new BadRequestException('cajaId requerido');
    return this.prisma.cajaDiaria.findFirst({
      where: { cajaId, estado: 'abierta' },
      include: { caja: true },
    });
  }

  @Get(':id')
  async obtener(@Param('id') id: string) {
    return this.prisma.cajaDiaria.findUnique({
      where: { id },
      include: { caja: true },
    });
  }

  @Post()
  async abrir(@Body() body: { cajaId: string; saldoInicial: number }) {
    if (!body.cajaId) throw new BadRequestException('cajaId requerido');
    if (body.saldoInicial === undefined || body.saldoInicial < 0) {
      throw new BadRequestException('saldoInicial requerido');
    }

    // Verificar que no haya una caja abierta para esta caja
    const existente = await this.prisma.cajaDiaria.findFirst({
      where: { cajaId: body.cajaId, estado: 'abierta' },
    });
    if (existente) {
      throw new BadRequestException('Ya hay una caja abierta para esta caja');
    }

    return this.prisma.cajaDiaria.create({
      data: {
        cajaId: body.cajaId,
        saldoInicial: new Prisma.Decimal(body.saldoInicial),
        estado: 'abierta',
      },
      include: { caja: true },
    });
  }

  @Put(':id/cerrar')
  async cerrar(@Param('id') id: string) {
    const caja = await this.prisma.cajaDiaria.findUnique({ where: { id } });
    if (!caja) throw new BadRequestException('Caja diaria no encontrada');
    if (caja.estado === 'cerrada') throw new BadRequestException('La caja ya está cerrada');

    // Calcular totales de ventas del día
    const inicioDia = new Date(caja.fecha);
    inicioDia.setHours(0, 0, 0, 0);
    const finDia = new Date(caja.fecha);
    finDia.setHours(23, 59, 59, 999);

    const ventas = await this.prisma.venta.findMany({
      where: {
        cajaId: caja.cajaId,
        estado: 'validada',
        createdAt: { gte: inicioDia, lte: finDia },
      },
    });

    let totalEfectivo = 0;
    let totalTarjeta = 0;
    let totalVales = 0;

    // Simplificado: asumimos que todas las ventas son en efectivo por ahora
    // En el futuro se puede añadir campo metodoPago a Venta
    for (const v of ventas) {
      totalEfectivo += Number(v.total);
    }

    const totalGlobal = totalEfectivo + totalTarjeta + totalVales;

    return this.prisma.cajaDiaria.update({
      where: { id },
      data: {
        estado: 'cerrada',
        totalEfectivo: new Prisma.Decimal(totalEfectivo),
        totalTarjeta: new Prisma.Decimal(totalTarjeta),
        totalVales: new Prisma.Decimal(totalVales),
        totalGlobal: new Prisma.Decimal(totalGlobal),
        cierreAt: new Date(),
      },
      include: { caja: true },
    });
  }
}
