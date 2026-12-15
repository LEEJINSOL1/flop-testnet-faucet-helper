@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20 or newer is required: https://nodejs.org/
  pause
  exit /b 1
)
if not exist node_modules call npm ci
if errorlevel 1 (
  pause
  exit /b 1
)
node src\cli.cjs
pause
