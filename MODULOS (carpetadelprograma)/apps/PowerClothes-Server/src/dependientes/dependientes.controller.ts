import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Put, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

@Controller('dependientes')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado')
export class DependientesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async findAll() {
    return this.prisma.dependiente.findMany({ orderBy: { codigo: 'asc' } });
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const dependiente = await this.prisma.dependiente.findUnique({ where: { id } });
    if (!dependiente) throw new NotFoundException('Dependiente no encontrado');
    return dependiente;
  }

  @Post()
  async create(@Body() body: { codigo?: string; nombre?: string; activo?: boolean }) {
    if (!body.codigo || !body.nombre) {
      throw new BadRequestException('Código y nombre son obligatorios');
    }
    return this.prisma.dependiente.create({
      data: {
        codigo: body.codigo,
        nombre: body.nombre,
        activo: body.activo ?? true,
      },
    });
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() body: { nombre?: string; activo?: boolean }) {
    const dependiente = await this.prisma.dependiente.findUnique({ where: { id } });
    if (!dependiente) throw new NotFoundException('Dependiente no encontrado');
    return this.prisma.dependiente.update({
      where: { id },
      data: body,
    });
  }
}
