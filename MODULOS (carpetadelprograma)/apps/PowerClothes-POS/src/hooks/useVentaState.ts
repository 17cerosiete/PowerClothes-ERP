import { useReducer } from 'react';
import { calcularTotalVenta, calcularSubtotalLineaVenta } from '@powerclothes/domain';
import { Articulo, Cliente } from '../api/endpoints';

export interface LineaVentaLocal {
  id: string;
  articulo: Articulo;
  cantidad: number;
  precioVenta: number;
  descuentoPct: number;
  subtotal: number;
}

export interface VentaState {
  lineas: LineaVentaLocal[];
  cliente: Cliente | null;
  cajaId: string | null;
  ivaPct: number;
  descuentoGlobalPct: number;
  serieTicket: string;
  esRegalo: boolean;
  total: number;
  baseImponible: number;
}

type VentaAction =
  | { type: 'AGREGAR_ARTICULO'; payload: { articulo: Articulo; cantidad?: number } }
  | { type: 'AGREGAR_DEVOLUCION'; payload: { articulo: Articulo } }
  | { type: 'QUITAR_LINEA'; payload: string }
  | { type: 'MODIFICAR_CANTIDAD'; payload: { id: string; cantidad: number } }
  | { type: 'APLICAR_DESCUENTO_LINEA'; payload: { id: string; descuentoPct: number } }
  | { type: 'APLICAR_DESCUENTO_GLOBAL'; payload: number }
  | { type: 'SET_CLIENTE'; payload: Cliente | null }
  | { type: 'SET_CAJA'; payload: string | null }
  | { type: 'SET_IVA'; payload: number }
  | { type: 'SET_REGALO'; payload: boolean }
  | { type: 'LIMPIAR' };

const initialState: VentaState = {
  lineas: [],
  cliente: null,
  cajaId: null,
  ivaPct: 21,
  descuentoGlobalPct: 0,
  serieTicket: 'GENERAL',
  esRegalo: false,
  total: 0,
  baseImponible: 0,
};

function subtotalLinea(cantidad: number, precioVenta: number, descuentoPct: number): number {
  return calcularSubtotalLineaVenta(cantidad, precioVenta, descuentoPct);
}

function calcularTotales(state: VentaState): VentaState {
  const lineasDominio = state.lineas.map(linea => ({
    cantidad: linea.cantidad,
    precioVenta: linea.precioVenta,
    descuentoPct: linea.descuentoPct,
  }));

  const total = calcularTotalVenta(lineasDominio, state.ivaPct, state.descuentoGlobalPct);
  const baseSinIva = state.lineas.reduce((sum, linea) => sum + linea.subtotal, 0);
  const baseImponible = Number((baseSinIva * (1 - state.descuentoGlobalPct / 100)).toFixed(2));

  return { ...state, total, baseImponible };
}

