@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
 start "" http://127.0.0.1:8765/device-test.html
 py -3 -m http.server 8765 --bind 127.0.0.1 --directory site
 exit /b
)
where python >nul 2>nul
if not errorlevel 1 (
 start "" http://127.0.0.1:8765/device-test.html
 python -m http.server 8765 --bind 127.0.0.1 --directory site
 exit /b
)
echo Python 3 is required. Install from python.org or use an existing local static server.
pause
