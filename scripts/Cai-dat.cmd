@echo off
rem Cai may chinh Live Nha Tho: bam dup file nay. Tai RIENG file nay tu GitHub cung duoc:
rem khong co cai-dat.ps1 ben canh thi tu tai ban moi nhat (nhanh main) vao thu muc tam roi chay.
rem File nay CHI DUNG CHU KHONG DAU va khong dung nhan/goto: file tai tu GitHub chi co xuong dong LF,
rem cmd.exe doc sai dong co chu tieng Viet trong truong hop do (da thu 16/12/2026).
chcp 65001 >nul
title Cai dat Live Nha Tho
rem Cua so den nay dong lai ngay, moi viec chay an (conhost --headless), loi thi hien hop thong bao (LIVE_AN, xem cai-dat.ps1).
set LIVE_AN=1
if exist "%~dp0cai-dat.ps1" (
  start "" "%SystemRoot%\System32\conhost.exe" --headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0cai-dat.ps1" & exit /b
)
start "" "%SystemRoot%\System32\conhost.exe" --headless powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; $ProgressPreference = 'SilentlyContinue'; $f = Join-Path $env:TEMP 'livestream-cai-dat.ps1'; try { Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/huynhbkhanhtrinhyt-max/livestream-nha-tho/main/scripts/cai-dat.ps1' -OutFile $f } catch { [void](New-Object -ComObject WScript.Shell).Popup('Khong tai duoc bo cai. Kiem tra internet roi bam dup lai file nay. Van loi thi chup hinh nay gui anh Daniel.', 0, 'Cai dat Live Nha Tho', 48); exit }; & $f" & exit /b
