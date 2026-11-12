export function generarCsv(cabeceras: string[], filas: Array<Record<string, unknown>>) {
  const escapar = (valor: unknown) => {
    const texto = valor === null || valor === undefined ? '' : String(valor);
    return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  };
  return [cabeceras.join(';'), ...filas.map((fila) => cabeceras.map((cabecera) => escapar(fila[cabecera])).join(';'))].join('\r\n');
}
