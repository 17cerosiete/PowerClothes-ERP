# Auditoría de navegación

Fecha: 24/10/2026. Alcance: `apps/PowerClothes-POS/src`. Esta auditoría no modifica la navegación ni la estética.

## Flujo actual

`App.tsx` muestra `Login` y, tras autenticar, `Shell`. `Shell` mantiene estado local para el módulo, el submódulo de TPV, el submódulo de Almacén y dos indicadores de menú previo. El menú inicial es el de Punto de Venta. No hay router ni historial; no se preservan de forma estructurada la selección o el desplazamiento entre pantallas.

| Elemento | Implementación actual | Observación |
| --- | --- | --- |
| Login | `screens/Login.tsx` | Entra en `Shell`; no existen rutas URL. |
| Navegación primaria | `components/Shell.tsx` | Barra superior: Punto de Venta, Almacén, Informes, Consola y Web. |
| Menú previo TPV | `screens/MenuPos.tsx` | F1 TPV, F2 Gestión de ventas, F3 Gestión de cajas, F4 Artículos vendidos recientes. |
| Menú previo Almacén | `screens/MenuAlmacen.tsx` | F1 Artículos, F2 Compras, F3 Proveedores, F4 Inventario. |
| Resto de módulos | `Shell.tsx` | Informes, Consola y Web entran directamente a la pantalla de trabajo: no tienen menú previo. |
| Salida/retroceso | Repartida por componentes | No hay implementación única de Esc ni pila de navegación. |

## Atajos existentes y conflictos

| Contexto | Atajos actuales | Conflicto / riesgo |
| --- | --- | --- |
| `Shell` global | F1=TPV, F2=Almacén, F3=Informes, F6=Consola, F7=Web | Choca con F1–F4 de los menús previos; el nuevo SPEC los sustituirá por Alt+1…Alt+6. |
| Menú TPV | F1–F4 | Se solapa con los F globales de `Shell`. |
| Menú Almacén | F1–F4 | Se solapa con los F globales de `Shell`. |
| TPV | F7 entrada, F8 descuento línea, F9 descuento global, F10 regalo, F12 devolución, Ctrl+D/C/P, Supr, Ctrl+Supr, Intro, Esc, flechas | F7–F10 contradicen la nueva norma de funciones de ficha y el TPV contiene una barra lateral de acciones. |
| Catálogo | Tab, flechas, Enter, Escape, 1–9, F2 | Compatible en gran parte; F2 para crear puede competir con una ficha abierta. |
| Listados y formularios | F2/F5 visibles según pantalla | No hay mapa único ni comportamiento de teclado homogéneo. |

## Menús laterales, pestañas y duplicados

- `PuntoDeVenta.tsx` tiene una barra lateral permanente de acciones (`pos-sidebar`), prohibida por la estructura objetivo.
- `Configuracion.tsx` tiene un menú lateral (`sidebar-btn`). Debe convertirse en menú previo de Parámetros.
- `Inventario.tsx`, `Informes.tsx` y `Etiquetas.tsx` contienen pestañas internas. Deben registrarse como submenús o controles de pantalla de acuerdo con el SPEC, evitando duplicación de navegación primaria.
- La barra superior usa los mismos F1–F7 que los menús previos. Es el conflicto principal ya detectado.
- Los menús previos actuales usan componentes `ModuleButton`, visualmente similares a navegación primaria y no a una lista de líneas; hay duplicación conceptual y visual.
- Hay `PanelTitulo`, barras de herramientas y estilos propios en cada pantalla. No existe una plantilla única para menú, listado, ficha o diálogo.

## Pantallas de trabajo encontradas

TPV: `PuntoDeVenta`, `GestionVentas`, `GestionCajas`, `Ventas`, `ArticulosVendidosRecientes`.

Almacén: `Articulos`, `Compras`, `Proveedores`, `Inventario`, `Clientes`, `Dependientes`, `Tiendas`, `Galeria`, `Etiquetas`.

Programa: `Informes`, `Consola`, `Configuracion`, `WebScreen`.

## Rutas y activos

- No hay router de aplicación ni rutas URL: todas las transiciones son condicionales en `Shell.tsx`.
- Los activos de menú pedidos (`assets/imagenes/menu/...`) y el logo oficial no existen todavía.
- Referencias incorporadas: menú de Punto de Venta, menú de Almacén, listado de Artículos y ficha de Artículo. El usuario ha indicado que no hace falta referencia de Parámetros; se conserva lo existente.

## Conclusión de fase 0

La migración debe empezar creando el SPEC y un router único, antes de ajustar estilos. No deben eliminarse pantallas ni lógica de negocio: las pantallas actuales se registrarán como rutas de trabajo o como pendientes cuando no encajen todavía. El cambio de atajos globales a Alt+1…Alt+6 debe hacerse junto con el router para no volver a bloquear el acceso al TPV.

## Seguimiento del estado actual (27/10/2026)

El contenido anterior conserva la auditoría de línea base previa a los cambios. Estado comprobado después de la migración:

- `Shell` usa la barra de módulos y rutas registradas en `src/spec/estructura.json`; `Alt+1…Alt+6` son globales.
- Los menús previos de todos los módulos usan `PantallaMenu`; la pila conserva ruta, índice seleccionado y path de submenú.
- Inventario y los cuatro apartados existentes de Informes se seleccionan por rutas F registradas; no se muestran pestañas internas en esas pantallas.
- Parámetros abre Tiendas, Dependientes, Periféricos, Plantillas, Tipos de IVA, Usuarios y Empresa mediante rutas; Catálogos, Series y Preferencias específicas siguen pendientes y no se abren.
- El TPV y Configuración no muestran sidebars de navegación. Consola y el diseñador de etiquetas conservan paneles propios de sus herramientas, no navegación entre módulos.
- `npm run validar-spec`, `npm run lint-estilos` y `npm run test:navigation` pasan en el estado actual. La comparación visual usa cuatro referencias; Parámetros se omite por indicación del usuario.

Pendiente: comportamiento uniforme de confirmación de cambios sin guardar para todos los formularios y migración de las pantallas de Consola/Etiquetas a plantillas comunes donde corresponda.
