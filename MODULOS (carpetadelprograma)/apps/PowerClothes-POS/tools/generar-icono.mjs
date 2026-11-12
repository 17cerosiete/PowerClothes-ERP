import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pngToIco from 'png-to-ico';
import sharp from 'sharp';

const appRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const sourcePath = path.join(appRoot, 'public', 'assets', 'marca', 'logo-oficial.svg');
const outputPath = path.join(appRoot, 'public', 'assets', 'marca', 'logo-oficial.ico');
const svg = await readFile(sourcePath);
const png = await sharp(svg)
  .resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toBuffer();

await writeFile(outputPath, await pngToIco(png));
console.log(`Icono generado: ${path.relative(appRoot, outputPath)}`);
