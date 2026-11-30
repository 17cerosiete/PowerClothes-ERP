import { BadRequestException, Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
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

  private delegate(entidad: string) {
    const modelos: Record<string, any> = {
      grupos: this.prisma.grupo,
      secciones: this.prisma.seccion,
      colores: this.prisma.color,
      temporadas: this.prisma.temporada,
      'tipos-talla': this.prisma.tipoTalla,
      'valores-talla': this.prisma.tallaValor,
      'series-talla-valores': this.prisma.seriesTallaValor,
      'codigos-rapidos': this.prisma.codigoRapido,
    };
    const delegado = modelos[entidad];
    if (!delegado) throw new BadRequestException(`Entidad desconocida: ${entidad}`);
    return delegado;
  }

  private datos(entidad: string, body: any) {
    const data: any = { ...body };
    delete data.id;
    delete data.createdAt;
    delete data.updatedAt;

    for (const campo of ['activo', 'activa']) {
      if (typeof data[campo] === 'string') data[campo] = data[campo] === 'true';
    }
    if (data.descripcion === '') data.descripcion = null;
    if (data.estacion === '') data.estacion = null;

    if (entidad === 'temporadas') {
      data.anio = Number(data.anio);
      data.periodo = Number(data.periodo);
      data.frecuencia = Number(data.frecuencia || 2);
    }
    if (entidad === 'series-talla-valores') data.orden = Number(data.orden || 0);

    const requeridos: Record<string, string[]> = {
      grupos: ['clave', 'nombre'],
      secciones: ['clave', 'nombre'],
      colores: ['clave', 'nombre'],
      temporadas: ['clave', 'nombre', 'anio', 'periodo'],
      'tipos-talla': ['clave', 'nombre'],
      'valores-talla': ['tipoTallaId', 'valor'],
      'series-talla-valores': ['tipoTallaId', 'etiqueta'],
      'codigos-rapidos': ['alias', 'campo', 'valor'],
    };
    for (const campo of requeridos[entidad] || []) {
      if (data[campo] === undefined || data[campo] === null || data[campo] === '') {
        throw new BadRequestException(`Falta el campo obligatorio: ${campo}`);
      }
    }
    return data;
  }

  private async usos(entidad: string, id: string): Promise<number> {
    switch (entidad) {
      case 'grupos':
        return this.prisma.articulo.count({ where: { grupoId: id } });
      case 'secciones':
        return (await this.prisma.articulo.count({ where: { seccionId: id } }))
          + (await this.prisma.subtipo.count({ where: { seccionId: id } }));
      case 'colores':
        return this.prisma.articulo.count({ where: { colorId: id } });
      case 'temporadas':
        return (await this.prisma.articulo.count({ where: { temporadaId: id } }))
          + (await this.prisma.compra.count({ where: { temporadaId: id } }))
          + (await this.prisma.lineaCompra.count({ where: { temporadaId: id } }))
          + (await this.prisma.movimientoStock.count({ where: { temporadaId: id } }));
      case 'tipos-talla':
        return (await this.prisma.articulo.count({ where: { tipoTallaId: id } }))
          + (await this.prisma.tallaValor.count({ where: { tipoTallaId: id } }))
          + (await this.prisma.seriesTallaValor.count({ where: { tipoTallaId: id } }));
      case 'valores-talla':
        return this.prisma.articulo.count({ where: { tallaValorId: id } });
      default:
        return 0;
    }
  }

  /** Listado genérico de maestros para las pantallas de Parámetros. */
  @Get('maestros/:entidad')
  async listarMaestros(@Param('entidad') entidad: string) {
    const delegado = this.delegate(entidad);
    const orderBy = entidad === 'series-talla-valores' ? { orden: 'asc' } : { createdAt: 'asc' };
    return delegado.findMany({ orderBy });
  }

  @Post('maestros/:entidad')
  @RequireRoles('administrador', 'encargado')
  async crearMaestro(@Param('entidad') entidad: string, @Body() body: any) {
    return this.delegate(entidad).create({ data: this.datos(entidad, body) });
  }

  @Put('maestros/:entidad/:id')
  @RequireRoles('administrador', 'encargado')
  async actualizarMaestro(@Param('entidad') entidad: string, @Param('id') id: string, @Body() body: any) {
    return this.delegate(entidad).update({ where: { id }, data: this.datos(entidad, body) });
  }

  /**
   * Si el maestro ya está en uso se da de baja (activo=false); si no tiene uso se borra.
   * Así se cumple la regla acordada: baja lógica primero, borrado físico solo si no tiene uso.
   */
  @Delete('maestros/:entidad/:id')
  @RequireRoles('administrador', 'encargado')
  async bajarMaestro(@Param('entidad') entidad: string, @Param('id') id: string) {
    const usos = await this.usos(entidad, id);
    const campoActivo = entidad === 'series-talla-valores' ? 'activa' : 'activo';
    if (usos > 0) {
      return this.delegate(entidad).update({ where: { id }, data: { [campoActivo]: false } });
    }
    return this.delegate(entidad).delete({ where: { id } });
  }
}
