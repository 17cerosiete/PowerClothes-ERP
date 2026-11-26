require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/powerclothes?schema=public';
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

/**
 * Semilla de catálogo por tipología.
 * Las secciones actuales son de prueba: este script es reejecutable y no las crea.
 * Cuando haya secciones definitivas, cambia el mapa SECCIONES y vuelve a ejecutarlo.
 */
const SECCIONES = {
  CAM: ['Básica lisa', 'Básica con logotipo', 'Estampada', 'Fantasía'],
  PNT: ['Vaquero', 'Chino', 'Largo', 'Corto'],
};

const LONGITUDES = [
  { clave: 'LARGO', nombre: 'Largo' },
  { clave: 'CORTO', nombre: 'Corto' },
];

function claveDe(nombre) {
  return nombre
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

async function main() {
  for (const longitud of LONGITUDES) {
    await prisma.longitud.upsert({
      where: { clave: longitud.clave },
      update: { nombre: longitud.nombre, activo: true },
      create: longitud,
    });
  }

  for (const [claveSeccion, nombres] of Object.entries(SECCIONES)) {
    const seccion = await prisma.seccion.findUnique({ where: { clave: claveSeccion } });
    if (!seccion) {
      console.warn(`[seed-subtipos] Sección ${claveSeccion} no existe; se omite.`);
      continue;
    }
    for (const nombre of nombres) {
      await prisma.subtipo.upsert({
        where: { seccionId_clave: { seccionId: seccion.id, clave: claveDe(nombre) } },
        update: { nombre, activo: true },
        create: { seccionId: seccion.id, clave: claveDe(nombre), nombre },
      });
    }
  }

  console.log('[seed-subtipos] Subtipos y longitudes listos (idempotente).');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
