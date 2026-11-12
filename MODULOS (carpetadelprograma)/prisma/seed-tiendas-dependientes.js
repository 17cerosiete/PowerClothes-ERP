require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/powerclothes?schema=public';
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🏪 Creando tiendas...');
  
  const tiendas = [
    { codigo: 'HUNGARO', nombre: 'Hungaro', direccion: '', telefono: '', email: '', cif: '', pieTicket: '', activa: true },
    { codigo: 'AKUA', nombre: 'AKUA', direccion: '', telefono: '', email: '', cif: '', pieTicket: '', activa: true },
  ];

  for (const tienda of tiendas) {
    await prisma.tienda.upsert({
      where: { codigo: tienda.codigo },
      update: {},
      create: tienda,
    });
    console.log(`  ✓ ${tienda.codigo} - ${tienda.nombre}`);
  }

  console.log('\n👤 Creando dependientes...');

  const dependientes = [
    { codigo: '01', nombre: 'Dependiente 01', activo: true },
    { codigo: '02', nombre: 'Dependiente 02', activo: true },
    { codigo: '03', nombre: 'Dependiente 03', activo: true },
  ];

  for (const dep of dependientes) {
    await prisma.dependiente.upsert({
      where: { codigo: dep.codigo },
      update: {},
      create: dep,
    });
    console.log(`  ✓ ${dep.codigo} - ${dep.nombre}`);
  }

  console.log('\n✅ Datos maestros creados correctamente');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
