import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

type ClienteBody = {
  nombre?: string;
  dni?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  email?: string | null;
  descuentoPct?: number;
  observaciones?: string | null;
  activo?: boolean;
};

@Controller('clientes')
@UseGuards(SessionGuard)
export class ClientesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll(@Query('activo') activo?: string) {
    return this.prisma.cliente.findMany({
      where: activo === undefined ? undefined : { activo: activo === 'true' },
      orderBy: { nombre: 'asc' },
    });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.prisma.cliente.findUnique({ where: { id } });
  }

  @Post()
  @RequireRoles('administrador', 'encargado', 'operador')
  create(@Body() body: ClienteBody) {
    return this.prisma.cliente.create({
      data: {
        nombre: body.nombre ?? '',
        dni: body.dni,
        direccion: body.direccion,
        telefono: body.telefono,
        email: body.email,
        descuentoPct: body.descuentoPct ?? 0,
        observaciones: body.observaciones,
        activo: body.activo ?? true,
      },
    });
  }

  @Put(':id')
  @RequireRoles('administrador', 'encargado', 'operador')
  update(@Param('id') id: string, @Body() body: ClienteBody) {
    return this.prisma.cliente.update({ where: { id }, data: body });
  }
}
