import { rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const staging = resolve(here, '../build/server');

rmSync(staging, { recursive: true, force: true });
console.log('Runtime temporal del servidor eliminado.');
