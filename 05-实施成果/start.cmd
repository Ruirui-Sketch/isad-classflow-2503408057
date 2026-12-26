@echo off
setlocal
cd /d "%~dp0"
set PYTHONUTF8=1
chcp 65001 >nul
title ClassFlow 3.3 - port 8770
echo ClassFlow 3.3 - http://127.0.0.1:8770/v33
where py >nul 2>&1
if not errorlevel 1 (
    py -3 server.py
) else (
    python server.py
)
if errorlevel 1 (
    echo Please install Python 3.12 or newer, or check whether port 8770 is already in use.
    pause
)
