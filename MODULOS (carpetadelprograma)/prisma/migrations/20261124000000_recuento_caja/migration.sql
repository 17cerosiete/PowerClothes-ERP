-- Recuento físico de caja por denominaciones y comparación con el efectivo esperado.
ALTER TABLE "CajaDiaria"
  ADD COLUMN "denominacionesApertura" JSONB,
  ADD COLUMN "denominacionesCierre" JSONB,
  ADD COLUMN "efectivoEsperado" DECIMAL(10,2),
  ADD COLUMN "efectivoContado" DECIMAL(10,2),
  ADD COLUMN "diferenciaEfectivo" DECIMAL(10,2);
