import { BadRequestException, Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SessionGuard } from '../auth/session.guard';
import { RequireRoles } from '../auth/roles.decorator';
import {
  claveTemporada,
  estacionTemporada,
  nombreTemporada,
  normalizarFrecuencia,
  periodoActual,
} from './temporadas';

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
    return this.prisma.temporada.findMany({
      orderBy: [{ anio: 'desc' }, { frecuencia: 'asc' }, { periodo: 'asc' }],
    });
  }

  /** Devuelve (y crea si falta) la temporada correspondiente a la fecha real. */
  @Get('temporadas/actual')
  async temporadaActual(@Query('frecuencia') frecuenciaRaw?: string) {
    const frecuencia = normalizarFrecuencia(frecuenciaRaw);
    const { anio, periodo } = periodoActual(frecuencia);
    const clave = claveTemporada(anio, frecuencia, periodo);
    const estacion = estacionTemporada(frecuencia, periodo);
    return this.prisma.temporada.upsert({
      where: { clave },
      update: { anio, periodo, frecuencia, estacion, activo: true },
      create: { clave, nombre: nombreTemporada(anio, frecuencia, periodo), anio, periodo, frecuencia, estacion },
    });
  }

  /** Genera las temporadas de un año con la frecuencia elegida (2, 4 o 12). */
  @Post('temporadas/generar')
  @RequireRoles('administrador', 'encargado')
  async generarTemporadas(@Body() body: { anio: number; frecuencia: number }) {
    const anio = Number(body.anio);
    if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) {
      throw new BadRequestException('El año debe estar entre 2000 y 2100');
    }
    const frecuencia = normalizarFrecuencia(body.frecuencia);

    return this.prisma.$transaction(async (tx) => {
      const generadas = [];
      for (let periodo = 1; periodo <= frecuencia; periodo += 1) {
        const clave = claveTemporada(anio, frecuencia, periodo);
        const estacion = estacionTemporada(frecuencia, periodo);
        generadas.push(await tx.temporada.upsert({
          where: { clave },
          update: { anio, periodo, frecuencia, estacion, activo: true },
          create: { clave, nombre: nombreTemporada(anio, frecuencia, periodo), anio, periodo, frecuencia, estacion },
        }));
      }
      return generadas;
    });
  }

  @Get('tipos-talla')
  async tiposTalla() {
    return this.prisma.tipoTalla.findMany({ orderBy: { nombre: 'asc' } });
  }
}
