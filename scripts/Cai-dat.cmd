@echo off
rem Cai may chinh Live Nha Tho: bam dup file nay. Tai RIENG file nay tu GitHub cung duoc:
rem khong co cai-dat.ps1 ben canh thi tu tai ban moi nhat (nhanh main) vao thu muc tam roi chay.
rem File nay CHI DUNG CHU KHONG DAU va khong dung nhan/goto: file tai tu GitHub chi co xuong dong LF,
rem cmd.exe doc sai dong co chu tieng Viet trong truong hop do (da thu 16/12/2026).
chcp 65001 >nul
title Cai dat Live Nha Tho
if exist "%~dp0cai-dat.ps1" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0cai-dat.ps1"
  exit /b
)
echo Dang tai bo cai tu GitHub...
powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; $ProgressPreference = 'SilentlyContinue'; Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/huynhbkhanhtrinhyt-max/livestream-nha-tho/main/scripts/cai-dat.ps1' -OutFile (Join-Path $env:TEMP 'livestream-cai-dat.ps1')"
if errorlevel 1 (
  echo.
  echo Khong tai duoc bo cai. Kiem tra internet roi bam dup lai file nay.
  echo Van loi thi hay chup man hinh nay gui anh Daniel.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\livestream-cai-dat.ps1" & exit /b
