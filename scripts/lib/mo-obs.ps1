# Mở OBS nếu đang tắt: dùng lúc bật hệ thống (bat-he-thong-live.ps1) và lúc bấm biểu tượng khi phần mềm đang chạy sẵn (cua-so.ps1).
# Không có OBS thì khung Xem live không có hình, không thấy slide (Daniel yêu cầu 27/12).
# Dùng sau common.ps1:  . "$PSScriptRoot\lib\mo-obs.ps1"; Open-LiveObs

function Test-ObsRunning { return [bool](Get-Process -Name 'obs64', 'obs32' -ErrorAction SilentlyContinue) }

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
