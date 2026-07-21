@echo off
cd /d "%~dp0"
echo ============================================
echo   Iniciando ObraPro Chile (localhost:3000)
echo ============================================
echo.
call npm install
if errorlevel 1 (
    echo.
    echo ERROR en npm install. Revisa el mensaje de arriba.
    pause
    exit /b 1
)
echo.
echo Instalacion OK. Levantando servidor...
echo Cuando veas "Ready" abre http://localhost:3000 en tu navegador.
echo.
call npm run dev
pause
