# Nút CẬP NHẬT HỆ THỐNG LIVE trên trang điều khiển (-TuWeb) hoặc bấm đúp scripts\Cap-nhat.cmd gọi file này: lấy bản mới từ GitHub (nhánh main),
# cài lại thư viện, dựng lại trang web. TỪ CHỐI khi đang phát sóng.
# Chỉ "git pull --ff-only origin main": không bao giờ reset hay xoá thay đổi trên máy; lỗi thì báo gọi anh Daniel.
# -TuWeb: nút Cập nhật trên trang điều khiển mở cửa sổ này; xong thì tự bật lại hệ thống, không chờ bấm Enter.
# Chạy ẩn, tiến độ hiện ở cửa sổ chờ có logo (man-hinh-cho.ps1, 23/12).
param([switch]$TuWeb)
. "$PSScriptRoot\lib\common.ps1"
. "$PSScriptRoot\lib\don-tien-trinh.ps1"
. "$PSScriptRoot\lib\phan-mem.ps1"
Initialize-Log 'cap-nhat'
trap { Stop-WithError "Cập nhật bị lỗi: $($_.Exception.Message)" }
Update-SessionPath

$Host.UI.RawUI.WindowTitle = 'Cập nhật Live Nhà Thờ'
Write-Host 'Đang kiểm tra để cập nhật phần mềm Live Nhà Thờ...' -ForegroundColor Cyan

# Thư mục do quyền Admin tạo lúc cài: báo Git đây là thư mục tin cậy (tránh lỗi "dubious ownership").
$safeDir = $LiveRoot -replace '\\', '/'
function Invoke-Git([string[]]$Arguments) {
    return (Invoke-Native 'git' (@('-c', "safe.directory=$safeDir", '-C', $LiveRoot) + $Arguments))
}
function Get-GitText([string[]]$Arguments) {
    $ErrorActionPreference = 'Continue'
    $text = & git -c "safe.directory=$safeDir" -C $LiveRoot @Arguments 2>$null
    return ([string]($text -join "`n")).Trim()
}
function Close-Window([int]$Code, [string]$Title, [string]$Text) {
    Send-LiveUi 'BAO' @($Title, $Text)
    Wait-LiveEnter
    exit $Code
}

# 1. Đang phát thì không cập nhật.
if (Test-LiveStreaming) {
    Write-Host 'Đang phát sóng, không cập nhật được. Dừng phát rồi thử lại.' -ForegroundColor Yellow
    Close-Window 1 'Đang phát sóng' 'Bấm DỪNG PHÁT trên màn hình điều khiển rồi cập nhật lại.'
}
Set-LiveStep 'kiem'
Assert-LiveApps @('git', 'node')

# 2. Chỉ cập nhật bản chính (main). Hỏi GitHub trước, chưa đụng gì tới máy.
$branch = Get-GitText @('rev-parse', '--abbrev-ref', 'HEAD')
if ($branch -ne 'main') {
    Stop-WithError "Máy đang dùng bản '$branch', không phải bản chính (main), nên không tự cập nhật. Gọi anh Daniel."
}
Write-Step 'Đang hỏi GitHub có bản mới không...'
if ((Invoke-Git @('fetch', 'origin', 'main')) -ne 0) {
    Stop-WithError 'Không kết nối được GitHub. Kiểm tra internet rồi cập nhật lại.'
}
$newCommits = [int](Get-GitText @('rev-list', '--count', 'HEAD..origin/main'))
# File đánh dấu: lần trước lấy bản mới xong nhưng cài thư viện/dựng web chưa xong thì lần này làm lại.
$pendingFile = Join-Path $LogDir 'cap-nhat.chua-xong'
$needBuild = (Test-Path $pendingFile) -or -not (Test-Path (Join-Path $LiveRoot 'node_modules')) -or
    -not (Test-Path (Join-Path $LiveRoot 'web\dist\index.html'))
if ($newCommits -eq 0 -and -not $needBuild) {
    Write-Ok "Phần mềm đã là bản mới nhất ($(Get-GitText @('log', '-1', '--format=%h, %cd', '--date=format:%d/%m/%Y'))). Không cần cập nhật."
    Close-Window 0 'Đã là bản mới nhất' 'Không cần cập nhật.'
}

