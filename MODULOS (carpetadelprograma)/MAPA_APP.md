# Mapa operativo de PowerClothes ERP

## Servidor

- PostgreSQL: datos persistentes.
- API REST: acceso de cliente, administrador y futuras automatizaciones.
- Dominio: cálculos de precio, IVA, descuentos, compras, ventas y stock.
- Consola controlada: órdenes ERP permitidas, registradas y con permisos. Incluye revisión de inventario, integridad y simulación de recálculo sin alterar datos.
- Automatizaciones: backup, mantenimiento, exportaciones, estadísticas y sincronización.

## Almacén

- Catálogos: grupo, sección, color, temporada y tallajes. Son el esqueleto de cada artículo.
- Artículos: referencia, código de barras, precios, foto, marca y datos de moda.
- Inventario: entrada, salida, ajuste, trazabilidad y fotos.
- Proveedores/compras: documentos por líneas, validación, anulación y abono.
- Clientes/ventas: caja, documentos, tickets y devoluciones.

## Importación y exportación

- Solo se importan artículos y documentos de compra/abono.
- Los artículos se dan de alta automáticamente cuando sus claves de catálogo son válidas.
- Los documentos se agrupan por referencia y dejan su movimiento de inventario.
- La exportación prepara los datos para la importación en otra tienda.
