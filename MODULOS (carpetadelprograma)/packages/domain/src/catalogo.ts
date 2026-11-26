/**
 * Lógica pura del Catálogo por Tipología.
 * Los contadores SIEMPRE se calculan desde los artículos filtrados; nunca se guardan.
 * La estación es un dato explícito de Temporada: aquí no se deduce de la clave.
 */

export type Estacion = 'VERANO' | 'INVIERNO';
export type FiltroEstacion = Estacion | 'TODAS';
export type OrigenClasificacion = 'MANUAL' | 'CONSOLA' | 'IA';

export interface TemporadaParaCatalogo {
  id: string;
  clave: string;
  estacion: Estacion | null;
}

export interface SeccionParaCatalogo {
  id: string;
  clave: string;
  nombre: string;
}

export interface SubtipoParaCatalogo {
  id: string;
  seccionId: string;
  clave: string;
  nombre: string;
  activo: boolean;
}

export interface ArticuloParaCatalogo {
  id: string;
  codigo: string;
  nombreModelo: string;
  marca?: string | null;
  fotoUrl?: string | null;
  stockActual: number;
  seccionId: string;
  temporadaId: string;
  subtipoId?: string | null;
  longitudId?: string | null;
  esBasico?: boolean | null;
  origen?: OrigenClasificacion | null;
}

export interface FiltrosCatalogo {
  estacion?: FiltroEstacion;
  temporadaId?: string;
  marca?: string;
  busqueda?: string;
  incluirAgotados?: boolean;
  seccionId?: string;
  subtipoId?: string;
  esBasico?: boolean | null;
}

export interface ConteoCatalogo {
  unidades: number;
  referencias: number;
}

export interface GrupoSubtipos extends ConteoCatalogo {
  subtipoId: string | null;
  clave: string;
  nombre: string;
  porcentaje: number;
  articulos: ArticuloParaCatalogo[];
}

export interface GrupoSeccion extends ConteoCatalogo {
  seccionId: string;
  clave: string;
  nombre: string;
  subtipos: GrupoSubtipos[];
}

export interface ResumenCatalogo extends ConteoCatalogo {
  basicos: number;
  noBasicos: number;
  sinClasificar: number;
}

const CLAVE_SIN_CLASIFICAR = 'SIN_CLASIFICAR';
const NOMBRE_SIN_CLASIFICAR = 'Sin clasificar';

/** Verano nunca mezcla invierno; una temporada sin estación queda fuera de ambos filtros. */
export function perteneceAEstacion(
  temporada: TemporadaParaCatalogo,
  estacion: FiltroEstacion = 'TODAS',
): boolean {
  if (estacion === 'TODAS') return true;
  return temporada.estacion === estacion;
}

export function filtrarArticulos(
  articulos: ArticuloParaCatalogo[],
  filtros: FiltrosCatalogo,
  temporadas: TemporadaParaCatalogo[],
): ArticuloParaCatalogo[] {
  const temporadasPorId = new Map(temporadas.map((t) => [t.id, t]));
  const q = filtros.busqueda?.trim().toLowerCase();
  const marca = filtros.marca?.trim().toLowerCase();

  return articulos.filter((articulo) => {
    if (!filtros.incluirAgotados && articulo.stockActual <= 0) return false;

    const temporada = temporadasPorId.get(articulo.temporadaId);
    if (!temporada) return false;
    if (!perteneceAEstacion(temporada, filtros.estacion ?? 'TODAS')) return false;
    if (filtros.temporadaId && articulo.temporadaId !== filtros.temporadaId) return false;
    if (filtros.seccionId && articulo.seccionId !== filtros.seccionId) return false;
    if (filtros.subtipoId !== undefined && (articulo.subtipoId ?? null) !== filtros.subtipoId) return false;

    if (marca && (articulo.marca ?? '').toLowerCase() !== marca) return false;
    if (filtros.esBasico !== undefined && (articulo.esBasico ?? null) !== filtros.esBasico) return false;
    if (q) {
      const texto = `${articulo.codigo} ${articulo.nombreModelo} ${articulo.marca ?? ''}`.toLowerCase();
      if (!texto.includes(q)) return false;
    }
    return true;
  });
}

