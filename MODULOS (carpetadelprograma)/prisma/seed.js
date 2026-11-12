require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { randomBytes, scryptSync } = require('node:crypto');
const seriesTallas = require('./series-tallas.data.js');

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/power_clop_erp?schema=public';
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function upsertCatalog() {
  const tiposIva = [
    { clave: 'IVA0', nombre: 'IVA 0 %', porcentaje: 0 },
    { clave: 'IVA10', nombre: 'IVA 10 %', porcentaje: 10 },
    { clave: 'IVA21', nombre: 'IVA 21 %', porcentaje: 21 },
  ];
  const grupos = [
    { clave: 'H', nombre: 'Hombre' },
    { clave: 'M', nombre: 'Mujer' },
    { clave: 'N', nombre: 'Niño' },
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
    { clave: 'MOR', nombre: 'Moro' },
  ];
  const temporadas = [
    { clave: 'I26', nombre: 'Invierno 2026' },
    { clave: 'V26', nombre: 'Verano 2026' },
    { clave: 'O25', nombre: 'Otoño 2025' },
  ];

  for (const item of tiposIva) {
    const existing = await prisma.tipoIva.findUnique({ where: { clave: item.clave } });
    if (existing) {
      await prisma.tipoIva.update({ where: { id: existing.id }, data: item });
    } else {
      await prisma.tipoIva.create({ data: item });
    }
  }

  for (const item of grupos) {
    const existing = await prisma.grupo.findUnique({ where: { clave: item.clave } });
    if (existing) {
      await prisma.grupo.update({ where: { id: existing.id }, data: item });
    } else {
      await prisma.grupo.create({ data: item });
    }
  }

  for (const item of secciones) {
    const existing = await prisma.seccion.findUnique({ where: { clave: item.clave } });
    if (existing) {
      await prisma.seccion.update({ where: { id: existing.id }, data: item });
    } else {
      await prisma.seccion.create({ data: item });
    }
  }

  for (const item of colores) {
    const existing = await prisma.color.findUnique({ where: { clave: item.clave } });
    if (existing) {
      await prisma.color.update({ where: { id: existing.id }, data: item });
    } else {
      await prisma.color.create({ data: item });
    }
  }

  for (const item of temporadas) {
    const existing = await prisma.temporada.findUnique({ where: { clave: item.clave } });
    if (existing) {
      await prisma.temporada.update({ where: { id: existing.id }, data: item });
    } else {
      await prisma.temporada.create({ data: item });
    }
  }

  for (const tipo of seriesTallas) {
    const existingTT = await prisma.tipoTalla.findUnique({ where: { clave: tipo.clave } });
    let tipoTallaId;
    if (existingTT) {
      tipoTallaId = existingTT.id;
      await prisma.tipoTalla.update({ where: { id: tipoTallaId }, data: { nombre: tipo.nombre } });
    } else {
      const created = await prisma.tipoTalla.create({ data: { clave: tipo.clave, nombre: tipo.nombre } });
      tipoTallaId = created.id;
    }

    if (tipo.valores.length === 0) continue;

    const valoresDeseados = new Set(tipo.valores);
    const valoresExistentes = await prisma.tallaValor.findMany({ where: { tipoTallaId } });
    for (const valor of tipo.valores) {
      await prisma.tallaValor.upsert({
        where: { tipoTallaId_valor: { tipoTallaId, valor } },
        update: { activo: true },
        create: { valor, tipoTallaId, activo: true },
      });
    }
    const valoresFueraDeSerie = valoresExistentes.filter((valor) => !valoresDeseados.has(valor.valor));
    if (valoresFueraDeSerie.length) {
      await prisma.tallaValor.updateMany({ where: { id: { in: valoresFueraDeSerie.map((valor) => valor.id) } }, data: { activo: false } });
    }

    const seriesExistentes = await prisma.seriesTallaValor.findMany({ where: { tipoTallaId } });
    const seriesMantenidas = new Set();
    for (const [orden, valor] of tipo.valores.entries()) {
      const existente = seriesExistentes.find((item) => item.etiqueta === valor);
      if (existente) {
        seriesMantenidas.add(existente.id);
        await prisma.seriesTallaValor.update({ where: { id: existente.id }, data: { orden, activa: true } });
      } else {
        const creada = await prisma.seriesTallaValor.create({ data: { etiqueta: valor, tipoTallaId, activa: true, orden } });
        seriesMantenidas.add(creada.id);
      }
    }
    const seriesRetiradas = seriesExistentes.filter((item) => !seriesMantenidas.has(item.id));
    if (seriesRetiradas.length) {
      await prisma.seriesTallaValor.updateMany({ where: { id: { in: seriesRetiradas.map((item) => item.id) } }, data: { activa: false } });
    }
  }

  // Tiendas
  const tiendas = [
    { codigo: 'TIENDA-01', nombre: 'HAHLO', direccion: 'AVENIDA DE LEVANTE 55 BAJO', telefono: null, email: null, cif: '29048326Q', pieTicket: null, activa: true },
    { codigo: 'TIENDA-02', nombre: 'AKUA MODA MUJER', direccion: 'AVENIDA DE LEVANTE 55 BAJO', telefono: null, email: null, cif: '29048326Q', pieTicket: null, activa: true },
  ];

  for (const t of tiendas) {
    const existing = await prisma.tienda.findUnique({ where: { codigo: t.codigo } });
    if (existing) {
      await prisma.tienda.update({ where: { id: existing.id }, data: t });
    } else {
      await prisma.tienda.create({ data: t });
    }
  }

  // Plantilla etiqueta 1 precio
  const plantillaData = {
    codigo: 'ETIQUETA-1-PRECIO',
    nombre: 'Etiqueta 1 Precio',
    descripcion: 'Plantilla provisional pendiente de confirmar con etiqueta real (archivo etiqueta_1_precio.4lb)',
    activa: true,
    esPredeterminada: true,
    tipoCodigoBarras: 'CODE39',
    anchoMM: 48.5,
    altoMM: 25.4,
    margenXMM: 0,
    margenYMM: 0,
    separacionXMM: 0,
    separacionYMM: 0,
    etiquetasPorHoja: 44,
    columnas: 4,
    filas: 11,
    empezarDesde: 1,
    calibracionXMM: 0,
    calibracionYMM: 0,
    fuentePrincipal: 'Arial',
    etiquetasPorRegistro: 2,
  };

  const existingPlantilla = await prisma.plantillaEtiqueta.findUnique({ where: { codigo: 'ETIQUETA-1-PRECIO' } });
  let plantilla;
  if (existingPlantilla) {
    plantilla = await prisma.plantillaEtiqueta.update({
      where: { id: existingPlantilla.id },
      data: plantillaData,
    });
    await prisma.elementoEtiqueta.deleteMany({ where: { plantillaId: existingPlantilla.id } });
  } else {
    plantilla = await prisma.plantillaEtiqueta.create({ data: plantillaData });
  }

  const elementos = [
    { tipo: 'TEXTO', campoEnlazado: null, textoEstatico: 'Etiqueta13', fuente: 'Arial', tamano: 10, negrita: false, posXMM: 5, posYMM: 5, alineacion: 'izquierda', orden: 1 },
    { tipo: 'TEXTO', campoEnlazado: 'talla', textoEstatico: null, fuente: 'Bodoni MT', tamano: 14, negrita: true, posXMM: 5, posYMM: 15, alineacion: 'izquierda', orden: 2 },
    { tipo: 'TEXTO', campoEnlazado: 'codigoBarras', textoEstatico: null, fuente: 'Arial Black', tamano: 10, negrita: false, posXMM: 5, posYMM: 40, alineacion: 'centro', orden: 3 },
    { tipo: 'CODIGO_BARRAS', campoEnlazado: 'codigoBarras', textoEstatico: null, fuente: '3 of 9 Barcode', tamano: 20, negrita: false, posXMM: 10, posYMM: 50, alineacion: 'centro', anchoMM: 30, altoMM: 15, orden: 4 },
    { tipo: 'TEXTO', campoEnlazado: 'codigo', textoEstatico: null, fuente: 'Bodoni MT', tamano: 10, negrita: false, posXMM: 5, posYMM: 70, alineacion: 'izquierda', orden: 5 },
    { tipo: 'TEXTO', campoEnlazado: null, textoEstatico: 'Etiqueta3', fuente: 'Book Antiqua', tamano: 10, negrita: false, posXMM: 5, posYMM: 80, alineacion: 'izquierda', orden: 6 },
    { tipo: 'TEXTO', campoEnlazado: null, textoEstatico: 'Etiqueta2 + Etiqueta66 + Etiqueta9 (marca + modelo C.F. + color)', fuente: 'Bodoni MT', tamano: 10, negrita: false, posXMM: 5, posYMM: 90, alineacion: 'izquierda', orden: 7 },
    { tipo: 'TEXTO', campoEnlazado: null, textoEstatico: 'Etiqueta19', fuente: 'Bodoni MT', tamano: 10, negrita: false, posXMM: 5, posYMM: 100, alineacion: 'izquierda', orden: 8 },
    { tipo: 'TEXTO', campoEnlazado: 'precioVenta', textoEstatico: null, fuente: 'Leelawadee UI', tamano: 12, negrita: true, posXMM: 5, posYMM: 110, alineacion: 'izquierda', orden: 9 },
  ];

  for (const elem of elementos) {
    await prisma.elementoEtiqueta.create({
      data: { ...elem, plantillaId: plantilla.id },
    });
  }

  console.log(`Plantilla etiqueta creada: ${plantilla.nombre} con ${elementos.length} elementos`);

}

