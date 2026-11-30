import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { calcularTotalVenta } from '@powerclothes/domain';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { UsuarioAutenticado } from '../auth/current-user.decorator';
import { aplicarStock } from '../stock/stock.service';

type LineaVentaBody = {
  articuloId: string;
  articuloTallaId?: string | null;
  cantidad: number;
  precioVenta: number;
  descuentoPct?: number;
};

type CreateVentaBody = {
  cajaId?: string;
  tiendaId?: string;
  dependienteId?: string;
  clienteId?: string;
  ivaPct?: number;
  descuentoPct?: number;
  serieTicket?: string;
  esRegalo?: boolean;
  lineas: LineaVentaBody[];
};

type ReabrirVentaBody = {
  motivo?: string;
  nuevaLineas?: LineaVentaBody[];
};

type AnularVentaBody = {
  motivo?: string;
};

type MetodoPago = 'efectivo' | 'tarjeta' | 'vale';

type DatosCobro = {
  metodoPago?: MetodoPago;
  entregado?: number;
  codigoVale?: string;
};

@Controller('ventas')
@UseGuards(SessionGuard)
export class VentasController {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================
  // GENERAR IDENTIFICADOR DE VENTA
  // Formato: {caja}-{año}-{nº de 6 dígitos}
  // ============================================
  @Get('identificador-siguiente')
  async siguienteIdentificador(@Query('cajaId') cajaId: string) {
    if (!cajaId) throw new BadRequestException('cajaId es requerido');
    const caja = await this.prisma.caja.findUnique({ where: { id: cajaId } });
    if (!caja) throw new NotFoundException('Caja no encontrada');

    const año = new Date().getFullYear();
    const ultima = await this.prisma.venta.findFirst({
      where: { cajaId },
      orderBy: { createdAt: 'desc' },
      select: { identificadorVenta: true },
    });

    let siguiente = 1;
    if (ultima?.identificadorVenta) {
      const partes = ultima.identificadorVenta.split('-');
      if (partes.length >= 4) {
        const num = parseInt(partes[partes.length - 1], 10);
        if (!isNaN(num)) siguiente = num + 1;
      }
    }

    const identificador = `${caja.codigo}-${año}-${String(siguiente).padStart(6, '0')}`;
    return { identificador, caja: caja.codigo, año, numero: siguiente };
  }

