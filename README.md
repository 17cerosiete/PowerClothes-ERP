# PowerClothes ERP

Sistema de punto de venta y almacén para PowerClothes. El programa se divide en dos aplicaciones:

- **PowerClothes-Server**: API y ventana de control del servidor. Incluye PostgreSQL en el instalador.
- **PowerClothes-POS**: cliente de punto de venta. Se conecta al servidor por la red.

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

## Documentación

- `MODULOS (carpetadelprograma)/docs/SERVIDOR_UNIFICADO.md`: instalación, configuración y desinstalación del servidor.
- `MODULOS (carpetadelprograma)/docs/ACTUALIZACIONES.md`: actualizaciones del POS y del servidor.
- `MODULOS (carpetadelprograma)/docs/SPEC_ESTRUCTURA.md`: estructura de la aplicación.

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
