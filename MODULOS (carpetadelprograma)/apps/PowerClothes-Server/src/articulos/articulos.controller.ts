import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

/**
 * El código madre es alfanumérico libre y cada marca decide su formato.
 * Se guarda en mayúsculas y sin espacios para que la unicidad no dependa
 * de cómo lo escriba el usuario.
 */
function normalizarCodigoMadre(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const normalizado = valor.trim().toUpperCase();
  if (!normalizado) return null;
  if (normalizado.length > 80) {
    throw new BadRequestException('El código madre no puede superar 80 caracteres');
  }
  return normalizado;
}

@Controller('articulos')
@UseGuards(SessionGuard)
export class ArticulosController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async findAll(
    @Query('activo') activo?: string,
    @Query('grupo') grupo?: string,
    @Query('seccion') seccion?: string,
    @Query('temporada') temporada?: string,
  ) {
    const where: Prisma.ArticuloWhereInput = {};

    if (activo !== undefined) {
      where.activo = activo === 'true';
    }

    if (grupo) {
      where.grupo = { clave: grupo };
    }

    if (seccion) {
      where.seccion = { clave: seccion };
    }

    if (temporada) {
      where.temporada = { clave: temporada };
    }

    return this.prisma.articulo.findMany({
      where,
      include: {
        grupo: true,
        seccion: true,
        color: true,
        tipoTalla: true,
        tallaValor: true,
        temporada: true,
      },
      orderBy: { nombreModelo: 'asc' },
    });
  }

  @Get('buscar')
  async buscarPorCodigo(@Query('q') q?: string) {
    if (!q?.trim()) throw new BadRequestException('Falta el parámetro de búsqueda q');
    const texto = q.trim();
    const articulo = await this.prisma.articulo.findFirst({
      where: {
        OR: [{ codigo: texto }, { codigoBarras: texto }],
        activo: true,
      },
      include: {
        grupo: true,
        seccion: true,
        color: true,
        tipoTalla: true,
        tallaValor: true,
        temporada: true,
      },
    });
    if (!articulo) throw new NotFoundException('Artículo no encontrado por ese código o referencia');
    return articulo;
  }

  @Get('buscar-serie')
  async buscarSeriePorCodigo(@Query('q') q?: string) {
    if (!q?.trim()) throw new BadRequestException('Falta el parámetro de búsqueda q');
    const texto = q.trim();
    const base = await this.prisma.articulo.findFirst({
      where: {
        activo: true,
        OR: [
          { codigo: { equals: texto, mode: 'insensitive' } },
          { codigoBarras: { equals: texto, mode: 'insensitive' } },
          { codigoMadre: { equals: texto.toUpperCase(), mode: 'insensitive' } },
        ],
      },
      include: { grupo: true, seccion: true, color: true, tipoTalla: true, tallaValor: true, temporada: true },
    });
    if (!base) throw new NotFoundException('Artículo no encontrado por código, código de barras o código madre');

    // Si el artículo tiene código madre, todas sus tallas comparten esa
    // familia aunque difieran en otros campos. Así una compra no crea duplicados.
    const variantesWhere = base.codigoMadre
      ? { activo: true, codigoMadre: base.codigoMadre }
      : {
          activo: true,
          tipoTallaId: base.tipoTallaId,
          nombreModelo: base.nombreModelo,
          grupoId: base.grupoId,
          seccionId: base.seccionId,
          colorId: base.colorId,
          temporadaId: base.temporadaId,
          proveedor: base.proveedor,
          marca: base.marca,
          colorFabricante: base.colorFabricante,
          referencia: base.referencia,
        };

    const variantes = await this.prisma.articulo.findMany({
      where: variantesWhere,
      include: { grupo: true, seccion: true, color: true, tipoTalla: true, tallaValor: true, temporada: true },
    });

    const serieOrdenada = await this.prisma.seriesTallaValor.findMany({
      where: { tipoTallaId: base.tipoTallaId, activa: true },
      orderBy: { orden: 'asc' },
    });
    const valoresActivos = serieOrdenada.length
      ? serieOrdenada.map((item) => item.etiqueta)
      : (await this.prisma.tallaValor.findMany({ where: { tipoTallaId: base.tipoTallaId, activo: true }, orderBy: { valor: 'asc' } })).map((item) => item.valor);

    return { base, tallas: valoresActivos, variantes };
  }

  @Get('filtrar')
  async filtrar(
    @Query('q') q?: string,
    @Query('modo') modo?: string,
    @Query('grupo') grupo?: string,
    @Query('seccion') seccion?: string,
    @Query('temporada') temporada?: string,
    @Query('color') color?: string,
    @Query('marca') marca?: string,
  ) {
    const where: Prisma.ArticuloWhereInput = { activo: true };

    // @@texto@@ (o @@texto) busca "contiene"; sin @@ se busca por comienzo.
    if (q?.trim()) {
      const texto = q.trim();
      if (texto.startsWith('@@')) {
        const busqueda = texto.slice(2).replace(/@@$/, '');
        where.OR = [
          { codigo: { contains: busqueda, mode: 'insensitive' } }, { codigoBarras: { contains: busqueda, mode: 'insensitive' } },
          { codigoMadre: { contains: busqueda, mode: 'insensitive' } },
          { nombreModelo: { contains: busqueda, mode: 'insensitive' } }, { descripcion: { contains: busqueda, mode: 'insensitive' } },
          { referencia: { contains: busqueda, mode: 'insensitive' } }, { marca: { contains: busqueda, mode: 'insensitive' } },
          { proveedor: { contains: busqueda, mode: 'insensitive' } }, { notas: { contains: busqueda, mode: 'insensitive' } },
          { color: { nombre: { contains: busqueda, mode: 'insensitive' } } }, { seccion: { nombre: { contains: busqueda, mode: 'insensitive' } } },
          { temporada: { nombre: { contains: busqueda, mode: 'insensitive' } } },
        ];
      } else {
        // Búsqueda estándar por comienzo.
        where.OR = [
          { codigo: { startsWith: texto, mode: 'insensitive' } }, { codigoBarras: { startsWith: texto, mode: 'insensitive' } },
          { codigoMadre: { startsWith: texto, mode: 'insensitive' } },
          { nombreModelo: { startsWith: texto, mode: 'insensitive' } }, { referencia: { startsWith: texto, mode: 'insensitive' } },
          { marca: { startsWith: texto, mode: 'insensitive' } }, { proveedor: { startsWith: texto, mode: 'insensitive' } },
        ];
      }
    }

    if (grupo) where.grupo = { clave: grupo };
    if (seccion) where.seccion = { clave: seccion };
    if (temporada) where.temporada = { clave: temporada };
    if (color) where.color = { clave: color };
    if (marca) where.marca = { contains: marca, mode: 'insensitive' };

    return this.prisma.articulo.findMany({
      where,
      include: {
        grupo: true,
        seccion: true,
        color: true,
        tipoTalla: true,
        tallaValor: true,
        temporada: true,
      },
      orderBy: { nombreModelo: 'asc' },
    });
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.prisma.articulo.findUnique({
      where: { id },
      include: {
        grupo: true,
        seccion: true,
        color: true,
        tipoTalla: true,
        tallaValor: true,
        temporada: true,
      },
    });
  }

  @Post()
  @RequireRoles('administrador', 'encargado')
  async create(@Body() data: Prisma.ArticuloCreateInput) {
    const stockInicial = Number(data.stockActual ?? 0);
    if (!Number.isInteger(stockInicial) || stockInicial < 0) throw new BadRequestException('El stock inicial debe ser un entero igual o mayor que cero');
    return this.prisma.$transaction(async (tx) => {
      const codigoMadre = normalizarCodigoMadre(data.codigoMadre);
      data.codigoMadre = codigoMadre;
      if (codigoMadre) {
        const duplicado = await tx.articulo.findFirst({ where: { codigoMadre }, select: { codigo: true } });
        if (duplicado) {
          throw new ConflictException(`El código madre ${codigoMadre} ya está asignado al artículo ${duplicado.codigo}`);
        }
      }

      // Auto-generar código de barras: 6 dígitos empezando por 6 (600001, 600002, ...)
      if (!data.codigoBarras) {
        const ultimo = await tx.articulo.findFirst({
          where: { codigoBarras: { startsWith: '6' } },
          orderBy: { codigoBarras: 'desc' },
          select: { codigoBarras: true },
        });
        let siguiente = 600001;
        if (ultimo?.codigoBarras) {
          const num = parseInt(ultimo.codigoBarras, 10);
          if (!isNaN(num) && num >= 600001) siguiente = num + 1;
        }
        data.codigoBarras = String(siguiente);
      }

      // Default IVA 26.2 si no se especifica
      if (data.ivaPct === undefined) {
        data.ivaPct = new Prisma.Decimal(26.2);
      }

      const articulo = await tx.articulo.create({
        data,
        include: { grupo: true, seccion: true, color: true, tipoTalla: true, tallaValor: true, temporada: true },
      });
      if (stockInicial > 0) {
        await tx.movimientoStock.create({
          data: { articuloId: articulo.id, tipo: 'ENTRADA', cantidad: stockInicial, motivo: 'Stock inicial de artículo', referencia: articulo.codigo },
        });
      }
      return articulo;
    });
  }

  @Put(':id')
  @RequireRoles('administrador', 'encargado')
  async update(@Param('id') id: string, @Body() data: Prisma.ArticuloUpdateInput) {
    if (data.stockActual !== undefined) throw new BadRequestException('El stock solo se modifica mediante movimientos');
    return this.prisma.$transaction(async (tx) => {
      if (data.codigoMadre !== undefined) {
        const codigoMadre = normalizarCodigoMadre(data.codigoMadre);
        data.codigoMadre = codigoMadre;
        if (codigoMadre) {
          const duplicado = await tx.articulo.findFirst({
            where: { codigoMadre, id: { not: id } },
            select: { codigo: true },
          });
          if (duplicado) {
            throw new ConflictException(`El código madre ${codigoMadre} ya está asignado al artículo ${duplicado.codigo}`);
          }
        }
      }
      return tx.articulo.update({
        where: { id },
        data,
        include: {
          grupo: true,
          seccion: true,
          color: true,
          tipoTalla: true,
          tallaValor: true,
          temporada: true,
        },
      });
    });
  }

  @Delete(':id')
  @RequireRoles('administrador')
  async remove(@Param('id') id: string) {
    return this.prisma.articulo.delete({
      where: { id },
    });
  }
}
