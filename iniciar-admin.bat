@echo off
cd /d "%~dp0"
title GL Panels - Admin
echo Iniciando el servidor local...
echo El admin se abre solo en unos segundos. Deja esta ventana abierta mientras trabajas.
echo.
start "" /min cmd /c "timeout /t 5 /nobreak >nul & start "" http://localhost:3000/admin.html"
npx --yes serve . -l 3000
pause
