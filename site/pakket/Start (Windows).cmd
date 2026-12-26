@echo off
title Nieuwegein
cd /d "%~dp0"
if not exist "spel\index.html" goto uitpakken
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\server.ps1"
if errorlevel 1 pause
goto :eof
:uitpakken
echo.
echo   Pak eerst het hele zipbestand uit: klik er met rechts op en kies Alles uitpakken.
echo   Open daarna Start (Windows) in de nieuwe map.
echo.
echo   Unpack the whole zip first: right-click it and choose Extract All.
echo   Then open Start (Windows) in the new folder.
echo.
pause
