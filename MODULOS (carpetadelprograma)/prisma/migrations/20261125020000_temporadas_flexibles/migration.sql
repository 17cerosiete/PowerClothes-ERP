-- Temporadas flexibles: 2 semestres, 4 trimestres o 12 meses por año.

-- AlterTable
ALTER TABLE "Temporada"
  ADD COLUMN "anio" INTEGER,
  ADD COLUMN "periodo" INTEGER,
  ADD COLUMN "frecuencia" INTEGER NOT NULL DEFAULT 2,
  ADD COLUMN "activo" BOOLEAN NOT NULL DEFAULT true;

-- Backfill de las temporadas ya creadas en la base real.
UPDATE "Temporada" SET "anio" = 2026, "periodo" = 1, "frecuencia" = 2 WHERE "clave" = 'I26';
UPDATE "Temporada" SET "anio" = 2026, "periodo" = 2, "frecuencia" = 2 WHERE "clave" = 'V26';
UPDATE "Temporada" SET "anio" = 2025, "periodo" = 3, "frecuencia" = 4 WHERE "clave" = 'O25';

-- Por si apareció alguna temporada nueva mientras tanto.
UPDATE "Temporada" SET "anio" = 2026, "periodo" = 1 WHERE "anio" IS NULL OR "periodo" IS NULL;

ALTER TABLE "Temporada" ALTER COLUMN "anio" SET NOT NULL;
ALTER TABLE "Temporada" ALTER COLUMN "periodo" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Temporada_anio_frecuencia_periodo_key" ON "Temporada"("anio", "frecuencia", "periodo");

-- AlterTable: la compra y cada línea recuerdan su temporada.
ALTER TABLE "Compra" ADD COLUMN "temporadaId" TEXT;
ALTER TABLE "LineaCompra" ADD COLUMN "temporadaId" TEXT;

-- AlterTable: cada movimiento recuerda la compra y la temporada de esas unidades.
ALTER TABLE "MovimientoStock"
  ADD COLUMN "compraId" TEXT,
  ADD COLUMN "temporadaId" TEXT;

-- AddForeignKey
ALTER TABLE "Compra" ADD CONSTRAINT "Compra_temporadaId_fkey"
  FOREIGN KEY ("temporadaId") REFERENCES "Temporada"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LineaCompra" ADD CONSTRAINT "LineaCompra_temporadaId_fkey"
  FOREIGN KEY ("temporadaId") REFERENCES "Temporada"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MovimientoStock" ADD CONSTRAINT "MovimientoStock_compraId_fkey"
  FOREIGN KEY ("compraId") REFERENCES "Compra"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MovimientoStock" ADD CONSTRAINT "MovimientoStock_temporadaId_fkey"
  FOREIGN KEY ("temporadaId") REFERENCES "Temporada"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "MovimientoStock_compraId_idx" ON "MovimientoStock"("compraId");
CREATE INDEX "MovimientoStock_temporadaId_idx" ON "MovimientoStock"("temporadaId");
