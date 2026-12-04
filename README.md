# PowerClothes ERP

ERP ligero para tiendas de ropa: **punto de venta, almacén, compras, ventas, clientes y auditoría**, con un servidor local y clientes conectados por red.

| Punto de venta | Ficha de artículo |
| --- | --- |
| ![Punto de venta](CAPA_PRESENTACION_EJEMPLOS_PS/asiseveelPUNTODEVENTA.jpg) | ![Ficha de artículo](CAPA_PRESENTACION_EJEMPLOS_PS/asiseveunARTICULO.jpg) |

El programa se divide en dos aplicaciones:

- **PowerClothes-Server**: API y ventana de control del servidor. Incluye PostgreSQL en el instalador.
- **PowerClothes-POS**: cliente de punto de venta. Se conecta al servidor por la red.

## Qué incluye

- **Catálogo**: grupos, secciones, colores, temporadas, tallajes y artículos con referencia, código de barras, precios, IVA, foto, marca y proveedor.
- **Stock**: entradas, salidas, ajustes y transferencias con control de disponibilidad y operaciones atómicas.
- **Compras**: proveedores, líneas, borradores, validación, anulación y abonos; albarán y factura en PDF.
- **Ventas**: ticket Epson o ticket regalo, numeración por serie, anulación, abono y duplicado.
- **Clientes y usuarios**: DNI, contacto, descuentos, roles y sesiones revocables con expiración deslizante.
- **Importación/exportación**: CSV de artículos, compras y abonos, con previsualización y plantillas.
- **Auditoría**: usuario, hora, PC y valores antes/después de cada operación.

## Stack

- **Servidor**: Node.js, NestJS, Prisma y PostgreSQL 16.
- **Escritorio**: Electron + React + TypeScript (POS y consola del servidor).
- **Documentos**: PDFKit para albaranes y facturas.
- **Pruebas**: `node:test` sobre la lógica de dominio y flujos de compra/etiquetas.

## Estructura

```
MODULOS (carpetadelprograma)/
├── apps/PowerClothes-Server   API NestJS + consola Electron
├── apps/PowerClothes-POS      cliente de punto de venta
├── packages/domain            lógica de negocio y pruebas
├── prisma/                    esquema, migraciones y seeds
├── docs/                      servidor, actualizaciones y especificaciones
└── outputs/                   plantillas de importación
```

## Instalación del servidor

1. Ejecuta `PowerClothes-Server-Setup-1.0.0.exe` con permisos de administrador.
2. Abre `PowerClothes-Server` desde el acceso directo.
3. En la ventana de configuración inicial crea el primer administrador, la tienda y la caja.
4. Anota la dirección IP del servidor. Los clientes la necesitan para conectarse.

El instalador instala PostgreSQL 16 si no existe, abre el puerto TCP `3001` y guarda la contraseña del superusuario en `%ProgramData%\PowerClothes-Server\postgres-admin.json`.

La configuración del servidor queda en `%APPDATA%\PowerClothes-Server\.env`. La contraseña de la base de datos se puede consultar con el botón **Base de datos** de la ventana del servidor.

## Instalación del cliente POS

1. Ejecuta `PowerClothes-POS-Setup-0.1.0.exe`.
2. En la pantalla de inicio de sesión escribe la dirección del servidor, por ejemplo `http://192.168.0.13:3001`.
3. Inicia sesión con un usuario creado en el servidor.

El cliente no instala PostgreSQL ni arranca el servidor. La dirección del servidor se guarda en `%APPDATA%\PowerClothes-POS\server-config.json`.

## Desarrollo

La aplicación está en `MODULOS (carpetadelprograma)`.

```powershell
cd "MODULOS (carpetadelprograma)"
npm install
npx prisma generate
npm run build:server
```

Para el POS:

```powershell
npm run build --workspace @powerclothes/pos
```

Copia `.env.example` a `.env` y define `DATABASE_URL`, `ADMIN_USERNAME` y `ADMIN_INITIAL_PASSWORD` antes del seed. El token de actualización del POS (`POWERCLOTHES_UPDATE_TOKEN`) nunca se sube al repositorio.

## Estado

Proyecto en desarrollo activo. El núcleo del servidor y el POS están implementados y compilan; el detalle de lo terminado y lo pendiente está en [`ESTADO_DESARROLLO.md`](MODULOS%20(carpetadelprograma)/ESTADO_DESARROLLO.md).

## Documentación

- `MODULOS (carpetadelprograma)/docs/SERVIDOR_UNIFICADO.md`: instalación, configuración y desinstalación del servidor.
- `MODULOS (carpetadelprograma)/docs/ACTUALIZACIONES.md`: actualizaciones del POS y del servidor.
- `MODULOS (carpetadelprograma)/docs/SPEC_ESTRUCTURA.md`: estructura de la aplicación.

## Licencia

Este proyecto es **código propietario**. Puedes verlo para evaluar mi trabajo, pero no puedes copiarlo, modificarlo, distribuirlo ni usarlo sin permiso escrito. Consulta [LICENSE](LICENSE).
