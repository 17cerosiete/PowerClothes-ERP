-- Baja lógica de compras: al borrar una compra ya validada se conserva su
-- trazabilidad de stock y deja de aparecer en los listados.

ALTER TABLE "Compra" ADD COLUMN "activo" BOOLEAN NOT NULL DEFAULT true;
