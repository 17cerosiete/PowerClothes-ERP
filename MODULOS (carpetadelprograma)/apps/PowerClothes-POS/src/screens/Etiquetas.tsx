import React, { useState, useEffect, useCallback } from 'react';
import { toast } from '../components/ToastNotification';
import { Barcode39 } from '../components/Barcode39';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { SectionCard } from '../components/common/SectionCard';
import { BtnIcon } from '../components/common/BtnIcon';

interface ElementoEtiqueta {
  id: string;
  tipo: 'TEXTO' | 'CODIGO_BARRAS';
  campoEnlazado: string | null;
  textoEstatico: string | null;
  fuente: string;
  tamano: number;
  negrita: boolean;
  posXMM: number;
  posYMM: number;
  alineacion: 'izquierda' | 'centro' | 'derecha';
  anchoMM?: number;
  altoMM?: number;
  orden: number;
}

interface PlantillaEtiqueta {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  activa: boolean;
  esPredeterminada: boolean;
  tipoCodigoBarras: string;
  anchoMM: number;
  altoMM: number;
  margenXMM: number;
  margenYMM: number;
  separacionXMM: number;
  separacionYMM: number;
  etiquetasPorHoja: number;
  columnas: number;
  filas: number;
  empezarDesde: number;
  calibracionXMM: number;
  calibracionYMM: number;
  elementos: ElementoEtiqueta[];
}

const CAMPOS_ENLAZABLES = [
  { clave: 'codigo', nombre: 'Código del artículo' },
  { clave: 'codigoBarras', nombre: 'Código de barras' },
  { clave: 'nombreModelo', nombre: 'Nombre/Modelo' },
  { clave: 'descripcion', nombre: 'Descripción' },
  { clave: 'referencia', nombre: 'Referencia' },
  { clave: 'talla', nombre: 'Talla' },
  { clave: 'temporada', nombre: 'Temporada' },
  { clave: 'precioVenta', nombre: 'PVP' },
  { clave: 'precioRebaja', nombre: 'Precio Rebaja' },
  { clave: 'proveedor', nombre: 'Proveedor' },
  { clave: 'marca', nombre: 'Marca' },
  { clave: 'colorFabricante', nombre: 'Color fabricante' },
  { clave: 'seccion', nombre: 'Sección' },
  { clave: 'grupo', nombre: 'Grupo' },
  { clave: 'color', nombre: 'Color' },
];

const FUENTES = ['Arial', 'Bodoni MT', 'Arial Black', 'Book Antiqua', 'Leelawadee UI', 'Britannic Bold', 'sans-serif', 'serif'];

