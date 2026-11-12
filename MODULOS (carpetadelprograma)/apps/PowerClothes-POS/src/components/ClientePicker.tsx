import React, { useState, useEffect } from 'react';
import './ClientePicker.css';
import { clientes, Cliente } from '../api/endpoints';
import { PanelTitulo } from '../components/common/PanelTitulo';
import { MensajeVacio } from '../components/common/MensajeVacio';

interface ClientePickerProps {
  onSelect: (cliente: Cliente) => void;
  onClear: () => void;
  onClose: () => void;
}

export const ClientePicker: React.FC<ClientePickerProps> = ({ onSelect, onClear, onClose }) => {
  const [busqueda, setBusqueda] = useState('');
  const [lista, setLista] = useState<Cliente[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    clientes
      .listar(true)
      .then(setLista)
      .catch(() => setLista([]))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const filtrados = lista.filter(c =>
    !busqueda ||
    c.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    (c.dni || '').toLowerCase().includes(busqueda.toLowerCase()) ||
    (c.telefono || '').toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div className="cobro-overlay">
      <div className="cobro-card cliente-card">
        <PanelTitulo
          titulo="Seleccionar Cliente"
          onSiguiente={onClear}
        />
        <div className="cliente-search-wrapper">
          <input
            autoFocus
            type="text"
            className="cliente-search"
            placeholder="Buscar por nombre, DNI o teléfono..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <div className="cliente-list">
          {isLoading ? (
            <div className="cliente-empty">Cargando clientes...</div>
          ) : filtrados.length === 0 ? (
            <MensajeVacio title={busqueda ? 'Sin resultados' : 'Sin clientes'} icon="👥" />
          ) : (
            filtrados.slice(0, 30).map(c => (
              <button key={c.id} className="cliente-row" onClick={() => onSelect(c)}>
                <span className="cliente-name">{c.nombre}</span>
                <span className="cliente-dni">{c.dni}</span>
                {Number(c.descuentoPct) > 0 && <span className="cliente-dto">{Number(c.descuentoPct)}% dto.</span>}
              </button>
            ))
          )}
        </div>
        <div className="cobro-actions">
          <button className="btn-cancel" onClick={onClose}>Cancelar (Esc)</button>
          <button className="btn-confirm" onClick={onClear}>De contado</button>
        </div>
      </div>
    </div>
  );
};
