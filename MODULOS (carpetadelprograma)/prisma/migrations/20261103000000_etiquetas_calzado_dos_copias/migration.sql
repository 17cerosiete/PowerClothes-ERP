ALTER TABLE "PlantillaEtiqueta"
ALTER COLUMN "etiquetasPorRegistro" SET DEFAULT 2;

UPDATE "PlantillaEtiqueta"
SET "etiquetasPorRegistro" = 2
WHERE "codigo" = 'ETIQUETA-1-PRECIO'
  AND "etiquetasPorRegistro" = 1;
