# Dọn tiến trình cũ trước khi bật hệ thống live (biểu tượng Live Nhà Thờ) hoặc cập nhật (Daniel yêu cầu 19/12):
# server/MediaMTX/ffmpeg còn sót, OBS đang mở, phần mềm khác đang giữ cổng của hệ thống live.
# Dùng sau common.ps1:  . "$PSScriptRoot\lib\don-tien-trinh.ps1"

# Cổng hệ thống live cần (xem CLAUDE.md, không đổi). UDP 8189 kiểm riêng.
$LiveTcpPorts = @(8889, 8888, 8554, 8443, 9997)
$OurProcessNames = @('node', 'mediamtx', 'ffmpeg')

# Đang có hình (server hoặc MediaMTX báo) = đang phát sóng.
function Test-LiveStreaming {
    try {
        $status = Invoke-RestMethod -UseBasicParsing -TimeoutSec 3 -Uri "http://127.0.0.1:$(Get-WebPort)/api/status"
        if ($status.streamOnline) { return $true }
    } catch { Write-LogLine 'INFO' 'Server web không trả lời (có thể đang tắt).' }
    try {
        $paths = Invoke-RestMethod -UseBasicParsing -TimeoutSec 3 -Uri 'http://127.0.0.1:9997/v3/paths/list'
        if (@($paths.items | Where-Object { $_.online -or $_.ready }).Count -gt 0) { return $true }
    } catch { Write-LogLine 'INFO' 'MediaMTX không trả lời (có thể đang tắt).' }
    return $false
}

# Chạy lệnh ngoài, bỏ qua chữ báo lỗi (vd taskkill khi tiến trình đã tắt).
function Invoke-Quiet([string]$FilePath, [string[]]$Arguments) {
    $ErrorActionPreference = 'Continue'
    & $FilePath @Arguments 2>&1 | Out-Null
}

function Stop-ProcessTree([int]$ProcessId) {
    Invoke-Quiet 'taskkill.exe' @('/PID', "$ProcessId", '/T', '/F')
}

# Chờ tiến trình tự tắt, tối đa $Seconds giây. Trả $true nếu đã tắt hết.
function Wait-ProcessExit([int[]]$Ids, [int]$Seconds) {
    $deadline = (Get-Date).AddSeconds($Seconds)
    while ((Get-Date) -lt $deadline) {
        if (-not (Get-Process -Id $Ids -ErrorAction SilentlyContinue)) { return $true }
        Start-Sleep -Milliseconds 500
    }
    return -not (Get-Process -Id $Ids -ErrorAction SilentlyContinue)
}

# OBS mở bằng --minimize-to-tray nằm ở khay: không có cửa sổ chính nên CloseMainWindow và taskkill (không /F) không tới
# (thử 20/12: chờ hết 15 giây rồi phải buộc tắt, thay đổi chưa lưu trong OBS có thể mất). Gửi WM_CLOSE vào cửa sổ ẩn
# "OBS ..." thì OBS đóng như bấm X và tự lưu cảnh.
if (-not ('LiveObsWindow' -as [type])) {
    Add-Type @'
using System; using System.Runtime.InteropServices; using System.Text;
public static class LiveObsWindow {
    delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr lParam);
    [DllImport("user32.dll")] static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int max);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
    public static int Close(uint processId) {
        int sent = 0;
        EnumWindows((hWnd, lParam) => {
            uint owner;
            GetWindowThreadProcessId(hWnd, out owner);
            if (owner != processId) return true;
            StringBuilder title = new StringBuilder(256);
            GetWindowText(hWnd, title, 256);
            if (title.ToString().StartsWith("OBS ")) { PostMessage(hWnd, 0x0010, IntPtr.Zero, IntPtr.Zero); sent++; }
            return true;
        }, IntPtr.Zero);
        return sent;
    }
}
'@
}

