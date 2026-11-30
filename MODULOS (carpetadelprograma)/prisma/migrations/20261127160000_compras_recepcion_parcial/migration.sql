-- Recepción parcial de compras: cada línea recuerda cuántas unidades se han
-- sumado realmente al stock. Las compras anteriores ya validadas se consideran
-- recibidas por completo para no alterar su trazabilidad histórica.

ALTER TABLE "LineaCompra" ADD COLUMN "recibido" INTEGER NOT NULL DEFAULT 0;

UPDATE "LineaCompra" AS l
SET "recibido" = l."cantidad"
FROM "Compra" AS c
WHERE l."compraId" = c."id"
  AND c."estado" IN ('validada', 'anulada', 'abonada');
