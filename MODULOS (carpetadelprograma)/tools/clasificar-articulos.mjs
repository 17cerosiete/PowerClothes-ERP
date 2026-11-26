#!/usr/bin/env node
/**
 * Clasificación por consola del Catálogo por Tipología.
 *
 * Uso:
 *   npm run clasificar:articulos -- --dry-run
 *   npm run clasificar:articulos -- --seccion=CAM --temporada=V27 --dry-run
 *   PC_TOKEN=... npm run clasificar:articulos -- --referencia=CAZ --dry-run
 *
 * Variables: PC_API (por defecto http://localhost:3001), PC_TOKEN o
 * PC_USUARIO + PC_PASSWORD para entrar. Nunca pisa clasificaciones manuales.
 */

const args = process.argv.slice(2);
const valor = (nombre) => {
  const found = args.find((a) => a.startsWith(`--${nombre}=`));
  return found ? found.slice(nombre.length + 3) : undefined;
};
const tiene = (nombre) => args.includes(`--${nombre}`);

const api = valor('api') || process.env.PC_API || 'http://localhost:3001';
const dryRun = tiene('dry-run');
const filtros = {
  seccionId: valor('seccion'),
  temporadaId: valor('temporada'),
  referencia: valor('referencia'),
  soloSinClasificar: !tiene('todos'),
};

async function obtenerToken() {
  if (process.env.PC_TOKEN) return process.env.PC_TOKEN;
  const usuario = process.env.PC_USUARIO;
  const password = process.env.PC_PASSWORD;
  if (!usuario || !password) {
    throw new Error('Define PC_TOKEN o PC_USUARIO y PC_PASSWORD para poder entrar en la API.');
  }
  const res = await fetch(`${api}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombreUsuario: usuario, password }),
  });
  if (!res.ok) throw new Error(`No se pudo entrar en la API (${res.status}).`);
  const data = await res.json();
  return data.token || data.accessToken;
}

async function main() {
  const token = await obtenerToken();
  const ruta = dryRun ? '/catalogo/clasificar/ia/vista-previa' : '/catalogo/clasificar/ia';
  const res = await fetch(`${api}${ruta}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(filtros),
  });
  if (!res.ok) {
    const texto = await res.text();
    throw new Error(`La API devolvió ${res.status}: ${texto}`);
  }
  const resultado = await res.json();

  console.log(`Modo: ${dryRun ? 'SIMULACIÓN (--dry-run, no guarda)' : 'APLICADO'}`);
  console.log(`Proveedor IA: ${resultado.proveedor ?? '-'} · Umbral: ${resultado.umbral ?? '-'}`);
  if (dryRun) {
    console.log(`Artículos revisados: ${resultado.procesados}`);
    const porDestino = resultado.propuestas.reduce((acc, p) => {
      acc[p.destino] = (acc[p.destino] || 0) + 1;
      return acc;
    }, {});
    console.log('Resumen:', JSON.stringify(porDestino));
    for (const p of resultado.propuestas) {
      console.log(`  ${p.codigo} | ${p.nombreModelo} | confianza ${p.confianza} | ${p.destino} | ${p.motivo}`);
    }
  } else {
    console.log(`Procesados: ${resultado.procesados} · Aplicados: ${resultado.aplicadas} · En revisión: ${resultado.pendientes}`);
  }
}

main().catch((error) => {
  console.error(`[clasificar-articulos] ${error.message}`);
  process.exitCode = 1;
});
