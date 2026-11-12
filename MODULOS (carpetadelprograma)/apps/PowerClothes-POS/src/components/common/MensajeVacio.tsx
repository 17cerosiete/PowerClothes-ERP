import React from 'react';
import './MensajeVacio.css';

export interface MensajeVacioProps {
  title: string;
  subtitle?: string;
  icon?: string;
}

export const MensajeVacio: React.FC<MensajeVacioProps> = ({
  title,
  subtitle,
  icon = '📭',
}) => {
  return (
    <div className="mensaje-vacio">
      <span className="mensaje-vacio__icon">{icon}</span>
      <h3 className="mensaje-vacio__title">{title}</h3>
      {subtitle && <p className="mensaje-vacio__subtitle">{subtitle}</p>}
    </div>
  );
};
