---
paths:
  - "scripts/**"
  - "server/src/services/updateService*.ts"
  - "server/src/lib/updater.ts"
---
# Quy ước script Windows (PowerShell + .cmd)

Người bấm các script này là **thành viên nhà thờ không biết code**. Mọi chữ hiện ra phải dễ hiểu và nói rõ bước tiếp theo.

## Cấu trúc
- Người dùng chỉ bấm đúp file **`.cmd`**. File `.cmd` mở cửa sổ chờ, cửa sổ đó chạy `.ps1` cùng tên:
  ```bat
  @echo off
  chcp 65001 >nul
  start "" "%SystemRoot%\System32\conhost.exe" --headless powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0man-hinh-cho.ps1" -Viec mo & exit /b
  ```
- Tên `.cmd` viết hoa chữ đầu, không dấu (`Bat-he-thong-live.cmd`, `Cap-nhat.cmd`, `Cai-dat.cmd`). Tên `.ps1` viết thường (`bat-he-thong-live.ps1`). Nội dung `.cmd` chỉ chữ không dấu (xem "Bẫy").
- Hàm dùng chung (log, kiểm Admin, lấy IP LAN, kiểm cổng, đọc `.env`) đặt trong `scripts/lib/common.ps1`, dot-source bằng `. "$PSScriptRoot\lib\common.ps1"`.

