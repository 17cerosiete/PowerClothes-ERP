/** Punto de extensión: ningún proveedor de IA se conecta desde este módulo. */
export interface FichaWebGenerada { titulo: string; descripcion: string; atributos: Record<string, unknown>; fotos: string[]; precio: unknown }
export async function generarFichaWeb(articulo: any): Promise<FichaWebGenerada> {
  return { titulo: articulo.nombreModelo, descripcion: articulo.descripcion || '', atributos: {}, fotos: articulo.codigoBarras ? [`${articulo.codigoBarras}.JPG`] : [], precio: articulo.precioRebaja || articulo.precioVenta };
}
