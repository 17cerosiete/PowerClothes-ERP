-- Reversión manual de 20261126040000_clasificacion_estado.
DROP INDEX IF EXISTS "ClasificacionArticulo_estado_vigente_idx";
ALTER TABLE "ClasificacionArticulo" DROP COLUMN IF EXISTS "estado";
DROP TYPE IF EXISTS "EstadoClasificacion";
