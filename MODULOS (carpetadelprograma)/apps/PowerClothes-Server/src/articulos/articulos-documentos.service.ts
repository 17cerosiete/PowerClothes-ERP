import { Injectable, NotFoundException } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ArticulosDocumentosService {
  constructor(private readonly prisma: PrismaService) {}

  /** Informe de stock de UNA referencia: dato actual y últimos movimientos. */
  async generarStockPdf(articuloId: string) {
    const articulo = await this.prisma.articulo.findUnique({
      where: { id: articuloId },
      include: {
        grupo: true,
        seccion: true,
        color: true,
        tipoTalla: true,
        tallaValor: true,
        temporada: true,
        tallas: { include: { tallaValor: true }, orderBy: { createdAt: 'asc' } },
        movimientosStock: { orderBy: { createdAt: 'desc' }, take: 40, include: { articuloTalla: { include: { tallaValor: true } } } },
      },
    });
    if (!articulo) throw new NotFoundException('Artículo no encontrado');

    return new Promise<Buffer>((resolve, reject) => {
      const documento = new PDFDocument({ size: 'A4', margin: 45 });
      const partes: Buffer[] = [];
      documento.on('data', (parte: Buffer) => partes.push(parte));
      documento.on('end', () => resolve(Buffer.concat(partes)));
      documento.on('error', reject);

      documento.fillColor('#17324D').fontSize(20).text('INFORME DE STOCK');
      documento.moveDown(0.3).fillColor('#666666').fontSize(9)
        .text(`Generado el ${new Date().toLocaleString('es-ES')}`);
      documento.moveDown();

      documento.fillColor('#17324D').fontSize(12).text(articulo.nombreModelo);
      documento.fillColor('#333333').fontSize(9);
      documento.text(`Código: ${articulo.codigo}`);
      if (articulo.codigoBarras) documento.text(`Código de barras: ${articulo.codigoBarras}`);
      if (articulo.codigoMadre) documento.text(`Código madre: ${articulo.codigoMadre}`);
      if (articulo.referencia) documento.text(`Referencia: ${articulo.referencia}`);
      documento.text(`Sección: ${articulo.seccion.nombre} · Grupo: ${articulo.grupo.nombre}`);
      documento.text(`Color: ${articulo.color.nombre} · Talla: ${articulo.tallaValor?.valor ?? 'Sin talla'} (${articulo.tipoTalla.nombre})`);
      documento.text(`Temporada: ${articulo.temporada.nombre}`);
      documento.moveDown();

      documento.fillColor('#17324D').fontSize(14).text(`STOCK ACTUAL: ${articulo.stockActual} unidades`);
      if (articulo.tallas.length > 0) {
        documento.moveDown(0.6).fillColor('#17324D').fontSize(9).text('STOCK POR TALLAS');
        documento.fillColor('#333333').fontSize(8);
        for (const talla of articulo.tallas) {
          documento.text(`${talla.tallaValor.valor}: ${talla.stockActual} unidades · ${talla.codigo}${talla.codigoMadre ? ` · madre ${talla.codigoMadre}` : ''}`);
        }
      }
      documento.moveDown(0.8).fillColor('#333333').fontSize(9);
      documento.text(`Precio coste: ${Number(articulo.precioCoste).toFixed(2)} €`);
      if (articulo.precioVenta) documento.text(`Precio venta: ${Number(articulo.precioVenta).toFixed(2)} €`);
      documento.text(`Artículo ${articulo.activo ? 'activo' : 'inactivo'}`);
      documento.moveDown();

      documento.fillColor('#17324D').fontSize(11).text('Últimos movimientos');
      documento.moveDown(0.3).fillColor('#333333').fontSize(8);
      if (articulo.movimientosStock.length === 0) {
        documento.text('No hay movimientos registrados.');
      } else {
        for (const movimiento of articulo.movimientosStock) {
          if (documento.y > 730) documento.addPage();
          const signo = movimiento.tipo === 'SALIDA' ? '-' : '+';
          documento.text(
            `${movimiento.createdAt.toLocaleDateString('es-ES')} · ${signo}${movimiento.cantidad} · ${movimiento.tipo}${movimiento.articuloTalla?.tallaValor ? ` · ${movimiento.articuloTalla.tallaValor.valor}` : ''} · ${movimiento.motivo || movimiento.referencia || ''}`,
          );
        }
      }
      documento.moveDown(1.5).fillColor('#666666').fontSize(8)
        .text('Documento generado por PowerClothes ERP.', { align: 'center' });
      documento.end();
    });
  }
}
