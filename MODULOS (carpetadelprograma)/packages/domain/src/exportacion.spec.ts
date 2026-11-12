import { describe, expect, it } from 'vitest';
import { generarCsv } from './exportacion.js';

describe('exportación CSV', () => {
  it('escapa separadores y comillas', () => {
    expect(generarCsv(['nombre', 'nota'], [{ nombre: 'Abrigo', nota: 'Negro; "premium"' }])).toBe('nombre;nota\r\nAbrigo;"Negro; ""premium"""');
  });
});
