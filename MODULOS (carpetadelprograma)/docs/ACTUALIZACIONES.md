# Actualizaciones automáticas del POS

## Qué es una Release

Una **Release** es una versión publicada en GitHub. No es lo mismo que un commit ni que un `git push`.

Una Release tiene:

- Una etiqueta o tag, por ejemplo `v0.1.1`.
- Archivos adjuntos: el instalador `PowerClothes-POS-Setup-0.1.1.exe`, su `.blockmap` y el archivo `latest.yml`.
- Un estado: borrador (`draft`) o publicada. La app solo tiene en cuenta las releases **publicadas**.

Cuando la app arranca, `electron-updater` consulta la última Release del repositorio privado. Si la versión es mayor que la instalada, muestra el aviso para descargar y actualizar.

## Requisitos

- Git instalado en el equipo.
- Repositorio privado en GitHub: `carlosgonzalezgarcia/PowerClothes-ERP`.
- Un token de **solo lectura** para la app.
- Un token de **escritura** para publicar. Este no se incrusta en la app.

## Token de solo lectura para la app

1. Entra en GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens.
2. Repository access: Only select repositories → `PowerClothes-ERP`.
3. Repository permissions → Contents: **Read-only**.
4. Genera el token y cópialo.
5. Pégalo en `MODULOS (carpetadelprograma)/.env`:

```env
POWERCLOTHES_UPDATE_TOKEN=github_pat_...
```

El archivo `.env` está en `.gitignore`, así que no se sube al repositorio.

6. Reconstruye el instalador para que el token quede dentro de la app:

```powershell
cd apps/PowerClothes-POS
npm run build
```

El instalador se genera en `apps/PowerClothes-POS/dist`.

## Publicar una nueva versión

1. Abre PowerShell en `apps/PowerClothes-POS`.
2. Define el token de escritura solo en esa terminal:

```powershell
$env:GH_TOKEN = "github_pat_..."
```

3. Sube la versión y publica:

```powershell
npm run release:patch
```

También puedes usar `npm run release:minor` para una versión menor.

Ese comando:

- Sube el número de versión en `package.json`.
- Compila la app.
- Ejecuta `electron-builder --publish always`.
- Crea la Release en GitHub y sube el instalador, el `.blockmap` y `latest.yml`.

4. Comprueba en GitHub → Releases que la release está **publicada**, no en borrador. La app ignora los borradores.

5. En el cliente, la app comprueba si hay actualizaciones unos 5 segundos después de arrancar. Si hay una versión nueva, muestra el aviso.

## Cosas importantes

- La primera versión hay que instalarla manualmente en cada cliente con `PowerClothes-POS-Setup-0.1.0.exe`. A partir de ahí, las siguientes se actualizan solas.
- La versión de `apps/PowerClothes-POS/package.json` debe ser mayor que la que tiene instalada el cliente.
- El archivo `latest.yml` debe estar subido a la Release. `electron-builder --publish always` lo hace automáticamente.
- El servidor no se actualiza solo. Actualízalo manualmente, con copia de seguridad de la base de datos y ejecutando las migraciones necesarias.
- Si la app no muestra actualizaciones, revisa el log:
  `%APPDATA%\PowerClothes-POS\logs\main.log`
- El token de solo lectura queda dentro de la app. Si alguien extrae el token, podría leer el repositorio privado. Usa un token fine-grained limitado solo a ese repositorio y rótalo si alguna vez se filtra.
- Si cambias o rotas el token, tendrás que reconstruir el instalador y reinstalarlo manualmente en los clientes, porque la versión antigua lleva el token viejo y ya no podrá consultar las actualizaciones.

## Comandos útiles

```powershell
cd apps/PowerClothes-POS

npm run build          # Genera el instalador local, sin publicar
npm run release        # Publica la versión actual
npm run release:patch  # Sube un parche y publica
npm run release:minor  # Sube una versión menor y publica
```

## Actualización del servidor

El servidor unificado (`apps/PowerClothes-Server`) incluye el API y la ventana de control. No se actualiza solo; se hace de forma controlada porque la base de datos y las migraciones pueden cambiar.

1. Cierra la ventana `PowerClothes-Server` (eso detiene el API).
2. Haz una copia de seguridad de PostgreSQL con `pg_dump`.
3. Copia la nueva versión del proyecto o actualiza el repositorio.
4. En la raíz de `MODULOS (carpetadelprograma)` ejecuta:

```powershell
npm install
npx prisma generate
npm run build:server
```

Si `node_modules/.prisma` ya existe, puedes omitir `npx prisma generate`.

El build descarga el instalador oficial de PostgreSQL 16 en `apps/PowerClothes-Server/vendor/`. Esa carpeta no se sube al repositorio. Si el equipo de compilación no tiene internet, copia allí `postgresql-16.14-1-windows-x64.exe` antes de compilar.

5. El instalador queda en `apps/PowerClothes-Server/release/PowerClothes-Server-Setup-X.Y.Z.exe`.
6. Ejecuta el instalador o reemplaza la aplicación instalada. El instalador reutiliza PostgreSQL si ya existe; si no, instala PostgreSQL 16 y abre el puerto `3001`.
7. Si la versión incluye migraciones nuevas, ejecútalas con Prisma antes de abrir la ventana o desde el equipo de desarrollo.
8. Abre `PowerClothes-Server`, comprueba `/health` y que el API conecta con la base de datos.
9. Actualiza los clientes solo cuando el servidor sea compatible.

La configuración del servidor está en `%APPDATA%\PowerClothes-Server\.env`. El instalador no la borra. Las copias y exportaciones del servidor también se guardan en `%APPDATA%\PowerClothes-Server`. La contraseña del superusuario de PostgreSQL, si la instaló este instalador, está en `%ProgramData%\PowerClothes-Server\postgres-admin.json`.

El servidor usa `resources/server` para el API y sus dependencias; no necesita Node.js instalado en el equipo. El instalador incluye PostgreSQL y pesa más que el del POS; el del POS no incluye PostgreSQL.
