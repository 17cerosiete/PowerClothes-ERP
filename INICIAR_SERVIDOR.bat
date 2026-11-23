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
set "VBS=%TEMP%\powerclothes-launch-server.vbs"
> "%VBS%" echo Set WshShell = CreateObject("WScript.Shell")
>> "%VBS%" echo WshShell.Run "cmd /c cd /d ""%~dp0MODULOS (carpetadelprograma)"" && npm run start --workspace @powerclothes/server", 0, False
start "" wscript.exe "%VBS%"
exit /b

:error
echo.
echo No se pudo iniciar PowerClothes-Server.
pause
:end
endlocal
