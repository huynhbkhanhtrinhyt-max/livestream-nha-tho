# Tải FFmpeg (bản "essentials" của Gyan, trên GitHub GyanD/codexffmpeg) vào thư mục ffmpeg\bin của phần mềm.
# Không dùng winget: bộ cài chạy quyền Admin mà máy đã có FFmpeg cài riêng cho 1 tài khoản thì winget từ chối cài (gặp 16/12/2026).
# Máy đã có ffmpeg (cài sẵn, hoặc đã tải lần trước) thì bỏ qua. Chạy lại không sao. Không cần quyền Admin.
# Dùng: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\tai-ffmpeg.ps1 [-Force] [-Version 9.1]
param(
    [switch]$Force,
    # Bản đã thử 16/12/2026: đọc RTSP, đổi tiếng Opus sang AAC, đẩy RTMP (YouTube) và RTMPS (Facebook).
    [string]$Version = '9.1'
)
. "$PSScriptRoot\lib\common.ps1"
Initialize-Log 'tai-ffmpeg'

Update-SessionPath
if (-not $Force -and (Get-Command ffmpeg.exe -ErrorAction SilentlyContinue)) {
    Write-Ok 'Đã có FFmpeg, bỏ qua. (Muốn tải lại thì thêm -Force.)'
    exit 0
}
if (Get-Process -Name 'ffmpeg' -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$LocalFfmpegBin*" }) {
    Stop-WithError 'FFmpeg đang chạy nên không thay được. Chạy scripts\stop-all.ps1 rồi thử lại.'
}

# PowerShell 5.1 mặc định chưa bật TLS 1.2 mà GitHub bắt buộc.
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$zipName = "ffmpeg-$Version-essentials_build.zip"
$url = "https://github.com/GyanD/codexffmpeg/releases/download/$Version/$zipName"
$temp = Join-Path $env:TEMP ('livestream-ffmpeg-' + [guid]::NewGuid().ToString('N'))
try {
    New-Item -ItemType Directory -Path $temp | Out-Null
    Write-Step "Đang tải FFmpeg $Version (khoảng 120 MB, vài phút)..."
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile (Join-Path $temp $zipName)
    Expand-Archive -Path (Join-Path $temp $zipName) -DestinationPath $temp -Force
    $exe = Get-ChildItem -Path $temp -Recurse -Filter 'ffmpeg.exe' | Select-Object -First 1
    if (-not $exe) { throw 'File tải về không có ffmpeg.exe.' }
    New-Item -ItemType Directory -Path $LocalFfmpegBin -Force | Out-Null
    Copy-Item -Path (Join-Path $exe.DirectoryName '*.exe') -Destination $LocalFfmpegBin -Force
} catch {
    Stop-WithError "Không tải được FFmpeg: $($_.Exception.Message)`nKiểm tra internet rồi chạy lại."
} finally {
    if (Test-Path $temp) { Remove-Item -Path $temp -Recurse -Force -ErrorAction SilentlyContinue }
}
if (($env:Path -split ';') -notcontains $LocalFfmpegBin) { $env:Path = "$LocalFfmpegBin;$env:Path" }
Write-Ok "Đã tải FFmpeg $Version vào thư mục ffmpeg."
