import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '..');
const repoDir = resolve(appDir, '../..');
const staging = resolve(appDir, 'build/server');
const sourceDist = resolve(appDir, 'dist');
const domain = resolve(repoDir, 'packages/domain');
const prisma = resolve(repoDir, 'node_modules/.prisma');
const prismaMigrations = resolve(repoDir, 'prisma/migrations');
const prismaSchema = resolve(repoDir, 'prisma/schema.prisma');
const seriesTallas = resolve(repoDir, 'prisma/series-tallas.data.js');
const runtimePackage = resolve(appDir, 'server-runtime/package.json');
const setupScript = resolve(appDir, 'scripts/setup-db.cjs');
const installPostgres = resolve(appDir, 'scripts/instalar-postgresql.ps1');
const uninstallPostgres = resolve(appDir, 'scripts/desinstalar-servicio-postgresql.ps1');

if (!existsSync(resolve(sourceDist, 'apps/PowerClothes-Server/src/main.js'))) {
  throw new Error('Falta dist del API. Ejecuta build:api antes de preparar el runtime.');
}

if (!existsSync(resolve(domain, 'dist/index.js'))) {
  throw new Error('Falta packages/domain/dist. Ejecuta npm run build:domain antes de empaquetar.');
}

if (!existsSync(prisma)) {
  throw new Error('Falta node_modules/.prisma. Ejecuta prisma generate antes de empaquetar.');
}

if (!existsSync(prismaMigrations) || !existsSync(prismaSchema) || !existsSync(seriesTallas)) {
  throw new Error('Faltan las migraciones o los datos de Prisma en la carpeta prisma.');
}

if (!existsSync(setupScript) || !existsSync(installPostgres) || !existsSync(uninstallPostgres)) {
  throw new Error('Faltan los scripts de preparación de PostgreSQL del servidor.');
}

rmSync(staging, { recursive: true, force: true });
mkdirSync(staging, { recursive: true });

cpSync(sourceDist, resolve(staging, 'dist'), { recursive: true });
cpSync(runtimePackage, resolve(staging, 'package.json'));

console.log('Instalando dependencias de ejecución del servidor...');
execSync('npm install --omit=dev --ignore-scripts --no-audit --no-fund', {
  cwd: staging,
  stdio: 'inherit',
});

rmSync(resolve(staging, 'package-lock.json'), { force: true });
rmSync(resolve(staging, 'node_modules/.package-lock.json'), { force: true });
rmSync(resolve(staging, 'node_modules/.bin'), { recursive: true, force: true });

const domainTarget = resolve(staging, 'node_modules/@powerclothes/domain');
mkdirSync(domainTarget, { recursive: true });
cpSync(resolve(domain, 'package.json'), resolve(domainTarget, 'package.json'));
cpSync(resolve(domain, 'dist'), resolve(domainTarget, 'dist'), { recursive: true });

const prismaTarget = resolve(staging, 'node_modules/.prisma');
rmSync(prismaTarget, { recursive: true, force: true });
cpSync(prisma, prismaTarget, { recursive: true });

cpSync(setupScript, resolve(staging, 'setup-db.cjs'));
cpSync(installPostgres, resolve(staging, 'instalar-postgresql.ps1'));
cpSync(uninstallPostgres, resolve(staging, 'desinstalar-servicio-postgresql.ps1'));

const prismaDirTarget = resolve(staging, 'prisma');
mkdirSync(prismaDirTarget, { recursive: true });
cpSync(prismaMigrations, resolve(prismaDirTarget, 'migrations'), { recursive: true });
cpSync(prismaSchema, resolve(prismaDirTarget, 'schema.prisma'));
cpSync(seriesTallas, resolve(prismaDirTarget, 'series-tallas.data.js'));

console.log(`Runtime del servidor preparado en ${staging}`);
