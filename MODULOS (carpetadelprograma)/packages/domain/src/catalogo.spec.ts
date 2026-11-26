import { describe, expect, it } from 'vitest';
import {
  agruparCatalogo,
  filtrarArticulos,
  perteneceAEstacion,
  puedeSobrescribir,
  resumenGlobal,
  type ArticuloParaCatalogo,
  type SeccionParaCatalogo,
  type SubtipoParaCatalogo,
  type TemporadaParaCatalogo,
} from './catalogo.js';

const temporadas: TemporadaParaCatalogo[] = [
  { id: 't-ver', clave: 'V27', estacion: 'VERANO' },
  { id: 't-inv', clave: 'I27', estacion: 'INVIERNO' },
  { id: 't-otorio', clave: 'O25', estacion: 'INVIERNO' },
  { id: 't-sin', clave: 'T2-27', estacion: null },
];

const secciones: SeccionParaCatalogo[] = [
  { id: 's-cam', clave: 'CAM', nombre: 'Camisa' },
  { id: 's-pnt', clave: 'PNT', nombre: 'Pantalón' },
];

const subtipos: SubtipoParaCatalogo[] = [
  { id: 'st-basica', seccionId: 's-cam', clave: 'BASICA_LISA', nombre: 'Básica lisa', activo: true },
  { id: 'st-estampada', seccionId: 's-cam', clave: 'ESTAMPADA', nombre: 'Estampada', activo: true },
  { id: 'st-vaquero', seccionId: 's-pnt', clave: 'VAQUERO', nombre: 'Vaquero', activo: true },
];

function articulo(parcial: Partial<ArticuloParaCatalogo>): ArticuloParaCatalogo {
  return {
    id: parcial.id ?? 'a1',
    codigo: parcial.codigo ?? 'REF-1',
    nombreModelo: parcial.nombreModelo ?? 'Modelo',
    stockActual: parcial.stockActual ?? 1,
    seccionId: parcial.seccionId ?? 's-cam',
    temporadaId: parcial.temporadaId ?? 't-ver',
    subtipoId: parcial.subtipoId ?? null,
    esBasico: parcial.esBasico ?? null,
    origen: parcial.origen ?? null,
    marca: parcial.marca ?? null,
  };
}

describe('catálogo por tipología', () => {
  it('Verano muestra solo temporadas de verano y nunca de invierno', () => {
    const articulos = [
      articulo({ id: 'v1', temporadaId: 't-ver' }),
      articulo({ id: 'i1', temporadaId: 't-inv' }),
      articulo({ id: 'o1', temporadaId: 't-otorio' }),
      articulo({ id: 's1', temporadaId: 't-sin' }),
    ];
    const resultado = filtrarArticulos(articulos, { estacion: 'VERANO' }, temporadas);
    expect(resultado.map((a) => a.id)).toEqual(['v1']);
  });

  it('Todas incluye verano, invierno y también las temporadas sin estación', () => {
    const articulos = [
      articulo({ id: 'v1', temporadaId: 't-ver' }),
      articulo({ id: 'i1', temporadaId: 't-inv' }),
      articulo({ id: 's1', temporadaId: 't-sin' }),
    ];
    expect(filtrarArticulos(articulos, { estacion: 'TODAS' }, temporadas).map((a) => a.id)).toEqual(['v1', 'i1', 's1']);
  });

  it('oculta agotados salvo que se pidan explícitamente', () => {
    const articulos = [
      articulo({ id: 'con', stockActual: 3 }),
      articulo({ id: 'sin', stockActual: 0 }),
    ];
    expect(filtrarArticulos(articulos, {}, temporadas).map((a) => a.id)).toEqual(['con']);
    expect(filtrarArticulos(articulos, { incluirAgotados: true }, temporadas)).toHaveLength(2);
  });

  it('calcula unidades, referencias y porcentajes por sección y subtipo desde el stock real', () => {
    const articulos = [
      articulo({ id: 'a1', subtipoId: 'st-basica', stockActual: 6, esBasico: true }),
      articulo({ id: 'a2', subtipoId: 'st-estampada', stockActual: 3, esBasico: false }),
      articulo({ id: 'a3', subtipoId: null, stockActual: 1 }),
    ];
    const agrupado = agruparCatalogo(articulos, secciones, subtipos);
    const camisa = agrupado.find((s) => s.clave === 'CAM');
    expect(camisa?.unidades).toBe(10);
    expect(camisa?.referencias).toBe(3);
    expect(camisa?.subtipos.find((s) => s.clave === 'BASICA_LISA')?.porcentaje).toBe(60);
    expect(camisa?.subtipos.find((s) => s.clave === 'SIN_CLASIFICAR')?.referencias).toBe(1);
  });

  it('resume básicos, no básicos y sin clasificar', () => {
    const articulos = [
      articulo({ id: 'a1', subtipoId: 'st-basica', esBasico: true, stockActual: 2 }),
      articulo({ id: 'a2', subtipoId: 'st-basica', esBasico: false, stockActual: 4 }),
      articulo({ id: 'a3', esBasico: null, stockActual: 1 }),
    ];
    expect(resumenGlobal(articulos)).toEqual({
      unidades: 7,
      referencias: 3,
      basicos: 1,
      noBasicos: 1,
      sinClasificar: 1,
    });
  });

  it('cuenta como sin clasificar un artículo con esBasico pero sin subtipo', () => {
    const resumen = resumenGlobal([articulo({ id: 'a1', esBasico: true })], subtipos);
    expect(resumen.basicos).toBe(1);
    expect(resumen.sinClasificar).toBe(1);
  });

  it('nunca sobrescribe una clasificación manual desde IA o consola', () => {
    const manual = { origen: 'MANUAL' as const };
    expect(puedeSobrescribir(manual, 'IA')).toBe(false);
    expect(puedeSobrescribir(manual, 'CONSOLA')).toBe(false);
    expect(puedeSobrescribir(manual, 'MANUAL')).toBe(true);
    expect(puedeSobrescribir({ origen: 'IA' }, 'CONSOLA')).toBe(true);
    expect(puedeSobrescribir(null, 'IA')).toBe(true);
  });

  it('no deduce la estación de la clave: una clave I con estación nula queda fuera', () => {
    const temporadaRara: TemporadaParaCatalogo = { id: 'rara', clave: 'I99', estacion: null };
    expect(perteneceAEstacion(temporadaRara, 'INVIERNO')).toBe(false);
    expect(perteneceAEstacion(temporadaRara, 'VERANO')).toBe(false);
  });
});
