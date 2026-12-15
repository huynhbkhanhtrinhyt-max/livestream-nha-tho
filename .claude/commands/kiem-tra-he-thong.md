---
description: Chạy checklist kiểm tra máy (node/ffmpeg/mediamtx, cổng, API MediaMTX, firewall, build/test) và báo cáo bằng bảng ✓/✗
---

Kiểm tra máy hiện tại có đủ điều kiện chạy hệ thống live chưa. **Chỉ đọc/kiểm tra, không sửa, không cài gì.** Dùng PowerShell (Windows). Chạy các lệnh độc lập song song.

## Checklist

| # | Kiểm tra | Lệnh gợi ý | Đạt khi |
|---|---|---|---|
| 1 | Node.js | `node --version` | có, bản ≥ 22 |
| 2 | ffmpeg | `ffmpeg -version` (dòng đầu) | có trong PATH |
| 3 | MediaMTX | `Test-Path mediamtx\mediamtx.exe` + `Test-Path mediamtx\mediamtx.yml` | cả hai có |
| 4 | OBS | `Test-Path "C:\Program Files\obs-studio\bin\64bit\obs64.exe"` (hoặc `OBS_PATH` trong `.env`) | có |
| 5 | `.env` | `Test-Path .env`; đọc **tên** biến (không in giá trị bí mật) | có file; `OBS_WS_PASSWORD` có giá trị |
| 6 | Cổng 80, 8888, 8889 | `Get-NetTCPConnection -LocalPort <p> -State Listen -ErrorAction SilentlyContinue` | hệ thống đang chạy thì đang nghe; chưa chạy thì phải **trống** (bận thì ghi tên tiến trình chiếm: `Get-Process -Id <OwningProcess>`) |
| 7 | API MediaMTX | `Invoke-RestMethod http://127.0.0.1:9997/v3/paths/list` | trả về JSON (khi MediaMTX đang chạy); ghi path `live`/`live-aac` có `ready` không |
| 8 | Server Node | `Invoke-RestMethod http://127.0.0.1/api/status` | trả `{streamOnline, standbyText}` (khi server đang chạy) |
| 9 | Firewall | `Get-NetFirewallRule -DisplayName 'LiveStream-*' \| Select DisplayName, Enabled` | có rule cho TCP 80/8888/8889 và UDP 8189, đều Enabled |
| 10 | IP LAN | `Get-NetIPConfiguration \| Where-Object { $_.IPv4DefaultGateway }` | có 1 IPv4 dải riêng; ghi lại để làm link xem live |
| 11 | Build | `npm run build` | pass |
| 12 | Test | PowerShell `Set-Location 'D:\CodeProject\LiveStream'; npx vitest run` (ổ `D:` viết hoa) | pass |

## Báo cáo
- Bảng ✓/✗ cho 12 mục, kèm giá trị quan trọng (bản Node, IP LAN, tiến trình chiếm cổng).
- Mỗi mục ✗ ghi **cách sửa** bằng 1 câu, vd "Chạy `scripts/open-firewall.ps1` bằng quyền Admin", "Chạy `scripts/Cai-dat.cmd` để cài ffmpeg".
- **Không in giá trị** của `CONTROL_PIN`, `OBS_WS_PASSWORD`, `FB_RTMP_URL`, `YT_RTMP_URL`. Chỉ ghi "có/không có".
