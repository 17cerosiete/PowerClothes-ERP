-- Deshacer altas maestras y códigos rápidos.

DROP TABLE IF EXISTS "CodigoRapido";

ALTER TABLE "TipoTalla" DROP COLUMN IF EXISTS "activo";
ALTER TABLE "Color" DROP COLUMN IF EXISTS "activo";
ALTER TABLE "Seccion" DROP COLUMN IF EXISTS "activo";
ALTER TABLE "Grupo" DROP COLUMN IF EXISTS "activo";
