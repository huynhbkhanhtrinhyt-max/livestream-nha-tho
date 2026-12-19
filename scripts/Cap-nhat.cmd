@echo off
rem Cap nhat phan mem (du phong khi trang dieu khien loi): bam dup file nay. Chi dung chu khong dau (xem Cai-dat.cmd).
rem "& exit /b": git pull co the thay chinh file nay luc dang chay, cmd khong duoc doc tiep.
chcp 65001 >nul
title Cap nhat Live Nha Tho
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0cap-nhat.ps1" %* & exit /b
