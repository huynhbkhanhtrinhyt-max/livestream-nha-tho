# Phát hình thử (sọc màu + tiếng bíp 440 Hz) vào MediaMTX khi chưa có OBS/camera. Bấm Ctrl+C để dừng.
# Cần: start-all.ps1 đã chạy (MediaMTX đang chạy) và ffmpeg đã cài.
. "$PSScriptRoot\lib\common.ps1"
Initialize-Log 'test-stream'

if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
    Stop-WithError 'Chưa có ffmpeg. Cài bằng lệnh: winget install Gyan.FFmpeg (rồi mở lại cửa sổ PowerShell).'
}
if (-not (Test-PortListening 8554)) {
    Stop-WithError 'MediaMTX chưa chạy. Chạy scripts\start-all.ps1 trước.'
}

$ip = Get-LanIp
if (-not $ip) { $ip = '<IP máy chính>' }
Write-Ok 'Đang phát hình thử vào MediaMTX (sọc màu + tiếng bíp). Bấm Ctrl+C để dừng.'
Write-Step "Xem thử trên laptop/điện thoại khác: http://$($ip):8889/live"

# Lệnh theo kế hoạch T2. Thêm -rtsp_transport tcp vì MediaMTX chỉ nhận RTSP qua TCP (rtspTransports: [tcp]).
& ffmpeg -hide_banner -loglevel warning -stats -re `
    -f lavfi -i testsrc2=size=1280x720:rate=30 -f lavfi -i sine=frequency=440 `
    -c:v libx264 -profile:v baseline -bf 0 -g 60 -tune zerolatency -b:v 2500k `
    -c:a libopus -ar 48000 `
    -rtsp_transport tcp -f rtsp rtsp://127.0.0.1:8554/live
