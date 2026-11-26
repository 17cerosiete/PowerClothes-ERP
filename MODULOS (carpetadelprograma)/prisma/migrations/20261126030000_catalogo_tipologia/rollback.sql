-- Reversión manual de la migración 20261126030000_catalogo_tipologia.
-- Prisma no genera migraciones "down"; este script se ejecuta a mano con psql.
-- No borra artículos, secciones ni temporadas existentes.

DROP TABLE IF EXISTS "ClasificacionArticulo";
DROP TABLE IF EXISTS "Subtipo";
DROP TABLE IF EXISTS "Longitud";

ALTER TABLE "Temporada" DROP COLUMN IF EXISTS "estacion";

DROP TYPE IF EXISTS "OrigenClasificacion";
DROP TYPE IF EXISTS "EstacionTemporada";
