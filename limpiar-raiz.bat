@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

REM ============================================================
REM  ObraPro - Limpieza de la raiz del proyecto
REM  Fecha: 2026-09-10
REM
REM  IMPORTANTE: este script NO BORRA NADA.
REM  Todo se MUEVE a _to_delete\raiz-2026-09-10\
REM  Si algo hacia falta, esta ahi y se puede devolver.
REM
REM  Ejecutar haciendo doble clic desde C:\Estudios MVP
REM ============================================================

cd /d "%~dp0"

if not exist "package.json" (
  echo.
  echo  ERROR: no encuentro package.json.
  echo  Este script debe estar en la raiz del proyecto ^(C:\Estudios MVP^).
  echo.
  pause
  exit /b 1
)

set "DEST=_to_delete\raiz-2026-09-10"
if not exist "_to_delete" mkdir "_to_delete"
if not exist "%DEST%" mkdir "%DEST%"

echo.
echo ============================================================
echo   Limpiando la raiz de ObraPro
echo   Destino: %DEST%
echo ============================================================
echo.

REM ---------- 1. Scripts de arreglos puntuales ya aplicados ----------
echo [1/6] Scripts .cjs de arreglos viejos...
call :mover "apply_layout.cjs"
call :mover "clean_null_bytes.cjs"
call :mover "clean_null_bytes.js"
call :mover "clean_null_bytes.py"
call :mover "final_ts_fixes.cjs"
call :mover "fix_lints.cjs"
call :mover "fix_ts_errors.cjs"
call :mover "fix_workers_newlines.cjs"
call :mover "fix_workers.cjs"
call :mover "fix-classes.cjs"
call :mover "fix-colors.cjs"
call :mover "fix-static-colors-fase5.cjs"
call :mover "normalize-ui.cjs"
call :mover "parse_errors.cjs"
call :mover "patch-academia-2.cjs"
call :mover "patch-academia.cjs"
call :mover "remove-overflow.cjs"
call :mover "replace_colors_deep.cjs"
call :mover "replace_colors.js"
call :mover "transform-electrico.cjs"
call :mover "transform-electrico-2.cjs"
call :mover "transform-electrico-3.cjs"
call :mover "transform-electrico-4.cjs"
call :mover "transform-electrico-5.cjs"
call :mover "transform-electrico-6.cjs"
call :mover "commit-ia.sh"
call :mover "commit-security.sh"

REM ---------- 2. Logs y salidas de diagnostico ----------
echo [2/6] Logs y salidas de diagnostico...
call :moverPatron "*.log"
call :mover "audit_output.txt"
call :mover "tree_output.txt"
call :mover "verificar_resultado.txt"
call :mover "validar.tmp"

REM ---------- 3. Cache de TypeScript (se regenera solo) ----------
echo [3/6] Cache de TypeScript...
call :moverPatron "*.tsbuildinfo"
call :mover "tscheck_tmp.json"

REM ---------- 4. tsconfig de auditorias pasadas ----------
REM   OJO: tsconfig.json (el de verdad) NO calza con estos patrones.
echo [4/6] tsconfig de auditorias pasadas...
call :moverPatron "tsconfig.check-*.json"
call :moverPatron "tsconfig.*-check.json"
call :mover "tsconfig.seed.json"
call :mover "tsconfig.single.json"

REM ---------- 5. Basura de vitest ----------
echo [5/6] Timestamps de vitest...
call :moverPatron "vitest.config.ts.timestamp-*.mjs"

REM ---------- 6. Carpetas que se regeneran ----------
echo [6/6] Carpetas regenerables...
call :moverCarpeta "coverage"
call :moverCarpeta "test-results"
call :moverCarpeta "playwright-report"

REM ============================================================
REM  Reglas en .gitignore para que esto no vuelva a acumularse
REM ============================================================
echo.
echo Actualizando .gitignore...
findstr /C:"*.tsbuildinfo" .gitignore >nul 2>&1
if errorlevel 1 (
  >>.gitignore echo.
  >>.gitignore echo # --- Ruido de builds y auditorias ^(agregado 2026-09-10^) ---
  >>.gitignore echo *.tsbuildinfo
  >>.gitignore echo *.log
  >>.gitignore echo vitest.config.ts.timestamp-*.mjs
  >>.gitignore echo /coverage/
  >>.gitignore echo /test-results/
  >>.gitignore echo /playwright-report/
  >>.gitignore echo /_to_delete/
  >>.gitignore echo /scratch/
  echo   reglas agregadas al .gitignore
) else (
  echo   el .gitignore ya tenia las reglas, no se toco
)

echo.
echo ============================================================
echo   LISTO
echo ============================================================
echo.
echo   Todo lo movido esta en: %DEST%
echo   Nada se borro. Revisa esa carpeta y si esta todo bien,
echo   la borras tu manualmente.
echo.
echo   Siguiente paso:
echo     git status        ^(para ver que cambio^)
echo     git add -A
echo     git commit -m "chore: limpia la raiz del repo"
echo.
pause
exit /b 0

REM ============================================================
REM  Subrutinas
REM ============================================================
:mover
if exist %1 (
  move /Y %1 "%DEST%\" >nul 2>&1
  if not errorlevel 1 echo    movido: %~1
)
exit /b

:moverPatron
for %%F in (%~1) do (
  if exist "%%F" (
    move /Y "%%F" "%DEST%\" >nul 2>&1
    if not errorlevel 1 echo    movido: %%F
  )
)
exit /b

:moverCarpeta
if exist "%~1\" (
  move /Y "%~1" "%DEST%\" >nul 2>&1
  if not errorlevel 1 echo    movida carpeta: %~1
)
exit /b