## Cửa sổ chờ có logo (Daniel chốt 23/12, thay cửa sổ cmd)
- **Không cửa sổ đen nào được chớp lên** (Daniel yêu cầu 31/12): chạy bằng `conhost.exe --headless powershell …`. Biểu tượng trỏ thẳng vào đó, không qua `.cmd`; nút Cập nhật cũng vậy (`lib/updater.ts`). Bấm đúp file `.cmd` thì Windows luôn mở cửa sổ đen, nên `Cai-dat.cmd` chớp 1 lần rồi tự đóng (Daniel đồng ý), lỗi thì hiện hộp thông báo (`LIVE_AN`). `-An` giữ lại cho biểu tượng và server bản cũ. Cửa sổ WPF chạy script thật bằng `powershell -NonInteractive` không cửa sổ, đọc tiến độ từ 1 file tạm (`LIVE_GIAO_DIEN`). Vẽ không được thì mở cửa sổ đen như cũ.
- **Hình ở thanh dưới của Windows** (Daniel yêu cầu 26/12): đặt `$window.Icon` chưa đủ, Windows vẫn gom vào nhóm PowerShell và hiện hình PowerShell. Phải gọi `SetCurrentProcessExplicitAppUserModelID` trước khi vẽ cửa sổ (`man-hinh-cho.ps1`, dùng chung cho mở / cập nhật / cài đặt). Đọc file `.ico` kiểu `OnLoad` để `git pull` lúc cập nhật không bị kẹt file.
- Script thật vẫn chạy tay được trong PowerShell. Báo tiến độ bằng `lib/giao-dien.ps1` (common.ps1 tự nạp): `Set-LiveStep '<mã>'` (mã phải có trong bảng `$jobs` của `man-hinh-cho.ps1`), `Write-Step/Ok/Warn` (Warn = khung vàng, cửa sổ giữ lại tới khi bấm Đóng), `Stop-WithError` (`-NoPhoto` khi người dùng tự xử lý được), kết thúc bằng `Send-LiveUi 'XONG'` hoặc `'BAO' @(tiêu đề, nội dung)`.
- **Không gọi `Read-Host` trực tiếp** trong script có cửa sổ chờ: chạy ẩn thì không ai trả lời (`-NonInteractive` làm nó báo lỗi ngay thay vì treo). Dùng `if (Test-LiveUi) { Read-LiveChoice … } else { Read-Host … }`, chờ đóng thì `Wait-LiveEnter`.
- Lúc cập nhật, cửa sổ và `cap-nhat.ps1` là **bản cũ** đang nằm trong bộ nhớ, còn các script nó gọi tiếp là **bản mới**: đổi định dạng tin phải để bản cũ vẫn hiểu.
- Thiếu Git/Node.js/OBS (`lib/phan-mem.ps1`, `Assert-LiveApps`): đủ thì không hiện gì; thiếu thì có [CÀI TỰ ĐỘNG] (winget, Windows hỏi Yes) · [Mở trang tải]. Chỉ thiếu OBS thì cho [Bỏ qua].
- **Laptop PowerPoint** (tải về tên `Live-PowerPoint.cmd`, trước 24/12 là `Gui-loi-bai-hat.cmd`; file mẫu trong `scripts/` giữ tên cũ; Daniel chốt 24/12): cửa sổ logo chỉ báo đã nối + đang chiếu slide mấy + người vận hành đang lấy gì, **không có nút chọn lời/slide**. Server ghép `gui-loi-bai-hat.ps1` + mọi dòng `… 'x.ps1') # __GHEP__` thành 1 file. Chạy ẩn, cửa sổ WPF ở runspace riêng đọc bảng `$S` mỗi 0,2 giây (`gui-loi-bai-hat-cua-so.ps1`); không vẽ được thì tự mở lại kiểu cửa sổ đen (`LIVE_CUA_SO=den`). Laptop đang giữ file cũ vẫn chạy với server mới.
- `cai-dat.ps1` phải chạy được khi đứng một mình (có bản rút gọn của các hàm trên, tải cửa sổ chờ từ GitHub `main`), nên dài hơn 200 dòng.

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
- **Nhật ký tối đa 20 MB** (Daniel chốt 26/12, `lib/don-nhat-ky.ps1`): `start-all.ps1` gọi `Limit-LogFolder` mỗi lần bật; các file `.log` cộng lại quá 20 MB thì còn khoảng 10 MB mới nhất. Chỉ dọn lúc bật, file đang bị khoá thì bỏ qua. `server.log` và `mediamtx.log` vốn ghi mới lại mỗi lần bật.
- **Thông báo tiếng Việt**, có màu (`Write-Host -ForegroundColor Green/Yellow/Red`).
- Khi lỗi: in lý do ngắn gọn + **"Hãy chụp màn hình này gửi anh Daniel"**, rồi `Read-Host "Bấm Enter để đóng"` để cửa sổ không tự tắt mất.
- Không tự `git reset`, không xoá thư mục của người dùng. `Cap-nhat` chỉ `git pull --ff-only origin main`, và **từ chối khi đang phát sóng**.
- Chạy tiến trình nền ẩn bằng `Start-Process -WindowStyle Hidden`, và lưu PID vào `logs/*.pid` để `stop-all.ps1` dừng đúng tiến trình mình đã bật.

