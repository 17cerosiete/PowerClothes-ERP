import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';

@Injectable()
export class EtiquetasService {
  generarEtiquetas(compra: {
    referencia: string;
    proveedor: string;
    plantilla: {
      anchoMM: number;
      altoMM: number;
      margenXMM: number;
      margenYMM: number;
      separacionXMM: number;
      separacionYMM: number;
      columnas: number;
      filas: number;
      empezarDesde: number;
      fuentePrincipal: string;
    };
    lineas: Array<{
      codigo: string;
      nombreModelo: string;
      talla: string;
      precioVenta: string;
      codigoBarras: string;
      cantidad: number;
      color?: string;
    }>;
  }): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 0 });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const milimetrosAPuntos = 72 / 25.4;
      const anchoPagina = 595.28;
      const altoPagina = 841.89;
      const columnas = Math.max(1, compra.plantilla.columnas);
      const filas = Math.max(1, compra.plantilla.filas);
      const ancho = compra.plantilla.anchoMM * milimetrosAPuntos;
      const alto = compra.plantilla.altoMM * milimetrosAPuntos;
      const separacionX = compra.plantilla.separacionXMM * milimetrosAPuntos;
      const separacionY = compra.plantilla.separacionYMM * milimetrosAPuntos;
      const margenX = compra.plantilla.margenXMM * milimetrosAPuntos;
      const margenY = compra.plantilla.margenYMM * milimetrosAPuntos;
      const fuentesPdf: Record<string, { normal: string; negrita: string }> = {
        Arial: { normal: 'Helvetica', negrita: 'Helvetica-Bold' },
        'Times New Roman': { normal: 'Times-Roman', negrita: 'Times-Bold' },
        'Courier New': { normal: 'Courier', negrita: 'Courier-Bold' },
        Verdana: { normal: 'Helvetica', negrita: 'Helvetica-Bold' },
      };
      const fuente = fuentesPdf[compra.plantilla.fuentePrincipal] ?? fuentesPdf.Arial;
      const capacidadPagina = columnas * filas;
      let posicion = Math.max(0, Math.min(capacidadPagina - 1, compra.plantilla.empezarDesde - 1));

      const dibujarEtiqueta = (x: number, y: number, linea: typeof compra.lineas[number]) => {
        doc.save();
        doc.rect(x, y, ancho, alto).lineWidth(0.4).stroke('#cccccc');
        const izquierda = x + margenX + 2;
        const arriba = y + margenY + 2;
        const anchoTexto = Math.max(8, ancho - margenX - 4);
        doc.fillColor('#000000').font(fuente.negrita).fontSize(6).text(linea.nombreModelo.substring(0, 24), izquierda, arriba, { width: anchoTexto, align: 'center', lineBreak: false });
        doc.font(fuente.normal).fontSize(5).text(`${compra.proveedor}${linea.color ? ` · ${linea.color}` : ''}`.substring(0, 30), izquierda, arriba + 9, { width: anchoTexto, align: 'center', lineBreak: false });
        doc.font('Courier').fontSize(6).text(`*${linea.codigoBarras || linea.codigo}*`, izquierda, arriba + 18, { width: anchoTexto, align: 'center', lineBreak: false });
        doc.font(fuente.negrita).fontSize(9).text(`Talla ${linea.talla}`, izquierda, arriba + 28, { width: anchoTexto * 0.55, align: 'left', lineBreak: false });
        if (linea.precioVenta) {
          doc.font(fuente.negrita).fontSize(9).text(`${Number(linea.precioVenta).toFixed(2)} €`, izquierda + anchoTexto * 0.55, arriba + 28, { width: anchoTexto * 0.45, align: 'right', lineBreak: false });
        }
        doc.font(fuente.normal).fontSize(5).text(linea.codigo.substring(0, 18), izquierda, arriba + 42, { width: anchoTexto, align: 'center', lineBreak: false });
        doc.restore();
      };

      for (const linea of compra.lineas) {
        for (let copia = 0; copia < linea.cantidad; copia += 1) {
          if (posicion >= capacidadPagina) {
            doc.addPage();
            posicion = 0;
          }
          const columna = posicion % columnas;
          const fila = Math.floor(posicion / columnas);
          const x = columna * (ancho + separacionX);
          const y = fila * (alto + separacionY);
          if (x + ancho > anchoPagina || y + alto > altoPagina) {
            doc.addPage();
            posicion = 0;
          }
          const colActual = posicion % columnas;
          const filaActual = Math.floor(posicion / columnas);
          dibujarEtiqueta(colActual * (ancho + separacionX), filaActual * (alto + separacionY), linea);
          posicion += 1;
        }
      }

      doc.end();
    });
  }
}
