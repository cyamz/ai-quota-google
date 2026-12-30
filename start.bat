@echo off
chcp 65001 >nul
title AI Quota Google
cd /d "%~dp0"
where node >nul 2>nul || (
  echo [错误] 没有找到 Node.js，请先安装 Node 20+：https://nodejs.org
  pause
  exit /b 1
)
echo 正在启动 AI Quota Google，浏览器会自动打开面板。关闭此窗口即停止服务。
node server.mjs
pause
