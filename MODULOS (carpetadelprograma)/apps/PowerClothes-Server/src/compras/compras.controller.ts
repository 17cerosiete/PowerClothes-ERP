import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Post, Put, Query, Res, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { calcularTotalCompra } from '@powerclothes/domain';
import { PrismaService } from '../prisma/prisma.service';
import { ComprasDocumentosService } from './compras-documentos.service';
import { EtiquetasService } from './etiquetas.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';
import { esPosterior } from '../catalogos/temporadas';
import { aplicarStock } from '../stock/stock.service';

type LineaCompraBody = {
  articuloId: string;
  articuloTallaId?: string | null;
  cantidad: number;
  precioCoste: number;
  descuentoPct?: number;
  temporadaId?: string | null;
};

type RecibirLineaBody = {
  lineaId: string;
  cantidad: number;
};

@Controller('compras')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado')
export class ComprasController {
  constructor(private readonly prisma: PrismaService, private readonly documentos: ComprasDocumentosService, private readonly etiquetas: EtiquetasService) {}

  @Get()
  async findAll() {
    return this.prisma.compra.findMany({
      where: { activo: true },
      include: { proveedor: true, lineas: { include: { articulo: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Get('filtrar')
  async filtrar(@Query('q') q?: string, @Query('estado') estado?: string) {
    const where: Prisma.CompraWhereInput = { activo: true };

    if (q?.trim()) {
      const texto = q.trim();
      const contiene = (valor: string) => ({ contains: valor, mode: 'insensitive' as const });
      const libre = texto.startsWith('@@') ? texto.slice(2).replace(/@@$/, '').trim() : null;
      if (libre) {
        const or: Prisma.CompraWhereInput[] = [
          { referencia: contiene(libre) },
          { id: contiene(libre) },
          { estado: contiene(libre) },
          { proveedor: { nombre: contiene(libre) } },
          { proveedor: { cif: contiene(libre) } },
          { proveedor: { email: contiene(libre) } },
          { temporada: { nombre: contiene(libre) } },
          { temporada: { clave: contiene(libre) } },
          { lineas: { some: { articulo: { codigo: contiene(libre) } } } },
          { lineas: { some: { articulo: { nombreModelo: contiene(libre) } } } },
          { lineas: { some: { articulo: { referencia: contiene(libre) } } } },
          { lineas: { some: { articulo: { codigoMadre: contiene(libre) } } } },
          { lineas: { some: { articulo: { marca: contiene(libre) } } } },
        ];
        const numero = Number(libre);
        if (libre !== '' && Number.isFinite(numero)) {
          or.push({ total: numero }, { ivaPct: numero }, { descuentoPct: numero });
        }
        where.OR = or;
      } else {
        where.OR = [
          { referencia: contiene(texto) },
          { proveedor: { nombre: contiene(texto) } },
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

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.prisma.compra.findUnique({
      where: { id },
      include: {
        proveedor: true,
        lineas: { include: { articulo: { include: { tallaValor: true, tipoTalla: true, color: true } }, articuloTalla: { include: { tallaValor: true } } } },
      },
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
          lineas: { create: body.lineas.map((linea) => ({ articuloId: linea.articuloId, articuloTallaId: linea.articuloTallaId ?? null, temporadaId: linea.temporadaId ?? body.temporadaId ?? null, cantidad: Number(linea.cantidad), precioCoste: new Prisma.Decimal(linea.precioCoste), descuentoPct: Number(linea.descuentoPct ?? 0) })) },
        },
        include: { proveedor: true, lineas: true },
      });

    });
  }

  /** Editar una compra todavía pendiente; no permite cambiar una compra que ya sumó stock. */
  @Put(':id')
  async actualizar(@Param('id') id: string, @Body() body: { proveedorId: string; referencia?: string; ivaPct?: number; descuentoPct?: number; temporadaId?: string | null; lineas: LineaCompraBody[] }) {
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
      const compra = await tx.compra.findUnique({ where: { id }, include: { lineas: true } });
      if (!compra || !compra.activo) throw new NotFoundException('Compra no encontrada');
      const totalRecibido = compra.lineas.reduce((total, linea) => total + linea.recibido, 0);
      if (compra.estado !== 'pendiente' || totalRecibido > 0) throw new BadRequestException('Solo se puede editar una compra sin recepciones');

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

      await tx.lineaCompra.deleteMany({ where: { compraId: id } });
      await tx.lineaCompra.createMany({
        data: body.lineas.map((linea) => ({
          compraId: id,
          articuloId: linea.articuloId,
          articuloTallaId: linea.articuloTallaId ?? null,
          temporadaId: linea.temporadaId ?? body.temporadaId ?? null,
          cantidad: Number(linea.cantidad),
          precioCoste: new Prisma.Decimal(linea.precioCoste),
          descuentoPct: Number(linea.descuentoPct ?? 0),
        })),
      });
      return tx.compra.update({
        where: { id },
        data: {
          proveedorId: body.proveedorId,
          temporadaId: body.temporadaId ?? null,
          referencia: body.referencia || compra.referencia,
          total: new Prisma.Decimal(total),
          ivaPct: Number(body.ivaPct ?? compra.ivaPct),
          descuentoPct: Number(body.descuentoPct ?? compra.descuentoPct),
        },
        include: { proveedor: true, lineas: { include: { articulo: true } } },
      });
    });
  }

  /**
   * Borrar: una compra pendiente se elimina del todo. Si ya validó y sumó stock
   * se da de baja para no romper la trazabilidad de los movimientos.
   */
  @Delete(':id')
  async eliminar(@Param('id') id: string) {
    const compra = await this.prisma.compra.findUnique({ where: { id }, include: { lineas: true } });
    if (!compra || !compra.activo) throw new NotFoundException('Compra no encontrada');
    const totalRecibido = compra.lineas.reduce((total, linea) => total + linea.recibido, 0);
    if (compra.estado === 'pendiente' && totalRecibido === 0) {
      await this.prisma.compra.delete({ where: { id } });
      return { borrada: true, mensaje: 'Compra borrada' };
    }
    await this.prisma.compra.update({ where: { id }, data: { activo: false } });
    return { borrada: false, mensaje: 'Compra dada de baja; el stock ya recibido se conserva' };
  }

  /** Compatibilidad: validar recibe ahora todas las unidades todavía pendientes. */
  @Put(':id/validar')
  async validar(@Param('id') id: string) {
    return this.recibirUnidades(id);
  }

  /**
   * Recibir suma al stock SOLO las unidades indicadas. Se puede llamar varias
   * veces hasta completar la compra; lo no recibido sigue pendiente.
   */
  @Post(':id/recibir')
  async recibir(@Param('id') id: string, @Body() body: { lineas?: RecibirLineaBody[] }) {
    return this.recibirUnidades(id, body.lineas);
  }

  private async recibirUnidades(id: string, lineas?: RecibirLineaBody[]) {
    return this.prisma.$transaction(async (tx) => {
      const compra = await tx.compra.findUnique({ where: { id }, include: { lineas: true } });
      if (!compra || !compra.activo) throw new NotFoundException('Compra no encontrada');
      if (compra.estado === 'anulada' || compra.estado === 'abonada') throw new BadRequestException('La compra está cerrada');

      const unidadesPorLinea = new Map<string, number>();
      if (lineas) {
        if (!Array.isArray(lineas) || lineas.length === 0) throw new BadRequestException('Indica al menos una línea a recibir');
        for (const linea of lineas) {
          if (!linea.lineaId || !Number.isInteger(Number(linea.cantidad)) || Number(linea.cantidad) <= 0) {
            throw new BadRequestException('Cada recepción debe indicar una línea y una cantidad entera positiva');
          }
          unidadesPorLinea.set(linea.lineaId, (unidadesPorLinea.get(linea.lineaId) ?? 0) + Number(linea.cantidad));
        }
      } else {
        compra.lineas.forEach((linea) => {
          const pendiente = linea.cantidad - linea.recibido;
          if (pendiente > 0) unidadesPorLinea.set(linea.id, pendiente);
        });
      }
      if (unidadesPorLinea.size === 0) throw new BadRequestException('No hay unidades pendientes de recibir');

      for (const [lineaId, cantidad] of unidadesPorLinea.entries()) {
        const linea = compra.lineas.find((item) => item.id === lineaId);
        if (!linea) throw new BadRequestException(`La línea ${lineaId} no pertenece a la compra`);
        const pendiente = linea.cantidad - linea.recibido;
        if (pendiente <= 0) throw new BadRequestException(`La línea ${lineaId} ya está recibida`);
        if (cantidad > pendiente) throw new BadRequestException(`No se pueden recibir ${cantidad} unidades; quedan ${pendiente} pendientes`);

        const temporadaId = linea.temporadaId ?? compra.temporadaId;
        const temporada = temporadaId ? await tx.temporada.findUnique({ where: { id: temporadaId } }) : null;
        const articulo = await tx.articulo.findUnique({
          where: { id: linea.articuloId },
          include: { temporada: true },
        });
        if (!articulo) throw new NotFoundException('Artículo no encontrado');

        // Repetir el modelo suma stock al MISMO artículo; solo se actualiza su
        // temporada cuando llega una más reciente que la que tenía.
        const actualizarTemporada = temporada && (!articulo.temporada || esPosterior(temporada, articulo.temporada));
        await aplicarStock(tx, {
          articuloId: linea.articuloId,
          articuloTallaId: linea.articuloTallaId ?? null,
          cantidad,
          tipo: 'ENTRADA',
        });
        if (actualizarTemporada) {
          await tx.articulo.update({ where: { id: linea.articuloId }, data: { temporadaId: temporada.id } });
        }

        // Cada unidad recibida queda trazada con la compra y la temporada de entrada.
        await tx.movimientoStock.create({
          data: {
            articuloId: linea.articuloId,
            articuloTallaId: linea.articuloTallaId ?? null,
            compraId: compra.id,
            temporadaId: temporada?.id ?? null,
            tipo: 'ENTRADA',
            cantidad,
            motivo: temporada ? `Recepción de compra · ${temporada.nombre}` : 'Recepción de compra',
            referencia: compra.referencia,
            precioCoste: linea.precioCoste,
          },
        });
        await tx.lineaCompra.update({ where: { id: linea.id }, data: { recibido: { increment: cantidad } } });
      }

      const lineasActualizadas = await tx.lineaCompra.findMany({ where: { compraId: id } });
      const estado = lineasActualizadas.every((linea) => linea.recibido >= linea.cantidad) ? 'recibida' : 'parcial';
      return tx.compra.update({
        where: { id },
        data: { estado },
        include: { proveedor: true, lineas: { include: { articulo: true } } },
      });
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
        lineas: { include: { articulo: { include: { tallaValor: true, tipoTalla: true, color: true } }, articuloTalla: { include: { tallaValor: true } } } },
      },
    });
    if (!compra) throw new NotFoundException('Compra no encontrada');

    const plantilla = await this.prisma.plantillaEtiqueta.findFirst({
      where: plantillaId ? { id: plantillaId, activa: true } : { esPredeterminada: true, activa: true },
    });
    if (!plantilla) throw new NotFoundException('No hay una plantilla de etiquetas activa');

    const lineasParaEtiquetas = compra.lineas.map((linea) => ({
      codigo: linea.articuloTalla?.codigo || linea.articulo.codigo,
      nombreModelo: linea.articulo.nombreModelo,
      talla: linea.articuloTalla?.tallaValor?.valor || linea.articulo.tallaValor?.valor || '',
      precioVenta: linea.articulo.precioVenta?.toString() || '',
      codigoBarras: linea.articuloTalla?.codigoBarras || linea.articulo.codigoBarras || '',
      cantidad: Math.max(0, Math.min(cantidadesPorLinea[linea.id] ?? linea.recibido, linea.recibido)) * (linea.articulo.tipoTalla?.clave === 'CAL' ? plantilla.etiquetasPorRegistro : 1),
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

      if (['validada', 'recibida', 'parcial'].includes(compra.estado)) {
        for (const linea of compra.lineas) {
          if (linea.recibido <= 0) continue;
          await aplicarStock(tx, {
            articuloId: linea.articuloId,
            articuloTallaId: linea.articuloTallaId ?? null,
            cantidad: linea.recibido,
            tipo: 'SALIDA',
          });
          await tx.movimientoStock.create({
            data: { articuloId: linea.articuloId, articuloTallaId: linea.articuloTallaId ?? null, tipo: 'SALIDA', cantidad: linea.recibido, motivo: estadoFinal === 'abonada' ? 'Abono a proveedor' : 'Anulación de compra', referencia: compra.referencia, precioCoste: linea.precioCoste },
          });
        }
      }
      return tx.compra.update({ where: { id }, data: { estado: estadoFinal } });
    });
  }
}
