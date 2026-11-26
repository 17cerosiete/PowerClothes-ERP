import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  agruparCatalogo,
  filtrarArticulos,
  puedeSobrescribir,
  resumenGlobal,
  type ArticuloParaCatalogo,
  type Estacion,
  type FiltroEstacion,
  type FiltrosCatalogo,
  type OrigenClasificacion,
  type SeccionParaCatalogo,
  type SubtipoParaCatalogo,
  type TemporadaParaCatalogo,
} from '@powerclothes/domain';
import { ClasificadorIA, type ArticuloParaIA, type EjemploIA, type PropuestaIA } from './ia/clasificador-ia';
import { ClasificadorReglas } from './ia/clasificador-reglas';

const UMBRAL_POR_DEFECTO = 0.75;
const LOTE_POR_DEFECTO = 20;
const LIMITE_TARJETAS_POR_DEFECTO = 12;

interface FiltrosIA {
  seccionId?: string;
  temporadaId?: string;
  referencia?: string;
  soloSinClasificar?: boolean;
}

@Injectable()
export class CatalogoService {
  private readonly clasificador: ClasificadorIA = new ClasificadorReglas();

  constructor(private readonly prisma: PrismaService) {}

  private get umbral(): number {
    const valor = Number(process.env.IA_CONFIANZA_MINIMA ?? UMBRAL_POR_DEFECTO);
    return Number.isFinite(valor) && valor >= 0 && valor <= 1 ? valor : UMBRAL_POR_DEFECTO;
  }

  private get lote(): number {
    const valor = Number(process.env.IA_LOTE ?? LOTE_POR_DEFECTO);
    return Number.isInteger(valor) && valor > 0 ? valor : LOTE_POR_DEFECTO;
  }

  async verCatalogo(query: Record<string, string | undefined>) {
    const estacion = this.parseEstacion(query.estacion);
    const incluirAgotados = query.incluirAgotados === '1' || query.incluirAgotados === 'true';
    const subtipoFiltro = query.subtipoId === 'SIN_CLASIFICAR' ? null : query.subtipoId;
    const filtros: FiltrosCatalogo = {
      estacion,
      temporadaId: query.temporadaId || undefined,
      marca: query.marca || undefined,
      busqueda: query.busqueda || undefined,
      incluirAgotados,
      seccionId: query.seccionId || undefined,
      subtipoId: subtipoFiltro ?? undefined,
    };

    const [temporadasBd, seccionesBd, subtiposBd, articulosBd] = await Promise.all([
      this.prisma.temporada.findMany({
        where: { activo: true },
        select: { id: true, clave: true, estacion: true },
        orderBy: [{ anio: 'desc' }, { periodo: 'asc' }],
      }),
      this.prisma.seccion.findMany({ select: { id: true, clave: true, nombre: true }, orderBy: { nombre: 'asc' } }),
      this.prisma.subtipo.findMany({
        where: { activo: true },
        select: { id: true, seccionId: true, clave: true, nombre: true, activo: true },
        orderBy: { nombre: 'asc' },
      }),
      this.prisma.articulo.findMany({
        where: { activo: true },
        select: {
          id: true, codigo: true, nombreModelo: true, marca: true, fotoUrl: true,
          stockActual: true, seccionId: true, temporadaId: true,
          precioVenta: true, precioRebaja: true,
          tallaValor: { select: { valor: true, tipoTalla: { select: { clave: true } } } },
          clasificaciones: {
            where: { vigente: true, estado: 'APLICADA' },
            take: 1,
            select: { subtipoId: true, longitudId: true, esBasico: true, origen: true },
          },
        },
      }),
    ]);

    const temporadas: TemporadaParaCatalogo[] = temporadasBd.map((t) => ({
      id: t.id,
      clave: t.clave,
      estacion: (t.estacion as Estacion | null) ?? null,
    }));
    const secciones: SeccionParaCatalogo[] = seccionesBd;
    const subtipos: SubtipoParaCatalogo[] = subtiposBd;

    const temporadasPorId = new Map(temporadas.map((t) => [t.id, t.clave]));
    const articulos: ArticuloParaCatalogo[] = articulosBd.map((a) => {
      const c = a.clasificaciones[0];
      return {
        id: a.id,
        codigo: a.codigo,
        nombreModelo: a.nombreModelo,
        marca: a.marca,
        fotoUrl: a.fotoUrl,
        stockActual: a.stockActual,
        seccionId: a.seccionId,
        temporadaId: a.temporadaId,
        subtipoId: c?.subtipoId ?? null,
        longitudId: c?.longitudId ?? null,
        esBasico: c?.esBasico ?? null,
        origen: (c?.origen as OrigenClasificacion | undefined) ?? null,
        temporadaClave: temporadasPorId.get(a.temporadaId) ?? '',
        talla: a.tallaValor ? `${a.tallaValor.tipoTalla.clave}: ${a.tallaValor.valor}` : null,
        precio: Number(a.precioRebaja ?? a.precioVenta ?? 0),
      };
    });

    const filtrados = filtrarArticulos(articulos, filtros, temporadas);
    const limite = this.parseEntero(query.limite, LIMITE_TARJETAS_POR_DEFECTO, 1, 48);
    const avisos: string[] = [];
    if (query.tiendaId) {
      avisos.push('El ERP no guarda stock por tienda; el filtro de tienda no modifica los contadores. Se muestra el stock global.');
    }

    const grupos = agruparCatalogo(filtrados, secciones, subtipos).map((grupo) => {
      const fotoRepresentativa = filtrados.find((a) => a.seccionId === grupo.seccionId && a.fotoUrl)?.fotoUrl ?? null;
      return {
        ...grupo,
        fotoRepresentativa,
        subtipos: grupo.subtipos.map((subgrupo) => ({
          ...subgrupo,
          totalArticulos: subgrupo.articulos.length,
          articulos: subgrupo.articulos.slice(0, limite),
          hayMas: subgrupo.articulos.length > limite,
        })),
      };
    });

    return {
      filtros: { ...filtros, tiendaId: query.tiendaId || null, incluirAgotados },
      resumen: resumenGlobal(filtrados, subtiposBd),
      secciones: grupos,
      avisos,
      meta: { proveedorIA: this.clasificador.proveedor, umbralIA: this.umbral, limite },
    };
  }

