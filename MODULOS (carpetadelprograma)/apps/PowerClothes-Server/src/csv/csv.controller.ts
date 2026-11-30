import { BadRequestException, Body, Controller, Get, Post, Query, Res, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { calcularTotalCompra, DocumentoCsvCompra, esExportacion62, FilaCsvArticulo, FilaExportacion62, parsearCsvArticulos, parsearCsvCompras, parsearExportacion62 } from '@powerclothes/domain';
import { PrismaService } from '../prisma/prisma.service';
import { aplicarStock } from '../stock/stock.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';
import * as XLSX from 'xlsx';
import * as iconv from 'iconv-lite';

@Controller('csv')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado')
export class CsvController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('articulos/previsualizar')
  previsualizar(@Body() body: { csv: string }) {
    if (!body.csv) throw new BadRequestException('Debe enviar el contenido CSV');
    return parsearCsvArticulos(body.csv);
  }

  @Post('articulos/importar')
  async importar(@Body() body: { csv: string }) {
    return this.importarArticulos(body.csv);
  }

  @Post('articulos/previsualizar-archivo')
  async previsualizarArchivo(@Body() body: { archivoBase64: string }) {
    const contenido = this.decodificarArchivo(body.archivoBase64);
    if (esExportacion62(contenido)) {
      const parseo = parsearExportacion62(contenido);
      const validacion = await this.validarExportacion62(this.prisma, parseo.filas);
      return {
        ...parseo,
        errores: [...parseo.errores, ...validacion.errores],
        avisos: [...parseo.avisos, ...validacion.avisos],
        formato: 'exportacion-62',
      };
    }
    return { ...parsearCsvArticulos(contenido), formato: 'csv' };
  }

  @Post('articulos/importar-archivo')
  async importarArchivo(@Body() body: { archivoBase64: string }) {
    const contenido = this.decodificarArchivo(body.archivoBase64);
    if (esExportacion62(contenido)) return this.importarExportacion62(contenido);
    return this.importarArticulos(contenido);
  }

  @Get('articulos/exportar')
  async exportarArticulos(@Query('formato') formato: string, @Res() res: Response) {
    const articulos = await this.prisma.articulo.findMany({
      include: { grupo: true, seccion: true, color: true, tipoTalla: true, tallaValor: true, temporada: true, tallas: { include: { tallaValor: true }, orderBy: { createdAt: 'asc' } } },
      orderBy: { codigo: 'asc' },
    });
    const datos = articulos.flatMap((a) => {
      const base = {
        codigo: a.codigo,
        codigoBarras: a.codigoBarras ?? '',
        codigoMadre: a.codigoMadre ?? '',
        nombreModelo: a.nombreModelo,
        descripcion: a.descripcion ?? '',
        precioCoste: a.precioCoste,
        margenPct: a.margenPct ?? '',
        precioVenta: a.precioVenta ?? '',
        ivaPct: a.ivaPct,
        stockActual: a.stockActual,
        activo: a.activo,
        proveedor: a.proveedor ?? '',
        fotoUrl: a.fotoUrl ?? '',
        marca: a.marca ?? '',
        colorFabricante: a.colorFabricante ?? '',
        grupo: a.grupo.clave,
        seccion: a.seccion.clave,
        color: a.color.clave,
        tipoTalla: a.tipoTalla.clave,
        tallaValor: a.tallaValor?.valor ?? '',
        temporada: a.temporada.clave,
      };
      if (a.tallas.length === 0) return [base];
      return a.tallas.map((talla) => ({
        ...base,
        codigo: talla.codigo,
        codigoBarras: talla.codigoBarras ?? '',
        codigoMadre: talla.codigoMadre ?? '',
        tallaValor: talla.tallaValor.valor,
        stockActual: talla.stockActual,
      }));
    });
    if (formato === 'excel' || formato === 'xlsx') {
      return this.exportarExcel(res, 'articulos', datos);
    }
    return this.exportarCsv(res, 'articulos', datos);
  }

  @Get('clientes/exportar')
  async exportarClientes(@Query('formato') formato: string, @Res() res: Response) {
    const clientes = await this.prisma.cliente.findMany({ orderBy: { nombre: 'asc' } });
    const datos = clientes.map(c => ({
      nombre: c.nombre, dni: c.dni ?? '', direccion: c.direccion ?? '', telefono: c.telefono ?? '',
      email: c.email ?? '', descuentoPct: c.descuentoPct, observaciones: c.observaciones ?? '', activo: c.activo,
    }));
    if (formato === 'excel' || formato === 'xlsx') {
      return this.exportarExcel(res, 'clientes', datos);
    }
    return this.exportarCsv(res, 'clientes', datos);
  }

  @Get('ventas/exportar')
  async exportarVentas(@Query('formato') formato: string, @Res() res: Response) {
    const ventas = await this.prisma.venta.findMany({
      include: { cliente: true, lineas: { include: { articulo: true } } },
      orderBy: { createdAt: 'desc' },
    });
    const datos = ventas.map(v => ({
      fecha: v.createdAt, numeroTicket: v.numeroTicket ?? '', cliente: v.cliente?.nombre ?? '',
      total: v.total, ivaPct: v.ivaPct, descuentoPct: v.descuentoPct, estado: v.estado,
      lineas: v.lineas.map(l => `${l.articulo.codigo}x${l.cantidad}@${l.precioVenta}`).join(' | '),
    }));
    if (formato === 'excel' || formato === 'xlsx') {
      return this.exportarExcel(res, 'ventas', datos);
    }
    return this.exportarCsv(res, 'ventas', datos);
  }

  @Get('compras/exportar')
  async exportarCompras(@Query('formato') formato: string, @Res() res: Response) {
    const compras = await this.prisma.compra.findMany({
      include: { proveedor: true, lineas: { include: { articulo: true } } },
      orderBy: { createdAt: 'desc' },
    });
    const datos = compras.map(c => ({
      fecha: c.createdAt, referencia: c.referencia, proveedor: c.proveedor?.nombre ?? '',
      total: c.total, ivaPct: c.ivaPct, descuentoPct: c.descuentoPct, estado: c.estado,
      lineas: c.lineas.map(l => `${l.articulo.codigo}x${l.cantidad}@${l.precioCoste}`).join(' | '),
    }));
    if (formato === 'excel' || formato === 'xlsx') {
      return this.exportarExcel(res, 'compras', datos);
    }
    return this.exportarCsv(res, 'compras', datos);
  }

  private exportarCsv(res: Response, nombre: string, datos: any[]) {
    if (!datos.length) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${nombre}.csv"`);
      return res.send('');
    }
    const cabeceras = Object.keys(datos[0]);
    const filas = datos.map(obj => cabeceras.map(c => {
      const val = obj[c];
      if (val === null || val === undefined) return '';
      const str = String(val);
      return str.includes(',') || str.includes('"') || str.includes('\n') || str.includes(';')
        ? `"${str.replace(/"/g, '""')}"` : str;
    }).join(';'));
    const csv = '﻿' + [cabeceras.join(';'), ...filas].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nombre}.csv"`);
    res.send(csv);
  }

  private exportarExcel(res: Response, nombre: string, datos: any[]) {
    const ws = XLSX.utils.json_to_sheet(datos);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, nombre);
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${nombre}.xlsx"`);
    res.send(buf);
  }

  private async importarArticulos(csv: string) {
    if (!csv) throw new BadRequestException('Debe enviar el contenido CSV');
    const parseo = parsearCsvArticulos(csv);
    if (parseo.errores.length > 0) throw new BadRequestException(parseo.errores);

    return this.prisma.$transaction(async (tx) => {
      const errores = await this.validarReferencias(tx, parseo.filas);
      if (errores.length > 0) throw new BadRequestException(errores);

      const creados: string[] = [];
      for (const fila of parseo.filas) {
        const articulo = await tx.articulo.create({
          data: {
            codigo: fila.codigo,
            codigoBarras: fila.codigoBarras,
            nombreModelo: fila.nombreModelo,
            descripcion: fila.descripcion,
            precioCoste: new Prisma.Decimal(fila.precioCoste),
            margenPct: fila.margenPct === undefined ? null : new Prisma.Decimal(fila.margenPct),
            precioVenta: fila.precioVenta === undefined ? null : new Prisma.Decimal(fila.precioVenta),
            ivaPct: new Prisma.Decimal(fila.ivaPct),
            stockActual: fila.stockInicial ?? 0,
            activo: fila.activo,
            proveedor: fila.proveedor,
            fotoUrl: fila.fotoUrl,
            marca: fila.marca,
            colorFabricante: fila.colorFabricante,
            grupo: { connect: { clave: fila.grupo } },
            seccion: { connect: { clave: fila.seccion } },
            color: { connect: { clave: fila.color } },
            tipoTalla: { connect: { clave: fila.tipoTalla } },
            tallaValor: { connect: { tipoTallaId_valor: { tipoTallaId: await this.tipoId(tx, fila.tipoTalla), valor: fila.tallaValor } } },
            temporada: { connect: { clave: fila.temporada } },
          },
        });
        const variante = await tx.articuloTalla.create({
          data: {
            articuloId: articulo.id,
            tallaValorId: articulo.tallaValorId!,
            codigo: fila.codigo,
            codigoMadre: fila.codigoMadre,
            codigoBarras: fila.codigoBarras,
            stockActual: fila.stockInicial ?? 0,
          },
        });
        if ((fila.stockInicial ?? 0) > 0) {
          await tx.movimientoStock.create({
            data: { articuloId: articulo.id, articuloTallaId: variante.id, tipo: 'ENTRADA', cantidad: fila.stockInicial ?? 0, motivo: 'Stock inicial importado', referencia: 'CSV-IMPORT' },
          });
        }
        creados.push(articulo.id);
      }
      return { importados: creados.length, articuloIds: creados };
    });
  }

  @Post('compras/previsualizar')
  previsualizarCompras(@Body() body: { csv: string }) {
    if (!body.csv) throw new BadRequestException('Debe enviar el contenido CSV');
    return parsearCsvCompras(body.csv);
  }

  @Post('compras/importar')
  async importarCompras(@Body() body: { csv: string }) {
    if (!body.csv) throw new BadRequestException('Debe enviar el contenido CSV');
    const parseo = parsearCsvCompras(body.csv);
    if (parseo.errores.length) throw new BadRequestException(parseo.errores);

    return this.prisma.$transaction(async (tx) => {
      const errores = await this.validarDocumentosCompra(tx, parseo.documentos);
      if (errores.length) throw new BadRequestException(errores);

      for (const documento of parseo.documentos) {
        const articulos = await tx.articulo.findMany({
          where: { codigo: { in: documento.lineas.map((linea) => linea.referenciaArticulo) } },
          select: { id: true, codigo: true },
        });
        const idsPorCodigo = new Map(articulos.map((articulo: { id: string; codigo: string }) => [articulo.codigo, articulo.id]));
        const total = calcularTotalCompra(documento.lineas.map((linea) => ({ cantidad: linea.cantidad, precioCoste: linea.precioCoste, descuentoPct: linea.descuentoPct })), documento.ivaPct, documento.descuentoPct);
        const compra = await tx.compra.create({
          data: {
            proveedorId: documento.proveedorId,
            referencia: documento.referenciaDocumento,
            total: new Prisma.Decimal(total),
            ivaPct: new Prisma.Decimal(documento.ivaPct),
            descuentoPct: new Prisma.Decimal(documento.descuentoPct),
            estado: documento.tipoOperacion === 'COMPRA' ? 'validada' : 'abonada',
            createdAt: documento.fecha,
            lineas: { create: documento.lineas.map((linea) => ({ articuloId: idsPorCodigo.get(linea.referenciaArticulo)!, cantidad: linea.cantidad, precioCoste: new Prisma.Decimal(linea.precioCoste), descuentoPct: new Prisma.Decimal(linea.descuentoPct) })) },
          },
        });
        for (const linea of documento.lineas) {
          const articuloId = idsPorCodigo.get(linea.referenciaArticulo)!;
          try {
            await aplicarStock(tx, {
              articuloId,
              cantidad: linea.cantidad,
              tipo: documento.tipoOperacion === 'COMPRA' ? 'ENTRADA' : 'SALIDA',
            });
          } catch (error: any) {
            throw new BadRequestException(`Stock insuficiente para el abono ${documento.referenciaDocumento}: ${error.message}`);
          }
          await tx.movimientoStock.create({
            data: { articuloId, tipo: documento.tipoOperacion === 'COMPRA' ? 'ENTRADA' : 'SALIDA', cantidad: linea.cantidad, motivo: documento.tipoOperacion === 'COMPRA' ? 'Compra importada' : 'Abono importado', referencia: compra.referencia, precioCoste: new Prisma.Decimal(linea.precioCoste) },
          });
        }
      }
      return { documentosImportados: parseo.documentos.length };
    });
  }

  @Post('articulos/importar-excel')
  async importarExcel(@Body() body: { archivoBase64: string }) {
    if (!body.archivoBase64) throw new BadRequestException('Archivo Excel requerido');
    const buffer = Buffer.from(body.archivoBase64, 'base64');
    const csv = this.excelACsv(buffer);
    return this.importarArticulos(csv);
  }

  private decodificarArchivo(base64: string): string {
    if (!base64) throw new BadRequestException('Debe enviar el archivo');
    const buffer = Buffer.from(base64, 'base64');
    if (buffer.slice(0, 3).equals(Buffer.from([0xEF, 0xBB, 0xBF]))) return buffer.toString('utf8').slice(1);
    const utf8 = buffer.toString('utf8');
    return utf8.includes('\uFFFD') ? iconv.decode(buffer, 'win1252') : utf8.replace(/^\uFEFF/, '');
  }

  private async buscarMaestro(tx: any, delegado: any, valor: string) {
    return delegado.findFirst({
      where: {
        OR: [
          { clave: { equals: valor, mode: 'insensitive' } },
          { nombre: { equals: valor, mode: 'insensitive' } },
        ],
      },
    });
  }

  /** Si el campo viene vacío, usa (o crea) un marcador para poder completarlo después en Artículos. */
  private async maestroConMarcador(tx: any, delegado: any, valor: string, marcador: { clave: string; nombre: string; extra?: Record<string, unknown> }) {
    const texto = valor?.trim();
    if (texto) {
      const encontrado = await this.buscarMaestro(tx, delegado, texto);
      if (!encontrado) throw new BadRequestException(`El valor "${texto}" no existe en el maestro; créalo en Maestros o déjalo vacío`);
      return encontrado;
    }
    const previo = await delegado.findFirst({ where: { clave: marcador.clave } });
    if (previo) return previo;
    return delegado.create({ data: { clave: marcador.clave, nombre: marcador.nombre, activo: true, ...(marcador.extra || {}) } });
  }

  private async siguienteCodigoBarras(tx: any): Promise<string> {
    const ultimo = await tx.articulo.findFirst({
      where: { codigoBarras: { startsWith: '6' } },
      orderBy: { codigoBarras: 'desc' },
      select: { codigoBarras: true },
    });
    const numero = parseInt(ultimo?.codigoBarras || '', 10);
    return String(!isNaN(numero) && numero >= 600001 ? numero + 1 : 600001);
  }

  private async validarExportacion62(tx: any, filas: FilaExportacion62[]): Promise<{ errores: string[]; avisos: string[] }> {
    const errores: string[] = [];
    const avisos: string[] = [];
    const codigos = filas.map((fila) => fila.codigo);
    const repetidos = codigos.filter((codigo, indice) => codigos.indexOf(codigo) !== indice);
    if (repetidos.length) errores.push(`Códigos repetidos en el archivo: ${[...new Set(repetidos)].join(', ')}`);
    const existentes = await tx.articulo.findMany({ where: { codigo: { in: codigos } }, select: { codigo: true } });
    if (existentes.length) errores.push(`Los códigos ya existen: ${existentes.map((item: { codigo: string }) => item.codigo).join(', ')}`);

    const codigosTalla = filas.flatMap((fila) => fila.tipoTalla ? fila.tallas.map((talla) => `${fila.codigo}-${talla.talla}`) : []);
    if (codigosTalla.length) {
      const existentesTalla = await tx.articuloTalla.findMany({ where: { codigo: { in: codigosTalla } }, select: { codigo: true } });
      if (existentesTalla.length) errores.push(`Los códigos por talla ya existen: ${existentesTalla.map((item: { codigo: string }) => item.codigo).join(', ')}`);
    }

    for (const fila of filas) {
      const [grupo, seccion, color, tipo, temporada] = await Promise.all([
        fila.grupo ? this.buscarMaestro(tx, tx.grupo, fila.grupo) : Promise.resolve(null),
        fila.seccion ? this.buscarMaestro(tx, tx.seccion, fila.seccion) : Promise.resolve(null),
        fila.color ? this.buscarMaestro(tx, tx.color, fila.color) : Promise.resolve(null),
        fila.tipoTalla ? this.buscarMaestro(tx, tx.tipoTalla, fila.tipoTalla) : Promise.resolve(null),
        fila.temporada ? this.buscarMaestro(tx, tx.temporada, fila.temporada) : Promise.resolve(null),
      ]);
      if (fila.grupo && !grupo) errores.push(`Línea ${fila.numeroLinea}: el grupo "${fila.grupo}" no existe; créalo en Maestros o déjalo vacío`);
      if (fila.seccion && !seccion) errores.push(`Línea ${fila.numeroLinea}: la sección "${fila.seccion}" no existe; créala en Maestros o déjala vacía`);
      if (fila.color && !color) errores.push(`Línea ${fila.numeroLinea}: el color "${fila.color}" no existe; créalo en Maestros o déjalo vacío`);
      if (fila.temporada && !temporada) errores.push(`Línea ${fila.numeroLinea}: la temporada "${fila.temporada}" no existe; créala en Maestros o déjala vacía`);
      if (fila.tipoTalla && !tipo) errores.push(`Línea ${fila.numeroLinea}: el tallaje "${fila.tipoTalla}" no existe; créalo en Maestros o déjalo vacío`);

      if (fila.proveedor) {
        const proveedor = await tx.proveedor.findFirst({ where: { nombre: { equals: fila.proveedor, mode: 'insensitive' } } });
        if (!proveedor) avisos.push(`Línea ${fila.numeroLinea}: el proveedor "${fila.proveedor}" no está dado de alta; se guardará solo como texto`);
      }
      if (fila.tipoTalla && tipo) {
        for (const talla of fila.tallas) {
          const existe = await tx.tallaValor.findFirst({ where: { tipoTallaId: tipo.id, valor: { equals: talla.talla, mode: 'insensitive' } } });
          if (!existe) avisos.push(`Línea ${fila.numeroLinea}: la talla ${talla.talla} no existe en ${fila.tipoTalla}; esa cantidad se ignorará`);
        }
      }
    }
    return { errores, avisos };
  }

  private async importarExportacion62(contenido: string) {
    const parseo = parsearExportacion62(contenido);
    if (parseo.errores.length) throw new BadRequestException(parseo.errores);

    return this.prisma.$transaction(async (tx) => {
      const validacion = await this.validarExportacion62(tx, parseo.filas);
      if (validacion.errores.length) throw new BadRequestException(validacion.errores);
      const avisos = [...parseo.avisos, ...validacion.avisos];

      const creados: string[] = [];
      for (const fila of parseo.filas) {
        const [grupo, seccion, color, tipo, temporada] = await Promise.all([
          this.maestroConMarcador(tx, tx.grupo, fila.grupo, { clave: 'SINASIG', nombre: 'SIN ASIGNAR' }),
          this.maestroConMarcador(tx, tx.seccion, fila.seccion, { clave: 'SIN-ASIGNAR', nombre: 'SIN ASIGNAR' }),
          this.maestroConMarcador(tx, tx.color, fila.color, { clave: 'SIN-ASIGNAR', nombre: 'SIN ASIGNAR' }),
          this.maestroConMarcador(tx, tx.tipoTalla, fila.tipoTalla, { clave: 'SIN-TALLAJE', nombre: 'SIN TALLAJE' }),
          this.maestroConMarcador(tx, tx.temporada, fila.temporada, { clave: 'SIN-ASIGNAR', nombre: 'SIN ASIGNAR', extra: { anio: 0, periodo: 0 } }),
        ]);

        const tallasValidas: FilaExportacion62['tallas'] = [];
        if (fila.tipoTalla) {
          for (const talla of fila.tallas) {
            const valorTalla = await tx.tallaValor.findFirst({
              where: { tipoTallaId: tipo.id, valor: { equals: talla.talla, mode: 'insensitive' } },
            });
            if (valorTalla) tallasValidas.push(talla);
          }
        }
        const stockTotal = tallasValidas.reduce((suma, talla) => suma + talla.cantidad, 0);

        const notas = [
          fila.descuentoPct ? `Descuento compra: ${fila.descuentoPct}%` : '',
          fila.precioConImpuestos !== undefined ? `Coste con impuestos: ${fila.precioConImpuestos.toFixed(2).replace('.', ',')}` : '',
          fila.tipoTalla ? '' : 'Tallaje pendiente: las cantidades de tallas se ignoraron; registra la compra desde el programa',
        ].filter(Boolean).join('\n');

        const articulo = await tx.articulo.create({
          data: {
            codigo: fila.codigo,
            codigoBarras: await this.siguienteCodigoBarras(tx),
            codigoMadre: null,
            nombreModelo: fila.nombreModelo,
            descripcion: fila.descripcion,
            referencia: fila.referencia,
            notas: notas || null,
            precioCoste: new Prisma.Decimal(fila.precioCoste),
            precioVenta: fila.precioVenta === undefined ? null : new Prisma.Decimal(fila.precioVenta),
            ivaPct: new Prisma.Decimal(fila.ivaPct),
            stockActual: stockTotal,
            activo: true,
            proveedor: fila.proveedor,
            fotoUrl: fila.fotoUrl,
            marca: fila.marca,
            colorFabricante: fila.colorFabricante,
            grupo: { connect: { id: grupo.id } },
            seccion: { connect: { id: seccion.id } },
            color: { connect: { id: color.id } },
            tipoTalla: { connect: { id: tipo.id } },
            temporada: { connect: { id: temporada.id } },
          },
        });

        for (const talla of tallasValidas) {
          const valorTalla = await tx.tallaValor.findFirst({
            where: { tipoTallaId: tipo.id, valor: { equals: talla.talla, mode: 'insensitive' } },
          });
          const variante = await tx.articuloTalla.create({
            data: {
              articuloId: articulo.id,
              tallaValorId: valorTalla!.id,
              codigo: `${fila.codigo}-${talla.talla}`,
              codigoMadre: fila.codigo,
              stockActual: talla.cantidad,
            },
          });
          await tx.movimientoStock.create({
            data: {
              articuloId: articulo.id,
              articuloTallaId: variante.id,
              tipo: 'ENTRADA',
              cantidad: talla.cantidad,
              motivo: 'Stock inicial importado',
              referencia: 'EXPORT-62',
            },
          });
        }
        creados.push(articulo.id);
      }
      return { importados: creados.length, articuloIds: creados, formato: 'exportacion-62', avisos };
    });
  }

  private excelACsv(buffer: Buffer): string {
    const wb = XLSX.read(buffer, { type: 'buffer' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];
    if (!rows.length) return '';
    return rows.map(row => row.map(cell => {
      if (cell === null || cell === undefined) return '';
      const str = String(cell);
      return str.includes(',') || str.includes('"') || str.includes('\n')
        ? `"${str.replace(/"/g, '""')}"` : str;
    }).join(',')).join('\n');
  }

  private async tipoId(tx: any, clave: string) {
    const tipo = await tx.tipoTalla.findUnique({ where: { clave }, select: { id: true } });
    return tipo.id;
  }

  private async validarReferencias(tx: any, filas: FilaCsvArticulo[]) {
    const errores: string[] = [];
    const codigos = filas.map((fila) => fila.codigo);
    const repetidos = codigos.filter((codigo, indice) => codigos.indexOf(codigo) !== indice);
    if (repetidos.length) errores.push(`Códigos repetidos en el CSV: ${[...new Set(repetidos)].join(', ')}`);
    const existentes = await tx.articulo.findMany({ where: { codigo: { in: codigos } }, select: { codigo: true } });
    if (existentes.length) errores.push(`Los códigos ya existen: ${existentes.map((item: { codigo: string }) => item.codigo).join(', ')}`);
    const codigosBarras = filas.map((fila) => fila.codigoBarras).filter((codigo): codigo is string => Boolean(codigo));
    const barrasRepetidas = codigosBarras.filter((codigo, indice) => codigosBarras.indexOf(codigo) !== indice);
    if (barrasRepetidas.length) errores.push(`Códigos de barras repetidos en el CSV: ${[...new Set(barrasRepetidas)].join(', ')}`);
    if (codigosBarras.length) {
      const barrasExistentes = await tx.articulo.findMany({ where: { codigoBarras: { in: codigosBarras } }, select: { codigoBarras: true } });
      if (barrasExistentes.length) errores.push(`Los códigos de barras ya existen: ${barrasExistentes.map((item: { codigoBarras: string | null }) => item.codigoBarras).join(', ')}`);
    }

    for (const fila of filas) {
      const [grupo, seccion, color, tipo, temporada] = await Promise.all([
        tx.grupo.findUnique({ where: { clave: fila.grupo } }), tx.seccion.findUnique({ where: { clave: fila.seccion } }),
        tx.color.findUnique({ where: { clave: fila.color } }), tx.tipoTalla.findUnique({ where: { clave: fila.tipoTalla } }),
        tx.temporada.findUnique({ where: { clave: fila.temporada } }),
      ]);
      if (!grupo || !seccion || !color || !tipo || !temporada) errores.push(`Línea ${fila.numeroLinea}: alguna clave de catálogo no existe`);
      else {
        const talla = await tx.tallaValor.findUnique({ where: { tipoTallaId_valor: { tipoTallaId: tipo.id, valor: fila.tallaValor } } });
        if (!talla) errores.push(`Línea ${fila.numeroLinea}: la talla ${fila.tallaValor} no pertenece a ${fila.tipoTalla}`);
      }
    }
    return errores;
  }

  private async validarDocumentosCompra(tx: any, documentos: DocumentoCsvCompra[]) {
    const errores: string[] = [];
    for (const documento of documentos) {
      const [proveedor, existente] = await Promise.all([
        tx.proveedor.findUnique({ where: { id: documento.proveedorId }, select: { id: true, activo: true } }),
        tx.compra.findFirst({ where: { referencia: documento.referenciaDocumento }, select: { id: true } }),
      ]);
      if (!proveedor || !proveedor.activo) errores.push(`Documento ${documento.referenciaDocumento}: proveedor no encontrado o inactivo`);
      if (existente) errores.push(`Documento ${documento.referenciaDocumento}: la referencia ya fue importada`);
      const codigos = documento.lineas.map((linea) => linea.referenciaArticulo);
      const articulos = await tx.articulo.findMany({ where: { codigo: { in: codigos } }, select: { codigo: true } });
      if (articulos.length !== new Set(codigos).size) errores.push(`Documento ${documento.referenciaDocumento}: alguna referencia de artículo no existe`);
    }
    return errores;
  }
}
