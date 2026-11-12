import React from 'react';
import { ChartNoAxesColumn, CircleHelp, Globe, Settings, Store, Terminal, Warehouse } from 'lucide-react';
import './ModuleButton.css';

const ICONS = {
  store: Store,
  warehouse: Warehouse,
  'chart-no-axes-column': ChartNoAxesColumn,
  globe: Globe,
  terminal: Terminal,
  settings: Settings,
} as const;

export interface ModuleButtonProps {
  icon: string;
  label: string;
  shortcut: string;
  active: boolean;
  onClick: () => void;
}

export const ModuleButton: React.FC<ModuleButtonProps> = ({
  icon,
  label,
  shortcut,
  active,
  onClick,
}) => {
  const Icon = ICONS[icon as keyof typeof ICONS] ?? CircleHelp;
  return (
    <button
      className={`module-btn ${active ? 'module-btn--active' : ''}`}
      onClick={onClick}
      aria-label={label}
    >
      <span className="module-btn__icon"><Icon size={28} strokeWidth={1.7} /></span>
      <span className="module-btn__label">{label}</span>
      <span className="module-btn__shortcut">{shortcut}</span>
    </button>
  );
};
