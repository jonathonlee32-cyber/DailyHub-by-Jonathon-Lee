@echo off
chcp 65001 >nul
title DailyHub v0.0.1 — 个人科研与事务工作台

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [错误] 未检测到 Node.js，请先前往 https://nodejs.org/ 安装 Node.js (v18+)。
  pause
  exit /b 1
)

echo ========================================================
echo   DailyHub v0.0.1 正在启动（本地优先模式）...
echo   访问地址: http://127.0.0.1:3456
echo   提示: 保持此窗口运行，关闭窗口将停止本地服务。
echo ========================================================
echo.

start "" http://127.0.0.1:3456
node "%~dp0server.mjs"
pause
