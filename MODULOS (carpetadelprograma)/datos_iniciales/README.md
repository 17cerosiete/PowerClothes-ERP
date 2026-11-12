# Datos iniciales de referencia

## etiqueta_1_precio.4lb
Archivo binario propio del ERP anterior. No se parsea.
Guardado aquí solo como referencia visual de la etiqueta original.

### Información extraída del archivo binario:
- Código de barras: Code 39 (fuente "3 of 9 Barcode")
- Delimitadores * de inicio/fin (la librería los pone automáticamente)
- Valor codificado: código de barras del artículo (ej. 659723)
- Debajo de las barras: código legible (Arial Black)

### Campos de la etiqueta "1 precio":
| Campo original | Fuente original | Uso provisional |
|---|---|---|
| Etiqueta13 | Arial | texto |
| TALLA | Bodoni MT Bold | talla |
| CODIGO BARRA L | Arial Black | código legible bajo las barras |
| Etiqueta28 | 3 of 9 Barcode | código de barras |
| CODIGO | Bodoni MT | código del artículo |
| Etiqueta3 | Book Antiqua | texto |
| Etiqueta2 + Etiqueta66 + Etiqueta9 | Bodoni MT | marca + modelo C.F. + color |
| Etiqueta19 | Bodoni MT | texto |
| PVR | Leelawadee UI / Britannic Bold | precio (PVP o rebaja si "En rebaja") |

### Hoja A4:
- 44 etiquetas (4 columnas × 11 filas)
- Medidas por etiqueta: 48,5 × 25,4 mm (PENDIENTE de confirmar)
- Márgenes y separación editables
- Calibración X/Y
- "Empezar desde la etiqueta N"
- Vista previa, selector de impresora, hoja de prueba

### Plantilla "2 precios / rebaja":
- Segunda plantilla preparada pero NO diseñada todavía
- Se activará cuando se confirme la etiqueta real

### Series de tallas con valores definidos (8):
- LR: LETRAS ROMANAS (9 tallas)
- AMC: AMERICANO COMPARTIDO (16 tallas)
- AMG: AMERICANO GRANDE (15 tallas)
- AME: AMERICANO PEQUEÑO (17 tallas)
- TR: TRAJES (14 tallas)
- CAL: CALZADO (14 tallas, 35–48, según `TALLAJES/Calzado.txt`)
- NU: NUMEROS (8 tallas)
- U: UNICA (1 talla - provisional)

### Series sin definir (11):
AMP, BA, CALC, CA, CIN, LA, LG, LRP, NG, PAT, TP
Se muestran sin tallas hasta que el usuario aporte su lista, no se inventan valores.