  async listarSubtipos() {
    return this.prisma.subtipo.findMany({
      include: { seccion: { select: { id: true, clave: true, nombre: true } } },
      orderBy: [{ seccion: { nombre: 'asc' } }, { nombre: 'asc' }],
    });
  }

  async listarLongitudes() {
    return this.prisma.longitud.findMany({ where: { activo: true }, orderBy: { nombre: 'asc' } });
  }

  async crearSubtipo(body: { seccionId: string; nombre: string; clave?: string }) {
    const seccionId = body.seccionId?.trim();
    const nombre = body.nombre?.trim();
    if (!seccionId || !nombre) throw new BadRequestException('Sección y nombre son obligatorios');
    const clave = (body.clave || nombre).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    const existe = await this.prisma.subtipo.findUnique({ where: { seccionId_clave: { seccionId, clave } } });
    if (existe) throw new ConflictException('Ese subtipo ya existe en la sección');
    return this.prisma.subtipo.create({ data: { seccionId, clave, nombre } });
  }

  async actualizarSubtipo(id: string, body: { nombre?: string; activo?: boolean }) {
    const subtipo = await this.prisma.subtipo.findUnique({ where: { id } });
    if (!subtipo) throw new NotFoundException('Subtipo no encontrado');
    return this.prisma.subtipo.update({
      where: { id },
      data: {
        nombre: body.nombre?.trim() || subtipo.nombre,
        activo: body.activo === undefined ? subtipo.activo : Boolean(body.activo),
      },
    });
  }

