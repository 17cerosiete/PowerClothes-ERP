import React from 'react';
import './PanelTitulo.css';

export interface PanelTituloProps {
  titulo: string;
  tienda?: string;
  caja?: string;
  version?: string;
  onAnterior?: () => void;
  onSiguiente?: () => void;
}

export const PanelTitulo: React.FC<PanelTituloProps> = ({
  titulo,
  tienda = '01',
  caja = '01',
  version = '0.1.0',
  onAnterior,
  onSiguiente,
}) => {
  const hoy = new Date();
  const fechaStr = hoy.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  return (
    <div className="panel-titulo">
      <div className="panel-titulo__izquierda">
        <h2 className="panel-titulo__titulo">{titulo}</h2>
      </div>

      <div className="panel-titulo__derecha">
        <div className="panel-titulo__datos">
          <span className="panel-titulo__dato">🏪 {tienda}</span>
          <span className="panel-titulo__dato">🗄️ {caja}</span>
          <span className="panel-titulo__dato">📅 F: {fechaStr}</span>
          <span className="panel-titulo__dato">🏷️ V: {version}</span>
        </div>

        <div className="panel-titulo__acciones">
          {onAnterior && (
            <button
              className="btn-icon btn-icon--ghost"
              onClick={onAnterior}
              aria-label="Anterior"
            >
              <span className="btn-icon__icon">⬅️</span>
              <span className="btn-icon__label">Anterior</span>
            </button>
          )}
          {onSiguiente && (
            <button
              className="btn-icon btn-icon--ghost"
              onClick={onSiguiente}
              aria-label="Siguiente"
            >
              <span className="btn-icon__icon">➡️</span>
              <span className="btn-icon__label">Siguiente</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
