import type { ArticuloParaIA, ClasificadorIA, EjemploIA, PropuestaIA } from './clasificador-ia';

const REGLAS: Array<{ clave: string; palabras: string[]; basico: boolean | null }> = [
  { clave: 'BASICA_LISA', palabras: ['basica lisa', 'básica lisa', 'liso', 'lisa'], basico: true },
  { clave: 'BASICA_CON_LOGOTIPO', palabras: ['logotipo', 'logo', 'basica con logo', 'básica con logo'], basico: true },
  { clave: 'ESTAMPADA', palabras: ['estampad', 'print', 'serigraf'], basico: false },
  { clave: 'FANTASIA', palabras: ['fantas', 'fantasía', 'decorad'], basico: false },
  { clave: 'VAQUERO', palabras: ['vaquer', 'denim', 'jean'], basico: false },
  { clave: 'CHINO', palabras: ['chino', 'sarga'], basico: false },
  { clave: 'LARGO', palabras: ['largo', 'larga', 'large'], basico: null },
  { clave: 'CORTO', palabras: ['corto', 'corta', 'short'], basico: null },
];

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Proveedor local sin coste. Usa descripción, sección, marca y ejemplos ya
 * confirmados por el usuario como "few-shot" casero.
 * Si se conecta un modelo externo, basta otra implementación de ClasificadorIA.
 */
export class ClasificadorReglas implements ClasificadorIA {
  readonly proveedor = 'reglas-locales-v1';

  async proponer(lote: ArticuloParaIA[], ejemplos: EjemploIA[]): Promise<PropuestaIA[]> {
    return lote.map((articulo) => this.proponerUno(articulo, ejemplos));
  }

  private proponerUno(articulo: ArticuloParaIA, ejemplos: EjemploIA[]): PropuestaIA {
    const texto = normalizar(
      [articulo.nombreModelo, articulo.descripcion ?? '', articulo.marca ?? '', articulo.seccionNombre].join(' '),
    );

    let mejor: { clave: string; aciertos: number; basico: boolean | null } | null = null;
    for (const regla of REGLAS) {
      const aciertos = regla.palabras.filter((palabra) => texto.includes(normalizar(palabra))).length;
      if (aciertos > 0 && (!mejor || aciertos > mejor.aciertos)) {
        mejor = { clave: regla.clave, aciertos, basico: regla.basico };
      }
    }

    const ejemplo = ejemplos.find((e) => e.seccionClave === articulo.seccionClave && texto.includes(normalizar(e.texto)));
    const confianzaBase = mejor ? 0.72 + Math.min(mejor.aciertos, 3) * 0.08 : 0.35;
    const confianza = Math.min(0.98, confianzaBase + (ejemplo ? 0.08 : 0));

    const longitud = mejor?.clave === 'LARGO' || mejor?.clave === 'CORTO' ? mejor.clave : null;
    const subtipo = longitud ? null : (mejor?.clave ?? ejemplo?.subtipoClave ?? null);

    return {
      subtipoClave: subtipo,
      longitudClave: longitud,
      esBasico: mejor?.basico ?? ejemplo?.esBasico ?? null,
      confianza: Number(confianza.toFixed(2)),
      motivo: mejor ? `Regla local: ${mejor.clave}` : ejemplo ? 'Ejemplo confirmado por el usuario' : 'Sin señales suficientes',
    };
  }
}