  async sinClasificar(query: { seccionId?: string; temporadaId?: string }) {
    const [articulos, subtipos] = await Promise.all([
      this.prisma.articulo.findMany({
        where: {
          activo: true,
          ...(query.seccionId ? { seccionId: query.seccionId } : {}),
          ...(query.temporadaId ? { temporadaId: query.temporadaId } : {}),
        },
        select: {
          id: true, codigo: true, nombreModelo: true, marca: true, fotoUrl: true,
          stockActual: true, seccionId: true, temporadaId: true,
          seccion: { select: { nombre: true } },
          temporada: { select: { clave: true, estacion: true } },
          clasificaciones: {
            where: { vigente: true, estado: 'APLICADA' },
            take: 1,
            select: { subtipoId: true },
          },
        },
        orderBy: { codigo: 'asc' },
        take: 1000,
      }),
      this.prisma.subtipo.findMany({ where: { activo: true }, select: { id: true, seccionId: true } }),
    ]);

    const validos = new Map<string, Set<string>>();
    for (const subtipo of subtipos) {
      const lista = validos.get(subtipo.seccionId) ?? new Set<string>();
      lista.add(subtipo.id);
      validos.set(subtipo.seccionId, lista);
    }

    return articulos
      .filter((articulo) => {
        const subtipoId = articulo.clasificaciones[0]?.subtipoId ?? null;
        return !subtipoId || !validos.get(articulo.seccionId)?.has(subtipoId);
      })
      .slice(0, 200)
      .map((articulo) => ({
        id: articulo.id,
        codigo: articulo.codigo,
        nombreModelo: articulo.nombreModelo,
        marca: articulo.marca,
        fotoUrl: articulo.fotoUrl,
        stockActual: articulo.stockActual,
        seccionId: articulo.seccionId,
        temporadaId: articulo.temporadaId,
        seccion: articulo.seccion,
        temporada: articulo.temporada,
      }));
  }

  async clasificar(
    items: Array<{ articuloId: string; subtipoId?: string | null; longitudId?: string | null; esBasico?: boolean | null; origen?: OrigenClasificacion }>,
    usuarioId: string | null,
  ) {
    if (!Array.isArray(items) || items.length === 0) throw new BadRequestException('No hay artículos para clasificar');
    const aplicados: string[] = [];
    const omitidos: Array<{ articuloId: string; motivo: string }> = [];

    await this.prisma.$transaction(async (tx) => {
      for (const item of items) {
        const origen = item.origen ?? 'MANUAL';
        const actual = await tx.clasificacionArticulo.findFirst({
          where: { articuloId: item.articuloId, vigente: true, estado: 'APLICADA' },
        });
        if (!puedeSobrescribir(actual ? { origen: actual.origen as OrigenClasificacion } : null, origen)) {
          omitidos.push({ articuloId: item.articuloId, motivo: 'Clasificación manual protegida' });
          continue;
        }
        await tx.clasificacionArticulo.updateMany({
          where: { articuloId: item.articuloId, vigente: true },
          data: { vigente: false, estado: 'HISTORIAL' },
        });
        await tx.clasificacionArticulo.create({
          data: {
            articuloId: item.articuloId,
            subtipoId: item.subtipoId ?? null,
            longitudId: item.longitudId ?? null,
            esBasico: item.esBasico ?? null,
            origen,
            confianza: null,
            usuarioId,
            vigente: true,
            estado: 'APLICADA',
          },
        });
        aplicados.push(item.articuloId);
      }
    });

    return { aplicados: aplicados.length, omitidos, idsAplicados: aplicados };
  }

