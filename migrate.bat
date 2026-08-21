@echo off
setlocal
REM STELLAR NYX Portable - Data Migration Launcher
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0migrate.ps1" %*
if errorlevel 1 pause
