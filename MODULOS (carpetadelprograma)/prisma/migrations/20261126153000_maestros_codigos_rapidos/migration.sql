-- Altas maestras y códigos rápidos de entrada de artículos.
-- La baja es lógica cuando el dato ya está en uso; se borra físicamente solo si no tiene uso.

ALTER TABLE "Grupo" ADD COLUMN "activo" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Seccion" ADD COLUMN "activo" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Color" ADD COLUMN "activo" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "TipoTalla" ADD COLUMN "activo" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "CodigoRapido" (
  "id" TEXT NOT NULL,
  "alias" VARCHAR(20) NOT NULL,
  "campo" VARCHAR(40) NOT NULL,
  "valor" VARCHAR(120) NOT NULL,
  "descripcion" VARCHAR(120),
  "activo" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CodigoRapido_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CodigoRapido_alias_campo_key" ON "CodigoRapido"("alias", "campo");
CREATE INDEX "CodigoRapido_alias_idx" ON "CodigoRapido"("alias");

-- Códigos de ejemplo pedidos por el usuario: se pueden editar o borrar desde Parámetros.
INSERT INTO "CodigoRapido" ("id", "alias", "campo", "valor", "descripcion", "activo", "createdAt", "updatedAt") VALUES
  ('semilla-cmt-seccion', 'CMT', 'seccion', 'CAM', 'CAMISETA', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('semilla-cmt-nombre', 'CMT', 'nombre', 'CAMISETA', 'CAMISETA', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('semilla-camis-seccion', 'CAMIS', 'seccion', 'CAM', 'CAMISA', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('semilla-camis-nombre', 'CAMIS', 'nombre', 'CAMISA', 'CAMISA', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('semilla-lr-nombre', 'LR', 'nombre', 'LETRAS ROMANAS (EN SERIES)', 'LETRAS ROMANAS (EN SERIES)', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('semilla-tr-nombre', 'TR', 'nombre', 'TRAJES', 'TRAJES', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("alias", "campo") DO NOTHING;
