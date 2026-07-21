@echo off
setlocal
cd /d "C:\Estudios MVP"
set "OUT=C:\Estudios MVP\_verificacion_resultado.txt"

echo INICIO: %date% %time% > "%OUT%"
echo. >> "%OUT%"
echo === NPM RUN BUILD === >> "%OUT%"
call npm run build >> "%OUT%" 2>&1
echo BUILD_EXIT_CODE=%ERRORLEVEL% >> "%OUT%"
echo. >> "%OUT%"
echo === NPM RUN TEST === >> "%OUT%"
call npm run test >> "%OUT%" 2>&1
echo TEST_EXIT_CODE=%ERRORLEVEL% >> "%OUT%"
echo. >> "%OUT%"
echo FIN: %date% %time% >> "%OUT%"
echo ===DONE=== >> "%OUT%"
