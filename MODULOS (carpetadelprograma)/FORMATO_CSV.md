# Formatos CSV admitidos

La importación se limita deliberadamente a artículos y documentos de compra/abono. No importa clientes, usuarios, catálogos ni otros datos maestros: éstos son la estructura que protege la calidad del inventario.

Todos los ficheros se guardan preferiblemente en UTF-8 y usan `;` como separador. Los decimales pueden escribirse como `20,50`. Las claves de catálogo usan su clave, nunca su nombre visible.

## Exportación para otra tienda

- `GET /exportaciones/articulos?formato=csv` o `json`
- `GET /exportaciones/compras?formato=csv` o `json`

La respuesta contiene el nombre sugerido y el contenido ya compatible con los importadores. El programa cliente será quien lo guarde como archivo descargable.

## Artículos

Ruta: `POST /csv/articulos/previsualizar` para comprobar y `POST /csv/articulos/importar` para crear. El cuerpo es JSON: `{ "csv": "contenido del archivo" }`.

Columnas obligatorias:

```text
referencia;nombre_modelo;precio_coste;iva;grupo;seccion;color;tipo_talla;talla;temporada
```

Columnas opcionales:

```text
codigo_barras;descripcion;margen;precio_venta;stock;activo;proveedor;foto_url;marca;color_fabricante
```

Ejemplo:

```csv
referencia;codigo_barras;nombre_modelo;precio_coste;margen;precio_venta;iva;stock;activo;marca;grupo;seccion;color;tipo_talla;talla;temporada;foto_url
CAZ-NEG-I26-00001;8430000000012;Cazadora básica;20,00;50;30,00;21;10;si;Power;H;CAZ;NEG;LR;M;I26;C:\Fotos\CAZ-NEG-I26-00001.jpg
```

Cada fila crea un artículo nuevo. Si la referencia o código de barras ya existe, se rechaza todo el archivo. El stock importado crea su movimiento de entrada inicial.

## Compras y abonos

Ruta: `POST /csv/compras/previsualizar` para comprobar y `POST /csv/compras/importar` para registrar. El cuerpo es JSON: `{ "csv": "contenido del archivo" }`.

El importador agrupa las líneas por `referencia_documento`; no se mezclará el significado de una compra con un artículo.

```text
tipo_operacion;referencia_documento;proveedor;fecha;referencia_articulo;cantidad;precio_coste;descuento;iva
```

- `tipo_operacion`: `COMPRA` o `ABONO`.
- `proveedor`: identificador del proveedor ya creado y activo.
- `referencia_articulo`: la columna `referencia` del artículo.
- Un abono devuelve mercancía al proveedor: genera la salida inversa de stock y mantiene la trazabilidad documental.
- Una referencia documental ya importada se rechaza, evitando duplicar una entrada o salida de inventario.