export const EtiquetasScreen: React.FC = () => {
  const [plantillas, setPlantillas] = useState<PlantillaEtiqueta[]>([]);
  const [plantillaActiva, setPlantillaActiva] = useState<PlantillaEtiqueta | null>(null);
  const [elementoSeleccionado, setElementoSeleccionado] = useState<string | null>(null);
  const [vista, setVista] = useState<'diseñador' | 'impresion'>('diseñador');

  // Datos de ejemplo para vista previa
  const datosEjemplo = {
    codigo: 'CAZ-NEG-I26-00001',
    codigoBarras: '659723',
    nombreModelo: 'Cazadora Básica',
    descripcion: 'Modelo base para catálogo inicial',
    referencia: 'REF-001',
    talla: 'M',
    temporada: 'Invierno 2026',
    precioVenta: '30.00',
    precioRebaja: '25.00',
    proveedor: 'Proveedor base',
    marca: 'Marca',
    colorFabricante: 'Negro',
    seccion: 'Cazadora',
    grupo: 'Hombre',
    color: 'Negro',
  };

  const cargarPlantillas = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/etiquetas/plantillas', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setPlantillas(data);
        if (data.length > 0 && !plantillaActiva) {
          setPlantillaActiva(data[0]);
        }
      }
    } catch (e: any) {
      // Fallback: usar plantilla provisional local
      const plantillaProvisional: PlantillaEtiqueta = {
        id: 'etiqueta-1-precio-id',
        codigo: 'ETIQUETA-1-PRECIO',
        nombre: 'Etiqueta 1 Precio',
        descripcion: 'Plantilla provisional pendiente de confirmar con etiqueta real',
        activa: true,
        esPredeterminada: true,
        tipoCodigoBarras: 'CODE39',
        anchoMM: 48.5,
        altoMM: 25.4,
        margenXMM: 0,
        margenYMM: 0,
        separacionXMM: 0,
        separacionYMM: 0,
        etiquetasPorHoja: 44,
        columnas: 4,
        filas: 11,
        empezarDesde: 1,
        calibracionXMM: 0,
        calibracionYMM: 0,
        elementos: [
          { id: '1', tipo: 'TEXTO', campoEnlazado: null, textoEstatico: 'Etiqueta13', fuente: 'Arial', tamano: 10, negrita: false, posXMM: 5, posYMM: 5, alineacion: 'izquierda', orden: 1 },
          { id: '2', tipo: 'TEXTO', campoEnlazado: 'talla', textoEstatico: null, fuente: 'Bodoni MT', tamano: 14, negrita: true, posXMM: 5, posYMM: 15, alineacion: 'izquierda', orden: 2 },
          { id: '3', tipo: 'TEXTO', campoEnlazado: 'codigoBarras', textoEstatico: null, fuente: 'Arial Black', tamano: 10, negrita: false, posXMM: 5, posYMM: 40, alineacion: 'centro', orden: 3 },
          { id: '4', tipo: 'CODIGO_BARRAS', campoEnlazado: 'codigoBarras', textoEstatico: null, fuente: '3 of 9 Barcode', tamano: 20, negrita: false, posXMM: 10, posYMM: 50, alineacion: 'centro', anchoMM: 30, altoMM: 15, orden: 4 },
          { id: '5', tipo: 'TEXTO', campoEnlazado: 'codigo', textoEstatico: null, fuente: 'Bodoni MT', tamano: 10, negrita: false, posXMM: 5, posYMM: 70, alineacion: 'izquierda', orden: 5 },
          { id: '6', tipo: 'TEXTO', campoEnlazado: null, textoEstatico: 'Etiqueta3', fuente: 'Book Antiqua', tamano: 10, negrita: false, posXMM: 5, posYMM: 80, alineacion: 'izquierda', orden: 6 },
          { id: '7', tipo: 'TEXTO', campoEnlazado: null, textoEstatico: 'Etiqueta2 + Etiqueta66 + Etiqueta9 (marca + modelo C.F. + color)', fuente: 'Bodoni MT', tamano: 10, negrita: false, posXMM: 5, posYMM: 90, alineacion: 'izquierda', orden: 7 },
          { id: '8', tipo: 'TEXTO', campoEnlazado: null, textoEstatico: 'Etiqueta19', fuente: 'Bodoni MT', tamano: 10, negrita: false, posXMM: 5, posYMM: 100, alineacion: 'izquierda', orden: 8 },
          { id: '9', tipo: 'TEXTO', campoEnlazado: 'precioVenta', textoEstatico: null, fuente: 'Leelawadee UI', tamano: 12, negrita: true, posXMM: 5, posYMM: 110, alineacion: 'izquierda', orden: 9 },
        ],
      };
      setPlantillas([plantillaProvisional]);
      setPlantillaActiva(plantillaProvisional);
    }
  };

  useEffect(() => { cargarPlantillas(); }, []);

  const getElementoText = (elem: ElementoEtiqueta): string => {
    if (elem.textoEstatico) return elem.textoEstatico;
    if (elem.campoEnlazado && datosEjemplo[elem.campoEnlazado as keyof typeof datosEjemplo]) {
      return String(datosEjemplo[elem.campoEnlazado as keyof typeof datosEjemplo]);
    }
    return '';
  };

  const actualizarElemento = (id: string, campo: string, valor: any) => {
    if (!plantillaActiva) return;
    const nuevosElementos = plantillaActiva.elementos.map(e =>
      e.id === id ? { ...e, [campo]: valor } : e
    );
    setPlantillaActiva({ ...plantillaActiva, elementos: nuevosElementos });
  };

  return (
    <div className="etiquetas-container">
      <PanelTitulo titulo="Etiquetas" tienda="01" caja="01" version="0.1.0" />

      <div className="etiquetas-toolbar">
        <div className="etiquetas-vista-selector">
          <button className={`btn ${vista === 'diseñador' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setVista('diseñador')}>Diseñador</button>
          <button className={`btn ${vista === 'impresion' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setVista('impresion')}>Impresión</button>
        </div>
        <span style={{ fontSize: '12px', color: 'var(--color-hex-888)', marginLeft: '15px' }}>
          Plantilla provisional - pendiente de confirmar con etiqueta real
        </span>
      </div>

      {vista === 'diseñador' && plantillaActiva && (
        <div className="etiquetas-diseñador">
          <div className="diseñador-sidebar">
            <h3>Plantilla: {plantillaActiva.nombre}</h3>
            <p style={{ fontSize: '12px', color: 'var(--color-hex-666)' }}>{plantillaActiva.descripcion}</p>
            <div className="diseñador-info">
              <p><strong>Tipo código:</strong> {plantillaActiva.tipoCodigoBarras}</p>
              <p><strong>Medidas:</strong> {plantillaActiva.anchoMM} × {plantillaActiva.altoMM} mm</p>
              <p><strong>Hoja:</strong> {plantillaActiva.columnas} × {plantillaActiva.filas} = {plantillaActiva.etiquetasPorHoja} etiquetas</p>
            </div>
            <h4>Elementos ({plantillaActiva.elementos.length})</h4>
            <div className="elementos-lista">
              {plantillaActiva.elementos.sort((a, b) => a.orden - b.orden).map(elem => (
                <div
                  key={elem.id}
                  className={`elemento-item ${elementoSeleccionado === elem.id ? 'selected' : ''}`}
                  onClick={() => setElementoSeleccionado(elem.id)}
                >
                  <span className="elem-tipo">{elem.tipo === 'CODIGO_BARRAS' ? '📊' : '📝'}</span>
                  <span className="elem-nombre">{elem.campoEnlazado || elem.textoEstatico || 'Sin nombre'}</span>
                  <span className="elem-pos">({elem.posXMM}, {elem.posYMM})</span>
                </div>
              ))}
            </div>
          </div>

          <div className="diseñador-canvas">
            <div className="canvas-preview" style={{
              width: `${plantillaActiva.anchoMM * 3}px`,
              height: `${plantillaActiva.altoMM * 3}px`,
              border: '2px solid var(--color-hex-333)',
              position: 'relative',
              background: 'white',
              margin: '0 auto',
            }}>
              {plantillaActiva.elementos.map(elem => (
                <div
                  key={elem.id}
                  style={{
                    position: 'absolute',
                    left: `${elem.posXMM * 3}px`,
                    top: `${elem.posYMM * 3}px`,
                    fontSize: `${elem.tamano * 0.8}px`,
                    fontWeight: elem.negrita ? 'bold' : 'normal',
                    fontFamily: elem.fuente,
                    textAlign: elem.alineacion === 'izquierda' ? 'left' : elem.alineacion === 'centro' ? 'center' : 'right',
                    cursor: 'pointer',
                    border: elementoSeleccionado === elem.id ? '1px dashed red' : 'none',
                    padding: '2px',
                  }}
                  onClick={() => setElementoSeleccionado(elem.id)}
                >
                  {elem.tipo === 'CODIGO_BARRAS' ? (
                    <Barcode39 value={datosEjemplo.codigoBarras} width={elem.anchoMM ? elem.anchoMM * 3 : 90} height={elem.altoMM ? elem.altoMM * 3 : 45} showText={false} />
                  ) : (
                    getElementoText(elem)
                  )}
                </div>
              ))}
            </div>

            {elementoSeleccionado && (
              <div className="elemento-editor">
                <h4>Editar elemento</h4>
                {(() => {
                  const elem = plantillaActiva.elementos.find(e => e.id === elementoSeleccionado);
                  if (!elem) return null;
                  return (
                    <div className="editor-grid">
                      <div className="editor-row">
                        <label>Tipo:</label>
                        <select value={elem.tipo} onChange={(e) => actualizarElemento(elem.id, 'tipo', e.target.value)}>
                          <option value="TEXTO">Texto</option>
                          <option value="CODIGO_BARRAS">Código de barras</option>
                        </select>
                      </div>
                      <div className="editor-row">
                        <label>Campo enlazado:</label>
                        <select value={elem.campoEnlazado || ''} onChange={(e) => actualizarElemento(elem.id, 'campoEnlazado', e.target.value || null)}>
                          <option value="">-- Estático --</option>
                          {CAMPOS_ENLAZABLES.map(c => <option key={c.clave} value={c.clave}>{c.nombre}</option>)}
                        </select>
                      </div>
                      {elem.campoEnlazado === null && (
                        <div className="editor-row">
                          <label>Texto estático:</label>
                          <input type="text" value={elem.textoEstatico || ''} onChange={(e) => actualizarElemento(elem.id, 'textoEstatico', e.target.value)} />
                        </div>
                      )}
                      <div className="editor-row">
                        <label>Fuente:</label>
                        <select value={elem.fuente} onChange={(e) => actualizarElemento(elem.id, 'fuente', e.target.value)}>
                          {FUENTES.map(f => <option key={f} value={f}>{f}</option>)}
                        </select>
                      </div>
                      <div className="editor-row">
                        <label>Tamaño:</label>
                        <input type="number" value={elem.tamano} onChange={(e) => actualizarElemento(elem.id, 'tamano', Number(e.target.value))} />
                      </div>
                      <div className="editor-row">
                        <label>Negrita:</label>
                        <input type="checkbox" checked={elem.negrita} onChange={(e) => actualizarElemento(elem.id, 'negrita', e.target.checked)} />
                      </div>
                      <div className="editor-row">
                        <label>Posición X (mm):</label>
                        <input type="number" step="0.5" value={elem.posXMM} onChange={(e) => actualizarElemento(elem.id, 'posXMM', Number(e.target.value))} />
                      </div>
                      <div className="editor-row">
                        <label>Posición Y (mm):</label>
                        <input type="number" step="0.5" value={elem.posYMM} onChange={(e) => actualizarElemento(elem.id, 'posYMM', Number(e.target.value))} />
                      </div>
                      <div className="editor-row">
                        <label>Alineación:</label>
                        <select value={elem.alineacion} onChange={(e) => actualizarElemento(elem.id, 'alineacion', e.target.value)}>
                          <option value="izquierda">Izquierda</option>
                          <option value="centro">Centro</option>
                          <option value="derecha">Derecha</option>
                        </select>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      )}

      {vista === 'impresion' && (
        <div className="etiquetas-impresion">
          <SectionCard title="Impresión de Etiquetas">
            <p className="config-desc">
              Selecciona una plantilla, el artículo y la cantidad. Vista previa antes de imprimir.
            </p>
            <div className="impresion-controles">
              <div className="form-row">
                <div className="form-group">
                  <label>Plantilla</label>
                  <select className="input" value={plantillaActiva?.id || ''} onChange={(e) => {
                    const p = plantillas.find(pl => pl.id === e.target.value);
                    if (p) setPlantillaActiva(p);
                  }}>
                    {plantillas.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Código de barras de ejemplo</label>
                  <input className="input" value={datosEjemplo.codigoBarras} readOnly />
                </div>
              </div>
            </div>

            {plantillaActiva && (
              <div className="impresion-preview">
                <h3>Vista previa de la etiqueta</h3>
                <div className="etiqueta-canvas" style={{
                  width: `${plantillaActiva.anchoMM * 4}px`,
                  height: `${plantillaActiva.altoMM * 4}px`,
                  border: '2px solid var(--color-hex-333)',
                  position: 'relative',
                  background: 'white',
                  margin: '10px 0',
                }}>
                  {plantillaActiva.elementos.map(elem => (
                    <div
                      key={elem.id}
                      style={{
                        position: 'absolute',
                        left: `${elem.posXMM * 4}px`,
                        top: `${elem.posYMM * 4}px`,
                        fontSize: `${elem.tamano * 0.8}px`,
                        fontWeight: elem.negrita ? 'bold' : 'normal',
                        fontFamily: elem.fuente,
                        textAlign: elem.alineacion === 'izquierda' ? 'left' : elem.alineacion === 'centro' ? 'center' : 'right',
                      }}
                    >
                      {elem.tipo === 'CODIGO_BARRAS' ? (
                        <Barcode39 value={datosEjemplo.codigoBarras} width={elem.anchoMM ? elem.anchoMM * 4 : 120} height={elem.altoMM ? elem.altoMM * 4 : 60} showText={false} />
                      ) : (
                        getElementoText(elem)
                      )}
                    </div>
                  ))}
                </div>
                <div className="impresion-acciones">
                  <button className="btn btn-primary" onClick={() => window.print()}>🖨️ Imprimir</button>
                  <button className="btn btn-ghost" onClick={() => toast.info('Hoja de prueba enviada')}>Hoja de prueba</button>
                </div>
              </div>
            )}
          </SectionCard>
        </div>
      )}
    </div>
  );
};

export default EtiquetasScreen;
