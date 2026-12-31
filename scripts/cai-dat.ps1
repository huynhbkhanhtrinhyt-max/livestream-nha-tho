# Cài máy chính "Live Nhà Thờ" (cần quyền Admin, Cai-dat.cmd gọi file này). Chạy lại nhiều lần không sao.
# 1) Cài Git, Node.js, OBS (winget)  2) Tải code về C:\LiveStream, nhánh main  3) Tạo .env
# 4) Tải MediaMTX, FFmpeg  5) npm ci + build  6) Mở tường lửa  7) Bật OBS WebSocket  8) Tạo biểu tượng Live Nhà Thờ (logo nhà thờ; Desktop + thư mục phần mềm).
# KHÔNG đăng ký tự chạy khi bật máy. Stream key Facebook/YouTube: nhập trên trang điều khiển (menu > Cài đặt); chữ màn chờ: thẻ Màn chờ trên TV.
# File này chạy được khi đứng một mình (Cai-dat.cmd tải về thư mục tạm), nên phần đầu chưa dùng lib\common.ps1.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$RepoUrl = 'https://github.com/huynhbkhanhtrinhyt-max/livestream-nha-tho.git'
$RawUrl = 'https://raw.githubusercontent.com/huynhbkhanhtrinhyt-max/livestream-nha-tho/main'
$InstallDir = 'C:\LiveStream'
$ObsExe = 'C:\Program Files\obs-studio\bin\64bit\obs64.exe'
$script:LogFile = Join-Path $env:TEMP 'livestream-cai-dat.log'

# --- Bản rút gọn các hàm của lib\common.ps1 (lúc này máy chưa có code). Sau bước 2 sẽ nạp bản đầy đủ. ---
# Cửa sổ chờ có logo (man-hinh-cho.ps1) chạy file này ẩn: bản rút gọn của lib\giao-dien.ps1.
$UiFile = $env:LIVE_GIAO_DIEN
function Send-LiveUi([string]$Kind, [string[]]$Fields = @()) {
    if (-not $UiFile) { return }
    $line = (@($Kind) + @($Fields | ForEach-Object { ("$_" -replace "`r", '' -replace "`t", ' ') -replace "`n", [string][char]0x2028 })) -join "`t"
    for ($try = 0; $try -lt 5; $try++) {
        try { [IO.File]::AppendAllText($UiFile, "$line`n", (New-Object Text.UTF8Encoding $false)); return } catch { Start-Sleep -Milliseconds 40 }
    }
}
function Set-LiveStep([string]$Id) { Send-LiveUi 'BUOC' @($Id) }
# Cai-dat.cmd chạy ẩn (LIVE_AN, 31/12): lỗi trước khi có cửa sổ chờ (vd bấm No ở hộp xin quyền) thì hiện hộp thông báo.
function Wait-LiveEnter { if (-not $UiFile -and -not $env:LIVE_AN) { Read-Host 'Bấm Enter để đóng' | Out-Null } }
function Write-LogLine([string]$Level, [string]$Message) {
    Send-LiveUi 'DONG' @($Level, $Message)
    if (-not $script:LogFile) { return }
    $line = '{0} [{1}] {2}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Level, $Message
    Add-Content -Path $script:LogFile -Value $line -Encoding UTF8
}
function Write-Step([string]$Message) { Write-Host $Message; Write-LogLine 'INFO' $Message; Send-LiveUi 'NOI' @($Message) }
function Write-Ok([string]$Message) { Write-Host $Message -ForegroundColor Green; Write-LogLine 'OK' $Message }
function Write-Warn([string]$Message) { Write-Host $Message -ForegroundColor Yellow; Write-LogLine 'WARN' $Message; Send-LiveUi 'CANH' @($Message) }
function Stop-WithError([string]$Message) {
    Write-Host ''
    Write-Host $Message -ForegroundColor Red
    Write-LogLine 'ERROR' $Message
    Write-Host 'Hãy chụp màn hình này gửi anh Daniel.' -ForegroundColor Red
    Send-LiveUi 'LOI' @("$Message`nHãy chụp màn hình này gửi anh Daniel.")
    if (-not $UiFile -and $env:LIVE_AN) { [void](New-Object -ComObject WScript.Shell).Popup($Message, 0, 'Cài đặt Live Nhà Thờ', 48) }
    Wait-LiveEnter
    exit 1
}
function Update-SessionPath {
    $parts = @()
    foreach ($scope in 'Machine', 'User') { $parts += ([Environment]::GetEnvironmentVariable('Path', $scope) -split ';') }
    $parts += ($env:Path -split ';')
    $env:Path = (($parts | Where-Object { $_ } | Select-Object -Unique) -join ';')
}
function Invoke-Native([string]$FilePath, [string[]]$Arguments) {
    Write-LogLine 'RUN' "$FilePath $($Arguments -join ' ')"
    $ErrorActionPreference = 'Continue'
    & $FilePath @Arguments 2>&1 | ForEach-Object { $line = "$_"; Write-Host $line; Write-LogLine 'OUT' $line }
    $code = $LASTEXITCODE
    Write-LogLine 'RUN' "mã thoát $code"
    return $code
}
# Script con (tai-mediamtx, open-firewall...) đã tự báo lỗi và chờ bấm Enter: ở đây chỉ cần dừng.
function Assert-StepOk([string]$Name) {
    if ($LASTEXITCODE -ne 0) { Write-LogLine 'ERROR' "$Name lỗi (mã $LASTEXITCODE)"; exit 1 }
}
trap { Stop-WithError "Cài đặt bị lỗi: $($_.Exception.Message)" }

