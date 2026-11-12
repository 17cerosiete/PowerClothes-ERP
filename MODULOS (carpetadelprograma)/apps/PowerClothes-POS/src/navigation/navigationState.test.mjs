import assert from 'node:assert/strict';
import { createInitialHistory, goToModule, pushRoute, popRoute } from './navigationState.js';

const base = createInitialHistory('punto-venta');
assert.equal(base.length, 1);
assert.equal(base[0].module, 'punto-venta');
assert.equal(base[0].route, null);

const afterPush = pushRoute(base, 'almacen/compras/nueva', 2, [1]);
assert.equal(afterPush.length, 2);
assert.equal(afterPush[1].route, 'almacen/compras/nueva');
assert.equal(afterPush[0].selectedIndex, 2);
assert.deepEqual(afterPush[0].menuPath, [1]);

const afterPop = popRoute(afterPush);
assert.equal(afterPop.length, 1);
assert.equal(afterPop[0].selectedIndex, 2);
assert.deepEqual(afterPop[0].menuPath, [1]);

const moduleView = goToModule(base, 'almacen');
assert.equal(moduleView[0].module, 'almacen');
assert.equal(moduleView[0].route, null);

console.log('navigationState tests OK');
