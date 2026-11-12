import React, { useState, useEffect } from 'react';
import './Galeria.css';
import { toast } from '../components/ToastNotification';

interface FotoArticulo {
  id: string;
  codigo: string;
  nombreModelo: string;
  fotoUrl: string;
  stockActual: number;
}

export const GaleriaScreen: React.FC = () => {
  const [fotos, setFotos] = useState<FotoArticulo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [seleccionada, setSeleccionada] = useState<FotoArticulo | null>(null);

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/articulos', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      const conFoto = data.filter((a: any) => a.fotoUrl);
      setFotos(conFoto);
    } catch (e: any) {
      toast.error('Error cargando galería');
    } finally {
      setCargando(false);
    }
  };

  const filtradas = fotos.filter(f => {
    if (!busqueda) return true;
    const q = busqueda.toLowerCase();
    return f.codigo.toLowerCase().includes(q) || f.nombreModelo.toLowerCase().includes(q);
  });

  return (
    <div className="galeria-container">
      <div className="galeria-toolbar">
        <input type="text" className="input" placeholder="Buscar artículo..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} style={{ flex: 1, maxWidth: 400 }} />
        <span className="galeria-count">{filtradas.length} fotos</span>
        <button className="btn" onClick={cargar}>Actualizar <span className="kbd">F5</span></button>
      </div>

      <div className="galeria-grid">
        {cargando ? (
          <div className="galeria-empty">Cargando...</div>
        ) : filtradas.length === 0 ? (
          <div className="galeria-empty">{busqueda ? 'Sin resultados' : 'No hay artículos con fotos'}</div>
        ) : (
          filtradas.map((foto) => (
            <div key={foto.id} className="galeria-item" onClick={() => setSeleccionada(foto)}>
              <div className="galeria-img-container">
                <img
                  src={foto.fotoUrl}
                  alt={foto.nombreModelo}
                  onError={(e) => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect fill="%23222" width="100" height="100"/><text fill="%23666" x="50" y="50" text-anchor="middle" font-size="12">Sin foto</text></svg>'; }}
                />
              </div>
              <div className="galeria-info">
                <span className="galeria-codigo">{foto.codigo}</span>
                <span className="galeria-nombre">{foto.nombreModelo}</span>
                <span className="galeria-stock">Stock: {foto.stockActual}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {seleccionada && (
        <div className="galeria-modal" onClick={() => setSeleccionada(null)}>
          <div className="galeria-modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="galeria-close" onClick={() => setSeleccionada(null)}>✕</button>
            <img src={seleccionada.fotoUrl} alt={seleccionada.nombreModelo} />
            <div className="galeria-modal-info">
              <h3>{seleccionada.nombreModelo}</h3>
              <p>Código: <span className="mono">{seleccionada.codigo}</span></p>
              <p>Stock: {seleccionada.stockActual}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
