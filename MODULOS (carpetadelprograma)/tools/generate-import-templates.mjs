import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SpreadsheetFile, Workbook } from '@oai/artifact-tool';

const outputDir = fileURLToPath(new URL('../outputs/excel-import-templates/', import.meta.url));
await fs.mkdir(outputDir, { recursive: true });

async function crearPlantilla(nombre, hoja, cabeceras, ejemplo, nota) {
  const libro = Workbook.create();
  const sheet = libro.worksheets.add(hoja);
  sheet.showGridLines = false;
  const ultimaColumna = String.fromCharCode(64 + cabeceras.length);
  sheet.getRange(`A1:${ultimaColumna}1`).merge();
  sheet.getRange('A1').values = [[nota]];
  sheet.getRange('A1').format = { fill: '#17324D', font: { bold: true, color: '#FFFFFF' }, wrapText: true };
  sheet.getRange(`A3:${ultimaColumna}3`).values = [cabeceras];
  sheet.getRange(`A3:${ultimaColumna}3`).format = { fill: '#2F6B8A', font: { bold: true, color: '#FFFFFF' }, wrapText: true };
  sheet.getRange(`A4:${ultimaColumna}4`).values = [ejemplo];
  sheet.getRange(`A3:${ultimaColumna}4`).format.borders = { preset: 'all', style: 'thin', color: '#D9E2F3' };
  sheet.getRange(`A:${ultimaColumna}`).format.columnWidth = 16;
  sheet.getRange('A1').format.rowHeight = 32;
  sheet.freezePanes.freezeRows(3);
  const salida = await SpreadsheetFile.exportXlsx(libro);
  await salida.save(path.join(outputDir, nombre));
  const vista = await libro.render({ sheetName: hoja, autoCrop: 'all', scale: 1, format: 'png' });
  await fs.writeFile(path.join(outputDir, `${nombre}.png`), new Uint8Array(await vista.arrayBuffer()));
}

await crearPlantilla(
  'plantilla-articulos.xlsx',
  'Articulos',
  ['referencia', 'codigo_barras', 'nombre_modelo', 'descripcion', 'precio_coste', 'margen', 'precio_venta', 'iva', 'stock', 'activo', 'marca', 'grupo', 'seccion', 'color', 'color_fabricante', 'proveedor', 'tipo_talla', 'talla', 'temporada', 'foto_url'],
  ['CAZ-NEG-I26-00001', '8430000000012', 'Cazadora básica', 'Ejemplo editable', 20, 50, 30, 21, 10, 'si', 'Power', 'H', 'CAZ', 'NEG', 'Negro fabricante', '', 'LR', 'M', 'I26', 'C:\\Fotos\\CAZ-NEG-I26-00001.jpg'],
  'Plantilla oficial de artículos. No cambies las cabeceras; elimina la fila de ejemplo antes de importar.',
);

await crearPlantilla(
  'plantilla-compras-abonos.xlsx',
  'Compras y abonos',
  ['tipo_operacion', 'referencia_documento', 'proveedor', 'fecha', 'referencia_articulo', 'cantidad', 'precio_coste', 'descuento', 'iva'],
  ['COMPRA', 'FAC-0001', 'ID_DEL_PROVEEDOR', '2026-08-05', 'CAZ-NEG-I26-00001', 10, 20, 0, 21],
  'Una referencia documental puede ocupar varias filas. tipo_operacion solo admite COMPRA o ABONO.',
);
