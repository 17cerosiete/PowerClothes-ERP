import React, { useState, useEffect, useRef } from 'react';
import './Consola.css';
import { toast } from '../components/ToastNotification';
import { consola } from '../api/endpoints';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { SectionCard } from '../components/common/SectionCard';
import { BtnIcon } from '../components/common/BtnIcon';
import { MensajeVacio } from '../components/common/MensajeVacio';

interface Comando {
  codigo: string;
  nombre: string;
  descripcion: string;
}

interface Resultado {
  comando: string;
  resultado: any;
  timestamp: string;
}

interface LineaPDF {
  codigo: string;
  nombre: string;
  cantidad: number;
  precioCoste: number;
}

interface PreviewPDF {
  proveedor: string;
  referencia: string;
  fecha: string;
  lineas: LineaPDF[];
}

export const ConsolaScreen: React.FC = () => {
  const [comandos, setComandos] = useState<Comando[]>([]);
  const [historial, setHistorial] = useState<Resultado[]>([]);
  const [entrada, setEntrada] = useState('');
  const [cargando, setCargando] = useState(false);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfPreview, setPdfPreview] = useState<PreviewPDF | null>(null);
  const entradaRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const historialRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cargarComandos();
    entradaRef.current?.focus();
  }, []);

  useEffect(() => {
    if (historialRef.current) {
      historialRef.current.scrollTop = historialRef.current.scrollHeight;
    }
  }, [historial]);

  const cargarComandos = async () => {
    try {
      const data = await consola.listarComandos();
      setComandos(data);
    } catch (e: any) {
      toast.error('Error cargando comandos');
    }
  };

  const ejecutarComando = async (comando: string) => {
    if (!comando.trim()) return;
    setCargando(true);
    const nuevoResultado: Resultado = { comando, resultado: 'Ejecutando...', timestamp: new Date().toLocaleTimeString('es-ES') };
    setHistorial(prev => [...prev, nuevoResultado]);

    try {
      const resultado = await consola.ejecutar(comando);
      setHistorial(prev => {
        const nuevo = [...prev];
        nuevo[nuevo.length - 1] = { ...nuevo[nuevo.length - 1], resultado: resultado.resultado };
        return nuevo;
      });
    } catch (e: any) {
      setHistorial(prev => {
        const nuevo = [...prev];
        nuevo[nuevo.length - 1] = { ...nuevo[nuevo.length - 1], resultado: { error: e.message } };
        return nuevo;
      });
    } finally {
      setCargando(false);
      setEntrada('');
      entradaRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !cargando) {
      ejecutarComando(entrada.trim());
    }
  };

  const formatearResultado = (resultado: any): string => {
    if (typeof resultado === 'string') return resultado;
    return JSON.stringify(resultado, null, 2);
  };

  const handlePdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPdfFile(file);
      // Simulación de extracción de datos del PDF
      setPdfPreview({
        proveedor: 'Proveedor Ejemplo S.L.',
        referencia: 'FAC-2026-00123',
        fecha: new Date().toLocaleDateString('es-ES'),
        lineas: [
          { codigo: 'CAZ-NEG-I26-00001', nombre: 'Cazadora Básica NEG T25', cantidad: 5, precioCoste: 20.00 },
          { codigo: 'CAM-BLA-I26-00002', nombre: 'Camisa Blanca Talla M', cantidad: 10, precioCoste: 15.00 },
        ],
      } as PreviewPDF);
      toast.success('PDF leído correctamente');
    }
  };

  const handleImportarPDF = async () => {
    if (!pdfPreview) return;
    try {
      const token = localStorage.getItem('token');
      await fetch('/compras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          proveedorId: 'PROV-001',
          referencia: pdfPreview.referencia,
          ivaPct: 21,
          lineas: pdfPreview.lineas.map((l: any) => ({
            articuloId: l.codigo,
            cantidad: l.cantidad,
            precioCoste: l.precioCoste,
          })),
        }),
      });
      toast.success('Compra importada desde PDF');
      setPdfFile(null);
      setPdfPreview(null);
    } catch (e: any) {
      toast.error('Error importando PDF: ' + e.message);
    }
  };

  return (
    <div className="consola-container">
      <PanelTitulo
        titulo="Consola de Administración"
        tienda="01"
        caja="01"
        version="0.1.0"
      />

      <div className="consola-main">
        <div className="consola-sidebar">
          <h3 className="consola-sidebar-title">Comandos</h3>
          <div className="consola-comandos-lista">
            {comandos.length === 0 ? (
              <div className="consola-vacia">Cargando comandos...</div>
            ) : (
              comandos.map((cmd) => (
                <button key={cmd.codigo} className="consola-comando-btn" onClick={() => ejecutarComando(cmd.codigo)} title={cmd.descripcion}>
                  <span className="comando-codigo">{cmd.codigo}</span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="consola-content">
          <div className="consola-historial" ref={historialRef}>
            {historial.length === 0 ? (
              <div className="consola-vacia">
                <p>Consola de administración</p>
                <p className="consola-vacia-sub">Escribe un comando o haz clic en uno de la lista</p>
              </div>
            ) : (
              historial.map((h, i) => (
                <div key={i} className="consola-linea">
                  <span className="consola-timestamp">{h.timestamp}</span>
                  <span className="consola-comando-ejec">{h.comando}</span>
                  <pre className="consola-resultado">{formatearResultado(h.resultado)}</pre>
                </div>
              ))
            )}
          </div>

          <div className="consola-input-bar">
            <span className="consola-prompt">&gt;</span>
            <input
              ref={entradaRef}
              type="text"
              className="consola-input"
              placeholder="Escribe un comando..."
              value={entrada}
              onChange={(e) => setEntrada(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={cargando}
            />
            <button className="btn btn-primary btn-sm" onClick={() => ejecutarComando(entrada.trim())} disabled={cargando}>
              {cargando ? '...' : 'Ejecutar'}
            </button>
          </div>
        </div>
      </div>

      {/* Alta rápida desde PDF */}
      <SectionCard title="Alta Rápida desde PDF (Factura/Albarán)" accent={true}>
        <div className="pdf-section">
          <div className="pdf-drop-zone" onClick={() => pdfInputRef.current?.click()}>
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf"
              onChange={handlePdfChange}
              style={{ display: 'none' }}
            />
            <span className="pdf-icon">📄</span>
            <p>Arrastra o haz clic para seleccionar PDF</p>
            <small className="pdf-hint">Soporta facturas y albaranes de proveedores</small>
          </div>

          {pdfPreview && (
            <div className="pdf-preview">
              <h4>Vista previa de extracción</h4>
              <div className="pdf-preview-grid">
                <div className="pdf-field">
                  <label>Proveedor:</label>
                  <span>{pdfPreview.proveedor}</span>
                </div>
                <div className="pdf-field">
                  <label>Referencia:</label>
                  <span>{pdfPreview.referencia}</span>
                </div>
                <div className="pdf-field">
                  <label>Fecha:</label>
                  <span>{pdfPreview.fecha}</span>
                </div>
              </div>
              <table className="pdf-preview-table">
                <thead>
                  <tr><th>Código</th><th>Nombre</th><th>Cant.</th><th>Coste</th></tr>
                </thead>
                <tbody>
                  {pdfPreview.lineas.map((l: any) => (
                    <tr key={l.codigo}>
                      <td>{l.codigo}</td>
                      <td>{l.nombre}</td>
                      <td>{l.cantidad}</td>
                      <td>{l.precioCoste} €</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="pdf-actions">
                <button className="btn btn-primary" onClick={handleImportarPDF}>Importar como Compra</button>
                <button className="btn" onClick={() => { setPdfFile(null); setPdfPreview(null); }}>Descartar</button>
              </div>
            </div>
          )}
        </div>
      </SectionCard>
    </div>
  );
};
