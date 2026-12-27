@echo off
REM Bouwt een installeerbare Nintendo Switch .nsp (thuisscherm-tegel) uit deze NSP-kit
REM Gebruik: build_nsp.bat C:\pad\naar\prod.keys
setlocal
set "KEYS=%~1"
if "%KEYS%"=="" set "KEYS=%USERPROFILE%\.switch\prod.keys"

if not exist "%KEYS%" (
  echo FOUT: prod.keys niet gevonden op: %KEYS%
  echo Gebruik: build_nsp.bat C:\pad\naar\jouw\prod.keys
  echo Dump je eigen sleutels van je eigen Switch met Lockpick_RCM.
  exit /b 1
)

where hacbrewpack >nul 2>nul
if errorlevel 1 (
  echo FOUT: hacbrewpack niet gevonden in PATH.
  echo Download van https://github.com/The-4n/hacBrewPack/releases
  exit /b 1
)

if not exist out_nsp mkdir out_nsp
if not exist tmp_nsp mkdir tmp_nsp

hacbrewpack -k "%KEYS%" --titleid 01004e4757000000 --titlename "Nieuwegein 3D" --titlepublisher "Jan Willem Hengeveld" --exefsdir nsp_staging\exefs --romfsdir nsp_staging\romfs --controldir nsp_staging\control --tempdir tmp_nsp --nspdir out_nsp
rmdir /s /q tmp_nsp 2>nul
echo KLAAR! Installeer de .nsp uit out_nsp\ met DBI, Awoo of Goldleaf.
