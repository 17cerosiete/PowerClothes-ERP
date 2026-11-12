import { BadRequestException, Body, Controller, Get, Post, Query, Res, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { calcularTotalCompra, DocumentoCsvCompra, FilaCsvArticulo, parsearCsvArticulos, parsearCsvCompras } from '@powerclothes/domain';
import { PrismaService } from '../prisma/prisma.service';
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

  @Get('articulos/exportar')
  async exportarArticulos(@Query('formato') formato: string, @Res() res: Response) {
    const articulos = await this.prisma.articulo.findMany({
      include: { grupo: true, seccion: true, color: true, tipoTalla: true, tallaValor: true, temporada: true },
      orderBy: { codigo: 'asc' },
    });
    const datos = articulos.map(a => ({
      codigo: a.codigo,
      codigoBarras: a.codigoBarras ?? '',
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
      tallaValor: a.tallaValor.valor,
      temporada: a.temporada.clave,
    }));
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
        if ((fila.stockInicial ?? 0) > 0) {
          await tx.movimientoStock.create({
            data: { articuloId: articulo.id, tipo: 'ENTRADA', cantidad: fila.stockInicial ?? 0, motivo: 'Stock inicial importado', referencia: 'CSV-IMPORT' },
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
          if (documento.tipoOperacion === 'COMPRA') {
            await tx.articulo.update({ where: { id: articuloId }, data: { stockActual: { increment: linea.cantidad } } });
          } else {
            const actualizado = await tx.articulo.updateMany({ where: { id: articuloId, stockActual: { gte: linea.cantidad } }, data: { stockActual: { decrement: linea.cantidad } } });
            if (actualizado.count !== 1) throw new BadRequestException(`Stock insuficiente para el abono ${documento.referenciaDocumento}`);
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
