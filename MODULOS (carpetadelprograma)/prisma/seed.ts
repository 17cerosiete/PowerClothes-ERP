import { PrismaClient } from '@prisma/client';
import { randomBytes, scryptSync } from 'node:crypto';

const prisma = new PrismaClient();

async function main() {
  const adminUsername = process.env.ADMIN_USERNAME?.trim();
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD;
  const tiposIva = [
    { clave: 'IVA0', nombre: 'IVA 0 %', porcentaje: 0 },
    { clave: 'IVA10', nombre: 'IVA 10 %', porcentaje: 10 },
    { clave: 'IVA21', nombre: 'IVA 21 %', porcentaje: 21 },
  ];
  const grupos = [
    { clave: 'H', nombre: 'Hombre' },
    { clave: 'M', nombre: 'Mujer' },
  ];

  const secciones = [
    { clave: 'CAZ', nombre: 'Cazadora' },
    { clave: 'CAM', nombre: 'Camisa' },
    { clave: 'PNT', nombre: 'Pantalón' },
    { clave: 'VST', nombre: 'Vestido' },
    { clave: 'ZAP', nombre: 'Calzado' },
  ];

  const colores = [
    { clave: 'NEG', nombre: 'Negro' },
    { clave: 'BLA', nombre: 'Blanco' },
    { clave: 'AZU', nombre: 'Azul' },
    { clave: 'ROJ', nombre: 'Rojo' },
    { clave: 'VER', nombre: 'Verde' },
    { clave: 'GRA', nombre: 'Gris' },
  ];

  const temporadas = [
    { clave: 'I26', nombre: 'Invierno 2026' },
    { clave: 'V26', nombre: 'Verano 2026' },
  ];

  const tipoTallas = [
    { clave: 'AME', nombre: 'Americano Pequeño' },
    { clave: 'AMG', nombre: 'Americano Grande' },
    { clave: 'CAL', nombre: 'Calzado' },
    { clave: 'NUM', nombre: 'Números' },
    { clave: 'LR', nombre: 'Letras Romanas' },
    { clave: 'U', nombre: 'Única' },
  ];

  for (const item of tiposIva) {
    await prisma.tipoIva.upsert({ where: { clave: item.clave }, update: item, create: item });
  }

  if (adminUsername && adminPassword) {
    const existente = await prisma.usuario.findUnique({ where: { nombreUsuario: adminUsername } });
    if (!existente) {
      const sal = randomBytes(16).toString('hex');
      const passwordHash = `scrypt:${sal}:${scryptSync(adminPassword, sal, 64).toString('hex')}`;
      await prisma.usuario.create({
        data: { nombre: 'Administrador inicial', nombreUsuario: adminUsername, rol: 'administrador', passwordHash, activo: true },
      });
    }
  }

  for (const item of grupos) {
    await prisma.grupo.upsert({
      where: { clave: item.clave },
      update: item,
      create: item,
    });
  }

  for (const item of secciones) {
    await prisma.seccion.upsert({
      where: { clave: item.clave },
      update: item,
      create: item,
    });
  }

  for (const item of colores) {
    await prisma.color.upsert({
      where: { clave: item.clave },
      update: item,
      create: item,
    });
  }

  for (const item of temporadas) {
    await prisma.temporada.upsert({
      where: { clave: item.clave },
      update: item,
      create: item,
    });
  }

  for (const tipo of tipoTallas) {
    const created = await prisma.tipoTalla.upsert({
      where: { clave: tipo.clave },
      update: tipo,
      create: tipo,
    });

    const valuesByType: Record<string, string[]> = {
      AME: ['25', '26', '27', '28', '29', '30', '31', '32', '33', '34', '36', '38', '40', '42', '44', '46', '48'],
      AMG: ['32', '34', '36', '38', '40', '42', '44', '46', '48', '50', '52', '54', '56', '58', '60'],
      CAL: ['35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46', '47', '48'],
      NUM: ['3', '4', '5', '6', '7', '8', '9', '10'],
      LR: ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'XXXXL'],
      U: ['ÚNICA'],
    };

    const values = valuesByType[tipo.clave] ?? ['ÚNICA'];

    for (const valor of values) {
      await prisma.tallaValor.upsert({
        where: {
          tipoTallaId_valor: {
            tipoTallaId: created.id,
            valor,
          },
        },
        update: { valor },
        create: {
          valor,
          tipoTallaId: created.id,
        },
      });
    }
  }

  const existing = await prisma.articulo.findFirst();
  if (!existing) {
    const grupo = await prisma.grupo.findUniqueOrThrow({ where: { clave: 'H' } });
    const seccion = await prisma.seccion.findUniqueOrThrow({ where: { clave: 'CAZ' } });
    const color = await prisma.color.findUniqueOrThrow({ where: { clave: 'NEG' } });
    const tipo = await prisma.tipoTalla.findUniqueOrThrow({ where: { clave: 'AME' } });
    const talla = await prisma.tallaValor.findFirstOrThrow({ where: { tipoTallaId: tipo.id } });
    const temporada = await prisma.temporada.findUniqueOrThrow({ where: { clave: 'I26' } });

    const articulo = await prisma.articulo.create({
      data: {
        codigo: 'CAZ-NEG-I26-00001',
        nombreModelo: 'Cazadora Básica',
        descripcion: 'Modelo base para catálogo inicial',
        precioCoste: 20,
        margenPct: 50,
        precioVenta: 30,
        ivaPct: 21,
        stockActual: 10,
        activo: true,
        grupoId: grupo.id,
        seccionId: seccion.id,
        colorId: color.id,
        tipoTallaId: tipo.id,
        tallaValorId: talla.id,
        temporadaId: temporada.id,
      },
    });
    await prisma.movimientoStock.create({
      data: { articuloId: articulo.id, tipo: 'ENTRADA', cantidad: 10, motivo: 'Stock inicial de demostración', referencia: 'SEED' },
    });
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
