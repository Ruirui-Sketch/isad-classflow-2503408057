@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
for /d %%D in (05-*) do if exist "%%D\local-only\教师登录码.txt" (
  start "" notepad.exe "%%D\local-only\教师登录码.txt"
  exit /b 0
)
echo 尚未找到教师登录码。请先双击启动课堂，保持服务窗口开启，再运行本文件。
pause
exit /b 1