# Đang phát mà người dùng vẫn muốn mở lại: dừng phát tử tế trước, không thì OBS hiện hộp hỏi rồi bị buộc tắt.
# Máy chính đăng nhập trang điều khiển không cần PIN. Không dừng được thì thôi, Stop-Obs vẫn đóng OBS như cũ.
function Stop-LiveStream {
    $api = "http://127.0.0.1:$(Get-WebPort)/api"
    try {
        Write-Step 'Đang dừng phát...'
        $login = Invoke-RestMethod -UseBasicParsing -TimeoutSec 5 -Method Post -Uri "$api/control/login" -ContentType 'application/json' -Body '{"deviceName":"Live Nha Tho"}'
        Invoke-RestMethod -UseBasicParsing -TimeoutSec 15 -Method Post -Uri "$api/obs/stream/stop" -Headers @{ Authorization = "Bearer $($login.token)" } | Out-Null
        Start-Sleep -Seconds 1
    } catch { Write-LogLine 'WARN' "Chưa dừng phát được trước khi đóng OBS: $($_.Exception.Message)" }
}

# OBS bị tắt ngang để lại file rỗng .sentinel\run_…: lần mở sau OBS hiện hộp "Safe Mode" và đứng chờ người bấm (gặp 23/12).
# OBS 33 đã bỏ --disable-shutdown-check nên xoá dấu đó trước khi mở (Daniel duyệt 23/12; server: lib/obsCrashMark.ts).
function Clear-ObsCrashMark {
    if (Get-Process -Name 'obs64', 'obs32' -ErrorAction SilentlyContinue) { return }
    Get-ChildItem -Path (Join-Path $env:APPDATA 'obs-studio\.sentinel') -Filter 'run_*' -File -Force -ErrorAction SilentlyContinue |
        Where-Object { $_.Length -eq 0 } | ForEach-Object {
            Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue
            Write-LogLine 'INFO' 'Lần trước OBS bị tắt ngang: đã xoá dấu để OBS không hiện hộp Safe Mode.'
        }
}

# Đóng OBS như bấm nút X (OBS tự lưu cảnh). OBS hiện hộp hỏi thì người dùng trả lời trên OBS.
# Sau 15 giây chưa tắt (OBS treo) thì buộc tắt.
function Stop-Obs {
    $obs = @(Get-Process -Name 'obs64', 'obs32' -ErrorAction SilentlyContinue)
    if ($obs.Count -eq 0) { return }
    Write-Step 'OBS đang mở: đang đóng OBS để mở lại cho sạch (nếu OBS hỏi gì thì trả lời trên OBS)...'
    foreach ($process in $obs) {
        if ($process.MainWindowHandle -ne [IntPtr]::Zero) { [void]$process.CloseMainWindow() }
        else { [void][LiveObsWindow]::Close([uint32]$process.Id) } # OBS đang ở khay
        Invoke-Quiet 'taskkill.exe' @('/PID', "$($process.Id)")
    }
    $ids = @($obs | ForEach-Object { $_.Id })
    if (-not (Wait-ProcessExit $ids 15)) {
        # Hay gặp khi đang phát (OBS hiện hộp hỏi). Người dùng không phải làm gì nên chỉ ghi nhật ký, không báo vàng.
        Write-LogLine 'WARN' 'OBS không tự đóng sau 15 giây: buộc tắt.'
        Stop-Process -Id $ids -Force -ErrorAction SilentlyContinue
        [void](Wait-ProcessExit $ids 5)
    }
    Write-Ok 'Đã đóng OBS.'
}