# Cửa sổ chờ có logo: nằm cạnh file này, không thì tải từ GitHub về thư mục tạm. Không có thì trả $null (cài bằng cửa sổ đen).
# Máy đã cài bản trước 23/12 (chưa có lib\giao-dien.ps1): dùng cửa sổ đen, vì các bước sau chạy script cũ, hỏi bằng Read-Host.
function Get-UiScript {
    if ((Test-Path "$InstallDir\.git") -and -not (Test-Path "$InstallDir\scripts\lib\giao-dien.ps1")) { return $null }
    $near = Join-Path $PSScriptRoot 'man-hinh-cho.ps1'
    if (Test-Path $near) { return $near }
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $folder = Join-Path $env:TEMP 'livestream-cua-so-cho'
        New-Item -ItemType Directory -Path $folder -Force | Out-Null
        foreach ($file in 'scripts/man-hinh-cho.ps1', 'scripts/man-hinh-cho-ve.ps1', 'scripts/man-hinh-cho.xaml', 'web/public/logo-nha-tho.png') {
            Invoke-WebRequest -UseBasicParsing -Uri "$RawUrl/$file" -OutFile (Join-Path $folder (Split-Path $file -Leaf))
        }
        return (Join-Path $folder 'man-hinh-cho.ps1')
    } catch { Write-LogLine 'WARN' "Không tải được cửa sổ chờ: $($_.Exception.Message)"; return $null }
}

