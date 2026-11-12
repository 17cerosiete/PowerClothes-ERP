import React, { useMemo, useState } from 'react';
import { buscarCatalogo, OpcionCatalogo, normalizarBusqueda } from '../services/busqueda';
import './CampoCatalogo.css';

interface Props<T extends OpcionCatalogo> {
  value: string;
  opciones: T[];
  onChange: (valor: string) => void;
  onSelect: (opcion: T) => void;
  placeholder?: string;
  onCrear?: (texto: string) => void;
  disabled?: boolean;
}

/** Campo estándar para todos los catálogos: escribe y pulsa Tab. */
export function CampoCatalogo<T extends OpcionCatalogo>({ value, opciones, onChange, onSelect, placeholder, onCrear, disabled }: Props<T>) {
  const [abierto, setAbierto] = useState(false);
  const [indice, setIndice] = useState(0);
  const coincidencias = useMemo(() => buscarCatalogo(opciones, value), [opciones, value]);
  const seleccionar = (opcion: T) => { onSelect(opcion); setAbierto(false); setIndice(0); };
  const resolver = () => {
    const normal = normalizarBusqueda(value);
    const exactas = coincidencias.filter(o => normalizarBusqueda(o.clave || '') === normal || normalizarBusqueda(o.nombre) === normal);
    if (exactas.length === 1) { seleccionar(exactas[0]); return; }
    if (coincidencias.length === 1) { seleccionar(coincidencias[0]); return; }
    setAbierto(true); setIndice(0);
  };
  return <div className="campo-catalogo">
    <input className={`input ${abierto && !coincidencias.length ? 'campo-catalogo--aviso' : ''}`} value={value} disabled={disabled}
      placeholder={placeholder || 'Escribe y pulsa Tab'} onChange={e => { onChange(e.target.value); setAbierto(false); }}
      onFocus={() => undefined}
      onKeyDown={e => {
        if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); resolver(); }
        else if (abierto && e.key === 'ArrowDown') { e.preventDefault(); setIndice(i => Math.min(i + 1, coincidencias.length - 1)); }
        else if (abierto && e.key === 'ArrowUp') { e.preventDefault(); setIndice(i => Math.max(i - 1, 0)); }
        else if (abierto && e.key === 'Enter') { e.preventDefault(); if (coincidencias[indice]) seleccionar(coincidencias[indice]); }
        else if (abierto && e.key === 'Escape') { e.preventDefault(); setAbierto(false); }
        else if (abierto && /^[1-9]$/.test(e.key) && coincidencias[Number(e.key) - 1]) { e.preventDefault(); seleccionar(coincidencias[Number(e.key) - 1]); }
        else if (abierto && e.key === 'F2' && !coincidencias.length && onCrear) { e.preventDefault(); onCrear(value); setAbierto(false); }
      }} />
    <small className="campo-catalogo__pista">escribe y pulsa Tab</small>
    {abierto && <div className="campo-catalogo__menu">
      {coincidencias.length ? coincidencias.map((opcion, i) => <button type="button" key={opcion.id} className={i === indice ? 'activo' : ''} onMouseDown={e => { e.preventDefault(); seleccionar(opcion); }}><kbd>{i < 9 ? i + 1 : ''}</kbd> {opcion.clave ? `${opcion.clave} · ` : ''}{opcion.nombre}</button>) : <div className="campo-catalogo__sin-resultados">No existe. {onCrear ? 'Pulsa F2 para crearlo.' : 'Revise el valor.'}</div>}
    </div>}
  </div>;
}