# Phần mềm lạ đang giữ cổng: hỏi người dùng, đóng nhẹ nhàng (để phần mềm đó hỏi lưu), không được thì hỏi buộc tắt.
function Close-ForeignApp($Process, [string]$PortText) {
    if (Test-LiveUi) {
        Write-LogLine 'WARN' "$($Process.ProcessName) đang giữ cổng $PortText."
        $answer = Read-LiveChoice 'Cần đóng 1 phần mềm khác' "Phần mềm '$($Process.ProcessName)' đang chiếm chỗ của Live Nhà Thờ.`nNếu nó hỏi lưu thì chọn Lưu (Save)." @('dong=Đóng phần mềm đó', 'K=Bỏ qua') 'K'
    } else {
        Write-Warn "Phần mềm '$($Process.ProcessName)' đang dùng cổng $PortText mà hệ thống live cần."
        $answer = Read-Host 'Bấm Enter để đóng phần mềm đó (nếu nó hỏi lưu thì chọn Lưu/Save), hoặc gõ K rồi Enter để bỏ qua'
    }
    if ($answer -match '^[Kk]') { return }
    [void]$Process.CloseMainWindow()
    if (Wait-ProcessExit @($Process.Id) 30) { Write-Ok "Đã đóng $($Process.ProcessName)."; return }
    if (Test-LiveUi) {
        $force = Read-LiveChoice "'$($Process.ProcessName)' chưa đóng" 'Có thể nó đang chờ bạn bấm Lưu. Lưu xong thì bấm Tiếp.' @('tiep=Tiếp', 'T=Buộc tắt') 'tiep'
    } else {
        $force = Read-Host "$($Process.ProcessName) chưa đóng (có thể đang chờ bạn bấm Lưu). Lưu xong bấm Enter; gõ T rồi Enter để buộc tắt"
    }
    if ($force -match '^[Tt]') {
        Stop-Process -Id $Process.Id -Force -ErrorAction SilentlyContinue
        Write-Ok "Đã tắt $($Process.ProcessName)."
    }
}

# Ai đang giữ các cổng của hệ thống live: trả danh sách @{ Id; Port }.
function Get-PortOwners {
    $owners = @()
    foreach ($port in (@(Get-WebPort) + $LiveTcpPorts)) {
        foreach ($conn in @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)) {
            $owners += @{ Id = [int]$conn.OwningProcess; Port = "$port" }
        }
    }
    foreach ($udp in @(Get-NetUDPEndpoint -LocalPort 8189 -ErrorAction SilentlyContinue)) {
        $owners += @{ Id = [int]$udp.OwningProcess; Port = '8189 (UDP)' }
    }
    return $owners
}

# Tắt hết những gì có thể làm kẹt lần bật mới: OBS (tuỳ chọn), server + MediaMTX đã lưu PID, tiến trình sót, cổng bị giữ.
function Clear-LiveProcesses([switch]$IncludeObs) {
    if ($IncludeObs) { Stop-Obs }
    & (Join-Path $LiveRoot 'scripts\stop-all.ps1')

    # Tiến trình sót (mất file PID, hoặc bật tay): MediaMTX/FFmpeg của phần mềm, server node chạy từ thư mục phần mềm.
    $stray = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
            ($_.Name -eq 'mediamtx.exe') -or
            ($_.Name -eq 'ffmpeg.exe' -and ("$($_.ExecutablePath)" -like "$LiveRoot*" -or "$($_.CommandLine)" -like '*127.0.0.1:8554*')) -or
            ($_.Name -eq 'node.exe' -and "$($_.CommandLine)" -like '*server*index.ts*' -and "$($_.CommandLine)$($_.ExecutablePath)" -like "*$LiveRoot*")
        })
    foreach ($process in $stray) {
        Stop-ProcessTree $process.ProcessId
        Write-Ok "Đã tắt $($process.Name) còn sót (số $($process.ProcessId))."
    }

    foreach ($owner in (Get-PortOwners)) {
        $process = Get-Process -Id $owner.Id -ErrorAction SilentlyContinue
        if (-not $process) { continue }
        if ($owner.Id -eq 4) {
            Write-Warn "Cổng $($owner.Port) đang bị Windows giữ (IIS hoặc dịch vụ web). Nếu bật không được: mở file .env, thêm dòng PORT=3000."
        } elseif ($OurProcessNames -contains $process.ProcessName) {
            Stop-ProcessTree $owner.Id
            Write-Ok "Đã tắt $($process.ProcessName) đang giữ cổng $($owner.Port)."
        } else {
            Close-ForeignApp $process $owner.Port
        }
    }
}
