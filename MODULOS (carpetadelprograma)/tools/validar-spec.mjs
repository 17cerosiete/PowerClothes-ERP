import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const spec = JSON.parse(readFileSync(new URL('../apps/PowerClothes-POS/src/spec/estructura.json', import.meta.url), 'utf8'));
const error = (message) => { throw new Error(`SPEC inválido: ${message}`); };

if (!Array.isArray(spec.modulos) || spec.modulos.length === 0) error('no hay módulos registrados');
if (!Array.isArray(spec.plantillas) || !Array.isArray(spec.pantallas)) error('faltan plantillas o pantallas registradas');
if (!spec.modulos.some((modulo) => modulo.clave === spec.inicio)) error(`el módulo inicial ${spec.inicio} no existe`);

const plantillas = new Set(spec.plantillas);
const atajos = new Set();
const rutasMenu = new Set();
const clavesModulo = new Set();

function validarMenu(menu, nombre) {
  if (!Array.isArray(menu)) error(`${nombre}: falta el menú`);
  const teclas = new Set();
  for (const item of menu) {
    if (!item.tecla || !item.titulo) error(`${nombre}: cada línea requiere tecla y título`);
    if (teclas.has(item.tecla)) error(`${nombre}: tecla repetida ${item.tecla}`);
    teclas.add(item.tecla);

    if (!/^F(?:[1-9]|1[0-3])$/.test(item.tecla)) error(`${nombre}: tecla no permitida ${item.tecla}`);
    if (item.pendiente) continue;
    if (!item.ruta && !item.submenu) error(`${nombre}: ${item.titulo} no tiene ruta ni submenú ni está pendiente`);
    if (item.ruta) rutasMenu.add(item.ruta);
    if (item.submenu) validarMenu(item.submenu, `${nombre}/${item.titulo}`);
  }
}

for (const modulo of spec.modulos) {
  if (!modulo.clave || !modulo.titulo || !modulo.icono || !modulo.imagen) error('un módulo carece de clave, título, icono o imagen');
  if (clavesModulo.has(modulo.clave)) error(`módulo repetido ${modulo.clave}`);
  clavesModulo.add(modulo.clave);
  if (!/^Alt\+[1-6]$/.test(modulo.atajo)) error(`${modulo.titulo}: atajo inválido ${modulo.atajo}`);
  if (atajos.has(modulo.atajo)) error(`atajo global repetido ${modulo.atajo}`);
  atajos.add(modulo.atajo);
  validarMenu(modulo.menu, modulo.titulo);
}

const pantallas = new Map();
for (const pantalla of spec.pantallas) {
  if (!pantalla.ruta) error('pantalla sin ruta');
  if (pantallas.has(pantalla.ruta)) error(`pantalla duplicada ${pantalla.ruta}`);
  if (!plantillas.has(pantalla.plantilla)) error(`${pantalla.ruta}: plantilla desconocida ${pantalla.plantilla}`);
  if (typeof pantalla.esc !== 'string' || pantalla.esc.trim().length === 0) error(`${pantalla.ruta}: falta definir comportamiento de Esc`);
  pantallas.set(pantalla.ruta, pantalla);
}

for (const ruta of rutasMenu) {
  if (!pantallas.has(ruta)) error(`ruta de menú sin pantalla registrada: ${ruta}`);
}

const srcRoot = fileURLToPath(new URL('../apps/PowerClothes-POS/src', import.meta.url));
function validarRegistroUnico(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      validarRegistroUnico(file);
      continue;
    }
    if (!/\.tsx?$/.test(entry.name) || file.endsWith(`${path.sep}components${path.sep}Shell.tsx`) || file.endsWith(`${path.sep}components${path.sep}common${path.sep}ModuleButton.tsx`)) continue;
    const source = readFileSync(file, 'utf8');
    if (/import\s*\{[^}]*\bModuleButton\b[^}]*\}\s*from/.test(source)) {
      error(`navegación de módulos definida fuera de Shell/estructura.json: ${path.relative(srcRoot, file)}`);
    }
  }
}
validarRegistroUnico(srcRoot);

console.log(`SPEC válido: ${spec.modulos.length} módulos, ${rutasMenu.size} rutas de menú, ${pantallas.size} pantallas registradas.`);
