import { Controller, Get, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SessionGuard } from '../auth/session.guard';

@Controller('catalogos')
@UseGuards(SessionGuard)
export class CatalogosController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('grupos')
  async grupos() {
    return this.prisma.grupo.findMany({ orderBy: { nombre: 'asc' } });
  }

  @Get('secciones')
  async secciones() {
    return this.prisma.seccion.findMany({ orderBy: { nombre: 'asc' } });
  }

  @Get('colores')
  async colores() {
    return this.prisma.color.findMany({ orderBy: { nombre: 'asc' } });
  }

  @Get('temporadas')
  async temporadas() {
    return this.prisma.temporada.findMany({ orderBy: { clave: 'asc' } });
  }

  @Get('tipos-talla')
  async tiposTalla() {
    return this.prisma.tipoTalla.findMany({ orderBy: { nombre: 'asc' } });
  }
}
