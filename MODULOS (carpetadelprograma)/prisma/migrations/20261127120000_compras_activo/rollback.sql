-- Deshacer baja lógica de compras.

ALTER TABLE "Compra" DROP COLUMN IF EXISTS "activo";
