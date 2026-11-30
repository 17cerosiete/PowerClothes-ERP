-- Modelo de artículo con tabla de tallas: una ficha por estilo/color y una fila por talla.

CREATE TABLE "ArticuloTalla" (
    "id" TEXT NOT NULL,
    "articuloId" TEXT NOT NULL,
    "tallaValorId" TEXT NOT NULL,
    "codigo" VARCHAR(40) NOT NULL,
    "codigoMadre" VARCHAR(80),
    "codigoBarras" VARCHAR(80),
    "stockActual" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ArticuloTalla_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Articulo" ALTER COLUMN "tallaValorId" DROP NOT NULL;

ALTER TABLE "MovimientoStock" ADD COLUMN "articuloTallaId" TEXT;
ALTER TABLE "LineaCompra" ADD COLUMN "articuloTallaId" TEXT;
ALTER TABLE "LineaVenta" ADD COLUMN "articuloTallaId" TEXT;
ALTER TABLE "Reserva" ADD COLUMN "articuloTallaId" TEXT;

-- Los artículos existentes tenían una sola talla: se conservan tal cual.
INSERT INTO "ArticuloTalla" (
    "id", "articuloId", "tallaValorId", "codigo", "codigoMadre", "codigoBarras",
    "stockActual", "activo", "createdAt", "updatedAt"
)
SELECT
    'talla-' || a."id",
    a."id",
    a."tallaValorId",
    a."codigo",
    a."codigoMadre",
    a."codigoBarras",
    a."stockActual",
    a."activo",
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Articulo" a
WHERE a."tallaValorId" IS NOT NULL;

UPDATE "MovimientoStock" m
SET "articuloTallaId" = at."id"
FROM "ArticuloTalla" at
WHERE at."articuloId" = m."articuloId" AND m."articuloTallaId" IS NULL;

UPDATE "LineaCompra" l
SET "articuloTallaId" = at."id"
FROM "ArticuloTalla" at
WHERE at."articuloId" = l."articuloId" AND l."articuloTallaId" IS NULL;

UPDATE "LineaVenta" l
SET "articuloTallaId" = at."id"
FROM "ArticuloTalla" at
WHERE at."articuloId" = l."articuloId" AND l."articuloTallaId" IS NULL;

UPDATE "Reserva" r
SET "articuloTallaId" = at."id"
FROM "ArticuloTalla" at
WHERE at."articuloId" = r."articuloId" AND r."articuloTallaId" IS NULL;

CREATE UNIQUE INDEX "ArticuloTalla_articuloId_tallaValorId_key" ON "ArticuloTalla"("articuloId", "tallaValorId");
CREATE UNIQUE INDEX "ArticuloTalla_codigo_key" ON "ArticuloTalla"("codigo");
CREATE INDEX "ArticuloTalla_articuloId_idx" ON "ArticuloTalla"("articuloId");
CREATE INDEX "ArticuloTalla_codigoMadre_idx" ON "ArticuloTalla"("codigoMadre");
CREATE INDEX "MovimientoStock_articuloTallaId_idx" ON "MovimientoStock"("articuloTallaId");

ALTER TABLE "ArticuloTalla" ADD CONSTRAINT "ArticuloTalla_articuloId_fkey" FOREIGN KEY ("articuloId") REFERENCES "Articulo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ArticuloTalla" ADD CONSTRAINT "ArticuloTalla_tallaValorId_fkey" FOREIGN KEY ("tallaValorId") REFERENCES "TallaValor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MovimientoStock" ADD CONSTRAINT "MovimientoStock_articuloTallaId_fkey" FOREIGN KEY ("articuloTallaId") REFERENCES "ArticuloTalla"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LineaCompra" ADD CONSTRAINT "LineaCompra_articuloTallaId_fkey" FOREIGN KEY ("articuloTallaId") REFERENCES "ArticuloTalla"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LineaVenta" ADD CONSTRAINT "LineaVenta_articuloTallaId_fkey" FOREIGN KEY ("articuloTallaId") REFERENCES "ArticuloTalla"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_articuloTallaId_fkey" FOREIGN KEY ("articuloTallaId") REFERENCES "ArticuloTalla"("id") ON DELETE SET NULL ON UPDATE CASCADE;