  // ============================================
  // LISTAR VENTAS (para menú Control)
  // ============================================
  @Get()
  async findAll() {
    return this.prisma.venta.findMany({
      include: {
        lineas: { include: { articulo: true } },
        cliente: true,
        caja: true,
        dependiente: true,
        tienda: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Reposición: agrupa ventas válidas, excluye anulaciones/devoluciones. */
  @Get('recientes/reposicion')
  async recientes(@Query('horas') horas = '48', @Query('tiendaId') tiendaId?: string, @Query('seccion') seccion?: string) {
    const desde = new Date(Date.now() - Math.max(1, Math.min(Number(horas) || 48, 24 * 30)) * 3600_000);
    const ventas = await this.prisma.venta.findMany({
      where: { estado: { in: ['validada', 'cobrada'] }, createdAt: { gte: desde }, ...(tiendaId ? { tiendaId } : {}) },
      include: { tienda: true, dependiente: true, lineas: { include: { articulo: { include: { color: true, seccion: true, tallaValor: true, tallas: { include: { tallaValor: true }, where: { activo: true } } } }, articuloTalla: { include: { tallaValor: true } } } }, },
      orderBy: { createdAt: 'desc' },
    });
    const agrupadas = new Map<string, any>();
    for (const venta of ventas) for (const linea of venta.lineas) {
      const articulo = linea.articulo;
      if (seccion && articulo.seccion.clave !== seccion) continue;
      const clave = `${articulo.nombreModelo}|${articulo.colorId}`;
      const previo = agrupadas.get(clave) || { articuloId: articulo.id, articulo: articulo.nombreModelo, modelo: articulo.nombreModelo, color: articulo.color.nombre, fotoUrl: articulo.fotoUrl, codigoBarras: articulo.codigoBarras, stockActual: 0, tallas: {}, ultimaVenta: venta.createdAt, tienda: venta.tienda?.nombre || '-', dependiente: venta.dependiente?.nombre || '-' };
      const valorTallaArticulo = linea.articuloTalla?.tallaValor?.valor ?? articulo.tallaValor?.valor ?? 'SIN TALLA';
      previo.tallas[valorTallaArticulo] = (previo.tallas[valorTallaArticulo] || 0) + linea.cantidad;
      previo.stockActual += articulo.stockActual;
      if (venta.createdAt > previo.ultimaVenta) Object.assign(previo, { ultimaVenta: venta.createdAt, tienda: venta.tienda?.nombre || '-', dependiente: venta.dependiente?.nombre || '-' });
      agrupadas.set(clave, previo);
    }
    return [...agrupadas.values()];
  }

  // ============================================
  // FILTRAR VENTAS (para F2 Ventas anteriores)
  // ============================================
  @Get('filtrar')
  async filtrar(
    @Query('q') q?: string,
    @Query('modo') modo?: string,
    @Query('clienteId') clienteId?: string,
    @Query('fecha') fecha?: string,
    @Query('dependienteId') dependienteId?: string,
    @Query('cajaId') cajaId?: string,
    @Query('estado') estado?: string,
  ) {
    const where: Prisma.VentaWhereInput = {};

    if (q?.trim()) {
      const texto = q.trim();
      if (texto.startsWith('@@')) {
        const busqueda = texto.slice(2).replace(/@@$/, '').trim();
        const contiene = (valor: string) => ({ contains: valor, mode: 'insensitive' as const });
        const or: Prisma.VentaWhereInput[] = [
          { id: contiene(busqueda) },
          { identificadorVenta: contiene(busqueda) },
          { numeroTicket: contiene(busqueda) },
          { estado: contiene(busqueda) },
          { serieTicket: contiene(busqueda) },
          { versionOriginalId: contiene(busqueda) },
          { motivoAnulacion: contiene(busqueda) },
          { tipoIvaVenta: contiene(busqueda) },
          { cliente: { nombre: contiene(busqueda) } },
          { cliente: { dni: contiene(busqueda) } },
          { cliente: { email: contiene(busqueda) } },
          { dependiente: { nombre: contiene(busqueda) } },
          { dependiente: { codigo: contiene(busqueda) } },
          { caja: { codigo: contiene(busqueda) } },
          { caja: { nombre: contiene(busqueda) } },
          { tienda: { codigo: contiene(busqueda) } },
          { tienda: { nombre: contiene(busqueda) } },
          { lineas: { some: { articulo: { codigo: contiene(busqueda) } } } },
          { lineas: { some: { articulo: { nombreModelo: contiene(busqueda) } } } },
          { lineas: { some: { articulo: { codigoMadre: contiene(busqueda) } } } },
          { lineas: { some: { articulo: { referencia: contiene(busqueda) } } } },
        ];
        const numero = Number(busqueda);
        if (busqueda !== '' && Number.isFinite(numero)) {
          or.push({ total: numero }, { ivaPct: numero }, { descuentoPct: numero }, { version: numero });
        }
        where.OR = or;
      } else {
        where.OR = [
          { identificadorVenta: { contains: texto, mode: 'insensitive' } },
          { numeroTicket: { contains: texto, mode: 'insensitive' } },
          { cliente: { nombre: { contains: texto, mode: 'insensitive' } } },
          { dependiente: { nombre: { contains: texto, mode: 'insensitive' } } },
        ];
      }
    }

    if (clienteId) where.clienteId = clienteId;
    if (dependienteId) where.dependienteId = dependienteId;
    if (cajaId) where.cajaId = cajaId;
    if (estado) where.estado = estado;

    if (fecha) {
      const fechaInicio = new Date(fecha);
      fechaInicio.setHours(0, 0, 0, 0);
      const fechaFin = new Date(fecha);
      fechaFin.setHours(23, 59, 59, 999);
      where.createdAt = { gte: fechaInicio, lte: fechaFin };
    }

    return this.prisma.venta.findMany({
      where,
      include: {
        lineas: { include: { articulo: true } },
        cliente: true,
        caja: true,
        dependiente: true,
        tienda: true,
        pagos: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ============================================
  // OBTENER VENTA POR ID (para F3)
  // ============================================
  @Get(':id')
  async findOne(@Param('id') id: string) {
    const venta = await this.prisma.venta.findUnique({
      where: { id },
      include: {
        lineas: { include: { articulo: true } },
        cliente: true,
        caja: true,
        dependiente: true,
        tienda: true,
        pagos: true,
      },
    });
    if (!venta) throw new NotFoundException('Venta no encontrada');
    return venta;
  }

  // ============================================
  // CREAR VENTA (borrador / pendiente)
  // ============================================
  @Post()
  @RequireRoles('administrador', 'encargado', 'operador')
  async create(
    @Body() body: CreateVentaBody,
    @CurrentUser() usuario: UsuarioAutenticado,
    @Headers('x-pc') pc?: string,
  ) {
    const usuarioId = usuario.id;
    if (!Array.isArray(body.lineas) || body.lineas.length === 0) {
      throw new BadRequestException('Una venta debe incluir al menos una línea');
    }
    for (const linea of body.lineas) {
      // Una cantidad -1 identifica una devolución; 0 no es una línea válida.
      if (!linea.articuloId || !Number.isInteger(Number(linea.cantidad)) || Number(linea.cantidad) === 0) {
        throw new BadRequestException('Cada línea debe indicar un artículo y una cantidad entera distinta de cero');
      }
      if (!Number.isFinite(Number(linea.precioVenta)) || Number(linea.precioVenta) < 0) {
        throw new BadRequestException('El precio de venta debe ser válido');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      await this.comprobarUsuario(tx, usuarioId);

      // Validar caja
      if (body.cajaId) {
        const caja = await tx.caja.findUnique({ where: { id: body.cajaId }, include: { tienda: true } });
        if (!caja || !caja.activa) throw new BadRequestException('La caja indicada no existe o está inactiva');
      }

      // Validar dependiente
      if (body.dependienteId) {
        const dep = await this.prisma.dependiente.findUnique({ where: { id: body.dependienteId } });
        if (!dep || !dep.activo) throw new BadRequestException('El dependiente no existe o está inactivo');
      }

      // Validar cliente
      if (body.clienteId) {
        const cliente = await tx.cliente.findUnique({ where: { id: body.clienteId }, select: { id: true, activo: true } });
        if (!cliente || !cliente.activo) throw new BadRequestException('El cliente no existe o está inactivo');
      }

      const tiendaId = body.tiendaId || (body.cajaId ? (await tx.caja.findUnique({ where: { id: body.cajaId }, select: { tiendaId: true } }))?.tiendaId : null);

      // Generar identificador de venta
      const año = new Date().getFullYear();
      const cajaInfo = body.cajaId ? await tx.caja.findUnique({ where: { id: body.cajaId }, select: { codigo: true } }) : null;
      const cajaCodigo = cajaInfo?.codigo || '00';
      const ultima = await tx.venta.findFirst({
        where: { cajaId: body.cajaId },
        orderBy: { createdAt: 'desc' },
        select: { identificadorVenta: true },
      });
      let siguiente = 1;
      if (ultima?.identificadorVenta) {
        const partes = ultima.identificadorVenta.split('-');
        // El último bloque es siempre la secuencia, tanto en identificadores
        // antiguos de 3 bloques como en los actuales de 4.
        if (partes.length >= 2) {
          const num = parseInt(partes[partes.length - 1], 10);
          if (!isNaN(num)) siguiente = num + 1;
        }
      }
      const identificadorVenta = `${cajaCodigo}-${año}-${String(siguiente).padStart(6, '0')}`;

      // Calcular total sin IVA (el IVA está incluido en el PVP). Una línea con
      // cantidad negativa convierte el borrador en devolución.
      const total = body.lineas.reduce((sum, linea) => sum + (Number(linea.cantidad) * Number(linea.precioVenta) * (1 - Number(linea.descuentoPct ?? 0) / 100)), 0);
      const esDevolucion = body.lineas.some((linea) => Number(linea.cantidad) < 0);

      const venta = await tx.venta.create({
        data: {
          cajaId: body.cajaId ?? null,
          tiendaId: tiendaId ?? null,
          dependienteId: body.dependienteId ?? null,
          clienteId: body.clienteId ?? null,
          total: new Prisma.Decimal(total),
          ivaPct: new Prisma.Decimal(Number(body.ivaPct ?? 21)),
          descuentoPct: new Prisma.Decimal(Number(body.descuentoPct ?? 0)),
          estado: 'pendiente',
          serieTicket: esDevolucion ? 'DEV' : body.serieTicket?.trim() || 'GENERAL',
          esRegalo: body.esRegalo === true && !esDevolucion,
          identificadorVenta,
          version: 1,
          lineas: {
            create: body.lineas.map((linea) => ({
              articuloId: linea.articuloId,
              articuloTallaId: linea.articuloTallaId ?? null,
              cantidad: Number(linea.cantidad),
              precioVenta: new Prisma.Decimal(linea.precioVenta),
              precioAplicado: new Prisma.Decimal(linea.precioVenta),
              precioPVPOriginal: new Prisma.Decimal(linea.precioVenta),
              descuentoPct: new Prisma.Decimal(linea.descuentoPct ?? 0),
              vendidoEnRebaja: false,
            })),
          },
        },
        include: { lineas: true },
      });

      await this.auditar(tx, venta, 'CREAR_BORRADOR', usuarioId, pc);
      return venta;
    });
  }

  // ============================================
  // VALIDAR / COBRAR VENTA
  // ============================================
  @Put(':id/validar')
  @RequireRoles('administrador', 'encargado', 'operador')
  async validar(
    @Param('id') id: string,
    @Body() body: DatosCobro = {},
    @CurrentUser() usuario: UsuarioAutenticado,
    @Headers('x-pc') pc?: string,
  ) {
    const usuarioId = usuario.id;
    const metodo = body?.metodoPago ?? 'efectivo';
    if (!['efectivo', 'tarjeta', 'vale'].includes(metodo)) {
      throw new BadRequestException('Método de pago no válido. Use efectivo, tarjeta o vale');
    }
    const codigoVale = body?.codigoVale?.trim() ?? '';

    return this.prisma.$transaction(async (tx) => {
      await this.comprobarUsuario(tx, usuarioId);
      const venta = await tx.venta.findUnique({ where: { id }, include: { lineas: true } });
      if (!venta) throw new NotFoundException('Venta no encontrada');
      if (venta.estado !== 'pendiente' && venta.estado !== 'espera') throw new BadRequestException('Solo se puede validar una venta pendiente o en espera');

      // El POS muestra el total con IVA y descuento global aplicado. Venta.total
      // guarda la base sin IVA, así que el cobro se calcula igual que en el POS.
      const base = venta.lineas.reduce(
        (sum, linea) => sum + Number(linea.cantidad) * Number(linea.precioVenta) * (1 - Number(linea.descuentoPct ?? 0) / 100),
        0,
      );
      const conDescuento = base * (1 - Number(venta.descuentoPct ?? 0) / 100);
      const total = Number((conDescuento * (1 + Number(venta.ivaPct ?? 0) / 100)).toFixed(2));
      const esDevolucion = venta.lineas.some((linea) => Number(linea.cantidad) < 0);
      if (esDevolucion && venta.lineas.some((linea) => Number(linea.cantidad) > 0)) {
        throw new BadRequestException('No se pueden mezclar ventas y devoluciones en el mismo ticket');
      }
      if (metodo === 'efectivo' && body?.entregado !== undefined && !esDevolucion) {
        const entregado = Number(body.entregado);
        if (!Number.isFinite(entregado) || entregado < total) {
          throw new BadRequestException('La cantidad entregada es menor al total de la venta');
        }
      }
      if (metodo === 'vale') {
        if (!venta.clienteId) throw new BadRequestException('Para pagar con vale debe seleccionar un cliente');
        if (!codigoVale) throw new BadRequestException('Debe introducir el código del vale');
      }

      for (const linea of venta.lineas) {
        const cantidad = Number(linea.cantidad);
        await aplicarStock(tx, {
          articuloId: linea.articuloId,
          articuloTallaId: linea.articuloTallaId ?? null,
          cantidad,
          tipo: cantidad < 0 ? 'ENTRADA' : 'SALIDA',
        });
      }

      await tx.movimientoStock.createMany({
        data: venta.lineas.map((linea) => ({
          articuloId: linea.articuloId,
          articuloTallaId: linea.articuloTallaId ?? null,
          tipo: Number(linea.cantidad) < 0 ? 'ENTRADA' : 'SALIDA',
          cantidad: Math.abs(Number(linea.cantidad)),
          motivo: esDevolucion ? 'Devolución' : 'Venta',
          referencia: venta.id,
          precioCoste: null,
        })),
      });

      if (metodo === 'vale' && venta.clienteId) {
        const descontado = await tx.cliente.updateMany({
          where: {
            id: venta.clienteId,
            saldoVales: { gte: new Prisma.Decimal(total) },
          },
          data: { saldoVales: { decrement: new Prisma.Decimal(total) } },
        });
        if (descontado.count !== 1) {
          const cliente = await tx.cliente.findUnique({
            where: { id: venta.clienteId },
            select: { saldoVales: true },
          });
          const disponible = Number(cliente?.saldoVales ?? 0).toFixed(2).replace('.', ',');
          throw new BadRequestException(`Saldo de vale insuficiente. Disponible: ${disponible} €`);
        }
      }

      const numeroTicket = venta.numeroTicket ?? await this.siguienteTicket(tx, venta.serieTicket);
      const actualizada = await tx.venta.update({
        where: { id },
        data: { estado: 'validada', numeroTicket },
        include: { lineas: true },
      });

      const medio = metodo === 'vale' ? `Vale ${codigoVale}` : metodo === 'efectivo' ? 'efectivo' : 'tarjeta';
      const concepto = esDevolucion ? `Devolución con ${medio}` : metodo === 'vale' ? medio : `Cobro en ${medio}`;
      await tx.pago.create({
        data: {
          clienteId: venta.clienteId,
          ventaId: id,
          importe: new Prisma.Decimal(total),
          metodoPago: metodo,
          concepto,
        },
      });

      await this.auditar(tx, actualizada, 'VALIDAR', usuarioId, pc, {
        estado: venta.estado,
        metodoPago: metodo,
        codigoVale: metodo === 'vale' ? codigoVale : undefined,
        esDevolucion,
      });
      return actualizada;
    });
  }

  // ============================================
  // PONER EN ESPERA
  // ============================================
  @Put(':id/espera')
  @RequireRoles('administrador', 'encargado', 'operador')
  async ponerEnEspera(@Param('id') id: string, @CurrentUser() usuario: UsuarioAutenticado, @Headers('x-pc') pc?: string) {
    const usuarioId = usuario.id;
    return this.prisma.$transaction(async (tx) => {
      await this.comprobarUsuario(tx, usuarioId);
      const venta = await tx.venta.findUnique({ where: { id }, include: { lineas: true } });
      if (!venta) throw new NotFoundException('Venta no encontrada');
      if (venta.estado !== 'pendiente') throw new BadRequestException('Solo se puede poner en espera una venta pendiente');
      const actualizada = await tx.venta.update({ where: { id }, data: { estado: 'espera' } });
      await this.auditar(tx, actualizada, 'PONER_ESPERA', usuarioId, pc, { estado: venta.estado });
      return actualizada;
    });
  }

  // ============================================
  // RECUPERAR DE ESPERA
  // ============================================
  @Put(':id/recuperar')
  @RequireRoles('administrador', 'encargado', 'operador')
  async recuperarDeEspera(@Param('id') id: string, @CurrentUser() usuario: UsuarioAutenticado, @Headers('x-pc') pc?: string) {
    const usuarioId = usuario.id;
    return this.prisma.$transaction(async (tx) => {
      await this.comprobarUsuario(tx, usuarioId);
      const venta = await tx.venta.findUnique({ where: { id }, include: { lineas: true } });
      if (!venta) throw new NotFoundException('Venta no encontrada');
      if (venta.estado !== 'espera') throw new BadRequestException('La venta no está en espera');
      const actualizada = await tx.venta.update({ where: { id }, data: { estado: 'pendiente' } });
      await this.auditar(tx, actualizada, 'RECUPERAR_ESPERA', usuarioId, pc, { estado: venta.estado });
      return actualizada;
    });
  }

  // ============================================
  // REABRIR Y CORREGIR VENTA (F4)
  // ============================================
  @Put(':id/reabrir')
  @RequireRoles('administrador', 'encargado', 'operador')
  async reabrir(
    @Param('id') id: string,
    @CurrentUser() usuario: UsuarioAutenticado,
    @Body() body: ReabrirVentaBody,
    @Headers('x-pc') pc?: string,
  ) {
    const usuarioId = usuario.id;
    return this.prisma.$transaction(async (tx) => {
      await this.comprobarUsuario(tx, usuarioId);

      const venta = await tx.venta.findUnique({ where: { id }, include: { lineas: true } });
      if (!venta) throw new NotFoundException('Venta no encontrada');
      if (venta.estado === 'pendiente') throw new BadRequestException('La venta ya está en estado pendiente');
      if (venta.estado === 'anulada') throw new BadRequestException('No se puede reabrir una venta anulada');

      // Guardar versión anterior como histórica en auditoría
      await tx.auditoria.create({
        data: {
          usuarioId,
          entidad: 'venta',
          entidadId: venta.id,
          accion: 'REABRIR',
          pc,
          antes: { estado: venta.estado, total: venta.total.toString(), version: venta.version },
          despues: { estado: 'pendiente', motivo: body.motivo || 'Reapertura para corrección', nuevaVersion: (venta.version || 1) + 1 },
        },
      });

      // Revertir stock de la versión anterior si estaba validada/cobrada
      if (venta.estado === 'validada' || venta.estado === 'cobrada') {
        for (const linea of venta.lineas) {
          await aplicarStock(tx, {
            articuloId: linea.articuloId,
            articuloTallaId: linea.articuloTallaId ?? null,
            cantidad: linea.cantidad,
            tipo: 'ENTRADA',
          });
          await tx.movimientoStock.create({
            data: {
              articuloId: linea.articuloId,
              articuloTallaId: linea.articuloTallaId ?? null,
              tipo: 'ENTRADA',
              cantidad: linea.cantidad,
              motivo: 'Reversión por reapertura de venta',
              referencia: venta.id,
              precioCoste: null,
            },
          });
        }
      }

      // Actualizar la venta a estado pendiente (reabierta)
      const actualizada = await tx.venta.update({
        where: { id },
        data: {
          estado: 'pendiente',
          version: (venta.version || 1) + 1,
          versionOriginalId: venta.versionOriginalId || venta.id,
          motivoAnulacion: null,
        },
        include: { lineas: true },
      });

      // Si se enviaron nuevas líneas, actualizarlas
      if (body.nuevaLineas && body.nuevaLineas.length > 0) {
        await tx.lineaVenta.deleteMany({ where: { ventaId: id } });

        for (const linea of body.nuevaLineas) {
          await tx.lineaVenta.create({
            ventaId: id,
            articuloId: linea.articuloId,
            articuloTallaId: linea.articuloTallaId ?? null,
            cantidad: Number(linea.cantidad),
            precioVenta: new Prisma.Decimal(linea.precioVenta),
            precioAplicado: new Prisma.Decimal(linea.precioVenta),
            precioPVPOriginal: new Prisma.Decimal(linea.precioVenta),
            descuentoPct: new Prisma.Decimal(linea.descuentoPct ?? 0),
            vendidoEnRebaja: false,
            orden: 0,
          } as any);
        }
      }

      await this.auditar(tx, actualizada, 'REABRIR_Y_CORREGIR', usuarioId, pc, {
        estadoAnterior: venta.estado,
        nuevoEstado: 'pendiente',
        version: actualizada.version,
        motivo: body.motivo,
      });

      return actualizada;
    });
  }

  // ============================================
  // ANULAR VENTA
  // ============================================
  @Put(':id/anular')
  @RequireRoles('administrador', 'encargado', 'operador')
  async anular(
    @Param('id') id: string,
    @CurrentUser() usuario: UsuarioAutenticado,
    @Body() body: AnularVentaBody,
    @Headers('x-pc') pc?: string,
  ) {
    const usuarioId = usuario.id;
    return this.prisma.$transaction(async (tx) => {
      await this.comprobarUsuario(tx, usuarioId);
      const venta = await tx.venta.findUnique({ where: { id }, include: { lineas: true } });
      if (!venta) throw new NotFoundException('Venta no encontrada');
      if (venta.estado === 'anulada') throw new BadRequestException('La venta ya está anulada');

      // Revertir stock si estaba validada/cobrada
      if (venta.estado === 'validada' || venta.estado === 'cobrada') {
        for (const linea of venta.lineas) {
          await aplicarStock(tx, {
            articuloId: linea.articuloId,
            articuloTallaId: linea.articuloTallaId ?? null,
            cantidad: linea.cantidad,
            tipo: 'ENTRADA',
          });
          await tx.movimientoStock.create({
            data: {
              articuloId: linea.articuloId,
              articuloTallaId: linea.articuloTallaId ?? null,
              tipo: 'ENTRADA',
              cantidad: linea.cantidad,
              motivo: 'Anulación de venta',
              referencia: venta.id,
              precioCoste: null,
            },
          });
        }
      }

      const actualizada = await tx.venta.update({
        where: { id },
        data: {
          estado: 'anulada',
          motivoAnulacion: body.motivo || 'Anulación por usuario',
        },
        include: { lineas: true },
      });

      await this.auditar(tx, actualizada, 'ANULAR', usuarioId, pc, {
        estadoAnterior: venta.estado,
        motivo: body.motivo,
      });

      return actualizada;
    });
  }

  @Put(':id/abonar')
  @RequireRoles('administrador', 'encargado', 'operador')
  async abonar(@Param('id') id: string, @CurrentUser() usuario: UsuarioAutenticado, @Headers('x-pc') pc?: string) {
    return this.cerrar(id, 'abonada', usuario.id, pc);
  }

  @Post(':id/duplicar')
  @RequireRoles('administrador', 'encargado', 'operador')
  async duplicar(@Param('id') id: string, @CurrentUser() usuario: UsuarioAutenticado, @Headers('x-pc') pc?: string) {
    const usuarioId = usuario.id;
    return this.prisma.$transaction(async (tx) => {
      await this.comprobarUsuario(tx, usuarioId);
      const original = await tx.venta.findUnique({ where: { id }, include: { lineas: true } });
      if (!original) throw new NotFoundException('Venta no encontrada');
      const copia = await tx.venta.create({
        data: {
          cajaId: original.cajaId,
          tiendaId: original.tiendaId,
          dependienteId: original.dependienteId,
          clienteId: original.clienteId,
          total: original.total,
          ivaPct: original.ivaPct,
          descuentoPct: original.descuentoPct,
          estado: 'pendiente',
          serieTicket: original.serieTicket,
          esRegalo: original.esRegalo,
          lineas: {
            create: original.lineas.map((linea) => ({
              articuloId: linea.articuloId,
              articuloTallaId: linea.articuloTallaId ?? null,
              cantidad: linea.cantidad,
              precioVenta: linea.precioVenta,
              precioAplicado: linea.precioAplicado,
              precioPVPOriginal: linea.precioPVPOriginal,
              descuentoPct: linea.descuentoPct,
              vendidoEnRebaja: linea.vendidoEnRebaja,
            })),
          },
        },
      });
      await this.auditar(tx, copia, 'DUPLICAR', usuarioId, pc, { ventaOrigenId: original.id });
      return copia;
    });
  }

  @Put(':id/ticket-regalo')
  @RequireRoles('administrador', 'encargado', 'operador')
  async ticketRegalo(@Param('id') id: string, @CurrentUser() usuario: UsuarioAutenticado, @Headers('x-pc') pc?: string) {
    const usuarioId = usuario.id;
    return this.prisma.$transaction(async (tx) => {
      await this.comprobarUsuario(tx, usuarioId);
      const venta = await tx.venta.findUnique({ where: { id } });
      if (!venta) throw new NotFoundException('Venta no encontrada');
      const actualizada = await tx.venta.update({ where: { id }, data: { esRegalo: true } });
      await this.auditar(tx, actualizada, 'TICKET_REGALO', usuarioId, pc, { esRegalo: venta.esRegalo });
      return actualizada;
    });
  }

  @Get('documento/:id')
  async verDocumento(@Param('id') id: string) {
    const venta = await this.prisma.venta.findUnique({
      where: { id },
      include: { cliente: true, lineas: { include: { articulo: true, articuloTalla: { include: { tallaValor: true } } } }, dependiente: true, caja: true, tienda: true },
    });
    if (!venta) throw new NotFoundException('Venta no encontrada');
    return {
      tipo: venta.esRegalo ? 'TICKET_REGALO' : 'TICKET',
      numero: venta.numeroTicket,
      identificador: venta.identificadorVenta,
      fecha: venta.createdAt,
      cliente: (venta as any).cliente,
      dependiente: (venta as any).dependiente,
      caja: (venta as any).caja,
      tienda: (venta as any).tienda,
      lineas: venta.lineas.map((linea) => ({
        referencia: linea.articuloTalla?.codigo || linea.articulo.codigo,
        articulo: `${linea.articulo.nombreModelo}${linea.articuloTalla?.tallaValor ? ` · ${linea.articuloTalla.tallaValor.valor}` : ''}`,
        cantidad: linea.cantidad,
        precio: venta.esRegalo ? null : linea.precioVenta,
        precioAplicado: venta.esRegalo ? null : linea.precioAplicado,
        precioPVPOriginal: venta.esRegalo ? null : linea.precioPVPOriginal,
        descuentoPct: venta.esRegalo ? null : linea.descuentoPct,
        vendidoEnRebaja: venta.esRegalo ? null : linea.vendidoEnRebaja,
      })),
      total: venta.esRegalo ? null : venta.total,
    };
  }

  private async cerrar(id: string, estadoFinal: 'anulada' | 'abonada', usuarioId?: string, pc?: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.comprobarUsuario(tx, usuarioId);
      const venta = await tx.venta.findUnique({ where: { id }, include: { lineas: true } });
      if (!venta) throw new NotFoundException('Venta no encontrada');
      if (venta.estado === 'anulada' || venta.estado === 'abonada') {
        throw new BadRequestException('La venta ya está cerrada');
      }

      if (venta.estado === 'validada' || venta.estado === 'cobrada') {
        for (const linea of venta.lineas) {
          await aplicarStock(tx, { articuloId: linea.articuloId, articuloTallaId: linea.articuloTallaId ?? null, cantidad: linea.cantidad, tipo: 'ENTRADA' });
          await tx.movimientoStock.create({
            data: {
              articuloId: linea.articuloId,
              articuloTallaId: linea.articuloTallaId ?? null,
              tipo: 'ENTRADA',
              cantidad: linea.cantidad,
              motivo: estadoFinal === 'abonada' ? 'Abono de venta' : 'Anulación de venta',
              referencia: venta.id,
              precioCoste: null,
            },
          });
        }
      }
      const actualizada = await tx.venta.update({ where: { id }, data: { estado: estadoFinal } });
      await this.auditar(tx, actualizada, estadoFinal === 'abonada' ? 'ABONAR' : 'ANULAR', usuarioId, pc, { estado: venta.estado });
      return actualizada;
    });
  }

  private async comprobarUsuario(tx: any, usuarioId?: string) {
    if (!usuarioId) return;
    const usuario = await tx.usuario.findUnique({ where: { id: usuarioId }, select: { id: true, activo: true } });
    if (!usuario || !usuario.activo) throw new BadRequestException('El usuario de la operación no existe o está inactivo');
  }

  private async siguienteTicket(tx: any, serie: string) {
    const secuencia = await tx.secuenciaTicket.upsert({
      where: { tipo_serie: { tipo: 'TICKET', serie } },
      create: { tipo: 'TICKET', serie, ultimoNumero: 1 },
      update: { ultimoNumero: { increment: 1 } },
    });
    return `TIC-${serie}-${String(secuencia.ultimoNumero).padStart(8, '0')}`;
  }

  private async auditar(tx: any, venta: any, accion: string, usuarioId?: string, pc?: string, antes?: object) {
    return tx.auditoria.create({
      data: {
        usuarioId: usuarioId ?? null,
        entidad: 'venta',
        entidadId: venta.id,
        accion,
        pc: pc ?? null,
        antes: antes ?? null,
        despues: {
          estado: venta.estado,
          total: venta.total.toString(),
          cajaId: venta.cajaId,
          clienteId: venta.clienteId,
          dependienteId: venta.dependienteId,
          tiendaId: venta.tiendaId,
          version: venta.version,
          identificadorVenta: venta.identificadorVenta,
        },
      },
    });
  }
}
