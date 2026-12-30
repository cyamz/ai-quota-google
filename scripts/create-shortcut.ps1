# 在桌面创建 AI Quota Google 快捷方式。
# 用法：powershell -ExecutionPolicy Bypass -File scripts\create-shortcut.ps1 [-Hotkey "CTRL+ALT+Q"] [-NoHotkey]
# 快捷方式的目标是 Electron + 本目录；小组件已在运行时再点它 = 把窗口显示出来（不会开第二份）。
param(
  [string]$Hotkey = "CTRL+ALT+Q",
  [switch]$NoHotkey
)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$electron = Join-Path $root "node_modules\electron\dist\electron.exe"
$ico = Join-Path $root "desktop\app.ico"
if (-not (Test-Path $electron)) { throw "还没有安装 Electron：先在 $root 执行 npm install" }
if (-not (Test-Path $ico)) {
  Push-Location $root
  try { node scripts\make-icon.mjs } finally { Pop-Location }
}

$desktop = [Environment]::GetFolderPath("Desktop")
$lnkPath = Join-Path $desktop "AI Quota Google.lnk"
$ws = New-Object -ComObject WScript.Shell
$lnk = $ws.CreateShortcut($lnkPath)
$lnk.TargetPath = $electron
$lnk.Arguments = "`"$root`""
$lnk.WorkingDirectory = $root
$lnk.IconLocation = "$ico,0"
$lnk.Description = "AI Quota Google · 谷歌额度桌面小组件（Gemini App / Antigravity / Colab / Flow / 存储）"
$lnk.WindowStyle = 1
if ($NoHotkey) { $lnk.Hotkey = "" } else { $lnk.Hotkey = $Hotkey }
$lnk.Save()
Write-Output "已创建快捷方式：$lnkPath"
if ($NoHotkey) { Write-Output "未设置快捷键" } else { Write-Output "快捷键：$Hotkey" }