## Script hiện có (T10)
- **Người dùng bấm đúp:**
  - `Cai-dat.cmd` → `cai-dat.ps1` (Admin, tự mở lại qua `cmd.exe` để có font đủ chữ Việt): winget cài Git/Node LTS/OBS → clone `main` vào `C:\LiveStream` (+ `safe.directory`) → `.env` từ `.env.example` (đã có thì giữ, không hỏi gì) → MediaMTX + FFmpeg (`tai-ffmpeg.ps1`) → `npm ci` + build → firewall → OBS WebSocket → biểu tượng Desktop → in IP + link xem live. Không tự chạy khi bật máy.
    - `cai-dat.ps1` **tự đứng một mình** tới hết bước clone (có bản rút gọn các hàm của `common.ps1`). `Cai-dat.cmd` tải riêng từ GitHub thì tự tải `cai-dat.ps1` nhánh `main` từ `raw.githubusercontent.com` vào `%TEMP%`.
  - **Bấm biểu tượng khi phần mềm đang mở** (Daniel chốt 24/12): `man-hinh-cho.ps1 -Viec mo` gọi `Show-RunningLive` (`lib/cua-so.ps1`) trước khi vẽ cửa sổ chờ. Chạy tốt → đưa cửa sổ điều khiển trên taskbar lên (tìm đúng tiêu đề `CONTROL_TITLE` của `web/src/config.ts`), lỡ đóng thì mở lại, không tắt/bật gì. `Get-LiveProblem` khác null → khởi động đầy đủ như dưới: server/MediaMTX của **đúng thư mục này** chưa chạy hoặc không trả lời, không điều khiển được OBS (`/api/status` `obsProblem`), OBS treo, `web/dist` mới hơn server, IP khác `logs/lan-ip.txt`, hoặc (chỉ nhánh khác `main`, không đang phát) code mới hơn server đang chạy: `lib/ban-moi.ps1`, 24/12, `bat-he-thong-live.ps1` gọi `Update-DevWeb` để dựng lại màn hình điều khiển khi nó cũ hơn code. Đưa cửa sổ lên: `SetForegroundWindow` một mình không đủ (Windows chặn chương trình nền), xem các bước trong `LiveControlWindow.Show`.
  - `Bat-he-thong-live.cmd` → `bat-he-thong-live.ps1` (biểu tượng **Live Nhà Thờ**, hình logo nhà thờ `scripts/live-nha-tho.ico`, có ở Desktop và trong thư mục phần mềm; trước 21/12 tên **BẬT HỆ THỐNG LIVE**): đang phát thì hỏi Y → `Clear-LiveProcesses -IncludeObs` (`lib/don-tien-trinh.ps1`: đóng OBS như bấm X (OBS ở khay thì gửi WM_CLOSE vào cửa sổ ẩn "OBS …", 20/12), 15 giây chưa tắt thì buộc tắt; `stop-all`; tắt mediamtx/ffmpeg/node server còn sót; ai giữ cổng 80/8889/8888/8554/8443/9997/8189: của mình thì tắt, phần mềm lạ thì hỏi rồi `CloseMainWindow` để nó hỏi lưu) → `start-all.ps1` → mở OBS → đóng cửa sổ điều khiển cũ rồi mở Edge `--app=http://localhost[:PORT]/dieu-khien` (bỏ qua khi `-KhongMoTrang`).
  - `Cap-nhat.cmd` → `cap-nhat.ps1` (không còn biểu tượng Desktop từ 19/12: cập nhật bằng nút trên trang điều khiển, file này là dự phòng): từ chối khi `/api/status` hoặc API MediaMTX báo có hình; chỉ chạy trên nhánh `main`; `git fetch` trước, không có bản mới thì dừng; có thì `Clear-LiveProcesses -IncludeObs` → `pull --ff-only` → `npm ci` → build → `tao-bieu-tuong.ps1 -ChiThuMuc` (không tạo biểu tượng trên Desktop, Daniel yêu cầu 20/12; chỉ đổi biểu tượng cũ BẬT HỆ THỐNG LIVE đã có thành Live Nhà Thờ, Daniel chốt 21/12; và làm mới biểu tượng Live Nhà Thờ đã có, 31/12). `-TuWeb` (nút trên trang điều khiển mở): xong thì tự chạy `bat-he-thong-live.ps1 -KhongMoTrang`, không chờ Enter. File `logs/cap-nhat.chua-xong` đánh dấu lần trước dừng giữa chừng.
