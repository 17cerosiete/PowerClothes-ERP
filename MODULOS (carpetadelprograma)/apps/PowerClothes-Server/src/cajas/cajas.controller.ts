import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

type CajaBody = { codigo?: string; nombre?: string; activa?: boolean };

@Controller('cajas')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado')
export class CajasController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll() {
    return this.prisma.caja.findMany({ orderBy: { codigo: 'asc' } });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.prisma.caja.findUnique({ where: { id } });
  }

  @Post()
  create(@Body() body: CajaBody) {
    return this.prisma.caja.create({ data: { codigo: body.codigo ?? '', nombre: body.nombre ?? '', activa: body.activa ?? true } });
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: CajaBody) {
    return this.prisma.caja.update({ where: { id }, data: body });
  }
}
