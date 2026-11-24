import React from 'react';
import {
  calcularTotalDenominaciones,
  claveDenominacion,
  crearConteoDenominaciones,
  DENOMINACIONES_EURO,
  formatearImporteEuro,
  type ConteoDenominaciones as Conteo,
} from '@powerclothes/domain';
import './ConteoDenominaciones.css';

interface ConteoDenominacionesProps {
  valor: Conteo;
  onChange: (valor: Conteo) => void;
  deshabilitado?: boolean;
}

export const ConteoDenominaciones: React.FC<ConteoDenominacionesProps> = ({
  valor,
  onChange,
  deshabilitado = false,
}) => {
  const conteo = crearConteoDenominaciones(valor);
  const total = calcularTotalDenominaciones(conteo);

  const cambiar = (clave: string, cantidad: string) => {
    const numero = Number(cantidad);
    const siguiente = crearConteoDenominaciones(conteo);
    siguiente[clave] = Number.isFinite(numero) && numero > 0 ? Math.floor(numero) : 0;
    onChange(siguiente);
  };

  return (
    <div className="conteo-denominaciones">
      <div className="conteo-denominaciones__grupos">
        <div className="conteo-denominaciones__grupo">
          <div className="conteo-denominaciones__titulo">Billetes</div>
          <div className="conteo-denominaciones__lista">
            {DENOMINACIONES_EURO.filter((d) => d.esBillete).map((denominacion) => {
              const clave = claveDenominacion(denominacion.valor);
              return (
                <label className="conteo-denominaciones__campo" key={clave}>
                  <span>{denominacion.etiqueta}</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={conteo[clave] ?? 0}
                    disabled={deshabilitado}
                    onChange={(e) => cambiar(clave, e.target.value)}
                    aria-label={`Cantidad de ${denominacion.etiqueta}`}
                  />
                </label>
              );
            })}
          </div>
        </div>
        <div className="conteo-denominaciones__grupo">
          <div className="conteo-denominaciones__titulo">Monedas</div>
          <div className="conteo-denominaciones__lista">
            {DENOMINACIONES_EURO.filter((d) => !d.esBillete).map((denominacion) => {
              const clave = claveDenominacion(denominacion.valor);
              return (
                <label className="conteo-denominaciones__campo" key={clave}>
                  <span>{denominacion.etiqueta}</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={conteo[clave] ?? 0}
                    disabled={deshabilitado}
                    onChange={(e) => cambiar(clave, e.target.value)}
                    aria-label={`Cantidad de ${denominacion.etiqueta}`}
                  />
                </label>
              );
            })}
          </div>
        </div>
      </div>
      <div className="conteo-denominaciones__total">
        <span>Total contado</span>
        <strong>{formatearImporteEuro(total)}</strong>
      </div>
    </div>
  );
};
