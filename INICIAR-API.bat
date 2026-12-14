@echo off
cd /d "%~dp0api"
where node >nul 2>nul || (echo Instala Node.js 24 desde nodejs.org && pause && exit /b 1)
if not exist node_modules\\express call npm ci
if errorlevel 1 (pause && exit /b 1)
call npm run build
if errorlevel 1 (pause && exit /b 1)
echo Deja esta ventana abierta. Abre http://localhost:3000 cuando aparezca Delicia lista.
call npm start
pause
