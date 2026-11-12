# PowerClothes-Server unificado

## Qué incluye

`PowerClothes-Server` es una sola aplicación con:

- El API de NestJS.
- La ventana de control de Electron.
- El instalador único para el servidor.

El API se ejecuta como proceso hijo de la ventana. No hace falta instalar Node.js en el equipo del servidor y ya no existe una aplicación separada `PowerClothes-Server-GUI`.

## Arrancar desde el código fuente

1. Haz doble clic en `INICIAR_SERVIDOR.bat`.
2. El script compila el API y la ventana, y abre `PowerClothes-Server`.
3. La ventana muestra el estado, los logs y las sesiones activas.

Cerrar la ventana detiene el API. Minimizar la ventana lo mantiene funcionando.

## Instalar en el servidor

El instalador se genera en:

```text
apps/PowerClothes-Server/release/PowerClothes-Server-Setup-1.0.0.exe
```

Instálalo y abre `PowerClothes-Server` desde el acceso directo. El instalador no necesita Node.js ni una instalación aparte del API.

El instalador es por equipo y pide permisos de administrador porque instala PostgreSQL y abre el Firewall. Si el equipo ya tiene un servicio de PostgreSQL, lo reutiliza y no instala otro.

Si no hay PostgreSQL:

1. Instala PostgreSQL 16 en `C:\Program Files\PowerClothes-PostgreSQL\16`.
2. Crea el servicio `powerclothes-postgresql` (o usa el siguiente puerto libre a partir de `5432`).
3. Genera la contraseña del superusuario `postgres` y la guarda en `%ProgramData%\PowerClothes-Server\postgres-admin.json`.
4. Abre el puerto TCP `3001` en el Firewall de Windows.

Si tenía instalada la antigua `PowerClothes-Server-GUI`, desinstálala una vez antes de instalar esta versión.

Para compilar el instalador desde cero en otro equipo, en la raíz de `MODULOS (carpetadelprograma)`:

```powershell
npm install
npx prisma generate
npm run build:server
```

`npm run build:server` necesita que exista `node_modules/.prisma`; si falta, ejecuta `npx prisma generate`. También descarga automáticamente el instalador oficial de PostgreSQL 16 en `apps/PowerClothes-Server/vendor/`. Esa carpeta no se sube al repositorio; si el equipo de compilación no tiene internet, copia allí el archivo `postgresql-16.14-1-windows-x64.exe`.

## Configuración inicial

La primera vez que se abre `PowerClothes-Server` aparece una ventana de configuración inicial. Allí se crea:

- El primer usuario administrador de la aplicación.
- La tienda y la caja iniciales.
- La base de datos `powerclothes` y el usuario de PostgreSQL `powerclothes`.
- Las tablas del programa (migraciones de Prisma).

Después se crea:

```text
%APPDATA%\PowerClothes-Server\.env
```

Contiene la conexión de la aplicación, no la del superusuario:

```env
DATABASE_URL="postgresql://powerclothes:CONTRASEÑA_GENERADA@localhost:5432/powerclothes?schema=public"
PORT=3001
NODE_ENV=production
```

La contraseña del usuario `powerclothes` se genera automáticamente. No hace falta recordarla: se puede ver con el botón **Base de datos** de la ventana del servidor. La contraseña del superusuario `postgres` también se muestra allí si la instaló este instalador.

Si el equipo ya tenía PostgreSQL, la ventana pedirá la contraseña del usuario `postgres`. PowerClothes-Server no cambia la contraseña del superusuario ni quita ese servicio al desinstalarse.

Si cambias la base de datos o el puerto:

1. Cierra `PowerClothes-Server`.
2. Edita `%APPDATA%\PowerClothes-Server\.env`.
3. Abre de nuevo `PowerClothes-Server`.

El API escucha en el puerto configurado. Para que los clientes de la red puedan conectarse, permite el puerto `3001` en el Firewall de Windows.

Si arrancas con `INICIAR_SERVIDOR.bat` desde el código fuente, se usa el `.env` de la raíz de `MODULOS (carpetadelprograma)` y no se muestra la ventana de configuración inicial. El instalador usa `%APPDATA%\PowerClothes-Server\.env`.

## Conectar los clientes

En la pantalla de login de `PowerClothes-POS` configura la dirección del servidor:

```text
http://IP-DEL-SERVIDOR:3001
```

Usa la IP de la red local, el nombre del equipo o la dirección de la VPN. No uses `localhost` salvo que el POS esté en el mismo equipo que el servidor. No hay descubrimiento automático.

## Datos y copias

- `%APPDATA%\PowerClothes-Server` guarda la configuración, las copias y las exportaciones que genera el servidor.
- `%ProgramData%\PowerClothes-Server\postgres-admin.json` guarda la contraseña del superusuario de PostgreSQL cuando lo instaló este instalador. Es un archivo sensible.
- Los logs se muestran en la ventana de control.
- La base de datos principal sigue en PostgreSQL.
- Para una copia de seguridad usa `pg_dump`; para restaurar, `pg_restore`.
- Desinstalar `PowerClothes-Server` no borra la base de datos ni las copias.

## Desinstalar

El desinstalador pregunta si quieres quitar también el servicio de PostgreSQL. Por defecto responde **No**.

- Si respondes **No**, se conserva el servicio y la base de datos.
- Si respondes **Sí**, se detiene y se quita el servicio de Windows, pero **no** se borran los datos ni la carpeta de PostgreSQL.
- Si PostgreSQL ya estaba instalado antes de PowerClothes-Server, el desinstalador no lo quita.
- La regla del Firewall de PowerClothes-Server sí se elimina siempre.

## Monitor local

La ventana consulta el endpoint local `/auth/monitor/sesiones`. Ese endpoint solo responde desde el propio servidor y no se expone a la red.

## Actualizaciones

- `PowerClothes-POS` se actualiza automáticamente desde GitHub Releases.
- `PowerClothes-Server` se actualiza manualmente, con copia de seguridad de la base de datos y migraciones si las hay.

## Estructura

- `apps/PowerClothes-Server/src`: API.
- `apps/PowerClothes-Server/gui`: ventana de control.
- `apps/PowerClothes-Server/electron`: proceso principal de Electron.
- `apps/PowerClothes-Server/server-runtime`: dependencias de ejecución del API.
- `apps/PowerClothes-Server/scripts`: preparación del runtime, preparación de PostgreSQL y scripts del instalador.
- `apps/PowerClothes-Server/vendor`: instalador oficial de PostgreSQL 16 (no se sube al repositorio).
- `apps/PowerClothes-Server/release`: instaladores.

## Notas

- El instalador no está firmado; Windows SmartScreen puede mostrar un aviso.
- Después de probar, se elimina `win-unpacked` para ahorrar espacio. Se vuelve a generar con `npm run build:server`.
- `npm run build:server` prepara un runtime temporal, genera el instalador y elimina ese runtime al terminar.
