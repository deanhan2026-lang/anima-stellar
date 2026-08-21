@echo off
REM STELLAR NYX 3.0 — Silent Launcher
REM Uses VBS to launch Electron without any visible CMD window
cd /d "%~dp0"
start "" /MIN wscript.exe "%~dp0launch.vbs"
exit /b
