@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "ELECTRON=node_modules\electron\dist\electron.exe"
if not exist "%ELECTRON%" (
  echo [错误] 还没有安装 Electron，请先在本目录执行：npm install
  pause
  exit /b 1
)
rem Electron 自身是 GUI 程序，不会留下多余的命令行窗口
start "" "%ELECTRON%" .
