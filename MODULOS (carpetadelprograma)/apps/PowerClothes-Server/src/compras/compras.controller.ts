import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Put, Query, Res, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { calcularTotalCompra } from '@powerclothes/domain';
import { PrismaService } from '../prisma/prisma.service';
import { ComprasDocumentosService } from './compras-documentos.service';
import { EtiquetasService } from './etiquetas.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';
import { esPosterior } from '../catalogos/temporadas';

type LineaCompraBody = {
  articuloId: string;
  cantidad: number;
  precioCoste: number;
  descuentoPct?: number;
  temporadaId?: string | null;
};

@Controller('compras')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado')
export class ComprasController {
  constructor(private readonly prisma: PrismaService, private readonly documentos: ComprasDocumentosService, private readonly etiquetas: EtiquetasService) {}

  @Get()
  async findAll() {
    return this.prisma.compra.findMany({
      include: { proveedor: true, lineas: { include: { articulo: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.prisma.compra.findUnique({
      where: { id },
      include: {
        proveedor: true,
        lineas: { include: { articulo: { include: { tallaValor: true, tipoTalla: true, color: true } } } },
      },
    });
  }

  @Get('filtrar')
  async filtrar(@Query('q') q?: string, @Query('estado') estado?: string) {
    const where: Prisma.CompraWhereInput = {};

    if (q?.trim()) {
      const texto = q.trim();
      if (texto.startsWith('@@')) {
        const busqueda = texto.slice(2);
        where.OR = [
          { referencia: { equals: busqueda } },
          { id: { equals: busqueda } },
        ];
      } else {
        where.OR = [
          { referencia: { contains: texto, mode: 'insensitive' } },
          { proveedor: { nombre: { contains: texto, mode: 'insensitive' } } },
        ];
      }
    }

    if (estado) where.estado = estado;

    return this.prisma.compra.findMany({
      where,
      include: { proveedor: true, lineas: { include: { articulo: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Get(':id/albaran.pdf')
  async albaranPdf(@Param('id') id: string, @Res() response: Response) {
    const pdf = await this.documentos.generarPdf(id, 'ALBARAN');
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', `attachment; filename="albaran-${id}.pdf"`);
    response.send(pdf);
  }

  @Get(':id/factura.pdf')
  async facturaPdf(@Param('id') id: string, @Res() response: Response) {
    const pdf = await this.documentos.generarPdf(id, 'FACTURA');
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', `attachment; filename="factura-${id}.pdf"`);
    response.send(pdf);
  }

  @Post()
  async create(@Body() body: { proveedorId: string; referencia?: string; ivaPct?: number; descuentoPct?: number; temporadaId?: string | null; lineas: LineaCompraBody[] }) {
    if (!Array.isArray(body.lineas) || body.lineas.length === 0) {
      throw new BadRequestException('Una compra debe incluir al menos una línea');
    }
    for (const linea of body.lineas) {
      if (!linea.articuloId || !Number.isInteger(Number(linea.cantidad)) || Number(linea.cantidad) <= 0) {
        throw new BadRequestException('Cada línea debe indicar un artículo y una cantidad entera positiva');
      }
      if (!Number.isFinite(Number(linea.precioCoste)) || Number(linea.precioCoste) < 0) {
        throw new BadRequestException('El precio de coste debe ser válido');
      }
    }

    const total = calcularTotalCompra(
      body.lineas.map((linea) => ({ cantidad: Number(linea.cantidad), precioCoste: Number(linea.precioCoste), descuentoPct: Number(linea.descuentoPct ?? 0) })),
      Number(body.ivaPct ?? 21),
      Number(body.descuentoPct ?? 0),
    );

    return this.prisma.$transaction(async (tx) => {
      const proveedor = await tx.proveedor.findUnique({ where: { id: body.proveedorId } });
      if (!proveedor) throw new NotFoundException('Proveedor no encontrado');

      const articuloIds = [...new Set(body.lineas.map((linea) => linea.articuloId))];
      const articulos = await tx.articulo.findMany({ where: { id: { in: articuloIds } }, select: { id: true } });
      if (articulos.length !== articuloIds.length) throw new NotFoundException('Uno o varios artículos no existen');

      const temporadaIds = [...new Set([body.temporadaId, ...body.lineas.map((linea) => linea.temporadaId)].filter((id): id is string => Boolean(id)))];
      if (temporadaIds.length) {
        const encontradas = await tx.temporada.count({ where: { id: { in: temporadaIds } } });
        if (encontradas !== temporadaIds.length) throw new NotFoundException('Una o varias temporadas no existen');
      }

      return tx.compra.create({
        data: {
          proveedorId: body.proveedorId,
          temporadaId: body.temporadaId ?? null,
          referencia: body.referencia ?? `CMP-${Date.now()}`,
          total: new Prisma.Decimal(total),
          ivaPct: Number(body.ivaPct ?? 21),
          descuentoPct: Number(body.descuentoPct ?? 0),
          estado: 'pendiente',
          lineas: { create: body.lineas.map((linea) => ({ articuloId: linea.articuloId, temporadaId: linea.temporadaId ?? body.temporadaId ?? null, cantidad: Number(linea.cantidad), precioCoste: new Prisma.Decimal(linea.precioCoste), descuentoPct: Number(linea.descuentoPct ?? 0) })) },
        },
        include: { proveedor: true, lineas: true },
      });

    });
  }

  @Put(':id/validar')
  async validar(@Param('id') id: string) {
    return this.prisma.$transaction(async (tx) => {
      const compra = await tx.compra.findUnique({ where: { id }, include: { lineas: true } });
      if (!compra) throw new NotFoundException('Compra no encontrada');
      if (compra.estado !== 'pendiente') throw new BadRequestException('Solo se puede validar una compra pendiente');

      for (const linea of compra.lineas) {
        const temporadaId = linea.temporadaId ?? compra.temporadaId;
        const temporada = temporadaId
          ? await tx.temporada.findUnique({ where: { id: temporadaId } })
          : null;
        const articulo = await tx.articulo.findUnique({
          where: { id: linea.articuloId },
          include: { temporada: true },
        });
        if (!articulo) throw new NotFoundException('Artículo no encontrado');

        // Repetir el modelo suma stock al MISMO artículo; solo se actualiza su
        // temporada cuando llega una más reciente que la que tenía.
        const actualizarTemporada = temporada && (!articulo.temporada || esPosterior(temporada, articulo.temporada));
        await tx.articulo.update({
          where: { id: linea.articuloId },
          data: {
            stockActual: { increment: linea.cantidad },
            ...(actualizarTemporada ? { temporadaId: temporada.id } : {}),
          },
        });

        // Cada unidad queda trazada con la compra y la temporada de entrada.
        await tx.movimientoStock.create({
          data: {
            articuloId: linea.articuloId,
            compraId: compra.id,
            temporadaId: temporada?.id ?? null,
            tipo: 'ENTRADA',
            cantidad: linea.cantidad,
            motivo: temporada ? `Recepción de compra · ${temporada.nombre}` : 'Recepción de compra',
            referencia: compra.referencia,
            precioCoste: linea.precioCoste,
          },
        });
      }
      return tx.compra.update({ where: { id }, data: { estado: 'validada' } });
    });
  }

  @Put(':id/anular')
  async anular(@Param('id') id: string) {
    return this.cerrar(id, 'anulada');
  }

  @Put(':id/abonar')
  async abonar(@Param('id') id: string) {
    return this.cerrar(id, 'abonada');
  }

  @Get(':id/etiquetas.pdf')
  async etiquetasPdf(@Param('id') id: string, @Query('plantillaId') plantillaId: string | undefined, @Res() response: Response) {
    const pdf = await this.generarPdfEtiquetas(id, plantillaId);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', `attachment; filename="etiquetas-${id}.pdf"`);
    response.send(pdf);
  }

  @Post(':id/etiquetas.pdf')
  async imprimirEtiquetas(@Param('id') id: string, @Body() body: { plantillaId?: string; cantidadesPorLinea?: Record<string, number> }, @Res() response: Response) {
    const cantidades = body.cantidadesPorLinea ?? {};
    for (const [lineaId, cantidad] of Object.entries(cantidades)) {
      if (!Number.isInteger(cantidad) || cantidad < 0 || cantidad > 10000) {
        throw new BadRequestException(`Cantidad de etiquetas inválida para la línea ${lineaId}`);
      }
    }
    const pdf = await this.generarPdfEtiquetas(id, body.plantillaId, cantidades);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', `attachment; filename="etiquetas-${id}.pdf"`);
    response.send(pdf);
  }

  private async generarPdfEtiquetas(id: string, plantillaId?: string, cantidadesPorLinea: Record<string, number> = {}) {
    const compra = await this.prisma.compra.findUnique({
      where: { id },
      include: {
        proveedor: true,
        lineas: { include: { articulo: { include: { tallaValor: true, tipoTalla: true, color: true } } } },
      },
    });
    if (!compra) throw new NotFoundException('Compra no encontrada');

    const plantilla = await this.prisma.plantillaEtiqueta.findFirst({
      where: plantillaId ? { id: plantillaId, activa: true } : { esPredeterminada: true, activa: true },
    });
    if (!plantilla) throw new NotFoundException('No hay una plantilla de etiquetas activa');

    const lineasParaEtiquetas = compra.lineas.map((linea) => ({
      codigo: linea.articulo.codigo,
      nombreModelo: linea.articulo.nombreModelo,
      talla: linea.articulo.tallaValor?.valor || '',
      precioVenta: linea.articulo.precioVenta?.toString() || '',
      codigoBarras: linea.articulo.codigoBarras || '',
      cantidad: (cantidadesPorLinea[linea.id] ?? linea.cantidad) * (linea.articulo.tipoTalla?.clave === 'CAL' ? plantilla.etiquetasPorRegistro : 1),
      color: linea.articulo.color?.nombre || '',
    }));

    return this.etiquetas.generarEtiquetas({
      referencia: compra.referencia,
      proveedor: compra.proveedor?.nombre || '',
      lineas: lineasParaEtiquetas,
      plantilla: {
        anchoMM: Number(plantilla.anchoMM ?? 48.5),
        altoMM: Number(plantilla.altoMM ?? 25.4),
        margenXMM: Number(plantilla.margenXMM ?? 0),
        margenYMM: Number(plantilla.margenYMM ?? 0),
        separacionXMM: Number(plantilla.separacionXMM ?? 0),
        separacionYMM: Number(plantilla.separacionYMM ?? 0),
        columnas: plantilla.columnas,
        filas: plantilla.filas,
        empezarDesde: plantilla.empezarDesde,
        fuentePrincipal: plantilla.fuentePrincipal,
      },
    });
  }

  private async cerrar(id: string, estadoFinal: 'anulada' | 'abonada') {
    return this.prisma.$transaction(async (tx) => {
      const compra = await tx.compra.findUnique({ where: { id }, include: { lineas: true } });
      if (!compra) throw new NotFoundException('Compra no encontrada');
      if (compra.estado === 'anulada' || compra.estado === 'abonada') {
        throw new BadRequestException('La compra ya está cerrada');
      }

      if (compra.estado === 'validada') {
        for (const linea of compra.lineas) {
          const actualizado = await tx.articulo.updateMany({
            where: { id: linea.articuloId, stockActual: { gte: linea.cantidad } },
            data: { stockActual: { decrement: linea.cantidad } },
          });
          if (actualizado.count !== 1) {
            throw new BadRequestException('No hay stock suficiente para revertir esta compra');
          }
          await tx.movimientoStock.create({
            data: { articuloId: linea.articuloId, tipo: 'SALIDA', cantidad: linea.cantidad, motivo: estadoFinal === 'abonada' ? 'Abono a proveedor' : 'Anulación de compra', referencia: compra.referencia, precioCoste: linea.precioCoste },
          });
        }
      }
      return tx.compra.update({ where: { id }, data: { estado: estadoFinal } });
    });
  }
}
