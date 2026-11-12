# Comparativas visuales

Las imágenes se generan con `npm run comparar-ui`. El modo aislado de prueba inicia Electron con `ui-test=1`, captura mediante `webContents.capturePage()` y usa un artículo local de muestra.

Se comparan las cuatro referencias disponibles: menú de Punto de Venta, menú de Almacén, listado de Artículos y ficha de Artículo. No se genera una comparación de Parámetros por indicación del usuario. Las referencias incorporadas están en `docs/referencias/`.

## Diferencias observadas

- La barra de módulos usa Lucide local y 68 px; aún difiere en proporción de iconos/etiquetas y datos de usuario respecto a la referencia.
- Los menús mantienen la distribución de tres columnas y 13 líneas. Las imágenes `assets/imagenes/menu/punto_venta.jpg` y `assets/imagenes/menu/almacen.jpg` no están aportadas; se muestra el bloque neutral con la ruta.
- El listado usa un fixture de una fila, no 14.809 registros. Sirve para comparar la plantilla, no el contenido ni la densidad real. Las columnas aún no coinciden en número/orden con la referencia.
- La ficha ya es una pantalla completa con bloques, foto a la derecha y acciones; sigue siendo más simplificada que la referencia, que incluye campos y controles adicionales. El fixture no tiene foto.
- Las imágenes se capturan al tamaño de cada referencia y el overlay usa 50 % de opacidad. No se ha certificado todavía la tolerancia de ±3 px en todas las medidas.

Esta es la primera pasada automatizada de comparación. Faltan los activos de menú y foto, más columnas en Artículos y una segunda/tercera pasada de ajuste y medición.
