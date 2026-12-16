@echo off
cd /d "%~dp0"
echo ============================================
echo   Desplegando reglas e indices de Firestore
echo ============================================
echo.
echo Si te pide "firebase login", hazlo en la ventana
echo del navegador que se abra y luego vuelve a
echo ejecutar este archivo.
echo.
echo --------------------------------------------
echo PASO 1 de 3: REGLAS (firestore.rules)
echo --------------------------------------------
call npx firebase deploy --only firestore:rules
echo.
echo --------------------------------------------
echo PASO 2 de 3: indices que hay HOY en produccion
echo (para comparar con firestore.indexes.json)
echo --------------------------------------------
call npx firebase firestore:indexes
echo.
echo --------------------------------------------
echo PASO 3 de 3: INDICES (firestore.indexes.json)
echo --------------------------------------------
echo ATENCION: si en produccion hay indices que NO estan en el
echo archivo (arriba), Firebase te preguntara si quieres BORRARLOS.
echo.
echo     ===  RESPONDE  N  (no)  PARA CONSERVARLOS  ===
echo.
echo Un indice borrado por error hace fallar pantallas hasta que se
echo reconstruye (puede tardar minutos u horas). Solo responde Y si
echo estas seguro de que ese indice ya no se usa.
echo.
echo Presiona una tecla para continuar con los indices, o cierra
echo esta ventana para detenerte aqui.
pause
call npx firebase deploy --only firestore:indexes
echo.
echo ============================================
echo Los indices nuevos tardan unos minutos en construirse. Estado:
echo https://console.firebase.google.com/project/estudios-mvp/firestore/indexes
echo.
echo NOTA: storage.rules NO se desplego. Firebase Storage
echo no esta activado en este proyecto todavia. Para activarlo:
echo https://console.firebase.google.com/project/estudios-mvp/storage
echo (boton "Get Started"). Una vez activado, avisame para
echo desplegar storage.rules tambien.
echo ============================================
pause
