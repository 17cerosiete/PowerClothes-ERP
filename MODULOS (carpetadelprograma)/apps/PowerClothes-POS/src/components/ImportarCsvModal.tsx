import React, { useState } from 'react';
import './ImportarCsvModal.css';
import { csv } from '../api/endpoints';
import { toast } from './ToastNotification';
import { useCambiosSinGuardar } from '../hooks/useCambiosSinGuardar';
import { textoCabeceraExportacion62 } from '@powerclothes/domain';

interface ImportarCsvModalProps {
  tipo: 'articulos' | 'compras';
  onCerrar: () => void;
  onImportado: () => void;
}

const CABECERAS = {
  articulos: textoCabeceraExportacion62(),
  compras: 'tipo_operacion;referencia_documento;proveedor;fecha;referencia_articulo;cantidad;precio_coste;descuento;iva',
};

const leerBase64 = (archivo: File): Promise<string> => new Promise((resolver, rechazar) => {
  const lector = new FileReader();
  lector.onload = () => resolver(String(lector.result || '').split(',')[1] || '');
  lector.onerror = () => rechazar(new Error('No se pudo leer el archivo'));
  lector.readAsDataURL(archivo);
});

export const ImportarCsvModal: React.FC<ImportarCsvModalProps> = ({ tipo, onCerrar, onImportado }) => {
  const [texto, setTexto] = useState('');
  const [nombreArchivo, setNombreArchivo] = useState('');
  const [base64, setBase64] = useState<string | null>(null);
  const [archivoExcel, setArchivoExcel] = useState(false);
  const [vista, setVista] = useState<any>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [cargando, setCargando] = useState(false);
  const { solicitar, dialogo } = useCambiosSinGuardar({ texto, nombreArchivo, base64 }, onCerrar, true);

  const previsualizar = async (contenido: string, esArchivo = false) => {
    setCargando(true);
    setErrores([]);
    setAvisos([]);
    setVista(null);
    try {
      const resultado = esArchivo
        ? await csv.previsualizarArchivo(contenido)
        : tipo === 'articulos'
          ? await csv.previsualizar(contenido)
          : await csv.previsualizarCompras(contenido);
      setVista(resultado);
      setErrores(resultado?.errores || []);
      setAvisos(resultado?.avisos || []);
    } catch (e: any) {
      setErrores([e.message]);
    } finally {
      setCargando(false);
    }
  };

  const alElegirArchivo = async (evento: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = evento.target.files?.[0];
    if (!archivo) return;
    setNombreArchivo(archivo.name);
    setVista(null);
    setErrores([]);
    setAvisos([]);
    if (/\.(xlsx|xls)$/i.test(archivo.name)) {
      if (tipo !== 'articulos') {
        toast.error('Para compras guarda el Excel como CSV');
        setNombreArchivo('');
        return;
      }
      try {
        setBase64(await leerBase64(archivo));
        setArchivoExcel(true);
        setTexto('');
        toast.success('Excel listo: pulsa Importar Excel');
      } catch (e: any) {
        toast.error(e.message);
      }
      return;
    }
    try {
      const archivoBase64 = await leerBase64(archivo);
      setTexto('');
      setArchivoExcel(false);
      setBase64(archivoBase64);
      void previsualizar(archivoBase64, true);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const importar = async () => {
    setCargando(true);
    try {
      let resultado: any;
      if (base64 && archivoExcel) resultado = await csv.importarExcel(base64);
      else if (base64) resultado = await csv.importarArchivo(base64);
      else if (tipo === 'articulos') resultado = await csv.importar(texto);
      else resultado = await csv.importarCompras(texto);
      toast.success('Importación terminada');
      if (resultado?.avisos?.length) toast.info(`${resultado.avisos.length} aviso(s): ${resultado.avisos[0]}`);
      onImportado();
      onCerrar();
    } catch (e: any) {
      toast.error('No se pudo importar: ' + e.message);
    } finally {
      setCargando(false);
    }
  };

  const descargarPlantilla = () => {
    const contenido = '\uFEFF' + CABECERAS[tipo] + '\r\n';
    const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = tipo === 'articulos' ? 'plantilla-articulos.csv' : 'plantilla-compras.csv';
    enlace.click();
    URL.revokeObjectURL(url);
  };

  const filas: any[] = vista?.filas || vista?.compras || vista?.documentos || [];
  const claves = vista?.formato === 'exportacion-62'
    ? ['codigo', 'nombreModelo', 'colorFabricante', 'temporada', 'seccion', 'grupo', 'tipoTalla', 'color', 'ivaPct', 'precioCoste', 'precioVenta', 'referencia', 'tallas', 'stockTotal']
    : filas.length > 0 ? Object.keys(filas[0]).filter((c) => c !== 'numeroLinea').slice(0, 8) : [];
  const valorCelda = (fila: any, clave: string) => {
    const valor = fila[clave];
    if (Array.isArray(valor)) return valor.map((item) => item.talla ? `${item.talla}:${item.cantidad}` : String(item)).join(', ');
    return String(valor ?? '');
  };

  return (
    <>
    <div className="importar-overlay" onClick={() => solicitar(onCerrar)}>
      <div className="importar-card" onClick={(e) => e.stopPropagation()}>
        <h2 className="importar-titulo">Importar {tipo === 'articulos' ? 'artículos' : 'compras'}</h2>
        <p className="importar-ayuda">
          Selecciona la exportación de 62 columnas (tabulador, con cabecera en la línea 1) o un CSV con ;. Primero se comprueba; solo se importa si no hay errores.
        </p>
        <div className="importar-controles">
          <input type="file" accept={tipo === 'articulos' ? '.csv,.txt,.xlsx,.xls' : '.csv,.txt'} onChange={(e) => void alElegirArchivo(e)} />
          <button className="btn" onClick={descargarPlantilla}>Descargar plantilla</button>
        </div>
        {nombreArchivo && <p className="importar-archivo">Archivo: {nombreArchivo}</p>}
        {!base64 && (
          <textarea
            className="input importar-texto"
            placeholder="O pega aquí el contenido del CSV..."
            value={texto}
            onChange={(e) => { setTexto(e.target.value); setBase64(null); setArchivoExcel(false); }}
          />
        )}
        <div className="importar-acciones">
          <button className="btn" onClick={() => solicitar(onCerrar)}>Cancelar</button>
          <button className="btn" disabled={cargando || (!base64 && !texto.trim())} onClick={() => void (base64 ? previsualizar(base64, true) : previsualizar(texto))}>Comprobar</button>
          <button
            className="btn btn-primary"
            disabled={cargando || (!base64 && (!vista || errores.length > 0))}
            onClick={() => void importar()}
          >
            {archivoExcel ? 'Importar Excel' : 'Importar filas'}
          </button>
        </div>

        {errores.length > 0 && (
          <div className="importar-errores">
            <strong>Se encontraron errores:</strong>
            <ul>{errores.map((error, indice) => <li key={indice}>{error}</li>)}</ul>
          </div>
        )}
        {avisos.length > 0 && (
          <div className="importar-avisos">
            <strong>Avisos (se importará igual):</strong>
            <ul>{avisos.map((aviso, indice) => <li key={indice}>{aviso}</li>)}</ul>
          </div>
        )}
        {vista && errores.length === 0 && (
          <div className="importar-vista">
            <strong>Vista previa: {filas.length} filas correctas</strong>
            <div className="importar-tabla">
              <table>
                <thead><tr>{claves.map((clave) => <th key={clave}>{clave}</th>)}</tr></thead>
                <tbody>
                  {filas.slice(0, 8).map((fila, indice) => (
                    <tr key={indice}>{claves.map((clave) => <td key={clave}>{valorCelda(fila, clave)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
    {dialogo}
    </>
  );
};
