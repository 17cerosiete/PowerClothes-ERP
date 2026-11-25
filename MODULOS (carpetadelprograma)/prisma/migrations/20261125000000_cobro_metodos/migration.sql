-- Cobro con método real y saldo de vales por cliente.
ALTER TABLE "Cliente"
  ADD COLUMN "saldoVales" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- Una venta puede cobrarse en efectivo o tarjeta sin cliente asociado.
ALTER TABLE "Pago"
  ALTER COLUMN "clienteId" DROP NOT NULL;

-- Las ventas ya validadas conservan su cobro real en efectivo.
INSERT INTO "Pago" ("id", "clienteId", "ventaId", "importe", "metodoPago", "concepto", "fecha", "createdAt")
SELECT
  'pago-migrado-' || v."id",
  v."clienteId",
  v."id",
  ROUND(
    (
      SELECT COALESCE(SUM(l."cantidad" * l."precioVenta" * (1 - COALESCE(l."descuentoPct", 0) / 100)), 0)
      FROM "LineaVenta" l
      WHERE l."ventaId" = v."id"
    )
    * (1 - COALESCE(v."descuentoPct", 0) / 100)
    * (1 + COALESCE(v."ivaPct", 0) / 100),
    2
  ),
  'efectivo',
  'Cobro migrado desde venta validada',
  COALESCE(v."updatedAt", v."createdAt"),
  COALESCE(v."updatedAt", v."createdAt")
FROM "Venta" v
WHERE v."estado" = 'validada'
  AND NOT EXISTS (SELECT 1 FROM "Pago" p WHERE p."ventaId" = v."id");
