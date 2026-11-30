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
  Res,
  UseGuards,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { ArticulosDocumentosService } from './articulos-documentos.service';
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
  constructor(private readonly prisma: PrismaService, private readonly documentos: ArticulosDocumentosService) {}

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
        tallas: { include: { tallaValor: true } },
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
        tallas: { include: { tallaValor: true } },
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
      include: { grupo: true, seccion: true, color: true, tipoTalla: true, tallaValor: true, tallas: { include: { tallaValor: true } }, temporada: true },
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
      include: { grupo: true, seccion: true, color: true, tipoTalla: true, tallaValor: true, tallas: { include: { tallaValor: true } }, temporada: true },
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
        const busqueda = texto.slice(2).replace(/@@$/, '').trim();
        const contiene = (valor: string) => ({ contains: valor, mode: 'insensitive' as const });
        const or: Prisma.ArticuloWhereInput[] = [
          { id: contiene(busqueda) },
          { codigo: contiene(busqueda) }, { codigoBarras: contiene(busqueda) },
          { codigoMadre: contiene(busqueda) }, { nombreModelo: contiene(busqueda) },
          { descripcion: contiene(busqueda) }, { referencia: contiene(busqueda) },
          { marca: contiene(busqueda) }, { proveedor: contiene(busqueda) },
          { notas: contiene(busqueda) }, { fotoUrl: contiene(busqueda) },
          { colorFabricante: contiene(busqueda) },
          { color: { nombre: contiene(busqueda) } }, { color: { clave: contiene(busqueda) } },
          { seccion: { nombre: contiene(busqueda) } }, { seccion: { clave: contiene(busqueda) } },
          { grupo: { nombre: contiene(busqueda) } }, { grupo: { clave: contiene(busqueda) } },
          { tipoTalla: { nombre: contiene(busqueda) } }, { tipoTalla: { clave: contiene(busqueda) } },
          { tallaValor: { valor: contiene(busqueda) } },
          { tallas: { some: { codigo: contiene(busqueda) } } },
          { tallas: { some: { codigoMadre: contiene(busqueda) } } },
          { tallas: { some: { codigoBarras: contiene(busqueda) } } },
          { tallas: { some: { tallaValor: { valor: contiene(busqueda) } } } },
          { temporada: { nombre: contiene(busqueda) } }, { temporada: { clave: contiene(busqueda) } },
        ];
        const numero = Number(busqueda);
        if (busqueda !== '' && Number.isFinite(numero)) {
          or.push(
            { stockActual: numero },
            { precioCoste: numero },
            { precioVenta: numero },
            { precioRebaja: numero },
            { ivaPct: numero },
          );
        }
        where.OR = or;
      } else {
        // Búsqueda estándar por comienzo.
        where.OR = [
          { codigo: { startsWith: texto, mode: 'insensitive' } }, { codigoBarras: { startsWith: texto, mode: 'insensitive' } },
          { codigoMadre: { startsWith: texto, mode: 'insensitive' } },
          { nombreModelo: { startsWith: texto, mode: 'insensitive' } }, { referencia: { startsWith: texto, mode: 'insensitive' } },
          { marca: { startsWith: texto, mode: 'insensitive' } }, { proveedor: { startsWith: texto, mode: 'insensitive' } },
          { tallas: { some: { codigo: { startsWith: texto, mode: 'insensitive' } } } },
          { tallas: { some: { codigoMadre: { startsWith: texto, mode: 'insensitive' } } } },
          { tallas: { some: { codigoBarras: { startsWith: texto, mode: 'insensitive' } } } },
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
        tallas: { include: { tallaValor: true } },
        temporada: true,
      },
      orderBy: { nombreModelo: 'asc' },
    });
  }

  /** Imprime solo el stock de una referencia concreta. */
  @Get(':id/stock.pdf')
  async stockPdf(@Param('id') id: string, @Res() response: Response) {
    const pdf = await this.documentos.generarStockPdf(id);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', `attachment; filename="stock-${id}.pdf"`);
    response.send(pdf);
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
        tallas: { include: { tallaValor: true } },
        temporada: true,
      },
    });
  }

  @Post()
  @RequireRoles('administrador', 'encargado')
  async create(@Body() data: Prisma.ArticuloCreateInput) {
    const stockInicial = Number(data.stockActual ?? 0);
    if (!Number.isInteger(stockInicial) || stockInicial < 0) throw new BadRequestException('El stock inicial debe ser un entero igual o mayor que cero');
    data.stockActual = 0;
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
        include: { grupo: true, seccion: true, color: true, tipoTalla: true, tallaValor: true, tallas: { include: { tallaValor: true } }, temporada: true },
      });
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
        tallas: { include: { tallaValor: true } },
          temporada: true,
        },
      });
    });
  }

  @Get(':id/tallas')
  async listarTallas(@Param('id') id: string) {
    return this.prisma.articuloTalla.findMany({
      where: { articuloId: id, activo: true },
      include: { tallaValor: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  @Post(':id/tallas')
  @RequireRoles('administrador', 'encargado')
  async crearTalla(@Param('id') id: string, @Body() body: { tallaValorId: string; codigo: string; codigoMadre?: string | null; codigoBarras?: string | null; stockActual?: number }) {
    return this.prisma.$transaction(async (tx) => {
      const articulo = await tx.articulo.findUnique({ where: { id }, select: { tipoTallaId: true, codigo: true } });
      if (!articulo) throw new NotFoundException('Artículo no encontrado');
      const talla = await tx.tallaValor.findUnique({ where: { id: body.tallaValorId }, select: { id: true, tipoTallaId: true } });
      if (!talla || talla.tipoTallaId !== articulo.tipoTallaId) throw new BadRequestException('La talla no pertenece al tallaje del artículo');
      if (!body.codigo?.trim()) throw new BadRequestException('El código de la talla es obligatorio');
      const codigoTalla = body.codigo.trim();
      if (await tx.articuloTalla.findUnique({ where: { codigo: codigoTalla }, select: { id: true } })) {
        throw new ConflictException(`El código ${codigoTalla} ya está usado por otra talla`);
      }
      if (await tx.articuloTalla.findFirst({ where: { articuloId: id, tallaValorId: body.tallaValorId }, select: { id: true } })) {
        throw new ConflictException('Ese artículo ya tiene esa talla');
      }
      const stock = Number(body.stockActual ?? 0);
      if (!Number.isInteger(stock) || stock < 0) throw new BadRequestException('El stock inicial debe ser un entero igual o mayor que cero');

      const creada = await tx.articuloTalla.create({
        data: {
          articuloId: id,
          tallaValorId: body.tallaValorId,
          codigo: codigoTalla,
          codigoMadre: body.codigoMadre?.trim() || articulo.codigo,
          codigoBarras: body.codigoBarras?.trim() || null,
          stockActual: 0,
        },
        include: { tallaValor: true },
      });
      if (stock > 0) {
        await tx.movimientoStock.create({
          data: { articuloId: id, articuloTallaId: creada.id, tipo: 'ENTRADA', cantidad: stock, motivo: 'Stock inicial de talla', referencia: creada.codigo },
        });
        await tx.articuloTalla.update({ where: { id: creada.id }, data: { stockActual: stock } });
      }
      await this.sincronizarStockTotal(tx, id);
      return creada;
    });
  }

  @Put(':id/tallas/:tallaId')
  @RequireRoles('administrador', 'encargado')
  async actualizarTalla(@Param('id') id: string, @Param('tallaId') tallaId: string, @Body() body: { codigo?: string; codigoMadre?: string | null; codigoBarras?: string | null }) {
    const talla = await this.prisma.articuloTalla.findFirst({ where: { id: tallaId, articuloId: id } });
    if (!talla) throw new NotFoundException('Talla del artículo no encontrada');
    if (body.codigo !== undefined && body.codigo.trim() !== talla.codigo) {
      const duplicado = await this.prisma.articuloTalla.findUnique({ where: { codigo: body.codigo.trim() }, select: { id: true } });
      if (duplicado) throw new ConflictException(`El código ${body.codigo.trim()} ya está usado por otra talla`);
    }
    return this.prisma.articuloTalla.update({
      where: { id: tallaId },
      data: {
        ...(body.codigo !== undefined ? { codigo: body.codigo.trim() } : {}),
        ...(body.codigoMadre !== undefined ? { codigoMadre: body.codigoMadre?.trim() || null } : {}),
        ...(body.codigoBarras !== undefined ? { codigoBarras: body.codigoBarras?.trim() || null } : {}),
      },
      include: { tallaValor: true },
    });
  }

  @Delete(':id/tallas/:tallaId')
  @RequireRoles('administrador')
  async borrarTalla(@Param('id') id: string, @Param('tallaId') tallaId: string) {
    return this.prisma.$transaction(async (tx) => {
      const talla = await tx.articuloTalla.findFirst({ where: { id: tallaId, articuloId: id }, include: { _count: { select: { movimientos: true, lineasCompra: true, lineasVenta: true, reservas: true } } } });
      if (!talla) throw new NotFoundException('Talla del artículo no encontrada');
      if (!talla.activo) return { bajada: true };
      const conUso = talla.stockActual !== 0 || talla._count.movimientos > 0 || talla._count.lineasCompra > 0 || talla._count.lineasVenta > 0 || talla._count.reservas > 0;
      if (conUso) {
        await tx.articuloTalla.update({ where: { id: tallaId }, data: { activo: false } });
        return { bajada: true };
      }
      await tx.articuloTalla.delete({ where: { id: tallaId } });
      await this.sincronizarStockTotal(tx, id);
      return { borrada: true };
    });
  }

  private async sincronizarStockTotal(tx: any, articuloId: string) {
    const suma = await tx.articuloTalla.aggregate({ where: { articuloId }, _sum: { stockActual: true } });
    await tx.articulo.update({ where: { id: articuloId }, data: { stockActual: suma._sum.stockActual ?? 0 } });
  }

  @Delete(':id')
  @RequireRoles('administrador')
  async remove(@Param('id') id: string) {
    return this.prisma.$transaction(async (tx) => {
      const articulo = await tx.articulo.findUnique({
        where: { id },
        include: { _count: { select: { movimientosStock: true, lineasCompra: true, lineasVenta: true, reservas: true, publicacionesWeb: true, clasificaciones: true } } },
      });
      if (!articulo) throw new NotFoundException('Artículo no encontrado');
      if (!articulo.activo) return { bajada: true };
      const conUso = articulo.stockActual !== 0
        || articulo._count.movimientosStock > 0
        || articulo._count.lineasCompra > 0
        || articulo._count.lineasVenta > 0
        || articulo._count.reservas > 0
        || articulo._count.publicacionesWeb > 0
        || articulo._count.clasificaciones > 0;
      if (conUso) {
        await tx.articulo.update({ where: { id }, data: { activo: false } });
        return { bajada: true };
      }
      await tx.articulo.delete({ where: { id } });
      return { borrada: true };
    });
  }
}
