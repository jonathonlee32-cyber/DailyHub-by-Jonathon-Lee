@echo off
setlocal
title DailyHub v0.0.1
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ERROR] Node.js was not found in PATH.
  echo Please install Node.js v18 or later from: https://nodejs.org/
  echo.
  pause
  exit /b 1
)

echo ========================================================
echo   DailyHub v0.0.1 - Local-First Personal Workspace
echo   URL: http://127.0.0.1:3456
echo   Keep this window open while using DailyHub.
echo   Press Ctrl+C or close this window to stop the server.
echo ========================================================
echo.

set AUTO_OPEN=1
node "%~dp0server.mjs"
echo.
echo Server exited. Press any key to close...
pause
