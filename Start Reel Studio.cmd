@echo off
setlocal
pushd "%~dp0" || exit /b 1
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Reel Studio needs Node.js 24 LTS, version 24.15 or newer. Install the LTS version from https://nodejs.org/en/download and open this file again.
  goto fail
)
node.exe scripts\launcher.mjs
if errorlevel 1 goto fail
popd
exit /b 0
:fail
pause
popd
exit /b 1
