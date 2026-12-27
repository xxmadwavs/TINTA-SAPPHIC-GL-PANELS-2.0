@echo off
chcp 65001 >nul
cd /d "%~dp0"
title GL Panels - Guardar portadas
set "HERR=%LOCALAPPDATA%\gl-panels-portadas"
if not exist "%HERR%\node_modules\sharp" (
  echo Preparando el programa. Solo pasa la primera vez...
  if not exist "%HERR%" mkdir "%HERR%"
  call npm install --prefix "%HERR%" --no-audit --no-fund --loglevel=error sharp
)
echo Guardando portadas...
node guardar-portadas.js "%HERR%"
echo.
pause
