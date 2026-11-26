/**
 * Interfaz para cambiar de proveedor de IA sin tocar el servicio de catálogo.
 * El proveedor por defecto es local y no tiene coste; un adaptador remoto puede
 * implementar esta misma interfaz en el futuro.
 */

export interface ArticuloParaIA {
  id: string;
  codigo: string;
  nombreModelo: string;
  descripcion?: string | null;
  marca?: string | null;
  seccionClave: string;
  seccionNombre: string;
  fotoUrl?: string | null;
  temporadaClave?: string | null;
}

export interface EjemploIA {
  seccionClave: string;
  texto: string;
  subtipoClave: string;
  esBasico: boolean | null;
}

export interface PropuestaIA {
  subtipoClave: string | null;
  longitudClave: string | null;
  esBasico: boolean | null;
  confianza: number;
  motivo: string;
}

export interface ClasificadorIA {
  readonly proveedor: string;
  proponer(lote: ArticuloParaIA[], ejemplos: EjemploIA[]): Promise<PropuestaIA[]>;
}
