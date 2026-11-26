-- Catálogo por tipología de prenda.
-- La estación NUNCA se deduce de la clave: se guarda explícitamente en Temporada.estacion.

CREATE TYPE "EstacionTemporada" AS ENUM ('VERANO', 'INVIERNO');
CREATE TYPE "OrigenClasificacion" AS ENUM ('MANUAL', 'CONSOLA', 'IA');

ALTER TABLE "Temporada" ADD COLUMN "estacion" "EstacionTemporada";

-- Semestres: las claves I* y V* son inequívocas.
UPDATE "Temporada" SET "estacion" = 'INVIERNO' WHERE upper("clave") LIKE 'I%';
UPDATE "Temporada" SET "estacion" = 'VERANO' WHERE upper("clave") LIKE 'V%';

-- Meses (frecuencia 12): octubre-marzo => invierno, abril-septiembre => verano.
UPDATE "Temporada"
SET "estacion" = CASE WHEN "periodo" IN (1, 2, 3, 10, 11, 12)
  THEN 'INVIERNO'::"EstacionTemporada" ELSE 'VERANO'::"EstacionTemporada" END
WHERE "frecuencia" = 12 AND "estacion" IS NULL;

-- Trimestres (frecuencia 4): T1/T4 => invierno, T2/T3 => verano.
UPDATE "Temporada"
SET "estacion" = CASE WHEN "periodo" IN (1, 4)
  THEN 'INVIERNO'::"EstacionTemporada" ELSE 'VERANO'::"EstacionTemporada" END
WHERE "frecuencia" = 4 AND "estacion" IS NULL;

-- Otoño se decide explícitamente como temporada fría (acuerdo del usuario).
-- Va después del bloque de trimestres porque O25 tiene periodo=3.
UPDATE "Temporada" SET "estacion" = 'INVIERNO' WHERE upper("clave") LIKE 'O%';

CREATE TABLE "Subtipo" (
  "id" TEXT NOT NULL,
  "seccionId" TEXT NOT NULL,
  "clave" VARCHAR(30) NOT NULL,
  "nombre" VARCHAR(80) NOT NULL,
  "activo" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Subtipo_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Longitud" (
  "id" TEXT NOT NULL,
  "clave" VARCHAR(20) NOT NULL,
  "nombre" VARCHAR(80) NOT NULL,
  "activo" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Longitud_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClasificacionArticulo" (
  "id" TEXT NOT NULL,
  "articuloId" TEXT NOT NULL,
  "subtipoId" TEXT,
  "longitudId" TEXT,
  "esBasico" BOOLEAN,
  "origen" "OrigenClasificacion" NOT NULL,
  "confianza" DECIMAL(5,2),
  "usuarioId" TEXT,
  "vigente" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ClasificacionArticulo_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Subtipo_seccionId_clave_key" ON "Subtipo"("seccionId", "clave");
CREATE INDEX "Subtipo_seccionId_activo_idx" ON "Subtipo"("seccionId", "activo");
CREATE UNIQUE INDEX "Longitud_clave_key" ON "Longitud"("clave");
CREATE UNIQUE INDEX "ClasificacionArticulo_articuloId_vigente_key" ON "ClasificacionArticulo"("articuloId") WHERE "vigente" = true;
CREATE INDEX "ClasificacionArticulo_articuloId_vigente_idx" ON "ClasificacionArticulo"("articuloId", "vigente");
CREATE INDEX "ClasificacionArticulo_subtipoId_vigente_idx" ON "ClasificacionArticulo"("subtipoId", "vigente");
CREATE INDEX "ClasificacionArticulo_origen_vigente_idx" ON "ClasificacionArticulo"("origen", "vigente");

ALTER TABLE "Subtipo" ADD CONSTRAINT "Subtipo_seccionId_fkey" FOREIGN KEY ("seccionId") REFERENCES "Seccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClasificacionArticulo" ADD CONSTRAINT "ClasificacionArticulo_articuloId_fkey" FOREIGN KEY ("articuloId") REFERENCES "Articulo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClasificacionArticulo" ADD CONSTRAINT "ClasificacionArticulo_subtipoId_fkey" FOREIGN KEY ("subtipoId") REFERENCES "Subtipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ClasificacionArticulo" ADD CONSTRAINT "ClasificacionArticulo_longitudId_fkey" FOREIGN KEY ("longitudId") REFERENCES "Longitud"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ClasificacionArticulo" ADD CONSTRAINT "ClasificacionArticulo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
