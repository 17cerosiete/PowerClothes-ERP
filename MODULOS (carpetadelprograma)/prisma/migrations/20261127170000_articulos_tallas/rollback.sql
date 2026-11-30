-- Reversión del modelo con tabla de tallas.
-- Si hay artículos sin talla, asígnale una antes de ejecutar este script.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM "Articulo" WHERE "tallaValorId" IS NULL) THEN
        RAISE EXCEPTION 'Hay artículos sin talla; asígnale una antes de revertir la migración';
    END IF;
END $$;

ALTER TABLE "Reserva" DROP CONSTRAINT IF EXISTS "Reserva_articuloTallaId_fkey";
ALTER TABLE "LineaVenta" DROP CONSTRAINT IF EXISTS "LineaVenta_articuloTallaId_fkey";
ALTER TABLE "LineaCompra" DROP CONSTRAINT IF EXISTS "LineaCompra_articuloTallaId_fkey";
ALTER TABLE "MovimientoStock" DROP CONSTRAINT IF EXISTS "MovimientoStock_articuloTallaId_fkey";
ALTER TABLE "ArticuloTalla" DROP CONSTRAINT IF EXISTS "ArticuloTalla_tallaValorId_fkey";
ALTER TABLE "ArticuloTalla" DROP CONSTRAINT IF EXISTS "ArticuloTalla_articuloId_fkey";

DROP INDEX IF EXISTS "MovimientoStock_articuloTallaId_idx";
DROP INDEX IF EXISTS "ArticuloTalla_codigoMadre_idx";
DROP INDEX IF EXISTS "ArticuloTalla_articuloId_idx";
DROP INDEX IF EXISTS "ArticuloTalla_codigo_key";
DROP INDEX IF EXISTS "ArticuloTalla_articuloId_tallaValorId_key";

ALTER TABLE "Reserva" DROP COLUMN IF EXISTS "articuloTallaId";
ALTER TABLE "LineaVenta" DROP COLUMN IF EXISTS "articuloTallaId";
ALTER TABLE "LineaCompra" DROP COLUMN IF EXISTS "articuloTallaId";
ALTER TABLE "MovimientoStock" DROP COLUMN IF EXISTS "articuloTallaId";

DROP TABLE IF EXISTS "ArticuloTalla";

ALTER TABLE "Articulo" ALTER COLUMN "tallaValorId" SET NOT NULL;
