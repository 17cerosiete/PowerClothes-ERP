# Estado de desarrollo - PowerClothes ERP

Última actualización: 5 de agosto de 2026.

## Situación general

El proyecto está en la fase de cimientos funcionales del servidor. Aproximadamente está completado entre un 25 % y un 30 % del ERP final: la capa de negocio esencial existe y compila, pero aún falta el cliente visual/POS, autenticación real, permisos, multi-tienda y automatizaciones operativas.

La carpeta de aplicación es `MODULOS (carpetadelprograma)`. No había repositorio Git inicializado al empezar; conviene inicializarlo y crear un primer commit antes de cambios grandes.

## Arquitectura actual

- Node.js + TypeScript.
- NestJS para API REST en `apps/PowerClothes-Server`.
- Prisma + PostgreSQL para persistencia.
- Lógica de negocio en `packages/domain`.
- PostgreSQL puede ejecutarse con Docker, instalado de forma local o en un servidor remoto. Docker no es obligatorio.

## Funcionalidad completada

### Catálogos y artículos

- Grupos, secciones, colores, temporadas, tipos de talla y valores de talla.
- Artículos con referencia, código de barras, modelo, precios, IVA, stock, foto, marca, color de fabricante y proveedor.
- Tallajes: americano pequeño/grande, calzado hasta 48, letras romanas y números.
- El catálogo es el esqueleto del artículo: no se crean catálogos accidentalmente desde importaciones.

### Stock

- Entradas, salidas, ajustes y transferencias.
- No permite salidas por encima del stock disponible.
- Tampoco permite ajustes negativos que dejen el stock por debajo de cero.
- Cada compra, venta, abono o importación genera el movimiento de stock correspondiente.
- Operaciones de stock atómicas para evitar datos parciales.

### Compras y proveedores

- Proveedores con contacto, dirección y observaciones.
- Compras por líneas; borrador, validación, anulación y abono.
- Las compras suman stock al validar. Los abonos devuelven mercancía/sacan stock con control de disponibilidad.
- Albarán y factura PDF exportables:
  - `GET /compras/:id/albaran.pdf`
  - `GET /compras/:id/factura.pdf`

### Ventas

- Venta por líneas, validación, anulación, abono y duplicación.
- **Decisión de negocio fijada:** una venta solo genera ticket Epson o ticket regalo. No hay albaranes ni facturas de venta.
- Ticket regalo sin precios ni total visible.
- Numeración de tickets por serie: `TIC-GENERAL-00000001`.

### Clientes, usuarios y configuración

- Clientes: nombre, DNI, dirección, teléfono, email, descuento y observaciones.
- Usuarios internos: nombre, usuario, rol y estado activo.
- Login con contraseña cifrada (scrypt) y sesiones revocables. El servidor conoce usuario, PC, creación y última actividad de cada sesión. La expiración es deslizante: cada actividad/heartbeat renueva 5 horas; tras 5 horas sin actividad, la sesión expira. El cliente debe enviar `POST /auth/heartbeat` cada 30 segundos. Sesión y roles ya protegen administración, configuración, consola, artículos, stock, compras, ventas, importación/exportación y auditoría.
- Cajas.
- Configuración de empresa, tiendas, tipos de IVA e impresoras.
- IVA inicial preparado: 0 %, 10 % y 21 %.

### Auditoría y consola

- Modelo de auditoría: usuario, hora, PC, operación, antes y después.
- Las operaciones de venta se auditan si el cliente envía `x-usuario-id` y `x-pc`.
- Consola segura de órdenes ERP permitidas, nunca PowerShell libre:
  - resumen de inventario;
  - revisión de stock;
  - revisión de integridad;
  - simulación de recálculo de stock;
  - estado de sincronización.

### Importación y exportación

- Importación CSV de artículos con previsualización y altas automáticas si los catálogos son válidos.
- Importación CSV de compras y abonos agrupada por referencia documental.
- Exportación de artículos y compras/abonos a CSV y JSON para intercambio entre tiendas.
- Plantillas Excel creadas en `outputs/excel-import-templates`.
- Falta conectar la lectura directa de `.xlsx` al importador; no es prioridad inmediata.
- Especificaciones y ejemplos en `FORMATO_CSV.md`.

## Verificación técnica

- Prisma schema válido.
- Backend compila correctamente.
- Tests actuales: 14 correctos.
- Se añadió `pdfkit` y `@types/pdfkit` para PDFs de compras.
- `npm install` informó de 5 vulnerabilidades de dependencias. No ejecutar `npm audit fix --force` sin revisar, porque podría romper Prisma/Nest.

## Base de datos

Hay migraciones Prisma preparadas para todos los cambios. No se han aplicado durante este desarrollo porque no hay PostgreSQL accesible en este equipo. Cuando haya base de datos:

1. Configurar `DATABASE_URL` en `.env`.
2. Aplicar migraciones Prisma.
3. Copiar `.env.example` a `.env` y definir `ADMIN_USERNAME` y `ADMIN_INITIAL_PASSWORD` antes del seed para crear el primer administrador de forma segura.
4. Ejecutar el seed para cargar catálogos, IVA inicial y stock de demostración trazable.

## Próximo orden recomendado

1. Aplicar y probar la base de datos real con una instancia PostgreSQL.
2. Aplicar permisos por rol a todos los endpoints y crear el primer administrador al preparar la base de datos.
3. Construir la interfaz cliente/POS orientada a teclado, con pantalla de ticket Epson.
4. Completar documentos de compra: numeración oficial, impresión y facturación si se necesita legalmente.
5. Conectar importación directa Excel `.xlsx`.
6. Automatizaciones: backups, exportación programada, mantenimiento y sincronización.
7. Multi-tienda: almacenes por tienda, transferencias reales y consolidación.

## Regla para quien continúe

No empezar pantallas grandes ni IA visual antes de probar las migraciones y consolidar autenticación/permisos. Mantener la separación dominio, API y Prisma. Respetar que el negocio es retail de moda y que los catálogos/tallajes son datos centrales.

El seed que realmente se ejecuta es `prisma/seed.js`, definido en `prisma.config.ts`; mantenerlo alineado con el esquema al introducir nuevos catálogos o datos iniciales.
