import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

@Controller('reservas')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado', 'operador')
export class ReservasController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async listar(@Query('clienteId') clienteId?: string, @Query('estado') estado?: string) {
    const where: Prisma.ReservaWhereInput = {};
    if (clienteId) where.clienteId = clienteId;
    if (estado) where.estado = estado;

    return this.prisma.reserva.findMany({
      where,
      include: { cliente: true, articulo: true },
      orderBy: { fechaReserva: 'desc' },
    });
  }

  @Get(':id')
  async obtener(@Param('id') id: string) {
    return this.prisma.reserva.findUnique({
      where: { id },
      include: { cliente: true, articulo: true },
    });
  }

  @Post()
  async crear(@Body() body: { clienteId: string; articuloId?: string; descripcion: string; cantidad?: number; notas?: string }) {
    if (!body.clienteId || !body.descripcion) {
      throw new BadRequestException('clienteId y descripcion son obligatorios');
    }
    return this.prisma.reserva.create({
      data: {
        clienteId: body.clienteId,
        articuloId: body.articuloId,
        descripcion: body.descripcion,
        cantidad: body.cantidad ?? 1,
        notas: body.notas,
        estado: 'pendiente',
      },
      include: { cliente: true, articulo: true },
    });
  }

  @Put(':id/recoger')
  async recoger(@Param('id') id: string) {
    const reserva = await this.prisma.reserva.findUnique({ where: { id } });
    if (!reserva) throw new NotFoundException('Reserva no encontrada');
    if (reserva.estado === 'recogida') throw new BadRequestException('La reserva ya fue recogida');
    return this.prisma.reserva.update({
      where: { id },
      data: { estado: 'recogida', fechaRecogida: new Date() },
      include: { cliente: true, articulo: true },
    });
  }

  @Put(':id/cancelar')
  async cancelar(@Param('id') id: string) {
    const reserva = await this.prisma.reserva.findUnique({ where: { id } });
    if (!reserva) throw new NotFoundException('Reserva no encontrada');
    return this.prisma.reserva.update({
      where: { id },
      data: { estado: 'cancelada' },
      include: { cliente: true, articulo: true },
    });
  }
}
