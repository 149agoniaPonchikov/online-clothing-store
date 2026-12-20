@echo off
setlocal
cd /d "%~dp0"
echo Store http://127.0.0.1:3000/
echo Login http://127.0.0.1:3000/admin
echo Keep this window open. Press Ctrl+C to stop.
node server.mjs
pause
