import React from 'react';
import './Logo.css';

type LogoSize = 'login' | 'compact' | 'menu';

interface LogoProps {
  size?: LogoSize;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ size = 'compact', className = '' }) => (
  <img
    className={`logo logo--${size} ${className}`.trim()}
    src="assets/marca/logo-oficial.svg"
    alt="Power Clothes"
  />
);
