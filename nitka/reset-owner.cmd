@echo off
setlocal
cd /d "%~dp0"
if not exist "server.mjs" goto missing
if not exist "data\shop.sqlite" goto missing
set "DATA_DIR=%~dp0data"
echo This replaces the owner's password and TOTP key and signs everyone out.
echo Products and orders are kept. Close this window to cancel.
powershell.exe -NoProfile -Command "$OutputEncoding=[System.Text.UTF8Encoding]::new($false); $login=(Read-Host 'Existing owner email or login').Trim(); if (!$login) {exit 1}; $pw=Read-Host 'NEW password (15-128 characters)' -AsSecureString; if ($pw.Length -lt 15 -or $pw.Length -gt 128) {Write-Host 'Invalid length';exit 1}; $c=[System.Net.NetworkCredential]::new('', $pw); $c.Password | node server.mjs reset-owner $login; exit $LASTEXITCODE"
if errorlevel 1 goto fail
echo Enter the key above in Google Authenticator. Select time-based.
echo Keep this key private. Close this window once saved.
pause
exit /b 0
:missing
echo Put this file next to server.mjs in the folder with your existing data\shop.sqlite.
pause
exit /b 1
:fail
echo Reset failed. Check the original owner login, password length and project folder.
pause
exit /b 1