- **Người kỹ thuật:** `uu-tien-4g.ps1 on|off` (Admin) · `tao-bieu-tuong.ps1` (tạo lại biểu tượng **Live Nhà Thờ** (`IconLocation` = `scripts\live-nha-tho.ico`, thiếu file thì dùng hình của Windows) ở Desktop người đang đăng nhập (chủ `explorer.exe`, không phải tài khoản Admin của UAC) + thư mục phần mềm, xoá biểu tượng của bộ cài ở Desktop chung và tên cũ BẬT HỆ THỐNG LIVE / CẬP NHẬT PHẦN MỀM (chỉ file trỏ vào `scripts\` của phần mềm); `-Desktop` / `-DesktopChung` để thử vào thư mục khác; `-ChiThuMuc` làm mới biểu tượng trong thư mục phần mềm, không tạo gì trên Desktop, chỉ đổi `BẬT HỆ THỐNG LIVE.lnk` cũ (Desktop người dùng hoặc Desktop chung) thành `Live Nhà Thờ.lnk`, giữ đích/tham số/thư mục chạy; Desktop chung cần Admin, lỗi thì để nguyên biểu tượng cũ) · `open-firewall.ps1` (Admin, `-NoPause`) · `tai-mediamtx.ps1` · `tai-ffmpeg.ps1` (FFmpeg 9.1 essentials từ GitHub GyanD vào `ffmpeg\bin`, gitignore; máy đã có ffmpeg thì bỏ qua, `-Force` để tải lại) · `start-all.ps1` / `stop-all.ps1` · `test-stream.ps1`.
- **Thư viện:** `lib/common.ps1` (log, Admin kèm tham số, IP LAN, cổng, `Get-WebPort`, `.env`, chờ HTTP, PID, `Update-SessionPath`, `Invoke-Native`, `Set-ConsoleFont` do `Initialize-Log` gọi; khi nạp thì thêm `ffmpeg\bin` vào PATH nếu có) · `lib/obs-websocket.ps1` (`Install-ObsWebSocket`: ghi `%APPDATA%\obs-studio\plugin_config\obs-websocket\config.json`, khoá `server_enabled`/`server_port`/`auth_required`/`server_password`/`first_load`/`alerts_enabled`; giữ mật khẩu cũ, chưa có thì tự tạo; OBS phải tắt khi cần ghi; **không bao giờ in mật khẩu**) · `lib/obs-nen-hinh.ps1` (`Set-ObsNvidiaEncoder`, 25/12: gọi lúc OBS còn đóng, chỉ đổi khi profile đang dùng ở Output Mode Advanced + `obs_x264` và `obs-nvenc-test.exe` đi kèm OBS báo card nén được H.264; giữ nguyên QuickSync / AMD / NVENC đã đặt và mức Mbps; sao lưu vào `data/sao-luu-obs/<ngày giờ>`; lỗi chỉ ghi nhật ký. Đừng xét theo tên card: GT 1030 là NVIDIA nhưng không nén được, chọn bừa là không phát được).

## Bẫy PowerShell 5.1 đã gặp
- Không đặt biến tên `$pid` (trùng biến hệ thống chỉ đọc `$PID`): dùng `$processId`.
- Trong chuỗi `"..."`, `"$port:"` bị hiểu là biến có phạm vi → lỗi. Viết `"$($port):"`.
- `Start-Process -RedirectStandardOutput` và `-RedirectStandardError` phải là **2 file khác nhau**.
- Dừng tiến trình nền bằng `taskkill /PID <pid> /T /F` để dừng cả cây (cmd → npm → node; mediamtx → ffmpeg).
- Tải từ GitHub: đặt `[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12` trước; `$ProgressPreference = 'SilentlyContinue'` để `Invoke-WebRequest` không chậm.
- Đọc log UTF-8 (log của Node) trên PS 5.1: `Get-Content -Encoding UTF8`.
- Kiểm cú pháp trước khi commit, bằng đúng `powershell.exe` 5.1: `[System.Management.Automation.Language.Parser]::ParseFile($path, [ref]$null, [ref]$errors)`.
- **File `.cmd` chỉ dùng chữ không dấu (ASCII), không nhãn/`goto`.** Git lưu `.cmd` kiểu LF, nên file tải từ `raw.githubusercontent.com` chỉ có LF; khi đó cmd.exe (dù `chcp 65001`) đọc lệch dòng có chữ tiếng Việt (đã thử 16/12). Chữ tiếng Việt để `.ps1` in. Dòng gọi `.ps1` kết thúc bằng `& exit /b` để cmd không đọc tiếp file nếu `git pull` vừa thay nó.
- **WScript.Shell lưu shortcut theo ANSI:** tên `.lnk` có dấu thì `Save()` lỗi ("Unable to save shortcut"), `Description` có dấu thì mất dấu. Lưu tên tạm không dấu rồi `Move-Item` sang tên có dấu; không đặt `Description`.
- Chạy git/npm/winget: dùng `Invoke-Native` (đặt `$ErrorActionPreference = 'Continue'` trong hàm, gom `2>&1`, trả mã thoát). Với `'Stop'`, PowerShell 5.1 coi chữ in ra stderr là lỗi.
- `exit` trong hàm của script con (gọi bằng `&`) chỉ thoát script con, trả `$LASTEXITCODE` cho script cha. Đặt `$global:LASTEXITCODE = 0` trước khi gọi để đọc đúng.
- Thử script có `Read-Host` từ Git Bash thì thêm `< /dev/null`, không thì treo chờ nhập.
- **OBS ở khay** (`--minimize-to-tray`): `MainWindowHandle` = 0, `CloseMainWindow()` và `taskkill` không /F không đóng được (thử 20/12). Gửi `WM_CLOSE` vào cửa sổ ẩn có tiêu đề bắt đầu bằng "OBS " (`LiveObsWindow` trong `lib/don-tien-trinh.ps1`).
- **Font cửa sổ:** `Start-Process powershell -Verb RunAs` mở console của powershell.exe, font mặc định Lucida Console (khoá `HKCU\Console\%SystemRoot%_System32_WindowsPowerShell_v1.0_powershell.exe`): thiếu ư, ơ, ấ, ế… → ô vuông (gặp 16/12). Bộ cài mở lại qua `cmd.exe /c powershell …` (cửa sổ của cmd dùng Consolas); `Initialize-Log` gọi `Set-ConsoleFont` đổi sang Consolas cho mọi script.
- **winget + quyền Admin:** gói đã cài kiểu user scope (vd FFmpeg cài tay trước đó) thì winget chạy Admin báo *"The requested operation is not permitted from an administrator context on packages installed within the user scope"* (gặp 16/12). Vì vậy FFmpeg tải thẳng từ GitHub bằng `tai-ffmpeg.ps1`, không qua winget.

## Kiểm tra nhanh
- Cổng đang nghe: `Get-NetTCPConnection -LocalPort 80 -State Listen -ErrorAction SilentlyContinue`.
- IP LAN: `Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' }`, bỏ adapter tên chứa `vEthernet|VirtualBox|VMware|WSL|Hyper-V`.
- Chờ server sẵn sàng: `Invoke-WebRequest -UseBasicParsing http://127.0.0.1/api/status`, thử lại có giới hạn số lần.

## Mở, bấm lại biểu tượng, cập nhật (tách từ `CLAUDE.md` 26/12/2026)
- **Cửa sổ chờ có logo** (Daniel chốt 23/12, thay cửa sổ cmd khi mở / cập nhật / cài): `.cmd` → `man-hinh-cho.ps1 -Viec mo|cap-nhat|cap-nhat-web|cai-dat` (WPF; phần vẽ ở `man-hinh-cho-ve.ps1` + `.xaml`) chạy script thật **ẩn** với `-NonInteractive`, nhận tiến độ qua `lib/giao-dien.ps1`. Thiếu Git/Node/OBS: `lib/phan-mem.ps1`. Luật khi sửa script: [windows-scripts.md](windows-scripts.md).
- **Bấm biểu tượng khi đang mở sẵn** (Daniel chốt 24/12): `lib/cua-so.ps1` đưa cửa sổ đang có trên taskbar lên (lỡ đóng thì mở lại), không tắt/bật gì; hệ thống hỏng mới khởi động đầy đủ như dòng dưới. **Máy dev** (nhánh khác `main`, sửa 24/12, `lib/ban-moi.ps1`): code mới hơn bản đang chạy và không phát sóng thì bấm biểu tượng là tự dựng lại `web/dist` + khởi động lại; nhánh `main` không bao giờ tự làm. OBS đang tắt thì tự mở lại trước khi đưa cửa sổ lên (`lib/mo-obs.ps1`, 27/12). Script do server chạy ngầm phải khai trong `$ServerSources` của `ban-moi.ps1`, không thì sửa xong vẫn chạy bản cũ. Bấm đúng biểu tượng trong `D:\CodeProject\LiveStream`: biểu tượng trên Desktop máy dev có thể trỏ vào bản cài thử `C:\LiveStream` (`main`, cũ hơn).
- Biểu tượng "Live Nhà Thờ" (logo `scripts/live-nha-tho.ico`; Desktop + bản dự phòng trong thư mục phần mềm; cập nhật tự đổi biểu tượng tên cũ "BẬT HỆ THỐNG LIVE" đã có, không tạo thêm) = `Bat-he-thong-live.cmd` → cửa sổ chờ → `bat-he-thong-live.ps1` → dọn tiến trình cũ (`lib/don-tien-trinh.ps1`: đóng OBS, tắt node/MediaMTX/ffmpeg sót, hỏi trước khi đóng phần mềm lạ giữ cổng; đang phát thì hỏi Y) → `start-all.ps1` (MediaMTX + server chạy ẩn, log ở `logs/`: `server.log`, `server.err.log` (cảnh báo + lỗi), `mediamtx.log`; đặt `LAN_IP` + `MTX_WEBRTCADDITIONALHOSTS`) → OBS đang nén bằng CPU mà máy có card NVIDIA thì tự chuyển sang NVENC (`lib/obs-nen-hinh.ps1`, Daniel chốt 25/12; cài đặt cũ ở `data/sao-luu-obs/`, `.env` `OBS_NVENC=0` để tắt) → mở OBS → mở `/dieu-khien` bằng Edge chế độ ứng dụng. Dừng: `stop-all.ps1` (taskkill cả cây tiến trình).
- Cập nhật từ web (menu ☰ → Cài đặt): `updateService` (`GET/POST /api/update`, POST chỉ máy chính) mở cửa sổ chờ (`-Viec cap-nhat-web`, chạy ẩn `cap-nhat.ps1 -TuWeb`) qua `cmd /c start` (không là con của server nên `stop-all` không tắt nhầm) → cập nhật xong tự chạy `bat-he-thong-live.ps1 -KhongMoTrang`. Trang web chờ `/api/status` (có `version`) tắt rồi bật lại thì tự tải lại.
- **Không mở OBS lúc bật** (Daniel chốt 29/12): `bat-he-thong-live.ps1` và `Show-RunningLive` hỏi `Test-AutoOpenObs` (`lib/mo-obs.ps1`) trước khi mở; thiếu file, chưa chỉnh hoặc file hỏng thì vẫn mở. `Set-ObsNvidiaEncoder` luôn chạy vì chỉ làm được lúc OBS còn đóng.
- `chon-thu-muc.ps1` (hộp chọn thư mục của Windows, 29/12) do server bật khi bấm [Đổi] trên máy chính; in ra 1 dòng JSON rồi thoát.
- `phat-nhac.ps1` (nhạc của tab Âm thanh khi FreeShow đang tắt) do server bật ẩn lúc bấm bài đầu tiên, tự thoát khi đường lệnh đóng.
- `nen-may-chieu.ps1` (cửa sổ máy chiếu của phần mềm) do server bật ẩn, không ai bấm; tự thoát khi server tắt và tự đóng cửa sổ Edge của nó.
