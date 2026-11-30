import { Injectable, NotFoundException } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ComprasDocumentosService {
  constructor(private readonly prisma: PrismaService) {}

  async generarPdf(compraId: string, tipo: 'ALBARAN' | 'FACTURA') {
    const compra = await this.prisma.compra.findUnique({
      where: { id: compraId },
      include: { proveedor: true, lineas: { include: { articulo: true, articuloTalla: { include: { tallaValor: true } } } } },
    });
    if (!compra) throw new NotFoundException('Compra no encontrada');
    const empresa = await this.prisma.empresa.findFirst({ orderBy: { createdAt: 'asc' } });

    return new Promise<Buffer>((resolve, reject) => {
      const documento = new PDFDocument({ size: 'A4', margin: 45 });
      const partes: Buffer[] = [];
      documento.on('data', (parte: Buffer) => partes.push(parte));
      documento.on('end', () => resolve(Buffer.concat(partes)));
      documento.on('error', reject);

      documento.fillColor('#17324D').fontSize(20).text(tipo === 'FACTURA' ? 'FACTURA DE COMPRA' : 'ALBARÁN DE COMPRA');
      documento.moveDown(0.4).fillColor('#333333').fontSize(10);
      documento.text(`Referencia: ${compra.referencia}`);
      documento.text(`Fecha: ${compra.createdAt.toLocaleDateString('es-ES')}`);
      documento.moveDown();

      documento.fontSize(11).fillColor('#17324D').text('Empresa', { continued: false });
      documento.fillColor('#333333').fontSize(9).text(empresa?.nombre ?? 'Empresa no configurada');
      if (empresa?.cif) documento.text(`CIF: ${empresa.cif}`);
      if (empresa?.direccion) documento.text(empresa.direccion);
      documento.moveDown(0.6);

      documento.fontSize(11).fillColor('#17324D').text('Proveedor');
      documento.fillColor('#333333').fontSize(9).text(compra.proveedor.nombre);
      if (compra.proveedor.cif) documento.text(`CIF: ${compra.proveedor.cif}`);
      if (compra.proveedor.direccion) documento.text(compra.proveedor.direccion);
      documento.moveDown();

      const columnas = { referencia: 45, articulo: 125, pedida: 315, recibida: 365, coste: 425, total: 485 };
      documento.fillColor('#17324D').fontSize(8).text('REFERENCIA', columnas.referencia, documento.y)
        .text('ARTÍCULO', columnas.articulo, documento.y - 9)
        .text('CANT. PED.', columnas.pedida, documento.y - 9)
        .text('CANT. REC.', columnas.recibida, documento.y - 9)
        .text('COSTE', columnas.coste, documento.y - 9)
        .text('TOTAL', columnas.total, documento.y - 9);
      documento.moveTo(45, documento.y + 3).lineTo(550, documento.y + 3).strokeColor('#2F6B8A').stroke();
      documento.moveDown(0.5).fillColor('#333333');

      let totalDocumento = 0;
      for (const linea of compra.lineas) {
        if (documento.y > 730) { documento.addPage(); }
        const y = documento.y;
        const cantidadFacturada = tipo === 'ALBARAN' ? linea.recibido : linea.cantidad;
        const importe = Number(linea.precioCoste) * cantidadFacturada * (1 - Number(linea.descuentoPct) / 100);
        totalDocumento += importe;
        documento.fontSize(8).text(linea.articuloTalla?.codigo || linea.articulo.codigo, columnas.referencia, y, { width: 75 })
          .text(`${linea.articulo.nombreModelo}${linea.articuloTalla?.tallaValor ? ` · ${linea.articuloTalla.tallaValor.valor}` : ''}`, columnas.articulo, y, { width: 180 })
          .text(String(linea.cantidad), columnas.pedida, y, { width: 40, align: 'right' })
          .text(String(linea.recibido), columnas.recibida, y, { width: 40, align: 'right' })
          .text(`${Number(linea.precioCoste).toFixed(2)} €`, columnas.coste, y, { width: 50, align: 'right' })
          .text(`${importe.toFixed(2)} €`, columnas.total, y, { width: 60, align: 'right' });
        documento.moveDown(0.7);
      }
      documento.moveTo(420, documento.y + 5).lineTo(550, documento.y + 5).strokeColor('#2F6B8A').stroke();
      documento.moveDown(0.8).fillColor('#17324D').fontSize(11).text(`TOTAL: ${totalDocumento.toFixed(2)} €`, 420, documento.y, { width: 130, align: 'right' });
      documento.moveDown(2).fillColor('#666666').fontSize(8).text(tipo === 'FACTURA' ? 'Documento de compra generado por PowerClothes ERP.' : 'Albarán de recepción / abono generado por PowerClothes ERP.', { align: 'center' });
      documento.end();
    });
  }
}
