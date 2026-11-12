require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const seriesTallas = require('./series-tallas.data.js');

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/power_clop_erp?schema=public';
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  for (const serie of seriesTallas) {
    const tipo = await prisma.tipoTalla.upsert({
      where: { clave: serie.clave },
      update: { nombre: serie.nombre },
      create: { clave: serie.clave, nombre: serie.nombre },
    });

    if (serie.valores.length === 0) {
      console.log(`${serie.clave}: creada sin lista; se conservan valores manuales existentes.`);
      continue;
    }

    const valoresDeseados = new Set(serie.valores);
    const valoresExistentes = await prisma.tallaValor.findMany({ where: { tipoTallaId: tipo.id } });
    for (const valor of serie.valores) {
      await prisma.tallaValor.upsert({
        where: { tipoTallaId_valor: { tipoTallaId: tipo.id, valor } },
        update: { activo: true },
        create: { tipoTallaId: tipo.id, valor, activo: true },
      });
    }
    const valoresRetirados = valoresExistentes.filter((valor) => !valoresDeseados.has(valor.valor));
    if (valoresRetirados.length) {
      await prisma.tallaValor.updateMany({
        where: { id: { in: valoresRetirados.map((valor) => valor.id) } },
        data: { activo: false },
      });
    }

    const seriesExistentes = await prisma.seriesTallaValor.findMany({ where: { tipoTallaId: tipo.id } });
    const seriesMantenidas = new Set();
    for (const [orden, etiqueta] of serie.valores.entries()) {
      const existente = seriesExistentes.find((item) => item.etiqueta === etiqueta);
      if (existente) {
        seriesMantenidas.add(existente.id);
        await prisma.seriesTallaValor.update({ where: { id: existente.id }, data: { orden, activa: true } });
      } else {
        const creado = await prisma.seriesTallaValor.create({ data: { tipoTallaId: tipo.id, etiqueta, orden, activa: true } });
        seriesMantenidas.add(creado.id);
      }
    }
    const seriesRetiradas = seriesExistentes.filter((item) => !seriesMantenidas.has(item.id));
    if (seriesRetiradas.length) {
      await prisma.seriesTallaValor.updateMany({
        where: { id: { in: seriesRetiradas.map((item) => item.id) } },
        data: { activa: false },
      });
    }
    console.log(`${serie.clave}: ${serie.valores.length} tallas activas.`);
  }
}

main()
  .catch((error) => {
    console.error('Error sincronizando series de tallas:', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
