export type NavigationModule = 'punto-venta' | 'almacen' | 'informes' | 'consola' | 'web' | 'parametros';

export type NavigationEntry = {
  module: NavigationModule | string;
  route: string | null;
  selectedIndex: number;
  menuPath: number[];
};

export function createInitialHistory(module: NavigationModule | string, route?: string | null, selectedIndex?: number, menuPath?: number[]): NavigationEntry[];
export function getCurrentEntry(history: NavigationEntry[]): NavigationEntry;
export function goToModule(history: NavigationEntry[], module: NavigationModule | string): NavigationEntry[];
export function pushRoute(history: NavigationEntry[], route: string, selectedIndex?: number, menuPath?: number[]): NavigationEntry[];
export function popRoute(history: NavigationEntry[]): NavigationEntry[];
