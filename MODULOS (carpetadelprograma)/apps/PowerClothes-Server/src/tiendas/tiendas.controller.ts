import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Put, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

@Controller('tiendas')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado')
export class TiendasController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async findAll() {
    return this.prisma.tienda.findMany({ orderBy: { nombre: 'asc' } });
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const tienda = await this.prisma.tienda.findUnique({ where: { id } });
    if (!tienda) throw new NotFoundException('Tienda no encontrada');
    return tienda;
  }

  @Post()
  async create(@Body() body: { codigo?: string; nombre?: string; direccion?: string; telefono?: string; email?: string; cif?: string; pieTicket?: string; activa?: boolean }) {
    if (!body.codigo || !body.nombre) {
      throw new BadRequestException('Código y nombre son obligatorios');
    }
    return this.prisma.tienda.create({
      data: {
        codigo: body.codigo,
        nombre: body.nombre,
        direccion: body.direccion,
        telefono: body.telefono,
        email: body.email,
        cif: body.cif,
        pieTicket: body.pieTicket,
        activa: body.activa ?? true,
      },
    });
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() body: { nombre?: string; direccion?: string; telefono?: string; email?: string; cif?: string; pieTicket?: string; activa?: boolean }) {
    const tienda = await this.prisma.tienda.findUnique({ where: { id } });
    if (!tienda) throw new NotFoundException('Tienda no encontrada');
    return this.prisma.tienda.update({
      where: { id },
      data: body,
    });
  }
}
