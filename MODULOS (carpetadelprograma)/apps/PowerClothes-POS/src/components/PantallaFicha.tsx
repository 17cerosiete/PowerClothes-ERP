import React from 'react';
import './PantallaFicha.css';

interface PantallaFichaProps {
  titulo: string;
  children: React.ReactNode;
  acciones?: React.ReactNode;
}

export const PantallaFicha: React.FC<PantallaFichaProps> = ({ titulo, children, acciones }) => (
  <section className="pantalla-ficha">
    <header className="pantalla-ficha__header">{titulo}</header>
    <div className="pantalla-ficha__content">{children}</div>
    {acciones && <footer className="pantalla-ficha__acciones">{acciones}</footer>}
  </section>
);
