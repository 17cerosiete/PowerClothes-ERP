import React, { useEffect } from 'react';
import './Dialogo.css';

interface DialogoProps {
  titulo: string;
  mensaje: string;
  textoAceptar?: string;
  textoCancelar?: string;
  onAceptar: () => void;
  onCancelar: () => void;
}

export const Dialogo: React.FC<DialogoProps> = ({
  titulo,
  mensaje,
  textoAceptar = 'Aceptar',
  textoCancelar = 'Cancelar',
  onAceptar,
  onCancelar,
}) => {
  useEffect(() => {
    const manejarTecla = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancelar();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        onAceptar();
      }
    };
    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [onAceptar, onCancelar]);

  return (
    <div className="dialogo__fondo" role="presentation" data-esc-handler onMouseDown={(event) => event.target === event.currentTarget && onCancelar()}>
      <section className="dialogo" role="alertdialog" aria-modal="true" aria-labelledby="dialogo-titulo" aria-describedby="dialogo-mensaje">
        <h2 id="dialogo-titulo" className="dialogo__titulo">{titulo}</h2>
        <p id="dialogo-mensaje" className="dialogo__mensaje">{mensaje}</p>
        <footer className="dialogo__acciones">
          <button type="button" onClick={onCancelar}>{textoCancelar}</button>
          <button type="button" className="primario" autoFocus onClick={onAceptar}>{textoAceptar}</button>
        </footer>
      </section>
    </div>
  );
};
