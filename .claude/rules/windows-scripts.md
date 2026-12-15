---
paths:
  - "scripts/**"
---
# Quy ước script Windows (PowerShell + .cmd)

Người bấm các script này là **thành viên nhà thờ không biết code**. Mọi chữ hiện ra phải dễ hiểu và nói rõ bước tiếp theo.

## Cấu trúc
- Người dùng chỉ bấm đúp file **`.cmd`**. File `.cmd` chỉ gọi `.ps1` cùng tên:
  ```bat
  @echo off
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0phat-song.ps1" %*
  ```
- Tên `.cmd` viết hoa chữ đầu, không dấu (`Phat-song.cmd`, `Cap-nhat.cmd`, `Cai-dat.cmd`). Tên `.ps1` viết thường (`phat-song.ps1`).
- Hàm dùng chung (log, kiểm Admin, lấy IP LAN, kiểm cổng, đọc `.env`) đặt trong `scripts/lib/common.ps1`, dot-source bằng `. "$PSScriptRoot\lib\common.ps1"`.

## Bắt buộc
- **Tương thích Windows PowerShell 5.1** (máy nhà thờ có thể không có PowerShell 7): không dùng `&&`/`||`, `?:`, `??`, `?.`, `-AsHashtable`. File `.ps1` lưu **UTF-8 có BOM** để tiếng Việt hiển thị đúng trên PowerShell 5.1.
- **Idempotent:** chạy lại nhiều lần không hỏng gì. Đã cài thì bỏ qua; đã có rule firewall cùng tên thì xoá rồi tạo lại; đã chạy thì không chạy thêm bản thứ 2.
- **Tự xin quyền Admin** khi cần (cài đặt, firewall, đổi metric mạng):
  ```powershell
  if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Start-Process powershell -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
    exit
  }
  ```
- **Ghi log** vào `logs/<tên-script>.log` (thư mục `logs/` bị gitignore), có ngày giờ mỗi dòng. Server/MediaMTX chạy ẩn thì đẩy stdout/stderr vào `logs/server.log`, `logs/mediamtx.log`.
- **Thông báo tiếng Việt**, có màu (`Write-Host -ForegroundColor Green/Yellow/Red`).
- Khi lỗi: in lý do ngắn gọn + **"Hãy chụp màn hình này gửi anh Daniel"**, rồi `Read-Host "Bấm Enter để đóng"` để cửa sổ không tự tắt mất.
- Không tự `git reset`, không xoá thư mục của người dùng. `Cap-nhat` chỉ `git pull --ff-only origin main`, và **từ chối khi đang phát sóng**.
- Chạy tiến trình nền ẩn bằng `Start-Process -WindowStyle Hidden`, và lưu PID vào `logs/*.pid` để `stop-all.ps1` dừng đúng tiến trình mình đã bật.

## Script hiện có (T2)
`lib/common.ps1` (log, Admin, IP LAN, cổng, `.env`, chờ HTTP, file PID) · `tai-mediamtx.ps1` (tải `mediamtx.exe` đúng v1.22.1) · `start-all.ps1` / `stop-all.ps1` · `open-firewall.ps1` (Admin) · `test-stream.ps1`. Các `.cmd` cho người dùng bấm đúp làm ở T10.

## Bẫy PowerShell 5.1 đã gặp
- Không đặt biến tên `$pid` (trùng biến hệ thống chỉ đọc `$PID`): dùng `$processId`.
- Trong chuỗi `"..."`, `"$port:"` bị hiểu là biến có phạm vi → lỗi. Viết `"$($port):"`.
- `Start-Process -RedirectStandardOutput` và `-RedirectStandardError` phải là **2 file khác nhau**.
- Dừng tiến trình nền bằng `taskkill /PID <pid> /T /F` để dừng cả cây (cmd → npm → node; mediamtx → ffmpeg).
- Tải từ GitHub: đặt `[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12` trước; `$ProgressPreference = 'SilentlyContinue'` để `Invoke-WebRequest` không chậm.
- Đọc log UTF-8 (log của Node) trên PS 5.1: `Get-Content -Encoding UTF8`.
- Kiểm cú pháp trước khi commit, bằng đúng `powershell.exe` 5.1: `[System.Management.Automation.Language.Parser]::ParseFile($path, [ref]$null, [ref]$errors)`.

## Kiểm tra nhanh
- Cổng đang nghe: `Get-NetTCPConnection -LocalPort 80 -State Listen -ErrorAction SilentlyContinue`.
- IP LAN: `Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' }`, bỏ adapter tên chứa `vEthernet|VirtualBox|VMware|WSL|Hyper-V`.
- Chờ server sẵn sàng: `Invoke-WebRequest -UseBasicParsing http://127.0.0.1/api/status`, thử lại có giới hạn số lần.
