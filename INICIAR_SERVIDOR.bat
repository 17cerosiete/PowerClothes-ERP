@echo off
setlocal
echo ========================================
echo   PowerClothes-Server - Iniciando Servidor
echo ========================================
echo.

cd /d "%~dp0MODULOS (carpetadelprograma)"

echo Compilando API del servidor...
call npm run build:server-api
if errorlevel 1 goto error
echo.

echo Compilando ventana de control...
call npm run build:gui --workspace @powerclothes/server
if errorlevel 1 goto error
echo.

echo Abriendo PowerClothes-Server...
call npm run start --workspace @powerclothes/server
goto end

:error
echo.
echo No se pudo iniciar PowerClothes-Server.
pause
:end
endlocal
