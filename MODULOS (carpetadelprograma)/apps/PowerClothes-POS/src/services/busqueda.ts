/** Reglas de búsqueda compartidas: @@texto@@ significa "contiene". */
export const normalizarBusqueda = (valor: string) => valor
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-ES').trim();

export const interpretarBusqueda = (valor: string) => {
  const escrito = valor.trim();
  const conContiene = escrito.startsWith('@@');
  return { texto: normalizarBusqueda(conContiene ? escrito.slice(2).replace(/@@$/, '') : escrito), contiene: conContiene };
};

export interface OpcionCatalogo { id: string; clave?: string; nombre: string }

export const buscarCatalogo = <T extends OpcionCatalogo>(opciones: T[], valor: string) => {
  const { texto, contiene } = interpretarBusqueda(valor);
  if (!texto) return [];
  return opciones.filter((opcion) => {
    const clave = normalizarBusqueda(opcion.clave || '');
    const nombre = normalizarBusqueda(opcion.nombre);
    return contiene ? clave.includes(texto) || nombre.includes(texto) : clave.startsWith(texto) || nombre.startsWith(texto);
  });
};
