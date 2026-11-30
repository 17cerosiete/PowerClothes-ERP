import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { generarCsv } from '@powerclothes/domain';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';

type Formato = 'csv' | 'json';

@Controller('exportaciones')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado')
export class ExportacionesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('articulos')
  async articulos(@Query('formato') formato: Formato = 'csv') {
    const articulos = await this.prisma.articulo.findMany({
      include: { grupo: true, seccion: true, color: true, tipoTalla: true, tallaValor: true, temporada: true, tallas: { include: { tallaValor: true }, orderBy: { createdAt: 'asc' } } },
      orderBy: { codigo: 'asc' },
    });
    const filas = articulos.flatMap((articulo) => {
      const base = {
        referencia: articulo.codigo, codigo_barras: articulo.codigoBarras, nombre_modelo: articulo.nombreModelo,
        descripcion: articulo.descripcion, precio_coste: articulo.precioCoste.toString(), margen: articulo.margenPct?.toString(),
        precio_venta: articulo.precioVenta?.toString(), iva: articulo.ivaPct.toString(), stock: articulo.stockActual,
        activo: articulo.activo ? 'si' : 'no', proveedor: articulo.proveedor, foto_url: articulo.fotoUrl, marca: articulo.marca,
        color_fabricante: articulo.colorFabricante, grupo: articulo.grupo.clave, seccion: articulo.seccion.clave,
        color: articulo.color.clave, tipo_talla: articulo.tipoTalla.clave, talla: articulo.tallaValor?.valor ?? '', temporada: articulo.temporada.clave,
      };
      if (articulo.tallas.length === 0) return [base];
      return articulo.tallas.map((talla) => ({
        ...base,
        referencia: talla.codigo,
        codigo_barras: talla.codigoBarras,
        talla: talla.tallaValor.valor,
        stock: talla.stockActual,
      }));
    });
    return this.respuesta('articulos', formato, filas);
  }

  @Get('compras')
  async compras(@Query('formato') formato: Formato = 'csv') {
    const compras = await this.prisma.compra.findMany({
      where: { estado: { in: ['validada', 'abonada'] } },
      include: { lineas: { include: { articulo: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const filas = compras.flatMap((compra) => compra.lineas.map((linea) => ({
      tipo_operacion: compra.estado === 'abonada' ? 'ABONO' : 'COMPRA', referencia_documento: compra.referencia,
      proveedor: compra.proveedorId, fecha: compra.createdAt.toISOString().slice(0, 10), referencia_articulo: linea.articulo.codigo,
      cantidad: linea.cantidad, precio_coste: linea.precioCoste.toString(), descuento: linea.descuentoPct.toString(), iva: compra.ivaPct.toString(),
    })));
    return this.respuesta('compras-abonos', formato, filas);
  }

  private respuesta(nombre: string, formato: Formato, filas: Array<Record<string, unknown>>) {
    if (formato === 'json') return { nombre: `${nombre}.json`, formato, contenido: filas };
    if (formato !== 'csv') throw new BadRequestException('Formato no soportado. Use csv o json');
    const cabeceras = filas.length ? Object.keys(filas[0]) : [];
    return { nombre: `${nombre}.csv`, formato, contenido: generarCsv(cabeceras, filas) };
  }
}
