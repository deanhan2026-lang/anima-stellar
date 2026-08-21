@echo off
REM STELLAR NYX 3.0 — Build Script
set ELECTRON_RUN_AS_NODE=
cd /d "%~dp0"
echo Building STELLAR NYX 3.0...
npx electron-packager . "STELLAR NYX 3.0" --platform=win32 --arch=x64 --out=dist --overwrite --electron-version=28.3.3 --icon=src/assets/icon.ico --prune=true
echo Done! Output in dist\STELLAR NYX 3.0-win32-x64\
pause
