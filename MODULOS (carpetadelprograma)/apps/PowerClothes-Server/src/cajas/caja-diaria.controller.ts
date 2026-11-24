import { BadRequestException, Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  calcularTotalDenominaciones,
  crearConteoDenominaciones,
  redondearImporte,
} from '@powerclothes/domain';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

interface ConteoBody {
  denominaciones?: Record<string, number>;
}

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

  @Get('ultima-cerrada')
  async obtenerUltimaCerrada(@Query('cajaId') cajaId: string) {
    if (!cajaId) throw new BadRequestException('cajaId requerido');
    return this.prisma.cajaDiaria.findFirst({
      where: { cajaId, estado: 'cerrada' },
      include: { caja: true },
      orderBy: { cierreAt: 'desc' },
    });
  }

  @Get(':id')
  async obtener(@Param('id') id: string) {
    return this.prisma.cajaDiaria.findUnique({
      where: { id },
      include: { caja: true },
    });
  }

  @Get(':id/resumen')
  async resumen(@Param('id') id: string) {
    const caja = await this.prisma.cajaDiaria.findUnique({ where: { id } });
    if (!caja) throw new BadRequestException('Caja diaria no encontrada');
    const totales = await this.calcularTotalesVentas(caja.cajaId, caja.fecha);
    return {
      saldoInicial: Number(caja.saldoInicial),
      ...totales,
      efectivoEsperado: redondearImporte(Number(caja.saldoInicial) + totales.totalEfectivo),
    };
  }

  @Post()
  async abrir(@Body() body: ConteoBody & { cajaId: string; saldoInicial?: number }) {
    if (!body.cajaId) throw new BadRequestException('cajaId requerido');

    const denominaciones = body.denominaciones ? crearConteoDenominaciones(body.denominaciones) : null;
    const saldoCalculado = denominaciones ? calcularTotalDenominaciones(denominaciones) : redondearImporte(Number(body.saldoInicial ?? 0));

    if (!Number.isFinite(saldoCalculado) || saldoCalculado < 0) {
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
        saldoInicial: new Prisma.Decimal(saldoCalculado),
        estado: 'abierta',
        denominacionesApertura: denominaciones
          ? (denominaciones as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
      include: { caja: true },
    });
  }

  @Put(':id/cerrar')
  async cerrar(@Param('id') id: string, @Body() body: ConteoBody) {
    const caja = await this.prisma.cajaDiaria.findUnique({ where: { id } });
    if (!caja) throw new BadRequestException('Caja diaria no encontrada');
    if (caja.estado === 'cerrada') throw new BadRequestException('La caja ya está cerrada');

    const totales = await this.calcularTotalesVentas(caja.cajaId, caja.fecha);
    const saldoInicial = Number(caja.saldoInicial);
    const efectivoEsperado = redondearImporte(saldoInicial + totales.totalEfectivo);

    const denominacionesCierre = body?.denominaciones
      ? crearConteoDenominaciones(body.denominaciones)
      : null;
    const efectivoContado = denominacionesCierre
      ? calcularTotalDenominaciones(denominacionesCierre)
      : null;
    const diferenciaEfectivo = efectivoContado === null
      ? null
      : redondearImporte(efectivoContado - efectivoEsperado);

    return this.prisma.cajaDiaria.update({
      where: { id },
      data: {
        estado: 'cerrada',
        totalEfectivo: new Prisma.Decimal(totales.totalEfectivo),
        totalTarjeta: new Prisma.Decimal(totales.totalTarjeta),
        totalVales: new Prisma.Decimal(totales.totalVales),
        totalGlobal: new Prisma.Decimal(totales.totalGlobal),
        efectivoEsperado: new Prisma.Decimal(efectivoEsperado),
        efectivoContado: efectivoContado === null ? null : new Prisma.Decimal(efectivoContado),
        diferenciaEfectivo: diferenciaEfectivo === null ? null : new Prisma.Decimal(diferenciaEfectivo),
        denominacionesCierre: denominacionesCierre
          ? (denominacionesCierre as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        cierreAt: new Date(),
      },
      include: { caja: true },
    });
  }

  private async calcularTotalesVentas(cajaId: string, fecha: Date) {
    const inicioDia = new Date(fecha);
    inicioDia.setHours(0, 0, 0, 0);
    const finDia = new Date(fecha);
    finDia.setHours(23, 59, 59, 999);

    const ventas = await this.prisma.venta.findMany({
      where: {
        cajaId,
        estado: 'validada',
        createdAt: { gte: inicioDia, lte: finDia },
      },
      include: { pagos: true },
    });

    let totalEfectivo = 0;
    let totalTarjeta = 0;
    let totalVales = 0;

    for (const venta of ventas) {
      // Hasta que el cobro registre el método, una venta sin Pago se considera efectivo.
      const pagos = venta.pagos.length
        ? venta.pagos
        : [{ importe: venta.total, metodoPago: 'efectivo' }];

      for (const pago of pagos) {
        const importe = Number(pago.importe);
        const metodo = String(pago.metodoPago ?? '').toLowerCase();
        if (metodo === 'tarjeta') totalTarjeta += importe;
        else if (metodo === 'vale') totalVales += importe;
        else totalEfectivo += importe;
      }
    }

    return {
      totalEfectivo: redondearImporte(totalEfectivo),
      totalTarjeta: redondearImporte(totalTarjeta),
      totalVales: redondearImporte(totalVales),
      totalGlobal: redondearImporte(totalEfectivo + totalTarjeta + totalVales),
    };
  }
}
