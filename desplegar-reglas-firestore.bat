@echo off
cd /d "%~dp0"
echo ============================================
echo   Desplegando firestore.rules
echo ============================================
echo.
echo Si te pide "firebase login", hazlo en la ventana
echo del navegador que se abra y luego vuelve a
echo ejecutar este archivo.
echo.
call npx firebase deploy --only firestore:rules
echo.
echo ============================================
echo NOTA: storage.rules NO se desplego. Firebase Storage
echo no esta activado en este proyecto todavia. Para activarlo:
echo https://console.firebase.google.com/project/estudios-mvp/storage
echo (boton "Get Started"). Una vez activado, avisame para
echo desplegar storage.rules tambien.
echo ============================================
pause
