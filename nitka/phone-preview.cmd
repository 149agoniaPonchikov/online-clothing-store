@echo off
setlocal
chcp 65001 >nul
title 7km style - Phone preview
cd /d "%~dp0"
node phone-preview.mjs
pause
