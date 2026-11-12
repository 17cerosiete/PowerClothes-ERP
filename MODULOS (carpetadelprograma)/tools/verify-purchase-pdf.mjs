import fs from 'node:fs/promises';
import path from 'node:path';
import PDFDocument from 'pdfkit';

const outputDir = path.resolve('tmp/pdfs');
await fs.mkdir(outputDir, { recursive: true });
const outputPath = path.join(outputDir, 'verificacion-albaran.pdf');
const document = new PDFDocument({ size: 'A4', margin: 45 });
const stream = (await import('node:fs')).createWriteStream(outputPath);
document.pipe(stream);
document.fillColor('#17324D').fontSize(20).text('ALBARÁN DE COMPRA');
document.moveDown(0.4).fillColor('#333333').fontSize(10).text('Referencia: FAC-0001').text('Fecha: 05/08/2026');
document.moveDown().fontSize(11).fillColor('#17324D').text('Proveedor');
document.fillColor('#333333').fontSize(9).text('Proveedor de ejemplo').text('CIF: B12345678').text('Dirección de ejemplo');
document.moveDown();
const columnas = { referencia: 45, articulo: 135, cantidad: 370, coste: 425, total: 500 };
document.fillColor('#17324D').fontSize(8).text('REFERENCIA', columnas.referencia, document.y).text('ARTÍCULO', columnas.articulo, document.y - 9).text('CANT.', columnas.cantidad, document.y - 9).text('COSTE', columnas.coste, document.y - 9).text('TOTAL', columnas.total, document.y - 9);
document.moveTo(45, document.y + 3).lineTo(550, document.y + 3).strokeColor('#2F6B8A').stroke();
document.moveDown(0.5).fillColor('#333333');
for (const linea of [{ codigo: 'CAZ-NEG-I26-00001', nombre: 'Cazadora básica', cantidad: 10, coste: 20 }, { codigo: 'ZAP-BLA-V26-00002', nombre: 'Zapato piel', cantidad: 4, coste: 35 }]) {
  const y = document.y;
  document.fontSize(8).text(linea.codigo, columnas.referencia, y, { width: 82 }).text(linea.nombre, columnas.articulo, y, { width: 220 }).text(String(linea.cantidad), columnas.cantidad, y, { width: 40, align: 'right' }).text(`${linea.coste.toFixed(2)} €`, columnas.coste, y, { width: 62, align: 'right' }).text(`${(linea.cantidad * linea.coste).toFixed(2)} €`, columnas.total, y, { width: 52, align: 'right' });
  document.moveDown(0.7);
}
document.moveTo(370, document.y + 5).lineTo(550, document.y + 5).strokeColor('#2F6B8A').stroke();
document.moveDown(0.8).fillColor('#17324D').fontSize(11).text('TOTAL: 340.00 €', 370, document.y, { width: 180, align: 'right' });
document.end();
await new Promise((resolve, reject) => { stream.on('finish', resolve); stream.on('error', reject); });
