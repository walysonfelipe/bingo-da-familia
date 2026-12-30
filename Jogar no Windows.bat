@echo off
title Bingo da Familia
chcp 65001 >nul
if not exist "%~dp0scripts\jogar.ps1" (
  echo.
  echo   Extraia o zip antes: botao direito no arquivo, "Extrair tudo".
  echo.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\jogar.ps1"
set CODIGO=%ERRORLEVEL%
if not "%SEM_PAUSA%"=="1" pause
exit /b %CODIGO%
