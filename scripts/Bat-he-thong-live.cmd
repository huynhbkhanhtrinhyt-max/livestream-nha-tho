@echo off
rem Bieu tuong Live Nha Tho (logo nha tho) tren Desktop goi file nay. Chi dung chu khong dau (xem Cai-dat.cmd).
rem "& exit /b": cmd khong doc tiep file nay sau khi phan mem duoc cap nhat.
chcp 65001 >nul
title Live Nha Tho
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0bat-he-thong-live.ps1" %* & exit /b