$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host 'Cần quyền quản trị (Admin): bấm "Yes" khi Windows hỏi.' -ForegroundColor Yellow
    $window = Get-UiScript
    if ($window) {
        try { Start-Process powershell.exe -Verb RunAs -WindowStyle Hidden -ArgumentList "-NoProfile -STA -ExecutionPolicy Bypass -File `"$window`" -Viec cai-dat -KichBan `"$PSCommandPath`"" }
        catch { Stop-WithError 'Chưa được cấp quyền Admin nên chưa cài được. Bấm đúp lại Cai-dat.cmd và bấm "Yes".' }
        exit
    }
    # Mở qua cmd.exe: cửa sổ PowerShell Admin mở thẳng dùng font Lucida Console, thiếu chữ ư, ơ, ấ… (hiện ô vuông).
    try { Start-Process cmd.exe -Verb RunAs -ArgumentList "/c powershell -NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`"" }
    catch { Stop-WithError 'Chưa được cấp quyền Admin nên chưa cài được. Bấm đúp lại Cai-dat.cmd và bấm "Yes".' }
    exit
}

$Host.UI.RawUI.WindowTitle = 'Cài đặt Live Nhà Thờ'
Write-Host '=== CÀI ĐẶT LIVE NHÀ THỜ ===' -ForegroundColor Cyan
Write-Step 'Mất khoảng 10-20 phút, cần internet. Đừng tắt cửa sổ này.'

# 1. Phần mềm cần có
Write-Step ''
Set-LiveStep 'b1'
Write-Step 'Bước 1/8: Cài Git, Node.js, OBS...'
Update-SessionPath
function Test-NodeOk {
    $node = Get-Command node.exe -ErrorAction SilentlyContinue
    if (-not $node) { return $false }
    $version = [string](& $node.Source --version)
    return ([int]($version.TrimStart('v').Split('.')[0]) -ge 22)
}
$apps = @(
    @{ Id = 'Git.Git'; Name = 'Git'; Link = 'https://git-scm.com/download/win'; Test = { [bool](Get-Command git.exe -ErrorAction SilentlyContinue) } },
    @{ Id = 'OpenJS.NodeJS.LTS'; Name = 'Node.js (bản 22 trở lên)'; Link = 'https://nodejs.org (bản LTS)'; Test = { Test-NodeOk } },
    @{ Id = 'OBSProject.OBSStudio'; Name = 'OBS Studio'; Link = 'https://obsproject.com'; Test = { Test-Path $ObsExe } }
)
$missing = @($apps | Where-Object { -not (& $_.Test) })
if ($missing.Count -gt 0 -and -not (Get-Command winget.exe -ErrorAction SilentlyContinue)) {
    # Windows mới cài đôi khi chưa bật winget cho tài khoản này.
    try { Add-AppxPackage -RegisterByFamilyName -MainPackage Microsoft.DesktopAppInstaller_8wekyb3d8bbwe } catch { Write-LogLine 'WARN' "Chưa bật được winget: $($_.Exception.Message)" }
    Update-SessionPath
}
foreach ($app in $missing) {
    if (-not (Get-Command winget.exe -ErrorAction SilentlyContinue)) { break }
    Write-Step "Đang cài $($app.Name) (vài phút)..."
    Invoke-Native 'winget' @('install', '--id', $app.Id, '-e', '--source', 'winget', '--silent', '--accept-package-agreements', '--accept-source-agreements') | Out-Null
    Update-SessionPath
}
$stillMissing = @($apps | Where-Object { -not (& $_.Test) })
if ($stillMissing.Count -gt 0) {
    Write-Warn 'Chưa cài tự động được các phần mềm sau. Tải về cài bằng tay rồi bấm đúp lại Cai-dat.cmd:'
    foreach ($app in $stillMissing) { Write-Warn "  - $($app.Name): $($app.Link)" }
    Stop-WithError 'Thiếu phần mềm nên chưa cài tiếp được.'
}
Write-Ok 'Đã có đủ Git, Node.js, OBS.'

# 2. Code của phần mềm (bản chính "main")
Write-Step ''
Set-LiveStep 'b2'
Write-Step "Bước 2/8: Tải phần mềm Live Nhà Thờ về $InstallDir..."
if (Test-Path (Join-Path $InstallDir '.git')) {
    Write-Ok "Đã có sẵn ở $($InstallDir): bỏ qua bước tải."
} elseif (Test-Path $InstallDir) {
    Stop-WithError "Đã có thư mục $InstallDir nhưng không phải bản tải bằng Git. Đổi tên thư mục đó (ví dụ LiveStream-cu) rồi bấm đúp lại Cai-dat.cmd."
} elseif ((Invoke-Native 'git' @('clone', '--branch', 'main', $RepoUrl, $InstallDir)) -ne 0) {
    Stop-WithError 'Không tải được phần mềm từ GitHub. Kiểm tra internet rồi bấm đúp lại Cai-dat.cmd.'
}
# Thư mục do quyền Admin tạo thuộc nhóm Administrators: báo Git đây là thư mục tin cậy để cập nhật phần mềm chạy được.
$safeDir = $InstallDir -replace '\\', '/'
$knownSafe = & { $ErrorActionPreference = 'Continue'; & git config --system --get-all safe.directory 2>$null }
if (@($knownSafe) -notcontains $safeDir) { Invoke-Native 'git' @('config', '--system', '--add', 'safe.directory', $safeDir) | Out-Null }
if ((Invoke-Native 'git' @('-C', $InstallDir, 'checkout', 'main')) -ne 0) {
    Write-Warn 'Không chuyển được sang bản chính (main). Cài tiếp, nhưng nhớ báo anh Daniel.'
}

# Từ đây dùng lib\common.ps1 trong code vừa tải; chuyển log vào C:\LiveStream\logs\cai-dat.log.
$tempLog = $script:LogFile
. (Join-Path $InstallDir 'scripts\lib\common.ps1')
. (Join-Path $InstallDir 'scripts\lib\obs-websocket.ps1')
Initialize-Log 'cai-dat'
if (Test-Path $tempLog) {
    Add-Content -Path $script:LogFile -Value (Get-Content -Path $tempLog -Encoding UTF8) -Encoding UTF8
    Remove-Item -Path $tempLog -ErrorAction SilentlyContinue
}
# Cài lại khi hệ thống live đang chạy: đang phát thì từ chối, không phát thì tắt (file thư viện đang bị dùng).
. (Join-Path $LiveRoot 'scripts\lib\don-tien-trinh.ps1')
if (Test-LiveStreaming) { Stop-WithError 'Đang phát sóng nên không cài lại được. Dừng phát rồi bấm đúp lại Cai-dat.cmd.' }
# Dọn như lúc mở app: tắt cả bản live chạy từ thư mục khác, không thì không thay được MediaMTX.
if ((Test-PortListening (Get-WebPort)) -or (Get-Process -Name 'mediamtx' -ErrorAction SilentlyContinue)) {
    Write-Step 'Hệ thống live đang chạy: tắt để cài tiếp...'
    Clear-LiveProcesses
}

# 3. Cấu hình: không hỏi gì (PIN mặc định: hỏi anh Daniel; stream key nhập ở menu > Cài đặt, chữ màn chờ ở thẻ Màn chờ trên TV của trang điều khiển).
Write-Step ''
Set-LiveStep 'b3'
Write-Step 'Bước 3/8: Chuẩn bị file cấu hình (.env)...'
$envFile = Join-Path $LiveRoot '.env'
if (Test-Path $envFile) {
    Write-Ok 'Đã có file .env: giữ nguyên.'
} else {
    Copy-Item -Path (Join-Path $LiveRoot '.env.example') -Destination $envFile
    Write-Ok 'Đã tạo file .env.'
}

Write-Step ''
Set-LiveStep 'b4'
Write-Step 'Bước 4/8: Tải MediaMTX và FFmpeg...'
$global:LASTEXITCODE = 0
& (Join-Path $LiveRoot 'scripts\tai-mediamtx.ps1')
Assert-StepOk 'tai-mediamtx'
# FFmpeg tải thẳng từ GitHub, không qua winget (xem đầu file tai-ffmpeg.ps1).
& (Join-Path $LiveRoot 'scripts\tai-ffmpeg.ps1')
Assert-StepOk 'tai-ffmpeg'

Write-Step ''
Set-LiveStep 'b5'
Write-Step 'Bước 5/8: Cài thư viện và chuẩn bị màn hình điều khiển (vài phút)...'
Push-Location $LiveRoot
try {
    if ((Invoke-Native 'npm.cmd' @('ci', '--no-audit', '--no-fund')) -ne 0) {
        Stop-WithError 'Cài thư viện (npm ci) bị lỗi. Kiểm tra internet rồi bấm đúp lại Cai-dat.cmd.'
    }
    if ((Invoke-Native 'npm.cmd' @('run', 'build')) -ne 0) { Stop-WithError 'Dựng màn hình điều khiển bị lỗi (npm run build).' }
} finally { Pop-Location }
Write-Ok 'Đã cài thư viện và chuẩn bị xong màn hình điều khiển.'

Write-Step ''
Set-LiveStep 'b6'
Write-Step 'Bước 6/8: Mở tường lửa cho TV và điện thoại...'
$global:LASTEXITCODE = 0
& (Join-Path $LiveRoot 'scripts\open-firewall.ps1') -NoPause
Assert-StepOk 'open-firewall'

Write-Step ''
Set-LiveStep 'b7'
Write-Step 'Bước 7/8: Kết nối màn hình điều khiển với OBS (OBS WebSocket)...'
Install-ObsWebSocket

Write-Step ''
Set-LiveStep 'b8'
Write-Step "Bước 8/8: Tạo biểu tượng trên Desktop và trong thư mục $LiveRoot..."
$global:LASTEXITCODE = 0
& (Join-Path $LiveRoot 'scripts\tao-bieu-tuong.ps1')
Assert-StepOk 'tao-bieu-tuong'

$port = Get-WebPort
$portSuffix = ''
if ($port -ne 80) { $portSuffix = ":$port" }
$ip = Get-LanIp
Write-Host ''
Write-Ok '=== CÀI ĐẶT XONG ==='
if ($ip) {
    Write-Ok "IP máy chính: $ip"
    Write-Ok "Link xem live cho TV, laptop, điện thoại: http://$($ip)$portSuffix"
} else {
    Write-Warn 'Chưa thấy IP mạng nội bộ: cắm dây mạng cho máy chính. Link xem live sẽ hiện trên màn hình điều khiển.'
}
Write-Step 'Việc tiếp theo:'
Write-Step "  1. Bấm đúp biểu tượng Live Nhà Thờ (logo nhà thờ) trên Desktop (mất biểu tượng: mở thư mục $LiveRoot)."
Write-Step '  2. Trên màn hình điều khiển: bấm menu (3 gạch) > Cài đặt, dán stream key Facebook/YouTube; chữ màn chờ sửa ở thẻ Màn chờ trên TV.'
Write-Step '  3. Chỉnh OBS theo tài liệu docs\HUONG-DAN-CAI-DAT.md (mục A4).'
$linkText = if ($ip) { "Link xem live cho TV: http://$($ip)$portSuffix" } else { 'Cắm dây mạng để TV xem được.' }
Send-LiveUi 'BAO' @('Đã cài xong', "Bấm đúp biểu tượng Live Nhà Thờ trên Desktop để mở.`n$linkText")
Wait-LiveEnter
