import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const srcRoot = path.join(root, 'apps', 'PowerClothes-POS', 'src');
const files = [];

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(css|tsx|ts)$/.test(entry.name)) files.push(full);
  }
}

if (existsSync(srcRoot)) walk(srcRoot);

const forbiddenHex = /#[0-9A-Fa-f]{3,8}\b/g;
const radiusRe = /border-radius\s*:\s*(\d*\.?\d+)px/gi;
let errors = [];

for (const file of files) {
  const content = readFileSync(file, 'utf8');
  if (file.endsWith('tokens.css')) continue;

  const hexMatches = [...content.matchAll(forbiddenHex)];
  if (hexMatches.length) {
    errors.push(`${path.relative(root, file)}: colores hex directos no permitidos (${hexMatches[0][0]})`);
  }

  let match;
  while ((match = radiusRe.exec(content)) !== null) {
    const value = Number.parseFloat(match[1]);
    if (value > 2) {
      errors.push(`${path.relative(root, file)}: border-radius ${value}px supera el máximo permitido (2px)`);
    }
  }
}

if (errors.length) {
  console.error('Errores de estilo detectados:');
  for (const err of errors) console.error(`- ${err}`);
  process.exit(1);
}

console.log('lint-estilos OK: no se detectan colores fuera de tokens.css ni border-radius > 2px.');
