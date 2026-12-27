@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required on the hosting computer. See README.md.
  pause
  exit /b 1
)
node server.cjs
pause
