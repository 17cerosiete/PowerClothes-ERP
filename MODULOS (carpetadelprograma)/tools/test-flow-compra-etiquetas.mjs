import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { randomUUID } from 'node:crypto';

const baseUrl = `http://localhost:${process.env.PORT || 3001}`;
const username = process.env.ADMIN_USERNAME?.trim();
const password = process.env.ADMIN_INITIAL_PASSWORD;
const databaseUrl = process.env.DATABASE_URL;

if (!username || !password || !databaseUrl) {
  throw new Error('Configura ADMIN_USERNAME, ADMIN_INITIAL_PASSWORD y DATABASE_URL en el .env local. No se imprimen ni se solicitan aquí.');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
let compraId;
let proveedorTemporalId;
const articulosTemporales = [];

async function jsonRequest(path, token, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${path} respondió ${response.status}: ${body?.message || 'sin detalle'}`);
  return body;
}

try {
  let proveedor = await prisma.proveedor.findFirst({ where: { activo: true } });
  if (!proveedor) {
    proveedor = await prisma.proveedor.create({ data: { nombre: `Proveedor prueba ${randomUUID()}`, activo: false } });
    proveedorTemporalId = proveedor.id;
  }
  let articuloCalzado = await prisma.articulo.findFirst({
      where: { activo: true, tipoTalla: { clave: 'CAL' }, codigoBarras: { not: null } },
      include: { tipoTalla: true, tallaValor: true, grupo: true, seccion: true, color: true, temporada: true },
      orderBy: { codigoBarras: 'asc' },
    });
  const plantilla = await prisma.plantillaEtiqueta.findFirst({ where: { activa: true }, orderBy: { esPredeterminada: 'desc' } });
  if (!plantilla) throw new Error('No hay una plantilla activa de etiquetas. No se creó ningún registro.');

  if (!articuloCalzado) {
    const [grupo, seccion, color, temporada, tipoTalla] = await Promise.all([
      prisma.grupo.findFirst(), prisma.seccion.findFirst(), prisma.color.findFirst(), prisma.temporada.findFirst(),
      prisma.tipoTalla.findUnique({ where: { clave: 'CAL' } }),
    ]);
    if (!grupo || !seccion || !color || !temporada || !tipoTalla) throw new Error('Faltan catálogos base para crear el artículo CAL temporal.');
    const tallas = await prisma.tallaValor.findMany({ where: { tipoTallaId: tipoTalla.id, activo: true }, orderBy: { valor: 'asc' }, take: 2 });
    if (!tallas.length) throw new Error('La serie CAL no tiene tallas activas para crear el artículo temporal.');
    const marcaPrueba = `FLOW-TEST-${randomUUID()}`;
    for (const [indice, talla] of tallas.entries()) {
      const codigoBarras = `6${randomUUID().replace(/\D/g, '').slice(0, 5)}${indice}`;
      const articulo = await prisma.articulo.create({
        data: {
          codigo: `FT-${randomUUID().replace(/-/g, '').slice(0, 20)}-${indice + 1}`,
          codigoBarras,
          nombreModelo: marcaPrueba,
          precioCoste: 10,
          precioVenta: 20,
          ivaPct: 21,
          stockActual: 0,
          activo: true,
          proveedor: 'Proveedor prueba',
          marca: 'FLOW-TEST',
          grupoId: grupo.id,
          seccionId: seccion.id,
          colorId: color.id,
          tipoTallaId: tipoTalla.id,
          tallaValorId: talla.id,
          temporadaId: temporada.id,
        },
        include: { tipoTalla: true, tallaValor: true, grupo: true, seccion: true, color: true, temporada: true },
      });
      articulosTemporales.push(articulo.id);
      if (!articuloCalzado) articuloCalzado = articulo;
    }
  }

  const login = await jsonRequest('/auth/login', undefined, {
    method: 'POST',
    body: JSON.stringify({ nombreUsuario: username, password }),
  });
  const token = login?.token;
  if (!token) throw new Error('El login local no devolvió token; comprueba el usuario configurado en .env.');

  const family = await jsonRequest(`/articulos/buscar-serie?q=${encodeURIComponent(articuloCalzado.codigoBarras)}`, token);
  if (family.base?.id !== articuloCalzado.id || family.base.tipoTalla?.clave !== 'CAL') {
    throw new Error('La búsqueda de familia no devolvió el artículo CAL esperado.');
  }
  if (!family.tallas.includes(articuloCalzado.tallaValor.valor)) {
    throw new Error('La talla del artículo no aparece en la serie ordenada devuelta por la API.');
  }
  console.log(`Búsqueda de serie: OK (${family.tallas.length} tallas; código y variante resueltos)`);

  const reference = `FLOW-TEST-${randomUUID()}`;
  const compra = await jsonRequest('/compras', token, {
    method: 'POST',
    body: JSON.stringify({
      proveedorId: proveedor.id,
      referencia: reference,
      ivaPct: 21,
      lineas: [{ articuloId: articuloCalzado.id, cantidad: 1, precioCoste: Number(articuloCalzado.precioCoste) }],
    }),
  });
  compraId = compra.id;
  const linea = compra.lineas?.[0];
  if (!compraId || !linea?.id) throw new Error('La API no devolvió compra y línea creadas.');
  console.log('Crear compra temporal: OK');

  const pdfResponse = await fetch(`${baseUrl}/compras/${compraId}/etiquetas.pdf`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ plantillaId: plantilla.id, cantidadesPorLinea: { [linea.id]: 1 } }),
  });
  if (!pdfResponse.ok) {
    const detail = await pdfResponse.json().catch(() => null);
    throw new Error(`Generación de etiquetas respondió ${pdfResponse.status}: ${detail?.message || 'sin detalle'}`);
  }
  const pdf = Buffer.from(await pdfResponse.arrayBuffer());
  if (pdf.subarray(0, 4).toString() !== '%PDF') throw new Error('La respuesta de impresión no es un PDF válido.');
  console.log(`Impresión PDF: OK (${pdf.length} bytes; CAL debe producir ${plantilla.etiquetasPorRegistro} etiqueta(s))`);
} finally {
  if (compraId) {
    await prisma.$transaction([
      prisma.lineaCompra.deleteMany({ where: { compraId } }),
      prisma.compra.delete({ where: { id: compraId } }),
    ]);
    console.log('Limpieza de compra temporal: OK');
  }
  if (proveedorTemporalId) {
    await prisma.proveedor.delete({ where: { id: proveedorTemporalId } });
    console.log('Limpieza de proveedor temporal: OK');
  }
  if (articulosTemporales.length) {
    await prisma.articulo.deleteMany({ where: { id: { in: articulosTemporales } } });
    console.log(`Limpieza de artículos CAL temporales: ${articulosTemporales.length} OK`);
  }
  await prisma.$disconnect();
}
