import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import https from 'node:https';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '..');
const vendorDir = resolve(appDir, 'vendor');
const version = '16.14-1';
const fileName = `postgresql-${version}-windows-x64.exe`;
const target = resolve(vendorDir, fileName);
const url = `https://get.enterprisedb.com/postgresql/${fileName}`;
const expectedHash = 'd389834df279a9b7ce4b4a030b6545fd0befb05385ff66932ac37454ad9b9312';

function sha256(filePath) {
  return new Promise((resolveHash, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolveHash(hash.digest('hex')));
  });
}

async function verifyExisting() {
  if (!existsSync(target)) return false;
  if (statSync(target).size < 300_000_000) {
    console.log('El instalador de PostgreSQL existente está incompleto. Se descargará de nuevo.');
    rmSync(target, { force: true });
    return false;
  }
  const hash = await sha256(target);
  if (hash !== expectedHash) {
    console.log('El instalador de PostgreSQL existente no coincide con la versión esperada. Se descargará de nuevo.');
    rmSync(target, { force: true });
    return false;
  }
  console.log(`PostgreSQL ${version} ya está descargado en ${target}`);
  return true;
}

function download(remoteUrl, redirects = 0) {
  return new Promise((resolveDownload, reject) => {
    if (redirects > 5) {
      reject(new Error('Demasiadas redirecciones al descargar PostgreSQL.'));
      return;
    }
    https
      .get(remoteUrl, (response) => {
        if ([301, 302, 303, 307, 308].includes(response.statusCode) && response.headers.location) {
          response.resume();
          const next = new URL(response.headers.location, remoteUrl).toString();
          download(next, redirects + 1).then(resolveDownload, reject);
          return;
        }
        if (response.statusCode !== 200) {
          response.resume();
          reject(new Error(`No se pudo descargar PostgreSQL (HTTP ${response.statusCode}).`));
          return;
        }

        const temp = `${target}.part`;
        const file = createWriteStream(temp);
        response.pipe(file);
        file.on('finish', () => {
          file.close(() => {
            rmSync(target, { force: true });
            renameSync(temp, target);
            resolveDownload();
          });
        });
        file.on('error', (error) => {
          rmSync(temp, { force: true });
          reject(error);
        });
      })
      .on('error', reject);
  });
}

async function main() {
  mkdirSync(vendorDir, { recursive: true });
  if (await verifyExisting()) return;

  console.log(`Descargando PostgreSQL ${version}...`);
  console.log(url);
  await download(url);

  const hash = await sha256(target);
  if (hash !== expectedHash) {
    rmSync(target, { force: true });
    throw new Error(
      `La descarga de PostgreSQL no coincide con la huella esperada.\nEsperada: ${expectedHash}\nObtenida: ${hash}`,
    );
  }
  console.log(`PostgreSQL ${version} descargado y verificado en ${target}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