function reducer(state: VentaState, action: VentaAction): VentaState {
  switch (action.type) {
    case 'AGREGAR_ARTICULO': {
      const { articulo, cantidad = 1 } = action.payload;
      const lineaExistente = state.lineas.find(l => l.articulo.id === articulo.id);

      const precioVenta = parseFloat(articulo.precioVenta || '0');

      let nuevasLineas;
      if (lineaExistente) {
        nuevasLineas = state.lineas.map(linea => {
          if (linea.id === lineaExistente.id) {
            const nuevaCantidad = linea.cantidad + cantidad;
            return { ...linea, cantidad: nuevaCantidad, subtotal: subtotalLinea(nuevaCantidad, linea.precioVenta, linea.descuentoPct) };
          }
          return linea;
        });
      } else {
        nuevasLineas = [
          ...state.lineas,
          {
            id: crypto.randomUUID(),
            articulo,
            cantidad,
            precioVenta,
            descuentoPct: 0,
            subtotal: subtotalLinea(cantidad, precioVenta, 0),
          },
        ];
      }
      return calcularTotales({ ...state, lineas: nuevasLineas });
    }

    case 'AGREGAR_DEVOLUCION': {
      const { articulo } = action.payload;
      const precioVenta = parseFloat(articulo.precioVenta || '0');
      const nuevaLinea: LineaVentaLocal = {
        id: crypto.randomUUID(),
        articulo,
        cantidad: -1,
        precioVenta,
        descuentoPct: 0,
        subtotal: subtotalLinea(-1, precioVenta, 0),
      };
      return calcularTotales({ ...state, lineas: [...state.lineas, nuevaLinea] });
    }

    case 'QUITAR_LINEA': {
      const nuevasLineas = state.lineas.filter(l => l.id !== action.payload);
      return calcularTotales({ ...state, lineas: nuevasLineas });
    }

    case 'MODIFICAR_CANTIDAD': {
      const { id, cantidad } = action.payload;
      if (cantidad <= 0) {
        const nuevasLineas = state.lineas.filter(l => l.id !== id);
        return calcularTotales({ ...state, lineas: nuevasLineas });
      }

      const nuevasLineas = state.lineas.map(linea => {
        if (linea.id === id) {
          return { ...linea, cantidad, subtotal: subtotalLinea(cantidad, linea.precioVenta, linea.descuentoPct) };
        }
        return linea;
      });
      return calcularTotales({ ...state, lineas: nuevasLineas });
    }

    case 'APLICAR_DESCUENTO_LINEA': {
      const { id, descuentoPct } = action.payload;
      const nuevasLineas = state.lineas.map(linea => {
        if (linea.id === id) {
          return { ...linea, descuentoPct, subtotal: subtotalLinea(linea.cantidad, linea.precioVenta, descuentoPct) };
        }
        return linea;
      });
      return calcularTotales({ ...state, lineas: nuevasLineas });
    }

    case 'APLICAR_DESCUENTO_GLOBAL':
      return calcularTotales({ ...state, descuentoGlobalPct: action.payload });

    case 'SET_CLIENTE': {
      const cliente = action.payload;
      const descuentoCliente = cliente?.descuentoPct ? Number(cliente.descuentoPct) : 0;
      return {
        ...state,
        cliente,
        descuentoGlobalPct: descuentoCliente > 0 ? descuentoCliente : state.descuentoGlobalPct,
      };
    }

    case 'SET_CAJA':
      return { ...state, cajaId: action.payload };

    case 'SET_IVA':
      return calcularTotales({ ...state, ivaPct: action.payload });

    case 'SET_REGALO':
      return { ...state, esRegalo: action.payload };

    case 'LIMPIAR':
      return { ...initialState, cajaId: state.cajaId };

    default:
      return state;
  }
}

export function useVentaState() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const actions = {
    agregarArticulo: (articulo: Articulo, cantidad?: number) => dispatch({ type: 'AGREGAR_ARTICULO', payload: { articulo, cantidad } }),
    agregarDevolucion: (articulo: Articulo) => dispatch({ type: 'AGREGAR_DEVOLUCION', payload: { articulo } }),
    quitarLinea: (id: string) => dispatch({ type: 'QUITAR_LINEA', payload: id }),
    modificarCantidad: (id: string, cantidad: number) => dispatch({ type: 'MODIFICAR_CANTIDAD', payload: { id, cantidad } }),
    aplicarDescuentoLinea: (id: string, descuentoPct: number) => dispatch({ type: 'APLICAR_DESCUENTO_LINEA', payload: { id, descuentoPct } }),
    aplicarDescuentoGlobal: (descuentoPct: number) => dispatch({ type: 'APLICAR_DESCUENTO_GLOBAL', payload: descuentoPct }),
    setCliente: (cliente: Cliente | null) => dispatch({ type: 'SET_CLIENTE', payload: cliente }),
    setCaja: (cajaId: string | null) => dispatch({ type: 'SET_CAJA', payload: cajaId }),
    setIva: (ivaPct: number) => dispatch({ type: 'SET_IVA', payload: ivaPct }),
    setRegalo: (esRegalo: boolean) => dispatch({ type: 'SET_REGALO', payload: esRegalo }),
    limpiar: () => dispatch({ type: 'LIMPIAR' }),
  };

  return { state, actions, dispatch };
}
