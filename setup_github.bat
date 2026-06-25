@echo off
:: ─────────────────────────────────────────────────────────────────────────────
:: ObraPro Chile — Subir repositorio a GitHub
:: ─────────────────────────────────────────────────────────────────────────────
:: Antes de ejecutar este script:
::   1. Ir a https://github.com/new
::   2. Crear un repositorio PRIVADO llamado "obrapro-chile" (sin inicializar)
::   3. Copiar la URL SSH (ej: git@github.com:TU_USUARIO/obrapro-chile.git)
::      o la URL HTTPS (ej: https://github.com/TU_USUARIO/obrapro-chile.git)
::   4. Pegar esa URL cuando este script la solicite
:: ─────────────────────────────────────────────────────────────────────────────

cd /d "%~dp0"

echo.
echo  ObraPro Chile ^— Configurar repositorio remoto en GitHub
echo  ──────────────────────────────────────────────────────────
echo.

:: Verificar que estamos en la carpeta correcta
if not exist "package.json" (
  echo  ERROR: No se encontró package.json. Asegúrate de ejecutar este script
  echo         desde la carpeta raíz del proyecto ^(Estudios MVP^).
  pause
  exit /b 1
)

:: Solicitar la URL del repositorio
set /p REPO_URL="  Pega la URL del repositorio GitHub (SSH o HTTPS): "

if "%REPO_URL%"=="" (
  echo  ERROR: No ingresaste ninguna URL.
  pause
  exit /b 1
)

echo.
echo  Configurando remoto "origin" en: %REPO_URL%

:: Agregar o actualizar el remote
git remote remove origin 2>nul
git remote add origin %REPO_URL%

if errorlevel 1 (
  echo  ERROR: No se pudo configurar el remote. Verifica que git esté instalado.
  pause
  exit /b 1
)

echo  Remote configurado correctamente.
echo.
echo  Subiendo rama principal a GitHub...

git push -u origin main

if errorlevel 1 (
  echo.
  echo  ERROR al hacer push. Posibles causas:
  echo    - Si usas HTTPS: se abrirá una ventana de autenticación de GitHub
  echo    - Si usas SSH: asegúrate de tener tu clave SSH configurada en GitHub
  echo      ^(Configuraciones → SSH and GPG keys^)
  echo.
  echo  Intenta ejecutar manualmente: git push -u origin main
  pause
  exit /b 1
)

echo.
echo  ✓ Repositorio subido exitosamente a GitHub.
echo.
echo  Próximos pasos:
echo    1. Ir al repo en GitHub → Settings → Secrets and variables → Actions
echo    2. Agregar los siguientes secrets:
echo.
echo       NEXT_PUBLIC_FIREBASE_API_KEY
echo       NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
echo       NEXT_PUBLIC_FIREBASE_PROJECT_ID
echo       NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
echo       NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
echo       NEXT_PUBLIC_FIREBASE_APP_ID
echo       FIREBASE_PRIVATE_KEY        (del JSON de Firebase Admin SDK)
echo       FIREBASE_CLIENT_EMAIL       (del JSON de Firebase Admin SDK)
echo       RESEND_API_KEY              (de resend.com)
echo       NEXT_PUBLIC_APP_URL         (ej: https://obrapro.cl)
echo.
echo    3. El CI corre automáticamente en cada push a main.
echo.
pause
