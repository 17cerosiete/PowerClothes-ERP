# Cambios pendientes de estructura

Este documento separa el trabajo ya realizado de las propuestas que aún requieren una decisión del usuario.

## Cerrado

- Registro de módulos, rutas, teclas y plantillas en `apps/PowerClothes-POS/src/spec/estructura.json`.
- Router con pila; los menús conservan selección y path de submenú.
- Informes, Inventario y las vistas existentes de Parámetros se abren mediante rutas registradas, sin selector de pestañas interno.
- `PantallaListado` virtualizada aplicada a listados principales y detalles tabulares existentes.
- Paleta centralizada en `apps/PowerClothes-POS/src/estilos/tokens.css`; `npm run lint-estilos` pasa.
- Logo SVG único y generación de ICO desde el mismo activo.
- `npm run comparar-ui` genera capturas Electron y comparativas para las cuatro referencias disponibles. La comparación de Parámetros se omite por instrucción del usuario.
- Tarea 1 (aprobada): en F1 se han intercambiado las zonas del POS según indicación del usuario; las acciones pasan a la columna derecha, la foto a la cabecera superior derecha y el total se integra en el panel de Tienda/Cajero/Cliente. La cuadrícula admite arrastre en cada columna y zoom 80–160 %, con anchos y zoom guardados en `localStorage` de este equipo. No cambia rutas ni menús de `estructura.json`.
- Tarea 2 (aprobada): en F1 se añade el botón “Abrir Caja”/“Cerrar Caja” dentro del panel de acciones existente. El primer acceso del día por caja abre un diálogo de apertura con recuento por denominaciones, opción “Saltar ahora (pruebas)” y datos del último cierre real. El cierre muestra efectivo esperado, contado y diferencia antes de guardar. Gestión de Cajas usa los mismos diálogos y columnas reales. No cambia rutas ni menús de `estructura.json`.
- Tarea 3 (aprobada): el diálogo de cobro usa 1=Efectivo, 2=Tarjeta, 3=Vale y permite cambiar de método con ↑/↓. Cada venta validada genera un `Pago` real con el método elegido por el importe total del ticket (IVA incluido y descuento global aplicado); la caja ya no asume que toda venta sin pago es efectivo. El pago con vale exige cliente, código y saldo suficiente; el saldo se guarda en `Cliente.saldoVales` y se descuenta en la misma operación. Clientes muestra y permite cargar ese saldo. Las peticiones API usan `cache: no-store` para que el POS lea siempre datos reales. Se corrige además la numeración de identificadores de venta (antes saltaba a `002027` por leer el año como secuencia). No cambia rutas ni menús de `estructura.json`.
- Tarea 4 (aprobada): F12 / “Devolver” prepara cantidad `-1`; al escanear el artículo se añade una línea negativa y el diálogo pasa a “Completar Devolución” con el importe positivo a devolver y el mismo selector 1=Efectivo, 2=Tarjeta, 3=Vale. Al confirmar se genera un ticket de serie `DEV` (`TIC-DEV-…`), se devuelve el stock con movimiento `ENTRADA` y se registra un `Pago` en negativo que descuenta el importe del resumen de caja. No se permiten mezclar líneas de venta y devolución en el mismo ticket. Se corrige además el cálculo del siguiente identificador para admitir identificadores antiguos de 3 bloques. No cambia rutas ni menús de `estructura.json`.
- Tarea 5 (aprobada): se añade el botón “Reservar” dentro del panel de acciones existente en F1. Con artículos en el ticket, permite elegir cliente (o usar el ya seleccionado) y crea una reserva real por cada línea positiva mediante `/reservas`, con descripción del artículo/talla, cantidad y notas con el importe previsto; el ticket sigue en pantalla para poder cobrarlo después. Se revisa además “Ticket Regalo” (F10 / opción 3): el indicador `esRegalo` se envía al crear la venta y se guarda en la BD, de modo que el documento generado sea realmente `TICKET_REGALO` y oculte precios. No cambia rutas ni menús de `estructura.json`.
- Tarea 6 (aprobada): nuevo campo “Código Madre” en la ficha/formulario de Artículo y en la cuadrícula de “Nueva Compra”. Es alfanumérico libre (letras y números, longitud según cada marca); se guarda en mayúsculas y sin espacios, con índice único en la BD para impedir duplicados. En Artículos se muestra en listado y ficha y se incluye en la búsqueda; en Compras permite localizar la familia y cargar todas sus tallas, evitando crear artículos repetidos. No cambia rutas ni menús de `estructura.json`.

## Pendiente

- Catálogos, Series de tallas y Preferencias específicas no tienen pantallas independientes existentes; permanecen marcadas como pendientes y ocultas/no navegables.
- Aplicar confirmación de cambios sin guardar de forma uniforme a todos los formularios.
- Completar la adaptación de Consola y del diseñador de etiquetas a plantillas comunes si sus controles lo permiten sin alterar su flujo especializado.
- Hacer pasadas visuales adicionales de ajuste tras aportar fotos de menú/producto; la comparación actual documenta las diferencias restantes en `docs/comparativas/README.md`.

La estructura no debe ampliarse con nuevas pantallas sin orden explícita del usuario.
- Tarea 7 (aprobada): temporadas flexibles. Cada temporada guarda año, periodo y frecuencia; la frecuencia puede ser 2 (semestres: Invierno/Verano), 4 (trimestres) o 12 (meses), y se pueden generar las temporadas de cualquier año desde "Nueva Compra". La compra y cada línea recuerdan su temporada; al validar, el modelo repetido suma stock al MISMO artículo y solo se le actualiza la temporada si la nueva es posterior. Cada movimiento de stock queda trazado con la compra y la temporada de origen. No cambia rutas ni menús de `estructura.json`.
