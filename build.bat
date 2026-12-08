@echo off
chcp 65001 >nul
title Cuoti Build
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Please install Node.js first: https://nodejs.org
  pause
  exit /b 1
)
node "%~dp0build.js"
pause
