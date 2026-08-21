@echo off
REM STELLAR NYX 3.0 — Dev Mode with DevTools (no CMD window)
cd /d "%~dp0"
start "" /MIN wscript.exe "%~dp0launch-dev.vbs"
exit /b
