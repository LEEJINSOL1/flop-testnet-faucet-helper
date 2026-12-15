@echo off
cd /d "%~dp0"
if not exist "%~dp0node.exe" (
  echo This is the source ZIP. Download the Windows portable ZIP from GitHub Releases.
  pause
  exit /b 1
)
"%~dp0node.exe" "%~dp0src\cli.cjs"
pause
