# Biểu tượng Live Nhà Thờ (logo nhà thờ, trước 21/12 tên BẬT HỆ THỐNG LIVE) gọi file này (qua Bat-he-thong-live.cmd):
# 0) dọn tiến trình cũ: đóng OBS, tắt server/MediaMTX/ffmpeg còn sót, giải phóng cổng (Daniel yêu cầu 19/12)
# 1) bật MediaMTX + server web (start-all.ps1)  2) mở OBS
# 3) mở trang điều khiển thành cửa sổ riêng như phần mềm (Edge chế độ ứng dụng: không thanh địa chỉ, không tab).
# Đang phát sóng thì hỏi lại trước khi tắt. -KhongMoTrang: cap-nhat.ps1 -TuWeb gọi (trang điều khiển cũ tự tải lại).
# Bấm biểu tượng thì chạy ẩn, tiến độ hiện ở cửa sổ chờ (man-hinh-cho.ps1, 23/12). Lỗi thì giữ cửa sổ kèm lời nhắn.
param([switch]$KhongMoTrang)
. "$PSScriptRoot\lib\common.ps1"
. "$PSScriptRoot\lib\don-tien-trinh.ps1"
. "$PSScriptRoot\lib\phan-mem.ps1"
Initialize-Log 'bat-he-thong-live'
trap { Stop-WithError "Không bật được hệ thống live: $($_.Exception.Message)" }

$Host.UI.RawUI.WindowTitle = 'Live Nhà Thờ'
Write-Host 'Đang khởi động hệ thống live...' -ForegroundColor Cyan
Write-Host 'Đợi khoảng nửa phút, đừng tắt cửa sổ này.'
Write-Host ''

# Tìm Edge: 2 chỗ cài thường gặp, rồi tới đăng ký của Windows.
function Find-Edge {
    $candidates = @(
        "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
    )
    foreach ($path in $candidates) { if (Test-Path $path) { return $path } }
    $appPath = Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe' -ErrorAction SilentlyContinue
    if ($appPath -and $appPath.'(default)' -and (Test-Path $appPath.'(default)')) { return $appPath.'(default)' }
    return $null
}

# 0. Dọn tiến trình cũ để bật lại cho sạch. Đang phát thì hỏi trước (bật lại sẽ dừng phát).
$stopFirst = Test-LiveStreaming
if ($stopFirst) {
    if (Test-LiveUi) {
        $answer = Read-LiveChoice 'Đang phát sóng' "Mở lại sẽ làm TV mất hình khoảng 1 phút.`nBạn vẫn muốn mở lại?" @('huy=Không, giữ nguyên', 'Y=Mở lại') 'huy'
    } else {
        Write-Warn 'Hệ thống live ĐANG PHÁT SÓNG. Bật lại sẽ dừng phát khoảng 1 phút.'
        $answer = Read-Host 'Gõ Y rồi Enter để vẫn bật lại; chỉ bấm Enter để huỷ'
    }
    if ($answer -notmatch '^[Yy]') {
        Write-Ok 'Đã huỷ, hệ thống live vẫn chạy như cũ.'
        Send-LiveUi 'BAO' @('Đã giữ nguyên', 'Hệ thống live vẫn đang phát như cũ.')
        if (-not (Test-LiveUi)) { Start-Sleep -Seconds 3 }
        exit 0
    }
}
Assert-LiveApps @('node', 'obs')
Set-LiveStep 'don'
if ($stopFirst) { Stop-LiveStream }
Clear-LiveProcesses -IncludeObs
Write-Host ''

# 1. MediaMTX + server web. start-all.ps1 lỗi thì đã tự báo và chờ bấm Enter.
Set-LiveStep 'maychu'
$global:LASTEXITCODE = 0
& "$PSScriptRoot\start-all.ps1"
if ($LASTEXITCODE -ne 0) { exit 1 }

# 2. OBS: mở thu nhỏ, bỏ hộp hỏi "OBS bị tắt bất thường". OBS phải chạy từ đúng thư mục chứa obs64.exe.
Write-Host ''
Set-LiveStep 'obs'
$obsPath = Find-ObsExe
if (Get-Process -Name 'obs64', 'obs32' -ErrorAction SilentlyContinue) {
    Write-Ok 'OBS đang mở sẵn.'
} elseif ($obsPath) {
    Clear-ObsCrashMark
    Start-Process -FilePath $obsPath -ArgumentList '--disable-shutdown-check', '--minimize-to-tray' -WorkingDirectory (Split-Path $obsPath)
    Write-Ok 'Đã mở OBS (thu nhỏ ở góc dưới bên phải màn hình).'
} else {
    Write-Warn 'Không tìm thấy OBS. Hãy mở OBS bằng tay, rồi báo anh Daniel.'
}

# 3. Trang điều khiển
if ($KhongMoTrang) {
    Write-Ok 'Hệ thống live đã bật lại. Trang điều khiển đang mở sẽ tự tải lại.'
    exit 0
}
Set-LiveStep 'trang'
$port = Get-WebPort
$url = 'http://localhost/dieu-khien'
if ($port -ne 80) { $url = "http://localhost:$($port)/dieu-khien" }
$edge = Find-Edge
if ($edge) {
    Start-Process -FilePath $edge -ArgumentList "--app=$url", '--no-first-run'
} else {
    Write-Warn 'Không thấy trình duyệt Edge: mở trang điều khiển bằng trình duyệt mặc định.'
    Start-Process $url
}
Write-Ok 'Đã mở trang điều khiển. Cửa sổ này tự đóng sau 5 giây.'
Send-LiveUi 'XONG'
if (-not (Test-LiveUi)) { Start-Sleep -Seconds 5 }
