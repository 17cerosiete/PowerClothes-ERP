import { BadRequestException } from '@nestjs/common';

export type FrecuenciaTemporada = 2 | 4 | 12;

const PREFIJOS: Record<FrecuenciaTemporada, string[]> = {
  2: ['I', 'V'],
  4: ['T1', 'T2', 'T3', 'T4'],
  12: ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'],
};

const NOMBRES: Record<FrecuenciaTemporada, string[]> = {
  2: ['Invierno', 'Verano'],
  4: ['Trimestre 1', 'Trimestre 2', 'Trimestre 3', 'Trimestre 4'],
  12: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
};

export function normalizarFrecuencia(valor: unknown): FrecuenciaTemporada {
  const frecuencia = Number(valor ?? 2);
  if (![2, 4, 12].includes(frecuencia)) {
    throw new BadRequestException('La frecuencia debe ser 2 (semestres), 4 (trimestres) o 12 (meses)');
  }
  return frecuencia as FrecuenciaTemporada;
}

export function claveTemporada(anio: number, frecuencia: FrecuenciaTemporada, periodo: number): string {
  const sufijo = String(anio).slice(-2);
  const prefijo = PREFIJOS[frecuencia][periodo - 1];
  return frecuencia === 2 ? `${prefijo}${sufijo}` : `${prefijo}-${sufijo}`;
}

export function nombreTemporada(anio: number, frecuencia: FrecuenciaTemporada, periodo: number): string {
  return `${NOMBRES[frecuencia][periodo - 1]} ${anio}`;
}

/** Estación acordada para nuevas temporadas. Criterio único, compartido con la migración. */
export function estacionTemporada(
  frecuencia: FrecuenciaTemporada,
  periodo: number,
): 'VERANO' | 'INVIERNO' {
  if (frecuencia === 2) return periodo === 2 ? 'VERANO' : 'INVIERNO';
  if (frecuencia === 4) return periodo === 2 || periodo === 3 ? 'VERANO' : 'INVIERNO';
  return periodo >= 4 && periodo <= 9 ? 'VERANO' : 'INVIERNO';
}

export function periodoActual(frecuencia: FrecuenciaTemporada, fecha = new Date()): { anio: number; periodo: number } {
  const anio = fecha.getFullYear();
  const mes = fecha.getMonth() + 1;
  if (frecuencia === 12) return { anio, periodo: mes };
  if (frecuencia === 4) return { anio, periodo: Math.floor((mes - 1) / 3) + 1 };
  return { anio, periodo: mes >= 7 ? 2 : 1 };
}

function momento(anio: number, periodo: number, frecuencia: number): number {
  return anio + (periodo - 1) / frecuencia;
}

export function esPosterior(
  nuevo: { anio: number; periodo: number; frecuencia: number },
  actual: { anio: number; periodo: number; frecuencia: number },
): boolean {
  return momento(nuevo.anio, nuevo.periodo, nuevo.frecuencia) > momento(actual.anio, actual.periodo, actual.frecuencia);
}
