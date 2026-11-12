@echo off
echo ========================================
echo   PowerClothes-POS - Iniciando Cliente
echo ========================================
echo.

cd /d "%~dp0MODULOS (carpetadelprograma)\apps\PowerClothes-POS"

echo Arrancando cliente Electron...
echo (Se abrira la ventana del programa)
echo.

npm run dev
