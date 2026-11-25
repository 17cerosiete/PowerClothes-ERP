import React from 'react';
import { ArrowLeft, Ban, Pencil } from 'lucide-react';
import type { Articulo } from '../api/endpoints';
import { PantallaFicha } from '../components/PantallaFicha';
import './ArticuloFicha.css';

interface ArticuloFichaProps {
  articulo: Articulo;
  onEditar: () => void;
  onDesactivar: () => void;
  onVolver: () => void;
  foto: string;
}

const Campo: React.FC<{ etiqueta: string; valor: React.ReactNode }> = ({ etiqueta, valor }) => (
  <div className="articulo-ficha__campo">
    <span>{etiqueta}</span>
    <strong>{valor || '-'}</strong>
  </div>
);

export const ArticuloFicha: React.FC<ArticuloFichaProps> = ({ articulo, onEditar, onDesactivar, onVolver, foto }) => (
  <PantallaFicha
    titulo={`Artículo ${articulo.codigo}`}
    acciones={(
      <div className="articulo-ficha__funciones">
        <button type="button" onClick={onEditar}><Pencil size={22} /><span>Editar</span><small>F1</small></button>
        <button type="button" onClick={onDesactivar}><Ban size={22} /><span>Desactivar</span><small>F2</small></button>
        <button type="button" onClick={onVolver}><ArrowLeft size={22} /><span>Volver</span><small>F4</small></button>
      </div>
    )}
  >
    <div className="articulo-ficha__layout">
      <div className="articulo-ficha__datos">
        <section className="articulo-ficha__bloque">
          <h2>DATOS GENERALES</h2>
          <div className="articulo-ficha__rejilla">
            <Campo etiqueta="Código" valor={articulo.codigo} />
            <Campo etiqueta="Código de barras" valor={articulo.codigoBarras} />
            <Campo etiqueta="Código madre" valor={articulo.codigoMadre} />
            <Campo etiqueta="Modelo" valor={articulo.nombreModelo} />
            <Campo etiqueta="Referencia" valor={articulo.referencia} />
            <Campo etiqueta="Proveedor" valor={articulo.proveedor} />
            <Campo etiqueta="Marca" valor={articulo.marca} />
          </div>
        </section>
        <section className="articulo-ficha__bloque">
          <h2>DATOS DE CODIFICACIÓN</h2>
          <div className="articulo-ficha__rejilla">
            <Campo etiqueta="Grupo" valor={articulo.grupo?.clave} />
            <Campo etiqueta="Sección" valor={articulo.seccion?.clave} />
            <Campo etiqueta="Color" valor={articulo.color?.clave} />
            <Campo etiqueta="Serie de tallas" valor={articulo.tipoTalla?.clave} />
            <Campo etiqueta="Talla" valor={articulo.tallaValor?.valor} />
            <Campo etiqueta="Temporada" valor={articulo.temporada?.clave} />
            <Campo etiqueta="Color fabricante" valor={articulo.colorFabricante} />
            <Campo etiqueta="Estado" valor={articulo.activo ? 'Activo' : 'Baja'} />
          </div>
        </section>
        <section className="articulo-ficha__bloque">
          <h2>DATOS MONETARIOS</h2>
          <div className="articulo-ficha__rejilla">
            <Campo etiqueta="Precio de compra" valor={`${Number(articulo.precioCoste || 0).toFixed(2)} €`} />
            <Campo etiqueta="IVA" valor={`${articulo.ivaPct}%`} />
            <Campo etiqueta="Precio de venta" valor={`${Number(articulo.precioVenta || 0).toFixed(2)} €`} />
            <Campo etiqueta="Precio rebajado" valor={`${Number(articulo.precioRebaja || 0).toFixed(2)} €`} />
            <Campo etiqueta="Stock" valor={articulo.stockActual} />
          </div>
        </section>
        <section className="articulo-ficha__bloque">
          <h2>DESCRIPCIÓN Y NOTAS</h2>
          <div className="articulo-ficha__texto"><Campo etiqueta="Descripción" valor={articulo.descripcion} /><Campo etiqueta="Notas" valor={articulo.notas} /></div>
        </section>
      </div>
      <aside className="articulo-ficha__foto">
        {foto ? <img src={foto} alt={articulo.nombreModelo} onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : <span>Sin foto disponible</span>}
      </aside>
    </div>
  </PantallaFicha>
);
