import React from 'react';
import './SectionCard.css';

export interface SectionCardProps {
  title: string;
  children: React.ReactNode;
  accent?: boolean;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  children,
  accent = false,
}) => {
  return (
    <div className={`section-card ${accent ? 'section-card--accent' : ''}`}>
      <h3 className="section-card__title">{title}</h3>
      <div className="section-card__body">{children}</div>
    </div>
  );
};
