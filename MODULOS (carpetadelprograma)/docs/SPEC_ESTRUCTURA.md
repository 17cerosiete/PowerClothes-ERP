# SPEC de estructura

**Este documento define la estructura del programa. No se modifica sin orden explícita del usuario.**

La fuente de verdad ejecutable es `apps/PowerClothes-POS/src/spec/estructura.json`. Toda navegación se generará desde ese registro; los cambios propuestos se anotan en `docs/SPEC_CAMBIOS_PENDIENTES.md` hasta recibir aprobación.

## Arquitectura de navegación

Login → barra de módulos → menú previo → pantalla de trabajo. La barra global usa exclusivamente Alt+1…Alt+6. Los menús previos usan F1–F13, flechas, Enter, Inicio/Fin y Esc. Esc cierra primero elementos transitorios, confirma cambios sin guardar, vuelve a menú previo y, desde el inicio, pregunta por el cierre de sesión.

La barra de módulos, los menús previos, sus iconos, atajos, títulos e imágenes salen de `apps/PowerClothes-POS/src/spec/estructura.json`. Una opción marcada `pendiente` se reserva en su posición, no es seleccionable ni se abre. Las entradas pendientes se enumeran en `estructura.json` y no se resuelven a pantallas inventadas.

## Anatomía común de pantallas

1. Barra superior de módulos, 68 px, icono de 28 px y nombre debajo; la selección usa el token azul.
2. Barra de título negra, 40 px, título a la izquierda y tienda/caja/dependiente/fecha/versión a la derecha.
3. Barra de herramientas gris oscuro, 105 px; acciones alineadas a la derecha y Salir como última acción. En listados, el contador grande queda a la izquierda.
4. Área de trabajo clara con 18 px de relleno.
5. En listados, barra inferior oscura con filtros, editor y densidad.

`PantallaMenu` contiene líneas a la izquierda, imagen central y panel derecho. `PantallaListado` presenta filas de cuadrícula; `PantallaFicha` agrupa campos con etiquetas y foto; `PantallaTPV` conserva cliente, dependiente, galería, precios y acciones sin sidebar; `Dialogo` es rectangular y acepta con Enter/cancela con Esc.

## Módulos registrados

Punto de Venta (Alt+1), Almacén (Alt+2), Informes (Alt+3), Web (Alt+4), Consola (Alt+5) y Parámetros (Alt+6). Sus entradas, rutas y rutas de imagen están en el JSON. Las rutas cuya pantalla no existe aún deben mostrarse como pendientes, nunca inventarse.

## Plantillas obligatorias

`PantallaMenu`, `PantallaListado`, `PantallaFicha`, `PantallaTPV` y `Dialogo`. Ninguna pantalla futura debe crear navegación primaria, barra lateral permanente o pestañas de módulo fuera de esas plantillas.

## Tokens y medidas de referencia

| Token | Valor |
| --- | --- |
| Barra de módulos / menú / panel derecho | `#2C2D33` |
| Barra de título | `#000000` |
| Barra de herramientas | `#222222` |
| Fondo | `#F0F0F0` |
| Cabecera de grid | `#484952` |
| Línea de grid | `#B0C2D9` |
| Selección | `#CFE0F5` / `#1F5FA8` |
| Cabecera de bloque | `#AAAAAA` |

Medidas: módulos 68 px; título 40 px; herramientas 105 px; menú 45 px (paso 47,5 px); columnas 22 % / 59 % / 16 %; filas de grid 22/29/36 px; cabecera de grid 26 px. La forma por defecto es rectangular, radio máximo 2 px, sin degradados, sombras ni emojis.

Fuente de colores: `apps/PowerClothes-POS/src/estilos/tokens.css`. El linter `npm run lint-estilos` rechaza hex fuera del archivo y radios mayores de 2 px. Fuente de iconos: Lucide empaquetado localmente; no se usan CDN.

## Mapa de teclas

- Global: Alt+1…Alt+6 abre el menú previo del módulo registrado.
- Menú previo: F1–F13 abre su línea; flechas saltan líneas vacías; Enter abre; Inicio/Fin selecciona extremos; Esc vuelve un nivel.
- Listado: ↑ ↓ RePág AvPág Inicio Fin; Enter abre ficha; Insert añade; Supr borra con confirmación; Ctrl+F buscar; Ctrl+O orden; Ctrl+P listar; Ctrl+T todas; Esc vuelve.
- Ficha: Tab/Shift+Tab y Enter cambian campo; F1–F4 ejecutan funciones registradas; Ctrl+S valida; Esc vuelve y confirma cambios.
- Captura Excel: flechas cambian celda; Enter baja; Tab avanza; escritura sustituye; F2 edita; Esc cancela edición.
- Diálogo: Enter acepta; Esc cancela.

## Prioridad de Esc

1. Cerrar diálogo, desplegable o edición de celda.
2. Confirmar cambios sin guardar.
3. Salir de pantalla de trabajo al menú previo.
4. Desde submenú, volver a su lista; desde otros módulos, volver al inicio de Punto de Venta.
5. En inicio, mostrar “¿Cerrar sesión?”; Enter acepta y Esc cancela.

La pila conserva módulo, ruta, índice seleccionado y path de submenú. Los listados guardan la selección y scroll asociados a su clave de almacenamiento.

## Forma y marca

Radio por defecto 0 px y máximo 2 px; sin pastillas, gradientes, glassmorphism, sombras decorativas ni transiciones mayores de 100 ms. El login conserva su tarjeta clara. `Logo` consume el SVG oficial; en paneles oscuros se permite únicamente el filtro blanco, sin modificar el dibujo.

## Referencias disponibles

- `docs/referencias/menu_punto_venta.png`
- `docs/referencias/menu_almacen.png`
- `docs/referencias/listado_articulos.png`
- `docs/referencias/ficha_articulo.png`

No se requiere una referencia visual de Parámetros: se conservan sus funciones actuales y solo se ajustarán dentro de la navegación común cuando corresponda. No se fabricarán ni sustituirán referencias por imágenes generadas.

## Logotipo

El wordmark existente en el login se reprodujo como `apps/PowerClothes-POS/public/assets/marca/logo-oficial.svg` y se usa mediante el componente único `apps/PowerClothes-POS/src/components/Logo.tsx`. El build genera `logo-oficial.ico` desde ese SVG para la ventana y el instalador. En fondos oscuros se aplica únicamente el filtro blanco previsto, sin editar el dibujo.

## Verificación visual disponible

El usuario indicó que no es necesario disponer de referencia para Parámetros. `npm run comparar-ui` genera capturas reales con Electron para las cuatro referencias disponibles; el estado y las diferencias de la primera pasada se registran en `docs/comparativas/README.md`.

Pendiente de aceptación visual: una o más pasadas adicionales para acercar columnas del listado, anatomía de la ficha y datos/tamaño de toolbar a las capturas; faltan las fotografías/activos de menú aportados por el usuario. La excepción de Parámetros se aplica solo a la captura, no elimina el módulo ni su menú.
