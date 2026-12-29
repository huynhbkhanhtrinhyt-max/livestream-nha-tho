# Biểu tượng Live Nhà Thờ (logo nhà thờ, trước 21/12 tên BẬT HỆ THỐNG LIVE) gọi file này (qua Bat-he-thong-live.cmd):
# 0) dọn tiến trình cũ: đóng OBS, tắt server/MediaMTX/ffmpeg còn sót, giải phóng cổng (Daniel yêu cầu 19/12)
# 1) bật MediaMTX + server web (start-all.ps1)  2) mở OBS
# 3) mở trang điều khiển thành cửa sổ riêng như phần mềm (Open-ControlPage trong lib\cua-so.ps1).
# Phần mềm đang mở sẵn và chạy tốt thì man-hinh-cho.ps1 đã đưa cửa sổ lên rồi, không gọi tới file này (Daniel chốt 24/12).
# Đang phát sóng thì hỏi lại trước khi tắt. -KhongMoTrang: cap-nhat.ps1 -TuWeb gọi (trang điều khiển cũ tự tải lại).
# Bấm biểu tượng thì chạy ẩn, tiến độ hiện ở cửa sổ chờ (man-hinh-cho.ps1, 23/12). Lỗi thì giữ cửa sổ kèm lời nhắn.
param([switch]$KhongMoTrang)
. "$PSScriptRoot\lib\common.ps1"
. "$PSScriptRoot\lib\don-tien-trinh.ps1"
. "$PSScriptRoot\lib\phan-mem.ps1"
. "$PSScriptRoot\lib\cua-so.ps1"
. "$PSScriptRoot\lib\obs-nen-hinh.ps1"
. "$PSScriptRoot\lib\mo-obs.ps1"
Initialize-Log 'bat-he-thong-live'
trap { Stop-WithError "Không bật được hệ thống live: $($_.Exception.Message)" }

$Host.UI.RawUI.WindowTitle = 'Live Nhà Thờ'
Write-Host 'Đang khởi động hệ thống live...' -ForegroundColor Cyan
Write-Host 'Đợi khoảng nửa phút, đừng tắt cửa sổ này.'
Write-Host ''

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
# Chỉ máy đang viết code (nhánh khác main): màn hình điều khiển cũ hơn code thì dựng lại, để không mở nhầm bản cũ (24/12).
Update-DevWeb
Write-Host ''

# 1. MediaMTX + server web. start-all.ps1 lỗi thì đã tự báo và chờ bấm Enter.
Set-LiveStep 'maychu'
$global:LASTEXITCODE = 0
& "$PSScriptRoot\start-all.ps1"
if ($LASTEXITCODE -ne 0) { exit 1 }

# 2. OBS
Write-Host ''
Set-LiveStep 'obs'
# Máy có card NVIDIA mà OBS đang nén bằng CPU thì tự chuyển sang card (Daniel chốt 25/12). Phải làm lúc OBS còn đóng.
Set-ObsNvidiaEncoder
if (Test-AutoOpenObs) { Open-LiveObs } else { Write-Ok 'Chưa mở OBS (Cài đặt đang tắt "Tự mở OBS"). Bấm phát thì phần mềm tự mở.' }

# 3. Trang điều khiển
if ($KhongMoTrang) {
    Write-Ok 'Hệ thống live đã bật lại. Màn hình điều khiển đang mở sẽ tự mở lại.'
    exit 0
}
Set-LiveStep 'trang'
# Cửa sổ của lần trước không nối lại được (phiên cũ đã hết): đóng đi để trên taskbar chỉ có 1 cửa sổ (Daniel chốt 24/12).
Close-ControlWindows @($ControlTitle, $ControlClosedTitle)
Open-ControlPage
Write-Ok 'Đã mở màn hình điều khiển. Cửa sổ này tự đóng sau 5 giây.'
Send-LiveUi 'XONG'
if (-not (Test-LiveUi)) { Start-Sleep -Seconds 5 }
