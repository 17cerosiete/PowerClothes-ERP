# Convenciones de interfaz

## Catálogos y teclado

Todo campo que tome sus valores de un catálogo debe usar `CampoCatalogo`. La persona escribe y pulsa `Tab`: se busca sin distinguir mayúsculas ni acentos por inicio de clave o nombre. `@@texto@@` (o `@@texto`) cambia la búsqueda a contiene. Una coincidencia única se acepta; varias abren el menú navegable con flechas, Enter, Escape y 1–9. Si no existe, se avisa y solo se crea por una acción explícita (F2), nunca en silencio. Una coincidencia exacta única tiene prioridad sobre coincidencias por prefijo.

El orden del foco en formularios es izquierda-derecha y arriba-abajo, y los flujos de alta deben poder realizarse con Tab, Shift+Tab, Enter y flechas.
