import React from 'react';
import './PantallaListado.css';

interface PantallaListadoProps {
  titulo: string;
  contador?: string;
  acciones?: React.ReactNode;
  children: React.ReactNode;
}

export const PantallaListado: React.FC<PantallaListadoProps> = ({ titulo, contador, acciones, children }) => (
  <section className="pantalla-listado">
    <header className="pantalla-listado__header">
      <div className="pantalla-listado__titulo">{titulo}</div>
      {contador && <div className="pantalla-listado__contador">{contador}</div>}
      {acciones && <div className="pantalla-listado__acciones">{acciones}</div>}
    </header>
    <div className="pantalla-listado__body">{children}</div>
  </section>
);
