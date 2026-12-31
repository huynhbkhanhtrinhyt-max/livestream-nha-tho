@echo off
rem Cap nhat phan mem (du phong khi trang dieu khien loi): bam dup file nay. Chi dung chu khong dau (xem Cai-dat.cmd).
rem Mo cua so cho co logo (man-hinh-cho.ps1); cua so do chay cap-nhat.ps1.
rem "& exit /b": git pull co the thay chinh file nay luc dang chay, cmd khong duoc doc tiep.
chcp 65001 >nul
title Cap nhat Live Nha Tho
rem conhost --headless: khong co cua so den; cua so cmd nay dong lai ngay.
start "" "%SystemRoot%\System32\conhost.exe" --headless powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0man-hinh-cho.ps1" -Viec cap-nhat & exit /b
