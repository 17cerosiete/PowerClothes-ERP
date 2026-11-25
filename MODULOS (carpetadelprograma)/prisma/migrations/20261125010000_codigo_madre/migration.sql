-- AlterTable
ALTER TABLE "Articulo" ADD COLUMN "codigoMadre" VARCHAR(80);

-- CreateIndex
CREATE UNIQUE INDEX "Articulo_codigoMadre_key" ON "Articulo"("codigoMadre");
