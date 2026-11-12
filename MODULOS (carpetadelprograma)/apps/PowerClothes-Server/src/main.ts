import { config as dotenvConfig } from 'dotenv';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

const envOverride = process.env.POWERCLOTHES_ENV_PATH;
if (envOverride && existsSync(envOverride)) {
  dotenvConfig({ path: envOverride });
} else {
  let dir = __dirname;
  while (dir !== resolve(dir, '..')) {
    const envPath = resolve(dir, '.env');
    if (existsSync(envPath)) {
      dotenvConfig({ path: envPath });
      break;
    }
    dir = resolve(dir, '..');
  }
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  const port = process.env.PORT ?? 3001;
  await app.listen(port);
  console.log(`✅ Server running on http://localhost:${port}`);
  for (const [nombre, direcciones] of Object.entries(networkInterfaces())) {
    for (const direccion of direcciones ?? []) {
      if (direccion.family === 'IPv4' && !direccion.internal) {
        console.log(`   Red local (${nombre}): http://${direccion.address}:${port}`);
      }
    }
  }
  console.log(`   Environment: ${process.env.NODE_ENV ?? 'development'}`);
  console.log(`   Database: ${process.env.DATABASE_URL?.split('@')[1] ?? 'NOT SET'}`);
}
bootstrap();