  private async cargarParaIA(filtros: FiltrosIA): Promise<{ articulos: ArticuloParaIA[]; subtipos: SubtipoParaCatalogo[] }> {
    const where: Prisma.ArticuloWhereInput = { activo: true };
    if (filtros.seccionId) where.seccionId = filtros.seccionId;
    if (filtros.temporadaId) where.temporadaId = filtros.temporadaId;
    if (filtros.referencia) where.codigo = { contains: filtros.referencia.trim().toUpperCase(), mode: 'insensitive' };

    const [articulosBd, subtiposBd] = await Promise.all([
      this.prisma.articulo.findMany({
        where,
        select: {
          id: true, codigo: true, nombreModelo: true, descripcion: true, marca: true,
          fotoUrl: true, seccionId: true,
          seccion: { select: { clave: true, nombre: true } },
          temporada: { select: { clave: true } },
          clasificaciones: {
            where: { vigente: true, estado: 'APLICADA' },
            take: 1,
            select: { subtipoId: true },
          },
        },
        orderBy: { codigo: 'asc' },
        take: this.lote * 5,
      }),
      this.prisma.subtipo.findMany({
        where: { activo: true },
        select: { id: true, seccionId: true, clave: true, nombre: true, activo: true },
      }),
    ]);

    const validos = new Map<string, Set<string>>();
    for (const subtipo of subtiposBd) {
      const lista = validos.get(subtipo.seccionId) ?? new Set<string>();
      lista.add(subtipo.id);
      validos.set(subtipo.seccionId, lista);
    }

    const seleccionados = filtros.soloSinClasificar === false
      ? articulosBd
      : articulosBd.filter((articulo) => {
        const subtipoId = articulo.clasificaciones[0]?.subtipoId ?? null;
        return !subtipoId || !validos.get(articulo.seccionId)?.has(subtipoId);
      });

    return {
      articulos: seleccionados.slice(0, this.lote).map((a) => ({
        id: a.id,
        codigo: a.codigo,
        nombreModelo: a.nombreModelo,
        descripcion: a.descripcion,
        marca: a.marca,
        fotoUrl: a.fotoUrl,
        seccionClave: a.seccion.clave,
        seccionNombre: a.seccion.nombre,
        temporadaClave: a.temporada.clave,
      })),
      subtipos: subtiposBd,
    };
  }

  private async ejemplosConfirmados(): Promise<EjemploIA[]> {
    const filas = await this.prisma.clasificacionArticulo.findMany({
      where: { vigente: true, estado: 'APLICADA', subtipoId: { not: null } },
      select: {
        esBasico: true,
        articulo: { select: { nombreModelo: true, descripcion: true, seccion: { select: { clave: true } } } },
        subtipo: { select: { clave: true } },
      },
      take: 100,
    });
    return filas.map((f) => ({
      seccionClave: f.articulo.seccion.clave,
      texto: `${f.articulo.nombreModelo} ${f.articulo.descripcion ?? ''}`.trim(),
      subtipoClave: f.subtipo?.clave ?? '',
      esBasico: f.esBasico,
    }));
  }

  private async resolverPropuesta(propuesta: PropuestaIA, seccionClave: string, subtipos: SubtipoParaCatalogo[]) {
    const seccion = await this.prisma.seccion.findUnique({ where: { clave: seccionClave }, select: { id: true } });
    const subtipoId = propuesta.subtipoClave && seccion
      ? (subtipos.find((s) => s.seccionId === seccion.id && s.clave === propuesta.subtipoClave)?.id ?? null)
      : null;
    const longitud = propuesta.longitudClave
      ? await this.prisma.longitud.findUnique({ where: { clave: propuesta.longitudClave }, select: { id: true } })
      : null;
    return { subtipoId, longitudId: longitud?.id ?? null, esBasico: propuesta.esBasico };
  }

  async vistaPreviaIA(filtros: FiltrosIA) {
    const { articulos, subtipos } = await this.cargarParaIA(filtros);
    const ejemplos = await this.ejemplosConfirmados();
    const propuestas = await this.clasificador.proponer(articulos, ejemplos);
    return {
      proveedor: this.clasificador.proveedor,
      umbral: this.umbral,
      procesados: articulos.length,
      propuestas: await Promise.all(propuestas.map(async (propuesta, indice) => {
        const resuelta = await this.resolverPropuesta(propuesta, articulos[indice].seccionClave, subtipos);
        const sinSubtipo = Boolean(propuesta.subtipoClave) && !resuelta.subtipoId;
        const sinLongitud = Boolean(propuesta.longitudClave) && !resuelta.longitudId;
        const confianza = sinSubtipo || sinLongitud
          ? Math.max(0, Math.min(propuesta.confianza, this.umbral - 0.01))
          : propuesta.confianza;
        const motivo = sinSubtipo || sinLongitud
          ? `${propuesta.motivo} (el subtipo propuesto no existe en esta sección; pasa a revisión)`
          : propuesta.motivo;
        return {
          articuloId: articulos[indice].id,
          codigo: articulos[indice].codigo,
          nombreModelo: articulos[indice].nombreModelo,
          ...resuelta,
          confianza,
          motivo,
          destino: confianza >= this.umbral ? 'aplicacion-automatica' : 'revision',
        };
      })),
    };
  }

