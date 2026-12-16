# Biểu tượng BẬT HỆ THỐNG LIVE gọi file này (qua Bat-he-thong-live.cmd):
# 1) bật MediaMTX + server web (start-all.ps1)  2) mở OBS nếu chưa mở
# 3) mở trang điều khiển thành cửa sổ riêng như phần mềm (Edge chế độ ứng dụng: không thanh địa chỉ, không tab).
# Chạy lại không sao: phần nào đang chạy thì bỏ qua. Lỗi thì giữ cửa sổ kèm lời nhắn.
. "$PSScriptRoot\lib\common.ps1"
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

# 1. MediaMTX + server web. start-all.ps1 lỗi thì đã tự báo và chờ bấm Enter.
$global:LASTEXITCODE = 0
& "$PSScriptRoot\start-all.ps1"
if ($LASTEXITCODE -ne 0) { exit 1 }

# 2. OBS: mở thu nhỏ, bỏ hộp hỏi "OBS bị tắt bất thường". OBS phải chạy từ đúng thư mục chứa obs64.exe.
Write-Host ''
$dotEnv = Read-DotEnv
$obsPath = 'C:\Program Files\obs-studio\bin\64bit\obs64.exe'
if ($dotEnv['OBS_PATH']) { $obsPath = $dotEnv['OBS_PATH'] }
if (Get-Process -Name 'obs64', 'obs32' -ErrorAction SilentlyContinue) {
    Write-Ok 'OBS đang mở sẵn.'
} elseif (Test-Path $obsPath) {
    Start-Process -FilePath $obsPath -ArgumentList '--disable-shutdown-check', '--minimize-to-tray' -WorkingDirectory (Split-Path $obsPath)
    Write-Ok 'Đã mở OBS (thu nhỏ ở góc dưới bên phải màn hình).'
} else {
    Write-Warn "Không tìm thấy OBS ở $obsPath. Hãy mở OBS bằng tay, rồi báo anh Daniel."
}

# 3. Trang điều khiển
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
Start-Sleep -Seconds 5
