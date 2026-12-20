@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 24 first. & pause & exit /b 1)
node test.mjs
if errorlevel 1 goto failed
powershell.exe -NoProfile -Command "$OutputEncoding = [System.Text.UTF8Encoding]::new($false); $login=Read-Host 'Owner email'; if ($login -notmatch '^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$') {exit 1}; $pw=Read-Host 'Owner password (15-128 characters)' -AsSecureString; $c=[System.Net.NetworkCredential]::new('', $pw); $c.Password | node server.mjs owner $login; exit $LASTEXITCODE"
if errorlevel 1 goto failed
echo Save the TOTP key above in your authenticator app. SHA1, 6 digits, 30 seconds.
pause
choice /M "Add the 14 original demo products"
if errorlevel 2 goto ready
node server.mjs seed
if errorlevel 1 goto failed
:ready
echo Setup completed. Open start-shop.cmd to run the shop.
pause
exit /b 0
:failed
echo Setup failed. Check the log. If the owner already exists, use start-shop.cmd.
pause
exit /b 1