  async clasificarConIA(filtros: FiltrosIA, usuarioId: string | null) {
    const vista = await this.vistaPreviaIA(filtros);
    let aplicadas = 0;
    let pendientes = 0;

    await this.prisma.$transaction(async (tx) => {
      for (const propuesta of vista.propuestas) {
        await tx.clasificacionArticulo.deleteMany({
          where: { articuloId: propuesta.articuloId, estado: 'PENDIENTE' },
        });
        const actual = await tx.clasificacionArticulo.findFirst({
          where: { articuloId: propuesta.articuloId, vigente: true, estado: 'APLICADA' },
        });
        if (!puedeSobrescribir(actual ? { origen: actual.origen as OrigenClasificacion } : null, 'IA')) {
          continue;
        }
        const automatica = propuesta.confianza >= vista.umbral;
        await tx.clasificacionArticulo.create({
          data: {
            articuloId: propuesta.articuloId,
            subtipoId: propuesta.subtipoId,
            longitudId: propuesta.longitudId,
            esBasico: propuesta.esBasico,
            origen: 'IA',
            confianza: propuesta.confianza,
            usuarioId,
            vigente: automatica,
            estado: automatica ? 'APLICADA' : 'PENDIENTE',
          },
        });
        if (automatica) aplicadas += 1; else pendientes += 1;
      }
    });

    return { proveedor: vista.proveedor, umbral: vista.umbral, procesados: vista.procesados, aplicadas, pendientes };
  }

  async revision() {
    const filas = await this.prisma.clasificacionArticulo.findMany({
      where: { estado: 'PENDIENTE' },
      select: {
        id: true, confianza: true, subtipoId: true, longitudId: true, esBasico: true, createdAt: true,
        articulo: {
          select: {
            id: true, codigo: true, nombreModelo: true, fotoUrl: true, stockActual: true,
            seccion: { select: { nombre: true } },
            temporada: { select: { clave: true } },
          },
        },
        subtipo: { select: { nombre: true } },
        longitud: { select: { nombre: true } },
      },
      orderBy: { confianza: 'desc' },
      take: 100,
    });
    return filas;
  }

  async revisar(
    id: string,
    body: { aceptar: boolean; subtipoId?: string | null; longitudId?: string | null; esBasico?: boolean | null },
    usuarioId: string,
  ) {
    const pendiente = await this.prisma.clasificacionArticulo.findFirst({ where: { id, estado: 'PENDIENTE' } });
    if (!pendiente) throw new NotFoundException('Propuesta no encontrada o ya revisada');

    const corregido = body.subtipoId !== undefined || body.longitudId !== undefined || body.esBasico !== undefined;
    await this.prisma.$transaction(async (tx) => {
      await tx.clasificacionArticulo.update({
        where: { id },
        data: { estado: 'HISTORIAL', vigente: false },
      });
      if (body.aceptar) {
        await tx.clasificacionArticulo.create({
          data: {
            articuloId: pendiente.articuloId,
            subtipoId: body.subtipoId === undefined ? pendiente.subtipoId : body.subtipoId,
            longitudId: body.longitudId === undefined ? pendiente.longitudId : body.longitudId,
            esBasico: body.esBasico === undefined ? pendiente.esBasico : body.esBasico,
            origen: corregido ? 'MANUAL' : 'IA',
            confianza: pendiente.confianza,
            usuarioId,
            vigente: true,
            estado: 'APLICADA',
          },
        });
      }
    });
    return { estado: body.aceptar ? 'aceptada' : 'rechazada', origen: corregido ? 'MANUAL' : 'IA' };
  }

  private parseEstacion(valor?: string): FiltroEstacion {
    if (valor === 'VERANO' || valor === 'INVIERNO') return valor;
    return 'TODAS';
  }

  private parseEntero(valor: string | undefined, porDefecto: number, min: number, max: number): number {
    const numero = Number(valor ?? porDefecto);
    return Number.isInteger(numero) && numero >= min && numero <= max ? numero : porDefecto;
  }
}
