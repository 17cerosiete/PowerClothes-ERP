import React from 'react';
import './BtnIcon.css';

export interface BtnIconProps {
  icon: string;
  label: string;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  active?: boolean;
  shortcut?: string;
}

export const BtnIcon: React.FC<BtnIconProps> = ({
  icon,
  label,
  onClick,
  variant = 'ghost',
  disabled = false,
  active = false,
  shortcut,
}) => {
  const base = 'btn-icon';
  const classes = [base, `btn-icon--${variant}`];
  if (active) classes.push('btn-icon--active');
  if (disabled) classes.push('btn-icon--disabled');

  return (
    <button
      className={classes.join(' ')}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
    >
      <span className="btn-icon__icon">{icon}</span>
      <span className="btn-icon__label">{label}</span>
      {shortcut && <span className="btn-icon__shortcut">{shortcut}</span>}
    </button>
  );
};
