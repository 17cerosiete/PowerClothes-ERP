import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

@Controller('proveedores')
@UseGuards(SessionGuard)
export class ProveedoresController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async findAll() {
    const prisma = this.prisma as any;
    return prisma.proveedor.findMany({ orderBy: { nombre: 'asc' } });
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const prisma = this.prisma as any;
    return prisma.proveedor.findUnique({ where: { id } });
  }

  @Post()
  @RequireRoles('administrador', 'encargado')
  async create(@Body() body: { nombre: string; cif?: string; email?: string; telefono?: string; personaContacto?: string; direccion?: string; observaciones?: string; activo?: boolean }) {
    const prisma = this.prisma as any;
    return prisma.proveedor.create({
      data: {
        nombre: body.nombre,
        cif: body.cif,
        email: body.email,
        telefono: body.telefono,
        personaContacto: body.personaContacto,
        direccion: body.direccion,
        observaciones: body.observaciones,
        activo: body.activo ?? true,
      },
    });
  }

  @Put(':id')
  @RequireRoles('administrador', 'encargado')
  async update(@Param('id') id: string, @Body() body: { nombre?: string; cif?: string; email?: string; telefono?: string; personaContacto?: string; direccion?: string; observaciones?: string; activo?: boolean }) {
    const prisma = this.prisma as any;
    return prisma.proveedor.update({
      where: { id },
      data: body,
    });
  }
}
