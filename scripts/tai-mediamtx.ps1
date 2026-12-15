# Tải mediamtx.exe về thư mục mediamtx\ (đúng phiên bản mà mediamtx\mediamtx.yml được làm theo).
# Chạy lại không sao: đã có thì bỏ qua. Cai-dat.ps1 (T10) cũng gọi script này.
# Dùng: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\tai-mediamtx.ps1 [-Force] [-Version latest]
param(
    [switch]$Force,
    # Giữ đúng bản v1.22.1: bản mới hơn có thể đổi tên khoá trong mediamtx.yml.
    [string]$Version = 'v1.22.1'
)
. "$PSScriptRoot\lib\common.ps1"
Initialize-Log 'tai-mediamtx'

$target = Join-Path $LiveRoot 'mediamtx\mediamtx.exe'
if ((Test-Path $target) -and -not $Force) {
    Write-Ok 'Đã có MediaMTX, bỏ qua. (Muốn tải lại thì thêm -Force.)'
    exit 0
}
if (Get-Process -Name 'mediamtx' -ErrorAction SilentlyContinue) {
    Stop-WithError 'MediaMTX đang chạy nên không thay được. Chạy scripts\stop-all.ps1 rồi thử lại.'
}

# PowerShell 5.1 mặc định chưa bật TLS 1.2 mà GitHub bắt buộc.
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$temp = Join-Path $env:TEMP ('livestream-mediamtx-' + [guid]::NewGuid().ToString('N'))
try {
    if ($Version -eq 'latest') {
        $release = Invoke-RestMethod -UseBasicParsing -Uri 'https://api.github.com/repos/bluenviron/mediamtx/releases/latest' -Headers @{ 'User-Agent' = 'LiveStream-setup' }
        $Version = $release.tag_name
        Write-Warn "Đang tải bản mới nhất ($Version): có thể không khớp mediamtx.yml (làm cho bản v1.22.1)."
    }
    $zipName = "mediamtx_$($Version)_windows_amd64.zip"
    $url = "https://github.com/bluenviron/mediamtx/releases/download/$Version/$zipName"
    New-Item -ItemType Directory -Path $temp | Out-Null
    Write-Step "Đang tải MediaMTX $Version (khoảng 30 MB)..."
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile (Join-Path $temp $zipName)
    Expand-Archive -Path (Join-Path $temp $zipName) -DestinationPath $temp -Force
    Copy-Item -Path (Join-Path $temp 'mediamtx.exe') -Destination $target -Force
} catch {
    Stop-WithError "Không tải được MediaMTX: $($_.Exception.Message)`nKiểm tra internet rồi chạy lại."
} finally {
    if (Test-Path $temp) { Remove-Item -Path $temp -Recurse -Force -ErrorAction SilentlyContinue }
}
Write-Ok "Đã tải MediaMTX $Version vào thư mục mediamtx."
