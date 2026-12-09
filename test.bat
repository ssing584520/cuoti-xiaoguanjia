@echo off
chcp 65001 >nul
title Cuoti Tests
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Please install Node.js first: https://nodejs.org
  pause
  exit /b 1
)
set FAIL=0
for %%F in (stats core ai storage) do (
  echo.
  echo ===== tests/%%F.test.js =====
  node "tests\%%F.test.js"
  if errorlevel 1 set FAIL=1
)
echo.
if "%FAIL%"=="1" (echo 测试存在失败项) else (echo 全部测试通过)
pause