# 3. Tắt hệ thống live, OBS và tiến trình còn sót (file thư viện đang bị dùng thì không thay được).
Set-LiveStep 'tai'
Write-Step 'Đang tắt hệ thống live và OBS để cập nhật...'
Clear-LiveProcesses -IncludeObs
if (Wait-Http "http://127.0.0.1:$(Get-WebPort)/api/status" 1) {
    Stop-WithError 'Hệ thống live vẫn đang chạy. Trên màn hình điều khiển bấm menu > Tắt hệ thống live, rồi cập nhật lại.'
}

# 4. Lấy bản mới: chỉ tiến thẳng (fast-forward). Lỗi thì không tự sửa gì.
if ($newCommits -gt 0) {
    Write-Step "Đang tải $newCommits thay đổi mới..."
    if ((Invoke-Git @('pull', '--ff-only', 'origin', 'main')) -ne 0) {
        Stop-WithError 'Không lấy được bản mới (có thể máy này có file bị sửa tay). Không tự sửa gì. Gọi anh Daniel.'
    }
}
New-Item -ItemType File -Path $pendingFile -Force | Out-Null

# 5. Cài lại thư viện + dựng lại trang web.
Set-LiveStep 'caidat'
Write-Step 'Đang cài thư viện và chuẩn bị màn hình điều khiển (vài phút, cần internet)...'
Push-Location $LiveRoot
try {
    if ((Invoke-Native 'npm.cmd' @('ci', '--no-audit', '--no-fund')) -ne 0) {
        Stop-WithError 'Cài thư viện bị lỗi (npm ci). Kiểm tra internet rồi cập nhật lại.'
    }
    Set-LiveStep 'web'
    if ((Invoke-Native 'npm.cmd' @('run', 'build')) -ne 0) {
        Stop-WithError 'Dựng màn hình điều khiển bị lỗi (npm run build). Gọi anh Daniel.'
    }
} finally { Pop-Location }
Remove-Item -Path $pendingFile -ErrorAction SilentlyContinue

# 6. Phần phụ: MediaMTX, FFmpeg (đã có thì bỏ qua; lỗi thì script đó đã tự báo), biểu tượng Live Nhà Thờ
# trong thư mục phần mềm (tạo lại cho khớp bản mới). Không tạo trên Desktop: mỗi lần cập nhật sinh thêm 1 biểu tượng (Daniel báo 20/12).
# Desktop đã có biểu tượng cũ BẬT HỆ THỐNG LIVE thì đổi tên + hình thành Live Nhà Thờ (Daniel chốt 21/12).
$global:LASTEXITCODE = 0
& "$PSScriptRoot\tai-mediamtx.ps1"
if ($LASTEXITCODE -ne 0) { exit 1 }
& "$PSScriptRoot\tai-ffmpeg.ps1"
if ($LASTEXITCODE -ne 0) { exit 1 }
& "$PSScriptRoot\tao-bieu-tuong.ps1" -ChiThuMuc

Write-Host ''
Write-Ok "Xong (bản $(Get-GitText @('log', '-1', '--format=%h, %cd', '--date=format:%d/%m/%Y')))."
if ($TuWeb) {
    # Bấm từ trang điều khiển: tự bật lại hệ thống (trang đang mở tự tải lại), cửa sổ này tự đóng.
    Set-LiveStep 'batlai'
    Write-Step 'Đang bật lại hệ thống live...'
    $global:LASTEXITCODE = 0
    & "$PSScriptRoot\bat-he-thong-live.ps1" -KhongMoTrang
    if ($LASTEXITCODE -ne 0) { exit 1 }
    Send-LiveUi 'XONG'
    if (-not (Test-LiveUi)) { Start-Sleep -Seconds 5 }
    exit 0
}
Write-Ok 'Bấm đúp biểu tượng Live Nhà Thờ khi cần phát.'
Close-Window 0 'Đã cập nhật xong' 'Bấm đúp biểu tượng Live Nhà Thờ khi cần phát.'
