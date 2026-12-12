@echo off
chcp 65001 >nul
title Baixar Videos - instalador
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\windows\instalar.ps1" %*
echo.
pause
