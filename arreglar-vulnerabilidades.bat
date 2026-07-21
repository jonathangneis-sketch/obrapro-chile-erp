@echo off
cd /d "%~dp0"
echo ============================================
echo   Corrigiendo vulnerabilidades (npm audit fix)
echo ============================================
echo.
call npm audit fix
echo.
echo ============================================
echo Listo. Las vulnerabilidades que requieren un cambio
echo de version mayor (vitest, vite) NO se tocan solas
echo para no romper el proyecto - esas se revisan a mano.
echo ============================================
pause
