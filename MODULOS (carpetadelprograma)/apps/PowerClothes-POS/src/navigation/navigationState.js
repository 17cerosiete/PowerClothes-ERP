export const createInitialHistory = (module, route = null, selectedIndex = 0, menuPath = []) => [{ module, route, selectedIndex, menuPath }];

export const getCurrentEntry = (history) => history[history.length - 1] ?? { module: 'punto-venta', route: null, selectedIndex: 0, menuPath: [] };

export const goToModule = (history, module) => {
  if (!module) return history;
  return createInitialHistory(module, null, 0);
};

export const pushRoute = (history, route, selectedIndex = 0, menuPath = getCurrentEntry(history).menuPath) => {
  if (!route) return history;
  const current = getCurrentEntry(history);
  if (current.route === route && current.selectedIndex === selectedIndex) return history;
  const previous = [...history.slice(0, -1), { ...current, selectedIndex, menuPath }];
  return [...previous, { module: current.module, route, selectedIndex, menuPath }];
};

export const popRoute = (history) => {
  if (history.length <= 1) return history;
  const next = history.slice(0, -1);
  return next.length ? [...next] : createInitialHistory(getCurrentEntry(history).module, null, 0);
};
