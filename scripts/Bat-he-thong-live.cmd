@echo off
rem Bieu tuong Live Nha Tho (logo nha tho) tren Desktop goi file nay. Chi dung chu khong dau (xem Cai-dat.cmd).
rem Mo cua so cho co logo (man-hinh-cho.ps1); cua so do chay bat-he-thong-live.ps1.
rem "& exit /b": cmd khong doc tiep file nay sau khi phan mem duoc cap nhat.
chcp 65001 >nul
title Live Nha Tho
rem conhost --headless: khong co cua so den; cua so cmd nay dong lai ngay.
start "" "%SystemRoot%\System32\conhost.exe" --headless powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0man-hinh-cho.ps1" -Viec mo & exit /b
