'use strict';

/**
 * Preparación de la base de datos del servidor PowerClothes.
 *
 * Este script se ejecuta con ELECTRON_RUN_AS_NODE=1 desde la ventana de
 * PowerClothes-Server. No necesita Node.js instalado en el equipo.
 *
 * Modos:
 *   check      Comprueba si la base está creada y si existe algún administrador.
 *   provision  Crea el usuario/base de PostgreSQL, aplica migraciones y crea
 *              el primer administrador y los datos mínimos.
 *
 * El resultado se escribe en el archivo indicado en config.resultPath.
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Client } = require('pg');

const configPath = process.argv[2];
if (!configPath) {
  console.error('Falta la ruta del archivo de configuración.');
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, ''));

function log(message) {
  process.stdout.write(`${message}\n`);
}

function writeResult(result) {
  if (!config.resultPath) return;
  fs.mkdirSync(path.dirname(config.resultPath), { recursive: true });
  fs.writeFileSync(config.resultPath, JSON.stringify(result, null, 2), 'utf8');
}

function readTextFile(filePath) {
  const buffer = fs.readFileSync(filePath);
  if (buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.toString('utf16le').replace(/^\uFEFF/, '');
  }
  return buffer.toString('utf8').replace(/^\uFEFF/, '');
}

function quoteIdent(value) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(String(value))) {
    throw new Error(`Nombre de PostgreSQL no válido: ${value}`);
  }
  return `"${value}"`;
}

function quoteLiteral(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function buildConnectionString({ host, port, user, password, database }) {
  const userPart = encodeURIComponent(user);
  const passwordPart = encodeURIComponent(password);
  return `postgresql://${userPart}:${passwordPart}@${host}:${port}/${database}?schema=public`;
}

async function connect(configConnection) {
  const client = new Client({
    ...configConnection,
    connectionTimeoutMillis: 8000,
    statement_timeout: 120000,
  });
  await client.connect();
  return client;
}

async function checkDatabase() {
  if (!config.databaseUrl) {
    return { ok: true, needsSetup: true, reason: 'env' };
  }

  let client;
  try {
    client = await connect({ connectionString: config.databaseUrl });
    const table = await client.query(`SELECT to_regclass('public."Usuario"') AS usuario`);
    if (!table.rows[0]?.usuario) {
      return { ok: true, needsSetup: true, reason: 'schema' };
    }

    const count = await client.query('SELECT COUNT(*)::int AS total FROM "Usuario"');
    const adminCount = count.rows[0]?.total ?? 0;
    if (adminCount === 0) {
      return { ok: true, needsSetup: true, reason: 'admin' };
    }

    return { ok: true, needsSetup: false, adminCount };
  } catch (error) {
    const code = error.code;
    let reason = 'db-error';
    if (code === '3D000') reason = 'database-missing';
    else if (code === '28P01' || code === '28000') reason = 'db-auth';
    else if (code === 'ECONNREFUSED' || code === 'ETIMEDOUT' || code === 'ENOTFOUND') reason = 'db-unreachable';
    return {
      ok: true,
      needsSetup: true,
      reason,
      code: code || null,
      error: error.message,
    };
  } finally {
    if (client) await client.end().catch(() => {});
  }
}

async function ensureRoleAndDatabase() {
  const admin = await connect({
    host: config.host,
    port: config.port,
    user: config.superuser,
    password: config.superuserPassword,
    database: 'postgres',
  });

  try {
    log('Comprobando usuario de PostgreSQL...');
    const role = await admin.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [config.appUser]);
    if (role.rowCount === 0) {
      log(`Creando usuario de PostgreSQL "${config.appUser}"...`);
      await admin.query(
        `CREATE ROLE ${quoteIdent(config.appUser)} LOGIN PASSWORD ${quoteLiteral(config.appPassword)} NOSUPERUSER NOCREATEDB NOCREATEROLE`,
      );
    } else {
      log(`Actualizando contraseña del usuario "${config.appUser}"...`);
      await admin.query(
        `ALTER ROLE ${quoteIdent(config.appUser)} WITH LOGIN PASSWORD ${quoteLiteral(config.appPassword)} NOSUPERUSER NOCREATEDB NOCREATEROLE`,
      );
    }

    log('Comprobando base de datos...');
    const database = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [config.database]);
    if (database.rowCount === 0) {
      log(`Creando base de datos "${config.database}"...`);
      await admin.query(
        `CREATE DATABASE ${quoteIdent(config.database)} OWNER ${quoteIdent(config.appUser)}`,
      );
    } else {
      const owner = await admin.query(
        'SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname = $1',
        [config.database],
      );
      if (owner.rows[0]?.owner !== config.appUser) {
        log(`Asignando la base "${config.database}" al usuario "${config.appUser}"...`);
        await admin.query(
          `ALTER DATABASE ${quoteIdent(config.database)} OWNER TO ${quoteIdent(config.appUser)}`,
        );
      }
    }
  } finally {
    await admin.end().catch(() => {});
  }
}

function findPrismaPath(relativePath) {
  const candidates = [
    path.join(__dirname, 'prisma', relativePath),
    path.join(__dirname, '..', '..', '..', 'prisma', relativePath),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

async function applyMigrations() {
  const migrationsDir = findPrismaPath('migrations');
  if (!migrationsDir) {
    throw new Error('No se encontró la carpeta de migraciones de Prisma.');
  }

  const client = await connect({
    host: config.host,
    port: config.port,
    user: config.appUser,
    password: config.appPassword,
    database: config.database,
  });

  let appliedCount = 0;
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        "id" VARCHAR(36) PRIMARY KEY NOT NULL,
        "checksum" VARCHAR(64) NOT NULL,
        "finished_at" TIMESTAMPTZ,
        "migration_name" VARCHAR(255) NOT NULL,
        "logs" TEXT,
        "rolled_back_at" TIMESTAMPTZ,
        "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "applied_steps_count" INTEGER NOT NULL DEFAULT 0
      )
    `);

    const applied = new Set(
      (await client.query('SELECT migration_name FROM "_prisma_migrations"')).rows.map(
        (row) => row.migration_name,
      ),
    );

    const migrations = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    for (const migration of migrations) {
      if (applied.has(migration)) continue;

      const sqlPath = path.join(migrationsDir, migration, 'migration.sql');
      if (!fs.existsSync(sqlPath)) continue;

      log(`Aplicando migración ${migration}...`);
      const sql = readTextFile(sqlPath);
      const checksum = crypto
        .createHash('sha256')
        .update(Buffer.from(sql, 'utf8'))
        .digest('hex');

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          `INSERT INTO "_prisma_migrations"
            ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count")
           VALUES ($1, $2, now(), $3, NULL, NULL, now(), 1)`,
          [crypto.randomUUID(), checksum, migration],
        );
        await client.query('COMMIT');
        appliedCount += 1;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw new Error(`Error en la migración ${migration}: ${error.message}`);
      }
    }
  } finally {
    await client.end().catch(() => {});
  }

  return appliedCount;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

async function upsertCatalogs(prisma) {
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
    await prisma.tipoIva.upsert({
      where: { clave: item.clave },
      update: { nombre: item.nombre, porcentaje: item.porcentaje },
      create: item,
    });
  }
  for (const item of grupos) {
    await prisma.grupo.upsert({
      where: { clave: item.clave },
      update: { nombre: item.nombre },
      create: item,
    });
  }
  for (const item of secciones) {
    await prisma.seccion.upsert({
      where: { clave: item.clave },
      update: { nombre: item.nombre },
      create: item,
    });
  }
  for (const item of colores) {
    await prisma.color.upsert({
      where: { clave: item.clave },
      update: { nombre: item.nombre },
      create: item,
    });
  }
  for (const item of temporadas) {
    await prisma.temporada.upsert({
      where: { clave: item.clave },
      update: { nombre: item.nombre },
      create: item,
    });
  }

  const seriesPath = findPrismaPath('series-tallas.data.js');
  if (seriesPath) {
    const seriesTallas = require(seriesPath);
    for (const tipo of seriesTallas) {
      const tipoTalla = await prisma.tipoTalla.upsert({
        where: { clave: tipo.clave },
        update: { nombre: tipo.nombre },
        create: { clave: tipo.clave, nombre: tipo.nombre },
      });

      if (!tipo.valores?.length) continue;

      const deseados = new Set(tipo.valores);
      const existentes = await prisma.tallaValor.findMany({
        where: { tipoTallaId: tipoTalla.id },
      });
      for (const valor of tipo.valores) {
        await prisma.tallaValor.upsert({
          where: { tipoTallaId_valor: { tipoTallaId: tipoTalla.id, valor } },
          update: { activo: true },
          create: { valor, tipoTallaId: tipoTalla.id, activo: true },
        });
      }
      const sobrantes = existentes.filter((valor) => !deseados.has(valor.valor));
      if (sobrantes.length) {
        await prisma.tallaValor.updateMany({
          where: { id: { in: sobrantes.map((valor) => valor.id) } },
          data: { activo: false },
        });
      }

      const seriesExistentes = await prisma.seriesTallaValor.findMany({
        where: { tipoTallaId: tipoTalla.id },
      });
      const mantenidas = new Set();
      for (const [orden, valor] of tipo.valores.entries()) {
        const existente = seriesExistentes.find((item) => item.etiqueta === valor);
        if (existente) {
          mantenidas.add(existente.id);
          await prisma.seriesTallaValor.update({
            where: { id: existente.id },
            data: { orden, activa: true },
          });
        } else {
          const creada = await prisma.seriesTallaValor.create({
            data: { etiqueta: valor, tipoTallaId: tipoTalla.id, activa: true, orden },
          });
          mantenidas.add(creada.id);
        }
      }
      const retiradas = seriesExistentes.filter((item) => !mantenidas.has(item.id));
      if (retiradas.length) {
        await prisma.seriesTallaValor.updateMany({
          where: { id: { in: retiradas.map((item) => item.id) } },
          data: { activa: false },
        });
      }
    }
  }
}

async function seed(prisma) {
  await upsertCatalogs(prisma);

  log('Creando administrador...');
  const passwordHash = hashPassword(config.adminPassword);
  const existingAdmin = await prisma.usuario.findFirst({
    where: { nombreUsuario: { equals: config.adminUsername, mode: 'insensitive' } },
  });
  if (existingAdmin) {
    await prisma.usuario.update({
      where: { id: existingAdmin.id },
      data: {
        nombre: config.adminName,
        nombreUsuario: config.adminUsername,
        rol: 'administrador',
        passwordHash,
        activo: true,
      },
    });
  } else {
    await prisma.usuario.create({
      data: {
        nombre: config.adminName,
        nombreUsuario: config.adminUsername,
        rol: 'administrador',
        passwordHash,
        activo: true,
      },
    });
  }

  let tienda = await prisma.tienda.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!tienda) {
    log('Creando tienda inicial...');
    tienda = await prisma.tienda.create({
      data: {
        codigo: config.storeCode || 'TIENDA-01',
        nombre: config.storeName || 'Mi tienda',
        activa: true,
      },
    });
  }

  const cajas = await prisma.caja.count();
  if (cajas === 0) {
    log('Creando caja inicial...');
    await prisma.caja.create({
      data: {
        codigo: 'CAJA-01',
        nombre: 'Caja Principal',
        activa: true,
        tiendaId: tienda.id,
      },
    });
  }
}

async function provisionDatabase() {
  const required = [
    'host',
    'port',
    'superuser',
    'superuserPassword',
    'database',
    'appUser',
    'appPassword',
    'adminName',
    'adminUsername',
    'adminPassword',
  ];
  for (const key of required) {
    if (config[key] === undefined || config[key] === null || config[key] === '') {
      throw new Error(`Falta el dato "${key}" para preparar la base de datos.`);
    }
  }

  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(config.appUser)) {
    throw new Error('El usuario de base de datos no es válido.');
  }
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(config.database)) {
    throw new Error('El nombre de la base de datos no es válido.');
  }
  if (config.adminUsername.trim().length < 3) {
    throw new Error('El usuario administrador debe tener al menos 3 caracteres.');
  }
  if (config.adminPassword.length < 6) {
    throw new Error('La contraseña del administrador debe tener al menos 6 caracteres.');
  }

  log('Conectando con PostgreSQL...');
  await ensureRoleAndDatabase();
  const migrationsApplied = await applyMigrations();

  log('Creando datos iniciales...');
  const { PrismaClient } = require('@prisma/client');
  const { PrismaPg } = require('@prisma/adapter-pg');
  const databaseUrl = buildConnectionString({
    host: config.host,
    port: config.port,
    user: config.appUser,
    password: config.appPassword,
    database: config.database,
  });
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
  try {
    await seed(prisma);
  } finally {
    await prisma.$disconnect().catch(() => {});
  }

  return {
    ok: true,
    needsSetup: false,
    migrationsApplied,
    databaseUrl,
    adminUsername: config.adminUsername,
  };
}

async function main() {
  const mode = config.mode || 'check';
  log(`Modo: ${mode}`);
  let result;
  if (mode === 'provision') {
    result = await provisionDatabase();
  } else {
    result = await checkDatabase();
  }
  writeResult(result);
  log(`RESULTADO: ${JSON.stringify(result)}`);
}

main().catch((error) => {
  const result = {
    ok: false,
    needsSetup: true,
    error: error.message,
    code: error.code || null,
  };
  writeResult(result);
  console.error(`ERROR: ${error.message}`);
  if (error.stack) console.error(error.stack);
  process.exitCode = 1;
});
