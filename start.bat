@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required. Install Node.js 22+ and try again.
  pause
  exit /b 1
)
node scripts/dev.mjs %*
if errorlevel 1 (
  echo.
  echo SideraDeck exited with an error.
  pause
  exit /b 1
)
