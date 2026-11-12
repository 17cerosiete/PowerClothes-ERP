import { mkdir, access } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const appDir = path.join(root, 'apps', 'PowerClothes-POS');
const outputDir = path.join(root, 'docs', 'comparativas');
const executable = path.join(appDir, 'dist', 'win-unpacked', 'PowerClothes-POS.exe');
const cases = [
  { name: 'menu_punto_venta', reference: 'menu_punto_venta.png' },
  { name: 'menu_almacen', reference: 'menu_almacen.png' },
  { name: 'listado_articulos', reference: 'listado_articulos.png' },
  { name: 'ficha_articulo', reference: 'ficha_articulo.png' },
];

if (process.platform !== 'win32') {
  throw new Error('comparar-ui usa el ejecutable Windows generado por electron-builder y debe ejecutarse en Windows.');
}

await mkdir(outputDir, { recursive: true });
const npmCli = process.env.npm_execpath;
if (!npmCli) throw new Error('No se pudo resolver npm-cli.js desde el proceso actual.');
execFileSync(process.execPath, [npmCli, 'run', 'build'], { cwd: appDir, stdio: 'inherit' });
await access(executable);

await new Promise((resolve, reject) => {
  const child = spawn(executable, ['--ui-test', `--ui-test-output=${outputDir}`], { stdio: 'inherit', windowsHide: true });
  child.once('error', reject);
  child.once('exit', (code) => code === 0 ? resolve() : reject(new Error(`La captura Electron terminó con código ${code}.`)));
});

for (const item of cases) {
  const referencePath = path.join(root, 'docs', 'referencias', item.reference);
  const actualPath = path.join(outputDir, `${item.name}_actual.png`);
  const sideBySidePath = path.join(outputDir, `${item.name}_lado_a_lado.png`);
  const overlayPath = path.join(outputDir, `${item.name}_superpuesta.png`);
  const reference = await sharp(referencePath).png().toBuffer();
  const actual = await sharp(actualPath).png().toBuffer();
  const referenceMeta = await sharp(reference).metadata();
  const actualMeta = await sharp(actual).metadata();
  const width = referenceMeta.width;
  const height = referenceMeta.height;
  if (!width || !height || !actualMeta.width || !actualMeta.height) throw new Error(`Dimensiones inválidas para ${item.name}.`);

  const alignedActual = await sharp(actual)
    .resize(width, height, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .png()
    .toBuffer();
  const halfAlpha = await sharp(alignedActual)
    .removeAlpha()
    .joinChannel(Buffer.alloc(width * height, 128), { raw: { width, height, channels: 1 } })
    .png()
    .toBuffer();

  await sharp({ create: { width: width + actualMeta.width, height: Math.max(height, actualMeta.height), channels: 4, background: '#ffffff' } })
    .composite([{ input: reference, left: 0, top: 0 }, { input: actual, left: width, top: 0 }])
    .png()
    .toFile(sideBySidePath);
  await sharp(reference).composite([{ input: halfAlpha }]).png().toFile(overlayPath);
  console.log(`Comparativa generada: ${item.name}`);
}

console.log(`Comparativas reales guardadas en ${path.relative(root, outputDir)}. La referencia de Parámetros se omitió según la instrucción del usuario.`);
