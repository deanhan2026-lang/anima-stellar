@echo off
REM STELLAR NYX 3.0 — Electron runner (fixes ELECTRON_RUN_AS_NODE pollution)
REM Some environments (e.g. OpenClaw/LobsterAI node runtime) export
REM ELECTRON_RUN_AS_NODE=1, which makes Electron run as plain Node.
REM "set VAR=" removes the variable entirely (not just empties it).
set ELECTRON_RUN_AS_NODE=
cd /d "%~dp0"
"%~dp0node_modules\electron\dist\electron.exe" %*
exit /b %errorlevel%
