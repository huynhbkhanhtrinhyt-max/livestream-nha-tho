# Bật hệ thống live: MediaMTX + server web chạy ẩn, log nằm trong thư mục logs\.
# Biểu tượng Live Nhà Thờ gọi qua bat-he-thong-live.ps1. Chạy lại không sao: phần nào đang chạy thì bỏ qua.
# Tắt: trên trang điều khiển (menu > Tắt hệ thống live), hoặc scripts\stop-all.ps1
. "$PSScriptRoot\lib\common.ps1"
. "$PSScriptRoot\lib\don-nhat-ky.ps1"
Initialize-Log 'start-all'
Limit-LogFolder $LogDir
Write-Step 'Đang khởi động hệ thống live...'
Update-SessionPath

$port = Get-WebPort
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    Stop-WithError 'Máy chưa có Node.js. Bấm đúp Cai-dat.cmd để cài.'
}
if (-not (Test-Path (Join-Path $LiveRoot 'node_modules')) -or -not (Test-Path (Join-Path $LiveRoot 'web\dist\index.html'))) {
    Stop-WithError 'Phần mềm chưa cài xong. Mở thư mục C:\LiveStream\scripts, bấm đúp Cap-nhat.cmd rồi thử lại.'
}

# 1. IP mạng nội bộ: TV dùng IP này để xem; MediaMTX cần biết để TV nối được WebRTC.
$ip = Get-LanIp
if ($ip) {
    $env:LAN_IP = $ip
    $env:MTX_WEBRTCADDITIONALHOSTS = $ip
    Write-Ok "IP máy chính: $ip"
} else {
    Write-Warn 'Không tìm thấy IP mạng nội bộ (máy chưa cắm dây mạng hoặc chưa vào wifi?). TV các tầng sẽ không xem được.'
}

# Bấm biểu tượng lần sau thì so với IP này để biết máy đã đổi mạng chưa (lib\cua-so.ps1).
Set-Content -Path (Join-Path $LogDir 'lan-ip.txt') -Value "$ip" -Encoding ASCII

# 2. ffmpeg: cần cho bản tiếng AAC (TV không có WebRTC) và cho Facebook/YouTube.
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
    Write-Warn 'Chưa có FFmpeg: TV không có WebRTC và Facebook/YouTube sẽ không chạy. Bấm đúp lại Cai-dat.cmd (trong thư mục scripts) để cài.'
}

# 3. MediaMTX (nhận hình từ OBS, phát tới TV)
$mtxExe = Join-Path $LiveRoot 'mediamtx\mediamtx.exe'
if (-not (Test-Path $mtxExe)) {
    Stop-WithError 'Chưa có mediamtx.exe. Chạy scripts\tai-mediamtx.ps1 trước.'
}
if (Get-SavedProcess 'mediamtx' @('mediamtx')) {
    Write-Ok 'MediaMTX đang chạy sẵn: bỏ qua.'
} elseif (Test-PortListening 9997) {
    if (Wait-Http 'http://127.0.0.1:9997/v3/paths/list' 2) { Write-Warn 'Có MediaMTX khác đang chạy (không do script này bật): dùng luôn.' }
    else { Stop-WithError 'Cổng 9997 đang bị chương trình khác dùng. Khởi động lại máy rồi thử lại.' }
} else {
    $mediamtx = Start-Process -FilePath $mtxExe -ArgumentList 'mediamtx.yml' -WorkingDirectory (Split-Path $mtxExe) `
        -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $LogDir 'mediamtx.log') -RedirectStandardError (Join-Path $LogDir 'mediamtx.err.log')
    Save-Pid 'mediamtx' $mediamtx.Id
    if (-not (Wait-Http 'http://127.0.0.1:9997/v3/paths/list' 15)) {
        Stop-WithError 'MediaMTX không chạy được. Xem file logs\mediamtx.log'
    }
    Write-Ok 'Đã bật MediaMTX.'
}

# 4. Server web (trang xem, trang điều khiển, API)
$statusUrl = "http://127.0.0.1:$($port)/api/status"
if (Get-SavedProcess 'server' @('cmd', 'node')) {
    Write-Ok 'Màn hình điều khiển đang chạy sẵn: bỏ qua.'
} elseif (Test-PortListening $port) {
    if (Wait-Http $statusUrl 2) { Write-Warn "Màn hình điều khiển đang chạy sẵn ở cổng $($port): dùng luôn." }
    else { Stop-WithError "Cổng $($port) đang bị chương trình khác dùng. Mở file .env, thêm dòng PORT=3000 rồi chạy lại." }
} else {
    $server = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npm start' -WorkingDirectory $LiveRoot `
        -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $LogDir 'server.log') -RedirectStandardError (Join-Path $LogDir 'server.err.log')
    Save-Pid 'server' $server.Id
    if (-not (Wait-Http $statusUrl 40)) {
        Stop-WithError 'Màn hình điều khiển không chạy được. Xem file logs\server.log và logs\server.err.log'
    }
    Write-Ok 'Đã bật màn hình điều khiển.'
}

$portSuffix = ''
if ($port -ne 80) { $portSuffix = ":$port" }
Write-Host ''
Write-Ok 'Hệ thống live đã sẵn sàng.'
if ($ip) { Write-Ok "Link xem live cho TV/điện thoại: http://$($ip)$portSuffix" }
Write-Step "Màn hình điều khiển trên máy này: http://localhost$portSuffix/dieu-khien"
