# Mở OBS nếu đang tắt: dùng lúc bật hệ thống (bat-he-thong-live.ps1) và lúc bấm biểu tượng khi phần mềm đang chạy sẵn (cua-so.ps1).
# Không có OBS thì khung Xem live không có hình, không thấy slide (Daniel yêu cầu 27/12).
# Dùng sau common.ps1:  . "$PSScriptRoot\lib\mo-obs.ps1"; Open-LiveObs

function Test-ObsRunning { return [bool](Get-Process -Name 'obs64', 'obs32' -ErrorAction SilentlyContinue) }

# Công tắc "Tự mở OBS khi bật phần mềm" trong Cài đặt (Daniel chốt 29/12), server lưu ở data\settings.json. Chưa có file, chưa chỉnh bao giờ hoặc
# file hỏng thì vẫn mở như cũ. Tắt thì vào chỉ xem slide, bấm phát trên màn hình điều khiển mới mở OBS.
function Test-AutoOpenObs {
    $file = Join-Path $LiveRoot 'data\settings.json'
    if (-not (Test-Path -LiteralPath $file)) { return $true }
    try { return (Get-Content -LiteralPath $file -Raw -Encoding UTF8 | ConvertFrom-Json).autoOpenObs -ne $false } catch { return $true }
}

# Mở thu nhỏ, bỏ hộp hỏi "OBS bị tắt bất thường". OBS phải chạy từ đúng thư mục chứa obs64.exe.
function Open-LiveObs {
    if (Test-ObsRunning) { Write-Ok 'OBS đang mở sẵn.'; return }
    # Chỉ nạp khi thật sự phải mở, để bấm biểu tượng lúc mọi thứ đang chạy vẫn lên cửa sổ ngay.
    . "$PSScriptRoot\phan-mem.ps1"
    . "$PSScriptRoot\don-tien-trinh.ps1"
    $obsPath = Find-ObsExe
    if (-not $obsPath) { Write-Warn 'Không tìm thấy OBS. Hãy mở OBS bằng tay, rồi báo anh Daniel.'; return }
    Clear-ObsCrashMark
    Start-Process -FilePath $obsPath -ArgumentList '--disable-shutdown-check', '--minimize-to-tray' -WorkingDirectory (Split-Path $obsPath)
    Write-Ok 'Đã mở OBS (thu nhỏ ở góc dưới bên phải màn hình).'
}
