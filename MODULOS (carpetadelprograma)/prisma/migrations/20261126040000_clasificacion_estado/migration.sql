-- Distingue propuestas IA pendientes de revision frente a clasificaciones aplicadas o historicas.

CREATE TYPE "EstadoClasificacion" AS ENUM ('PENDIENTE', 'APLICADA', 'HISTORIAL');

ALTER TABLE "ClasificacionArticulo"
  ADD COLUMN "estado" "EstadoClasificacion" NOT NULL DEFAULT 'APLICADA';

CREATE INDEX "ClasificacionArticulo_estado_vigente_idx" ON "ClasificacionArticulo"("estado", "vigente");
