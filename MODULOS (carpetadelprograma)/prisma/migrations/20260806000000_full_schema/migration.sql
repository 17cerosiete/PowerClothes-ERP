-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Grupo" (
    "id" TEXT NOT NULL,
    "clave" VARCHAR(10) NOT NULL,
    "nombre" VARCHAR(50) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Grupo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Seccion" (
    "id" TEXT NOT NULL,
    "clave" VARCHAR(20) NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Seccion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Color" (
    "id" TEXT NOT NULL,
    "clave" VARCHAR(30) NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Color_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TipoTalla" (
    "id" TEXT NOT NULL,
    "clave" VARCHAR(20) NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TipoTalla_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TallaValor" (
    "id" TEXT NOT NULL,
    "valor" VARCHAR(20) NOT NULL,
    "tipoTallaId" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TallaValor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Temporada" (
    "id" TEXT NOT NULL,
    "clave" VARCHAR(20) NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Temporada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Articulo" (
    "id" TEXT NOT NULL,
    "codigo" VARCHAR(40) NOT NULL,
    "codigoBarras" VARCHAR(80),
    "nombreModelo" VARCHAR(120) NOT NULL,
    "descripcion" TEXT,
    "referencia" VARCHAR(80),
    "notas" TEXT,
    "precioCoste" DECIMAL(10,2) NOT NULL,
    "margenPct" DECIMAL(5,2),
    "precioVenta" DECIMAL(10,2),
    "precioRebaja" DECIMAL(10,2),
    "ivaPct" DECIMAL(5,2) NOT NULL DEFAULT 26.2,
    "stockActual" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "proveedor" VARCHAR(120),
    "fotoUrl" VARCHAR(255),
    "marca" VARCHAR(80),
    "colorFabricante" VARCHAR(80),
    "grupoId" TEXT NOT NULL,
    "seccionId" TEXT NOT NULL,
    "colorId" TEXT NOT NULL,
    "tipoTallaId" TEXT NOT NULL,
    "tallaValorId" TEXT NOT NULL,
    "temporadaId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Articulo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MovimientoStock" (
    "id" TEXT NOT NULL,
    "articuloId" TEXT NOT NULL,
    "tipo" VARCHAR(30) NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "motivo" VARCHAR(120),
    "referencia" VARCHAR(120),
    "precioCoste" DECIMAL(10,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MovimientoStock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Proveedor" (
    "id" TEXT NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "cif" VARCHAR(40),
    "email" VARCHAR(120),
    "telefono" VARCHAR(40),
    "personaContacto" VARCHAR(120),
    "direccion" VARCHAR(255),
    "observaciones" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Proveedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Compra" (
    "id" TEXT NOT NULL,
    "proveedorId" TEXT NOT NULL,
    "referencia" VARCHAR(80) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "ivaPct" DECIMAL(5,2) NOT NULL,
    "descuentoPct" DECIMAL(5,2) NOT NULL,
    "estado" VARCHAR(30) NOT NULL DEFAULT 'pendiente',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Compra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LineaCompra" (
    "id" TEXT NOT NULL,
    "compraId" TEXT NOT NULL,
    "articuloId" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precioCoste" DECIMAL(10,2) NOT NULL,
    "descuentoPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LineaCompra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Venta" (
    "id" TEXT NOT NULL,
    "cajaId" TEXT,
    "tiendaId" TEXT,
    "dependienteId" TEXT,
    "clienteId" TEXT,
    "total" DECIMAL(12,2) NOT NULL,
    "ivaPct" DECIMAL(5,2) NOT NULL,
    "descuentoPct" DECIMAL(5,2) NOT NULL,
    "estado" VARCHAR(30) NOT NULL DEFAULT 'pendiente',
    "serieTicket" VARCHAR(30) NOT NULL DEFAULT 'GENERAL',
    "numeroTicket" VARCHAR(80),
    "identificadorVenta" VARCHAR(80),
    "version" INTEGER NOT NULL DEFAULT 1,
    "versionOriginalId" VARCHAR(80),
    "motivoAnulacion" VARCHAR(255),
    "esRegalo" BOOLEAN NOT NULL DEFAULT false,
    "tipoIvaVenta" VARCHAR(20),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Venta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SecuenciaTicket" (
    "id" TEXT NOT NULL,
    "tipo" VARCHAR(30) NOT NULL,
    "serie" VARCHAR(30) NOT NULL,
    "ultimoNumero" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SecuenciaTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cliente" (
    "id" TEXT NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "dni" VARCHAR(20),
    "direccion" VARCHAR(255),
    "telefono" VARCHAR(40),
    "email" VARCHAR(120),
    "descuentoPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "observaciones" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "nombreUsuario" VARCHAR(60) NOT NULL,
    "rol" VARCHAR(30) NOT NULL DEFAULT 'operador',
    "passwordHash" VARCHAR(255),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Dependiente" (
    "id" TEXT NOT NULL,
    "codigo" VARCHAR(10) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Dependiente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sesion" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "pc" VARCHAR(120),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Caja" (
    "id" TEXT NOT NULL,
    "codigo" VARCHAR(30) NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "tiendaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Caja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CajaDiaria" (
    "id" TEXT NOT NULL,
    "cajaId" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "saldoInicial" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalEfectivo" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalTarjeta" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalVales" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalGlobal" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "estado" VARCHAR(20) NOT NULL DEFAULT 'abierta',
    "aperturaAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cierreAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CajaDiaria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reserva" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "articuloId" TEXT,
    "descripcion" VARCHAR(255) NOT NULL,
    "cantidad" INTEGER NOT NULL DEFAULT 1,
    "estado" VARCHAR(20) NOT NULL DEFAULT 'pendiente',
    "fechaReserva" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaRecogida" TIMESTAMP(3),
    "notas" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reserva_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pago" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "ventaId" TEXT,
    "importe" DECIMAL(10,2) NOT NULL,
    "metodoPago" VARCHAR(20) NOT NULL DEFAULT 'efectivo',
    "concepto" VARCHAR(255) NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pago_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Auditoria" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT,
    "entidad" VARCHAR(50) NOT NULL,
    "entidadId" VARCHAR(80) NOT NULL,
    "accion" VARCHAR(50) NOT NULL,
    "pc" VARCHAR(120),
    "antes" JSONB,
    "despues" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TipoIva" (
    "id" TEXT NOT NULL,
    "clave" VARCHAR(20) NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "porcentaje" DECIMAL(5,2) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TipoIva_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Empresa" (
    "id" TEXT NOT NULL,
    "nombre" VARCHAR(150) NOT NULL,
    "cif" VARCHAR(40),
    "direccion" VARCHAR(255),
    "telefono" VARCHAR(40),
    "email" VARCHAR(120),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tienda" (
    "id" TEXT NOT NULL,
    "codigo" VARCHAR(30) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "direccion" VARCHAR(255),
    "telefono" VARCHAR(40),
    "email" VARCHAR(120),
    "cif" VARCHAR(40),
    "pieTicket" TEXT,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tienda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Impresora" (
    "id" TEXT NOT NULL,
    "codigo" VARCHAR(40) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "tipo" VARCHAR(30) NOT NULL,
    "conexion" VARCHAR(255),
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "tiendaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Impresora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeriesTallaValor" (
    "id" TEXT NOT NULL,
    "tipoTallaId" TEXT NOT NULL,
    "etiqueta" VARCHAR(20) NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeriesTallaValor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LineaVenta" (
    "id" TEXT NOT NULL,
    "ventaId" TEXT NOT NULL,
    "articuloId" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precioVenta" DECIMAL(10,2) NOT NULL,
    "precioPVPOriginal" DECIMAL(10,2),
    "precioAplicado" DECIMAL(10,2),
    "descuentoPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "vendidoEnRebaja" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LineaVenta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlantillaEtiqueta" (
    "id" TEXT NOT NULL,
    "codigo" VARCHAR(40) NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "descripcion" TEXT,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "esPredeterminada" BOOLEAN NOT NULL DEFAULT false,
    "tipoCodigoBarras" VARCHAR(30),
    "anchoMM" DECIMAL(6,2),
    "altoMM" DECIMAL(6,2),
    "margenXMM" DECIMAL(6,2),
    "margenYMM" DECIMAL(6,2),
    "separacionXMM" DECIMAL(6,2),
    "separacionYMM" DECIMAL(6,2),
    "etiquetasPorHoja" INTEGER NOT NULL DEFAULT 44,
    "columnas" INTEGER NOT NULL DEFAULT 4,
    "filas" INTEGER NOT NULL DEFAULT 11,
    "empezarDesde" INTEGER NOT NULL DEFAULT 1,
    "calibracionXMM" DECIMAL(6,2),
    "calibracionYMM" DECIMAL(6,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlantillaEtiqueta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ElementoEtiqueta" (
    "id" TEXT NOT NULL,
    "plantillaId" TEXT NOT NULL,
    "tipo" VARCHAR(20) NOT NULL,
    "campoEnlazado" VARCHAR(50),
    "textoEstatico" TEXT,
    "fuente" VARCHAR(60) NOT NULL,
    "tamano" DECIMAL(6,2) NOT NULL,
    "negrita" BOOLEAN NOT NULL DEFAULT false,
    "posXMM" DECIMAL(6,2) NOT NULL,
    "posYMM" DECIMAL(6,2) NOT NULL,
    "alineacion" VARCHAR(20) NOT NULL,
    "anchoMM" DECIMAL(6,2),
    "altoMM" DECIMAL(6,2),
    "orden" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ElementoEtiqueta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Grupo_clave_key" ON "Grupo"("clave");

-- CreateIndex
CREATE UNIQUE INDEX "Seccion_clave_key" ON "Seccion"("clave");

-- CreateIndex
CREATE UNIQUE INDEX "Color_clave_key" ON "Color"("clave");

-- CreateIndex
CREATE UNIQUE INDEX "TipoTalla_clave_key" ON "TipoTalla"("clave");

-- CreateIndex
CREATE UNIQUE INDEX "TallaValor_tipoTallaId_valor_key" ON "TallaValor"("tipoTallaId", "valor");

-- CreateIndex
CREATE UNIQUE INDEX "Temporada_clave_key" ON "Temporada"("clave");

-- CreateIndex
CREATE UNIQUE INDEX "Articulo_codigo_key" ON "Articulo"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Articulo_codigoBarras_key" ON "Articulo"("codigoBarras");

-- CreateIndex
CREATE INDEX "Articulo_codigo_idx" ON "Articulo"("codigo");

-- CreateIndex
CREATE INDEX "MovimientoStock_articuloId_createdAt_idx" ON "MovimientoStock"("articuloId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Venta_numeroTicket_key" ON "Venta"("numeroTicket");

-- CreateIndex
CREATE UNIQUE INDEX "Venta_identificadorVenta_key" ON "Venta"("identificadorVenta");

-- CreateIndex
CREATE UNIQUE INDEX "SecuenciaTicket_tipo_serie_key" ON "SecuenciaTicket"("tipo", "serie");

-- CreateIndex
CREATE UNIQUE INDEX "Cliente_dni_key" ON "Cliente"("dni");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_nombreUsuario_key" ON "Usuario"("nombreUsuario");

-- CreateIndex
CREATE UNIQUE INDEX "Dependiente_codigo_key" ON "Dependiente"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Sesion_tokenHash_key" ON "Sesion"("tokenHash");

-- CreateIndex
CREATE INDEX "Sesion_usuarioId_expiresAt_idx" ON "Sesion"("usuarioId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Caja_codigo_key" ON "Caja"("codigo");

-- CreateIndex
CREATE INDEX "CajaDiaria_cajaId_fecha_idx" ON "CajaDiaria"("cajaId", "fecha");

-- CreateIndex
CREATE INDEX "Reserva_clienteId_idx" ON "Reserva"("clienteId");

-- CreateIndex
CREATE INDEX "Pago_clienteId_idx" ON "Pago"("clienteId");

-- CreateIndex
CREATE INDEX "Auditoria_entidad_entidadId_createdAt_idx" ON "Auditoria"("entidad", "entidadId", "createdAt");

-- CreateIndex
CREATE INDEX "Auditoria_usuarioId_createdAt_idx" ON "Auditoria"("usuarioId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TipoIva_clave_key" ON "TipoIva"("clave");

-- CreateIndex
CREATE UNIQUE INDEX "Tienda_codigo_key" ON "Tienda"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Impresora_codigo_key" ON "Impresora"("codigo");

-- CreateIndex
CREATE INDEX "SeriesTallaValor_tipoTallaId_orden_idx" ON "SeriesTallaValor"("tipoTallaId", "orden");

-- CreateIndex
CREATE UNIQUE INDEX "PlantillaEtiqueta_codigo_key" ON "PlantillaEtiqueta"("codigo");

-- AddForeignKey
ALTER TABLE "TallaValor" ADD CONSTRAINT "TallaValor_tipoTallaId_fkey" FOREIGN KEY ("tipoTallaId") REFERENCES "TipoTalla"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Articulo" ADD CONSTRAINT "Articulo_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "Grupo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Articulo" ADD CONSTRAINT "Articulo_seccionId_fkey" FOREIGN KEY ("seccionId") REFERENCES "Seccion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Articulo" ADD CONSTRAINT "Articulo_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "Color"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Articulo" ADD CONSTRAINT "Articulo_tipoTallaId_fkey" FOREIGN KEY ("tipoTallaId") REFERENCES "TipoTalla"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Articulo" ADD CONSTRAINT "Articulo_tallaValorId_fkey" FOREIGN KEY ("tallaValorId") REFERENCES "TallaValor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Articulo" ADD CONSTRAINT "Articulo_temporadaId_fkey" FOREIGN KEY ("temporadaId") REFERENCES "Temporada"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimientoStock" ADD CONSTRAINT "MovimientoStock_articuloId_fkey" FOREIGN KEY ("articuloId") REFERENCES "Articulo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Compra" ADD CONSTRAINT "Compra_proveedorId_fkey" FOREIGN KEY ("proveedorId") REFERENCES "Proveedor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineaCompra" ADD CONSTRAINT "LineaCompra_compraId_fkey" FOREIGN KEY ("compraId") REFERENCES "Compra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineaCompra" ADD CONSTRAINT "LineaCompra_articuloId_fkey" FOREIGN KEY ("articuloId") REFERENCES "Articulo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venta" ADD CONSTRAINT "Venta_cajaId_fkey" FOREIGN KEY ("cajaId") REFERENCES "Caja"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venta" ADD CONSTRAINT "Venta_tiendaId_fkey" FOREIGN KEY ("tiendaId") REFERENCES "Tienda"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venta" ADD CONSTRAINT "Venta_dependienteId_fkey" FOREIGN KEY ("dependienteId") REFERENCES "Dependiente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venta" ADD CONSTRAINT "Venta_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sesion" ADD CONSTRAINT "Sesion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Caja" ADD CONSTRAINT "Caja_tiendaId_fkey" FOREIGN KEY ("tiendaId") REFERENCES "Tienda"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CajaDiaria" ADD CONSTRAINT "CajaDiaria_cajaId_fkey" FOREIGN KEY ("cajaId") REFERENCES "Caja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_articuloId_fkey" FOREIGN KEY ("articuloId") REFERENCES "Articulo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_ventaId_fkey" FOREIGN KEY ("ventaId") REFERENCES "Venta"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Auditoria" ADD CONSTRAINT "Auditoria_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Impresora" ADD CONSTRAINT "Impresora_tiendaId_fkey" FOREIGN KEY ("tiendaId") REFERENCES "Tienda"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeriesTallaValor" ADD CONSTRAINT "SeriesTallaValor_tipoTallaId_fkey" FOREIGN KEY ("tipoTallaId") REFERENCES "TipoTalla"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineaVenta" ADD CONSTRAINT "LineaVenta_ventaId_fkey" FOREIGN KEY ("ventaId") REFERENCES "Venta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineaVenta" ADD CONSTRAINT "LineaVenta_articuloId_fkey" FOREIGN KEY ("articuloId") REFERENCES "Articulo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElementoEtiqueta" ADD CONSTRAINT "ElementoEtiqueta_plantillaId_fkey" FOREIGN KEY ("plantillaId") REFERENCES "PlantillaEtiqueta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

