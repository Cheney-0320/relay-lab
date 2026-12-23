@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  python run.py
) else (
  py -3 run.py
)
if errorlevel 1 (
  echo Check your local Python 3.10 or later.
  pause
  exit /b 1
)
start "" "docs\index.html"
pause
