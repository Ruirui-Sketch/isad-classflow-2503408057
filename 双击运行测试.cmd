@echo off
setlocal
chcp 65001 >nul
set PYTHONUTF8=1
set PYTHONDONTWRITEBYTECODE=1
cd /d "%~dp0"
cd "05-实施成果"
if not exist verify36.py (
 echo Please extract the full ZIP first.
 pause
 exit /b 1
)
where py >nul 2>&1
if not errorlevel 1 (
 py -3 verify36.py
) else (
 python verify36.py
)
pause