export function resumenGlobal(
  articulos: ArticuloParaCatalogo[],
  subtipos?: SubtipoParaCatalogo[],
): ResumenCatalogo {
  const unidades = articulos.reduce((total, a) => total + a.stockActual, 0);
  const basicos = articulos.filter((a) => a.esBasico === true).length;
  const noBasicos = articulos.filter((a) => a.esBasico === false).length;
  const validosPorSeccion = new Map<string, Set<string>>();
  for (const subtipo of subtipos ?? []) {
    if (!subtipo.activo) continue;
    const lista = validosPorSeccion.get(subtipo.seccionId) ?? new Set<string>();
    lista.add(subtipo.id);
    validosPorSeccion.set(subtipo.seccionId, lista);
  }
  const sinClasificar = articulos.filter((articulo) => {
    if (!articulo.subtipoId) return true;
    if (!subtipos) return false;
    return !validosPorSeccion.get(articulo.seccionId)?.has(articulo.subtipoId);
  }).length;
  return {
    unidades,
    referencias: articulos.length,
    basicos,
    noBasicos,
    sinClasificar,
  };
}

export function agruparCatalogo(
  articulos: ArticuloParaCatalogo[],
  secciones: SeccionParaCatalogo[],
  subtipos: SubtipoParaCatalogo[],
): GrupoSeccion[] {
  const subtiposPorSeccion = new Map<string, SubtipoParaCatalogo[]>();
  for (const subtipo of subtipos) {
    if (!subtipo.activo) continue;
    const lista = subtiposPorSeccion.get(subtipo.seccionId) ?? [];
    lista.push(subtipo);
    subtiposPorSeccion.set(subtipo.seccionId, lista);
  }

  return secciones
    .map((seccion) => {
      const articulosSeccion = articulos.filter((a) => a.seccionId === seccion.id);
      const unidadesSeccion = articulosSeccion.reduce((total, a) => total + a.stockActual, 0);
      const refsSeccion = articulosSeccion.length;

      const grupos: GrupoSubtipos[] = (subtiposPorSeccion.get(seccion.id) ?? []).map((subtipo) => {
        const lista = articulosSeccion.filter((a) => a.subtipoId === subtipo.id);
        return {
          subtipoId: subtipo.id,
          clave: subtipo.clave,
          nombre: subtipo.nombre,
          unidades: lista.reduce((total, a) => total + a.stockActual, 0),
          referencias: lista.length,
          porcentaje: unidadesSeccion === 0 ? 0 : (lista.reduce((t, a) => t + a.stockActual, 0) / unidadesSeccion) * 100,
          articulos: lista,
        };
      });

      const sinClasificar = articulosSeccion.filter((a) => !a.subtipoId || !subtiposPorSeccion.get(seccion.id)?.some((s) => s.id === a.subtipoId));
      if (sinClasificar.length > 0) {
        const unidadesSin = sinClasificar.reduce((total, a) => total + a.stockActual, 0);
        grupos.push({
          subtipoId: null,
          clave: CLAVE_SIN_CLASIFICAR,
          nombre: NOMBRE_SIN_CLASIFICAR,
          unidades: unidadesSin,
          referencias: sinClasificar.length,
          porcentaje: unidadesSeccion === 0 ? 0 : (unidadesSin / unidadesSeccion) * 100,
          articulos: sinClasificar,
        });
      }

      return {
        seccionId: seccion.id,
        clave: seccion.clave,
        nombre: seccion.nombre,
        unidades: unidadesSeccion,
        referencias: refsSeccion,
        subtipos: grupos,
      };
    })
    .filter((seccion) => seccion.referencias > 0);
}

/**
 * Regla de oro: una clasificación MANUAL nunca la pisa la consola ni la IA.
 * El propio usuario sí puede corregir su clasificación manual.
 */
export function puedeSobrescribir(
  actual: Pick<ArticuloParaCatalogo, 'origen'> | null | undefined,
  origen: OrigenClasificacion,
): boolean {
  if (!actual || !actual.origen) return true;
  if (actual.origen === 'MANUAL') return origen === 'MANUAL';
  return true;
}
