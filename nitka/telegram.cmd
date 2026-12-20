@echo off
setlocal
cd /d "%~dp0"
if not exist data mkdir data
if not exist data\groups.json copy groups.example.json data\groups.json
powershell.exe -NoProfile -Command "$s=Read-Host 'Telegram bot token' -AsSecureString; [System.Net.NetworkCredential]::new('', $s).Password | node server.mjs telegram"
pause
