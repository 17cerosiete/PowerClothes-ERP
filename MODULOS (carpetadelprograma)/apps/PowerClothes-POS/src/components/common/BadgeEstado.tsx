import React from 'react';
import './BadgeEstado.css';

export type EstadoColor = 'pendiente' | 'parcial' | 'recibida' | 'validada' | 'anulada' | 'abonada' | 'abierta' | 'cerrada' | 'activa' | 'inactiva' | 'default';

const estadoColors: Record<EstadoColor, { bg: string; color: string }> = {
  pendiente: { bg: 'rgba(255, 193, 7, 0.15)', color: 'var(--color-hex-e0a800)' },
  parcial: { bg: 'rgba(31, 95, 168, 0.15)', color: 'var(--azul)' },
  recibida: { bg: 'rgba(40, 167, 69, 0.15)', color: 'var(--color-hex-28a745)' },
  validada: { bg: 'rgba(40, 167, 69, 0.15)', color: 'var(--color-hex-28a745)' },
  abonada: { bg: 'rgba(156, 39, 176, 0.15)', color: 'var(--color-hex-9c27b0)' },
  anulada: { bg: 'rgba(220, 53, 69, 0.15)', color: 'var(--color-hex-dc3545)' },
  abierta: { bg: 'rgba(40, 167, 69, 0.15)', color: 'var(--color-hex-28a745)' },
  cerrada: { bg: 'rgba(108, 117, 125, 0.15)', color: 'var(--color-hex-6c757d)' },
  activa: { bg: 'rgba(40, 167, 69, 0.15)', color: 'var(--color-hex-28a745)' },
  inactiva: { bg: 'rgba(108, 117, 125, 0.15)', color: 'var(--color-hex-6c757d)' },
  default: { bg: 'rgba(108, 117, 125, 0.15)', color: 'var(--color-hex-6c757d)' },
};

export interface BadgeEstadoProps {
  estado: string;
  color?: EstadoColor;
  small?: boolean;
}

export const BadgeEstado: React.FC<BadgeEstadoProps> = ({
  estado,
  color = 'default',
  small = false,
}) => {
  const { bg, color: txtColor } = estadoColors[color];
  return (
    <span className={`badge-estado ${small ? 'badge-estado--small' : ''}`} style={{ backgroundColor: bg, color: txtColor }}>
      {estado}
    </span>
  );
};
