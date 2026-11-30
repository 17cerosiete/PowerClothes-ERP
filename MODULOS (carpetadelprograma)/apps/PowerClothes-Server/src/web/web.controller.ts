import { BadRequestException, Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SessionGuard } from '../auth/session.guard';

@Controller('web')
@UseGuards(SessionGuard)
export class WebController {
  constructor(private readonly prisma: PrismaService) {}

  private async asegurarWebs() {
    const db: any = this.prisma;
    for (const nombre of ['Hungaro', 'AKUA']) await db.web.upsert({ where: { nombre }, create: { nombre, estado: 'activa' }, update: {} });
  }

  @Get('webs') async webs() { await this.asegurarWebs(); return (this.prisma as any).web.findMany({ include: { secciones: { orderBy: { orden: 'asc' } } }, orderBy: { nombre: 'asc' } }); }

  @Post('webs') async crearWeb(@Body() body: { nombre?: string; url?: string }) {
    if (!body.nombre?.trim()) throw new BadRequestException('El nombre de la WEB es obligatorio');
    return (this.prisma as any).web.create({ data: { nombre: body.nombre.trim(), url: body.url?.trim() || null } });
  }

  @Post('secciones') async crearSeccion(@Body() body: { webId?: string; nombre?: string; orden?: number }) {
    if (!body.webId || !body.nombre?.trim()) throw new BadRequestException('WEB y nombre son obligatorios');
    return (this.prisma as any).seccionWeb.create({ data: { webId: body.webId, nombre: body.nombre.trim(), orden: Number(body.orden || 0) } });
  }

  @Get('publicaciones') async publicaciones(@Query('webId') webId?: string) {
    return (this.prisma as any).publicacionWeb.findMany({ where: webId ? { webId } : {}, include: { articulo: { include: { color: true, seccion: true, grupo: true, temporada: true, tallaValor: true } }, web: true, seccionWeb: true }, orderBy: { updatedAt: 'desc' } });
  }

  @Post('preparar') async preparar(@Body() body: { articuloIds?: string[]; webId?: string; seccionWebId?: string; estado?: 'borrador' | 'preparado' }) {
    if (!body.webId || !body.articuloIds?.length) throw new BadRequestException('Seleccione una WEB y al menos un artículo');
    const articulos = await this.prisma.articulo.findMany({ where: { id: { in: body.articuloIds } }, include: { grupo: true, seccion: true, color: true, temporada: true, tallaValor: true } });
    const db: any = this.prisma;
    return Promise.all(articulos.map(a => db.publicacionWeb.upsert({
      where: { articuloId_webId: { articuloId: a.id, webId: body.webId } },
      create: { articuloId: a.id, webId: body.webId, seccionWebId: body.seccionWebId || null, estado: body.estado || 'borrador', titulo: a.nombreModelo, descripcion: a.descripcion, precio: a.precioRebaja || a.precioVenta, atributos: { marca: a.marca, color: a.color.nombre, seccion: a.seccion.nombre, grupo: a.grupo.nombre, temporada: a.temporada.nombre, talla: a.tallaValor?.valor ?? '' }, fotos: a.codigoBarras ? [`${a.codigoBarras}.JPG`] : [] },
      update: { seccionWebId: body.seccionWebId || null, estado: body.estado || 'borrador', titulo: a.nombreModelo, descripcion: a.descripcion, precio: a.precioRebaja || a.precioVenta, fecha: new Date() },
    })));
  }
}
