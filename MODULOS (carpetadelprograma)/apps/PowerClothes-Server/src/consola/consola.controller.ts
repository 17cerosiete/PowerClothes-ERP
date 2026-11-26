import { BadRequestException, Body, Controller, Get, Headers, Param, Post, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { RequireRoles } from '../auth/roles.decorator';
import { SessionGuard } from '../auth/session.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { UsuarioAutenticado } from '../auth/current-user.decorator';
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { FileInterceptor } from '@nestjs/platform-express';
import { CatalogoService } from '../catalogo/catalogo.service';

type ComandoConsola =
  | 'RESUMEN_INVENTARIO'
  | 'REVISAR_STOCK'
  | 'REVISAR_INTEGRIDAD'
  | 'SIMULAR_RECALCULO_STOCK'
  | 'ESTADO_SINCRONIZACION'
  | 'BACKUP'
  | 'RESTORE'
  | 'SYNC_TIENDA'
  | 'SYNC_TODAS'
  | 'RECALCULAR_STOCK'
  | 'RECALCULAR_IVA'
  | 'VACUUM'
  | 'REINDEX'
  | 'CLASIFICAR_SIN_CLASIFICAR';

const comandos: Array<{ codigo: ComandoConsola; nombre: string; descripcion: string }> = [
  { codigo: 'RESUMEN_INVENTARIO', nombre: 'Resumen de inventario', descripcion: 'Cuenta artículos y unidades de stock.' },
  { codigo: 'REVISAR_STOCK', nombre: 'Revisar stock', descripcion: 'Detecta artículos con stock negativo o sin movimientos.' },
  { codigo: 'REVISAR_INTEGRIDAD', nombre: 'Revisar integridad', descripcion: 'Comprueba artículos, proveedores y documentos pendientes.' },
  { codigo: 'SIMULAR_RECALCULO_STOCK', nombre: 'Simular recálculo de stock', descripcion: 'Compara stock actual con movimientos sin modificar datos.' },
  { codigo: 'ESTADO_SINCRONIZACION', nombre: 'Estado de sincronización', descripcion: 'Informa del estado local; la sincronización multi-tienda llegará después.' },
  { codigo: 'BACKUP', nombre: 'Backup de base de datos', descripcion: 'Genera un dump SQL comprimido de la BD.' },
  { codigo: 'RESTORE', nombre: 'Restaurar base de datos', descripcion: 'Restaura la BD desde un archivo de backup.' },
  { codigo: 'SYNC_TIENDA', nombre: 'Sincronizar tienda', descripcion: 'Sincroniza datos con una tienda específica.' },
  { codigo: 'SYNC_TODAS', nombre: 'Sincronizar todas', descripcion: 'Sincroniza datos con todas las tiendas configuradas.' },
  { codigo: 'RECALCULAR_STOCK', nombre: 'Recalcular stock', descripcion: 'Recalcula stock real desde movimientos y corrige diferencias.' },
  { codigo: 'RECALCULAR_IVA', nombre: 'Recalcular IVA', descripcion: 'Recalcula IVA de ventas/compras según tipos vigentes.' },
  { codigo: 'VACUUM', nombre: 'VACUUM PostgreSQL', descripcion: 'Ejecuta VACUUM ANALYZE en la base de datos.' },
  { codigo: 'REINDEX', nombre: 'REINDEX PostgreSQL', descripcion: 'Ejecuta REINDEX en la base de datos.' },
  { codigo: 'CLASIFICAR_SIN_CLASIFICAR', nombre: 'Clasificar artículos sin clasificar', descripcion: 'Propone subtipo con IA local; aplica los de alta confianza y deja el resto en revisión. Nunca pisa clasificaciones manuales.' },
];

@Controller('consola')
@UseGuards(SessionGuard)
@RequireRoles('administrador', 'encargado')
export class ConsolaController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogo: CatalogoService,
  ) {}

  @Get('comandos')
  listarComandos() {
    return comandos;
  }

  @Post('ejecutar')
  async ejecutar(
    @Body() body: { comando: ComandoConsola },
    @CurrentUser() usuario: UsuarioAutenticado,
    @Headers('x-pc') pc?: string,
  ) {
    if (!comandos.some((comando) => comando.codigo === body.comando)) {
      throw new BadRequestException('Comando no permitido');
    }
    const resultado = await this.ejecutarComando(body.comando, usuario.id);
    await this.prisma.auditoria.create({
      data: {
        usuarioId: usuario.id,
        entidad: 'consola',
        entidadId: body.comando,
        accion: 'EJECUTAR',
        pc: pc ?? null,
        despues: resultado as Prisma.InputJsonValue,
      },
    });
    return { comando: body.comando, resultado };
  }

  @Get('backup')
  async backup(@Res() res: Response) {
    const backupDir = path.join(process.cwd(), 'backups');
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `powerclothes-backup-${timestamp}.sql.gz`;
    const filePath = path.join(backupDir, fileName);
    const dbUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/powerclothes?schema=public';
    const match = dbUrl.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(\w+)/);
    if (!match) throw new BadRequestException('DATABASE_URL inválida para pg_dump');
    const [, user, pass, host, port, db] = match;
    const cmd = `PGPASSWORD="${pass}" pg_dump -h ${host} -p ${port} -U ${user} -d ${db} --no-owner --no-privileges | gzip > "${filePath}"`;
    execSync(cmd, { stdio: 'pipe' });
    res.download(filePath, fileName, (err) => {
      if (err) console.error('Error descargando backup:', err);
    });
  }

  @Post('restaurar')
  @UseInterceptors(FileInterceptor('file'))
  async restaurar(@UploadedFile() file: Express.Multer.File, @CurrentUser() usuario: UsuarioAutenticado) {
    if (!file) throw new BadRequestException('Archivo requerido');
    const dbUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/powerclothes?schema=public';
    const match = dbUrl.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(\w+)/);
    if (!match) throw new BadRequestException('DATABASE_URL inválida para pg_restore');
    const [, user, pass, host, port, db] = match;
    const tempPath = path.join(process.cwd(), 'tmp-restore.sql.gz');
    fs.writeFileSync(tempPath, file.buffer);
    const cmd = `gunzip -c "${tempPath}" | PGPASSWORD="${pass}" psql -h ${host} -p ${port} -U ${user} -d ${db}`;
    execSync(cmd, { stdio: 'inherit' });
    fs.unlinkSync(tempPath);
    return { estado: 'ok', mensaje: 'Base de datos restaurada' };
  }

  @Get('backup/:archivo')
  descargarBackup(@Res() res: Response, @Param('archivo') archivo: string) {
    const filePath = path.join(process.cwd(), 'backups', archivo);
    if (!fs.existsSync(filePath)) throw new BadRequestException('Archivo no encontrado');
    res.download(filePath);
  }

  private async ejecutarComando(comando: ComandoConsola, usuarioId: string): Promise<Record<string, unknown>> {
    switch (comando) {
      case 'RESUMEN_INVENTARIO': {
        const [articulos, activos, stock] = await Promise.all([
          this.prisma.articulo.count(),
          this.prisma.articulo.count({ where: { activo: true } }),
          this.prisma.articulo.aggregate({ _sum: { stockActual: true } }),
        ]);
        return { articulos, articulosActivos: activos, unidadesEnStock: stock._sum.stockActual ?? 0 };
      }
      case 'REVISAR_STOCK': {
        const [negativos, sinMovimientos] = await Promise.all([
          this.prisma.articulo.findMany({ where: { stockActual: { lt: 0 } }, select: { id: true, codigo: true, stockActual: true } }),
          this.prisma.articulo.findMany({ where: { stockActual: { gt: 0 }, movimientosStock: { none: {} } }, select: { id: true, codigo: true, stockActual: true } }),
        ]);
        return { articulosConStockNegativo: negativos, articulosSinMovimientos: sinMovimientos };
      }
      case 'REVISAR_INTEGRIDAD': {
        const [comprasPendientes, ventasPendientes, proveedoresInactivos] = await Promise.all([
          this.prisma.compra.count({ where: { estado: 'pendiente' } }),
          this.prisma.venta.count({ where: { estado: 'pendiente' } }),
          this.prisma.proveedor.count({ where: { activo: false } }),
        ]);
        return { comprasPendientes, ventasPendientes, proveedoresInactivos };
      }
      case 'SIMULAR_RECALCULO_STOCK': {
        const articulos = await this.prisma.articulo.findMany({
          select: { id: true, codigo: true, stockActual: true, movimientosStock: { select: { tipo: true, cantidad: true } } },
        });
        const diferencias = articulos.flatMap((articulo) => {
          const calculado = articulo.movimientosStock.reduce((total, movimiento) => total + (movimiento.tipo === 'ENTRADA' ? movimiento.cantidad : movimiento.tipo === 'SALIDA' ? -movimiento.cantidad : movimiento.cantidad), 0);
          return calculado === articulo.stockActual ? [] : [{ codigo: articulo.codigo, stockActual: articulo.stockActual, stockSegunMovimientos: calculado }];
        });
        return { modo: 'simulación', diferencias, totalDiferencias: diferencias.length };
      }
      case 'ESTADO_SINCRONIZACION':
        return { estado: 'pendiente', mensaje: 'El modelo multi-tienda todavía no está configurado.' };

      case 'CLASIFICAR_SIN_CLASIFICAR':
        return await this.catalogo.clasificarConIA({ soloSinClasificar: true }, usuarioId);

      case 'BACKUP': {
        const backupDir = path.join(process.cwd(), 'backups');
        if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const fileName = `powerclothes-backup-${timestamp}.sql.gz`;
        const filePath = path.join(backupDir, fileName);
        const dbUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/powerclothes?schema=public';
        const match = dbUrl.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(\w+)/);
        if (!match) throw new BadRequestException('DATABASE_URL inválida para pg_dump');
        const [, user, pass, host, port, db] = match;
        const cmd = `PGPASSWORD="${pass}" pg_dump -h ${host} -p ${port} -U ${user} -d ${db} --no-owner --no-privileges | gzip > "${filePath}"`;
        execSync(cmd, { stdio: 'inherit' });
        const stats = fs.statSync(filePath);
        return { archivo: fileName, ruta: filePath, bytes: stats.size, timestamp: new Date().toISOString() };
      }

      case 'RESTORE': {
        return { estado: 'pendiente', mensaje: 'RESTORE requiere parámetro de archivo. Use endpoint POST /consola/restaurar con archivo.' };
      }

      case 'SYNC_TIENDA':
        return { estado: 'pendiente', mensaje: 'Sincronización multi-tienda no implementada aún. Requiere configurar tiendas remotas.' };

      case 'SYNC_TODAS':
        return { estado: 'pendiente', mensaje: 'Sincronización multi-tienda no implementada aún.' };

      case 'RECALCULAR_STOCK': {
        const articulos = await this.prisma.articulo.findMany({
          select: { id: true, codigo: true, stockActual: true, movimientosStock: { select: { tipo: true, cantidad: true } } },
        });
        let corregidos = 0;
        const detalles = [];
        for (const art of articulos) {
          const calculado = art.movimientosStock.reduce((total, m) => total + (m.tipo === 'ENTRADA' ? m.cantidad : m.tipo === 'SALIDA' ? -m.cantidad : m.cantidad), 0);
          if (calculado !== art.stockActual) {
            await this.prisma.articulo.update({ where: { id: art.id }, data: { stockActual: calculado } });
            corregidos++;
            detalles.push({ codigo: art.codigo, anterior: art.stockActual, nuevo: calculado });
          }
        }
        return { corregidos, detalles, timestamp: new Date().toISOString() };
      }

      case 'RECALCULAR_IVA': {
        const tiposIva = await this.prisma.tipoIva.findMany({ select: { clave: true, porcentaje: true } });
        const mapaIva = new Map(tiposIva.map(t => [t.clave, t.porcentaje]));
        const ventas = await this.prisma.venta.findMany({ include: { lineas: true } });
        let actualizadas = 0;
        for (const v of ventas) {
          const ivaEsperado = mapaIva.get(v.ivaPct.toString()) ?? 21;
          if (v.ivaPct !== ivaEsperado) {
            await this.prisma.venta.update({ where: { id: v.id }, data: { ivaPct: ivaEsperado } });
            actualizadas++;
          }
        }
        const compras = await this.prisma.compra.findMany();
        for (const c of compras) {
          const ivaEsperado = mapaIva.get(c.ivaPct.toString()) ?? 21;
          if (c.ivaPct !== ivaEsperado) {
            await this.prisma.compra.update({ where: { id: c.id }, data: { ivaPct: ivaEsperado } });
            actualizadas++;
          }
        }
        return { actualizadas, timestamp: new Date().toISOString() };
      }

      case 'VACUUM': {
        await this.prisma.$executeRawUnsafe('VACUUM ANALYZE');
        return { estado: 'ok', mensaje: 'VACUUM ANALYZE ejecutado', timestamp: new Date().toISOString() };
      }

      case 'REINDEX': {
        await this.prisma.$executeRawUnsafe('REINDEX DATABASE powerclothes');
        return { estado: 'ok', mensaje: 'REINDEX ejecutado', timestamp: new Date().toISOString() };
      }
    }
  }
}