async function upsertArticle() {
  const existing = await prisma.articulo.findFirst();
  if (existing) return;

  const grupo = await prisma.grupo.findUniqueOrThrow({ where: { clave: 'H' } });
  const seccion = await prisma.seccion.findUniqueOrThrow({ where: { clave: 'CAZ' } });
  const color = await prisma.color.findUniqueOrThrow({ where: { clave: 'NEG' } });
  const tipo = await prisma.tipoTalla.findUniqueOrThrow({ where: { clave: 'LR' } });
  const talla = await prisma.tallaValor.findFirstOrThrow({ where: { tipoTallaId: tipo.id, activo: true } });
  const temporada = await prisma.temporada.findUniqueOrThrow({ where: { clave: 'I26' } });

  const articulo = await prisma.articulo.create({
    data: {
      codigo: 'CAZ-NEG-I26-00001',
      codigoBarras: '659723',
      nombreModelo: 'Cazadora Básica',
      descripcion: 'Modelo base para catálogo inicial',
      precioCoste: 20,
      margenPct: 50,
      precioVenta: 30,
      ivaPct: 21,
      stockActual: 10,
      activo: true,
      proveedor: 'Proveedor base',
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

async function upsertCaja() {
  const tienda1 = await prisma.tienda.findUnique({ where: { codigo: 'TIENDA-01' } });
  const existing = await prisma.caja.findUnique({ where: { codigo: 'CAJA-01' } });
  if (!existing) {
    await prisma.caja.create({
      data: { codigo: 'CAJA-01', nombre: 'Caja Principal', activa: true, tiendaId: tienda1?.id },
    });
  }
}

async function createInitialAdmin() {
  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_INITIAL_PASSWORD;
  if (!username || !password) return;
  const existing = await prisma.usuario.findUnique({ where: { nombreUsuario: username } });
  if (existing) return;
  const salt = randomBytes(16).toString('hex');
  const passwordHash = `scrypt:${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
  await prisma.usuario.create({
    data: { nombre: 'Administrador inicial', nombreUsuario: username, rol: 'administrador', passwordHash, activo: true },
  });
}

async function main() {
  await upsertCatalog();
  await createInitialAdmin();
  await upsertCaja();
  await upsertArticle();
  console.log('Catalog seed completed successfully.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
