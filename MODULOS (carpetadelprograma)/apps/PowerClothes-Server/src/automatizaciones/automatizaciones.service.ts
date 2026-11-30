import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

@Injectable()
export class AutomatizacionesService {
  private readonly logger = new Logger(AutomatizacionesService.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async handleNightlyTasks() {
    this.logger.log('Iniciando tareas nocturnas automáticas');
    const resultados = {
      backup: false,
      optimizarBD: false,
      exportarCSV: false,
      enviarEstadisticas: false,
      errores: [] as string[],
    };

    try {
      await this.backup();
      resultados.backup = true;
      this.logger.log('Backup completado');
    } catch (e: any) {
      resultados.errores.push(`Backup: ${e.message}`);
      this.logger.error(`Backup falló: ${e.message}`);
    }

    try {
      await this.optimizarBD();
      resultados.optimizarBD = true;
      this.logger.log('Optimización BD completada');
    } catch (e: any) {
      resultados.errores.push(`Optimizar BD: ${e.message}`);
      this.logger.error(`Optimizar BD falló: ${e.message}`);
    }

    try {
      await this.exportarCSV();
      resultados.exportarCSV = true;
      this.logger.log('Exportación CSV completada');
    } catch (e: any) {
      resultados.errores.push(`Exportar CSV: ${e.message}`);
      this.logger.error(`Exportar CSV falló: ${e.message}`);
    }

    try {
      await this.enviarEstadisticas();
      resultados.enviarEstadisticas = true;
      this.logger.log('Envío estadísticas completado');
    } catch (e: any) {
      resultados.errores.push(`Enviar estadísticas: ${e.message}`);
      this.logger.error(`Enviar estadísticas falló: ${e.message}`);
    }

    this.logger.log(`Tareas nocturnas finalizadas: ${JSON.stringify(resultados)}`);
    return resultados;
  }

  async backup(): Promise<void> {
    const backupDir = path.join(process.cwd(), 'backups');
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `powerclothes-auto-backup-${timestamp}.sql.gz`;
    const filePath = path.join(backupDir, fileName);
    const dbUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/powerclothes?schema=public';
    const match = dbUrl.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(\w+)/);
    if (!match) throw new Error('DATABASE_URL inválida');
    const [, user, pass, host, port, db] = match;
    const cmd = `PGPASSWORD="${pass}" pg_dump -h ${host} -p ${port} -U ${user} -d ${db} --no-owner --no-privileges | gzip > "${filePath}"`;
    execSync(cmd, { stdio: 'pipe' });
    this.limpiarBackupsAntiguos(backupDir, 30);
  }

  private limpiarBackupsAntiguos(dir: string, dias: number) {
    const archivos = fs.readdirSync(dir);
    const ahora = Date.now();
    for (const archivo of archivos) {
      const filePath = path.join(dir, archivo);
      const stats = fs.statSync(filePath);
      if (ahora - stats.mtimeMs > dias * 24 * 60 * 60 * 1000) {
        fs.unlinkSync(filePath);
      }
    }
  }

  async optimizarBD(): Promise<void> {
    await this.prisma.$executeRawUnsafe('VACUUM ANALYZE');
    await this.prisma.$executeRawUnsafe('REINDEX DATABASE powerclothes');
  }

  async exportarCSV(): Promise<void> {
    const exportDir = path.join(process.cwd(), 'exports');
    if (!fs.existsSync(exportDir)) fs.mkdirSync(exportDir, { recursive: true });
    const timestamp = new Date().toISOString().split('T')[0];

    const articulos = await this.prisma.articulo.findMany({
      include: { grupo: true, seccion: true, color: true, tipoTalla: true, tallaValor: true, temporada: true },
    });
    const csvArticulos = this.aCSV(articulos.map(a => ({
      codigo: a.codigo,
      codigoBarras: a.codigoBarras,
      nombreModelo: a.nombreModelo,
      descripcion: a.descripcion,
      precioCoste: a.precioCoste,
      margenPct: a.margenPct,
      precioVenta: a.precioVenta,
      ivaPct: a.ivaPct,
      stockActual: a.stockActual,
      activo: a.activo,
      proveedor: a.proveedor,
      fotoUrl: a.fotoUrl,
      marca: a.marca,
      colorFabricante: a.colorFabricante,
      grupo: a.grupo.clave,
      seccion: a.seccion.clave,
      color: a.color.clave,
      tipoTalla: a.tipoTalla.clave,
      tallaValor: a.tallaValor?.valor ?? '',
      temporada: a.temporada.clave,
    })));
    fs.writeFileSync(path.join(exportDir, `articulos-${timestamp}.csv`), csvArticulos);

    const clientes = await this.prisma.cliente.findMany();
    const csvClientes = this.aCSV(clientes);
    fs.writeFileSync(path.join(exportDir, `clientes-${timestamp}.csv`), csvClientes);

    const ventas = await this.prisma.venta.findMany({ include: { lineas: { include: { articulo: true } } } });
    const csvVentas = this.aCSV(ventas.map(v => ({
      id: v.id,
      fecha: v.createdAt,
      total: v.total,
      ivaPct: v.ivaPct,
      descuentoPct: v.descuentoPct,
      estado: v.estado,
      serieTicket: v.serieTicket,
      numeroTicket: v.numeroTicket,
      esRegalo: v.esRegalo,
      lineas: v.lineas.map(l => `${l.articulo.codigo}x${l.cantidad}`).join(';'),
    })));
    fs.writeFileSync(path.join(exportDir, `ventas-${timestamp}.csv`), csvVentas);

    const compras = await this.prisma.compra.findMany({ include: { proveedor: true, lineas: { include: { articulo: true } } } });
    const csvCompras = this.aCSV(compras.map(c => ({
      id: c.id,
      fecha: c.createdAt,
      proveedor: c.proveedor?.nombre,
      total: c.total,
      ivaPct: c.ivaPct,
      descuentoPct: c.descuentoPct,
      estado: c.estado,
      referencia: c.referencia,
      lineas: c.lineas.map(l => `${l.articulo.codigo}x${l.cantidad}`).join(';'),
    })));
    fs.writeFileSync(path.join(exportDir, `compras-${timestamp}.csv`), csvCompras);
  }

  private aCSV(datos: any[]): string {
    if (!datos.length) return '';
    const cabeceras = Object.keys(datos[0]);
    const filas = datos.map(obj => cabeceras.map(c => {
      const val = obj[c];
      if (val === null || val === undefined) return '';
      const str = String(val);
      return str.includes(',') || str.includes('"') || str.includes('\n') ? `"${str.replace(/"/g, '""')}"` : str;
    }).join(','));
    return [cabeceras.join(','), ...filas].join('\n');
  }

  async enviarEstadisticas(): Promise<void> {
    const resumen = await this.prisma.articulo.aggregate({ _sum: { stockActual: true } });
    const ventasHoy = await this.prisma.venta.count({
      where: { createdAt: { gte: new Date(new Date().setHours(0,0,0,0)) } },
    });
    this.logger.log(`Estadísticas diarias: Stock total ${resumen._sum.stockActual ?? 0}, Ventas hoy: ${ventasHoy}`);
  }
}