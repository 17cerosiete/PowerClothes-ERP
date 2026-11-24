export interface Denominacion {
  valor: number;
  etiqueta: string;
  esBillete: boolean;
}

/** Denominaciones de euro usadas en el recuento físico de caja. */
export const DENOMINACIONES_EURO: Denominacion[] = [
  { valor: 200, etiqueta: '200 €', esBillete: true },
  { valor: 100, etiqueta: '100 €', esBillete: true },
  { valor: 50, etiqueta: '50 €', esBillete: true },
  { valor: 20, etiqueta: '20 €', esBillete: true },
  { valor: 10, etiqueta: '10 €', esBillete: true },
  { valor: 5, etiqueta: '5 €', esBillete: true },
  { valor: 2, etiqueta: '2 €', esBillete: false },
  { valor: 1, etiqueta: '1 €', esBillete: false },
  { valor: 0.5, etiqueta: '0,50 €', esBillete: false },
  { valor: 0.2, etiqueta: '0,20 €', esBillete: false },
  { valor: 0.1, etiqueta: '0,10 €', esBillete: false },
  { valor: 0.05, etiqueta: '0,05 €', esBillete: false },
  { valor: 0.02, etiqueta: '0,02 €', esBillete: false },
  { valor: 0.01, etiqueta: '0,01 €', esBillete: false },
];

export type ConteoDenominaciones = Record<string, number>;

export function claveDenominacion(valor: number): string {
  return valor.toFixed(2);
}

export function crearConteoDenominaciones(conteo?: ConteoDenominaciones | null): ConteoDenominaciones {
  const resultado: ConteoDenominaciones = {};
  for (const denominacion of DENOMINACIONES_EURO) {
    const clave = claveDenominacion(denominacion.valor);
    const cantidad = Number(conteo?.[clave] ?? 0);
    resultado[clave] = Number.isFinite(cantidad) && cantidad > 0 ? Math.floor(cantidad) : 0;
  }
  return resultado;
}

/**
 * Suma el recuento usando céntimos enteros para evitar errores de coma flotante.
 * Las cantidades negativas y los valores no numéricos se tratan como cero.
 */
export function calcularTotalDenominaciones(conteo?: ConteoDenominaciones | null): number {
  let centimos = 0;
  for (const denominacion of DENOMINACIONES_EURO) {
    const clave = claveDenominacion(denominacion.valor);
    const cantidad = Number(conteo?.[clave] ?? 0);
    if (!Number.isFinite(cantidad) || cantidad <= 0) continue;
    centimos += Math.round(denominacion.valor * 100) * Math.floor(cantidad);
  }
  return centimos / 100;
}

export function redondearImporte(valor: number): number {
  return Math.round((Number.isFinite(valor) ? valor : 0) * 100) / 100;
}

export function formatearImporteEuro(valor: number): string {
  return `${redondearImporte(valor).toFixed(2).replace('.', ',')} €`;
}
