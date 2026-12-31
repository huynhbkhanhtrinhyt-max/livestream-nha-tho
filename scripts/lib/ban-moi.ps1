# Máy đang viết code (nhánh khác main): bấm biểu tượng là luôn chạy đúng code mới nhất trong thư mục (sửa 24/12: Daniel mở
# từ thư mục code mà toàn gặp bản cũ). Trước đó đang mở sẵn thì chỉ đưa cửa sổ lên, còn web\dist thì không ai dựng lại.
# Máy nhà thờ ở nhánh main: mọi hàm trả $false, không tự dựng gì (chỉ Cập nhật mới đổi bản, mandatory-rules mục 11).
# lib\cua-so.ps1 tự nạp file này. Cần common.ps1.

$WebSources = @('web\src', 'web\public', 'web\index.html', 'web\vite.config.ts', 'web\.env.production', 'shared', 'package-lock.json')
# Script do server tự chạy ngầm (đọc PowerPoint) cũng tính: 27/12 sửa mà bấm biểu tượng vẫn chạy bản cũ.
$ServerSources = @('server\src', 'shared', 'mediamtx\mediamtx.yml', 'scripts\doc-powerpoint.ps1', 'scripts\gui-loi-bai-hat-doc-slide.ps1',
    'scripts\lib\bang-slide.ps1', 'scripts\lib\chieu-slide.ps1', 'scripts\lib\mo-san-slide.ps1', 'scripts\lib\vi-tri-slide.ps1', 'scripts\lib\man-che.ps1', 'scripts\lib\cho-freeshow.ps1',
    'scripts\lib\man-hinh-chieu.ps1', 'scripts\lib\cua-so-dieu-khien.ps1', 'scripts\nen-may-chieu.ps1', 'scripts\phat-nhac.ps1', 'scripts\lib\cua-so-may-chieu.ps1',
    'scripts\lib\guong-obs.ps1', 'scripts\lib\doi-man-hinh.ps1')

function Test-DevCopy {
    $head = Join-Path $LiveRoot '.git\HEAD'
    if (-not (Test-Path -LiteralPath $head -PathType Leaf)) { return $false }
    return "$(Get-Content -LiteralPath $head -Raw)".Trim() -ne 'ref: refs/heads/main'
}

# Có file nào sửa sau $Since không (bỏ file test: không ảnh hưởng bản chạy).
function Test-SourceNewer([string[]]$Paths, [datetime]$Since) {
    foreach ($path in $Paths) {
        $full = Join-Path $LiveRoot $path
        if (-not (Test-Path -LiteralPath $full)) { continue }
        $newer = Get-ChildItem -LiteralPath $full -Recurse -File -Force |
            Where-Object { $_.LastWriteTime -gt $Since -and $_.Name -notmatch '\.test\.ts$' } | Select-Object -First 1
        if ($newer) { return $true }
    }
    return $false
}

# Màn hình điều khiển đã dựng cũ hơn code: phải dựng lại trước khi bật.
function Test-WebOutdated {
    if (-not (Test-DevCopy)) { return $false }
    $built = Get-Item -LiteralPath (Join-Path $LiveRoot 'web\dist\index.html') -ErrorAction SilentlyContinue
    return (-not $built) -or (Test-SourceNewer $WebSources $built.LastWriteTime)
}

# Hệ thống đang chạy được bật trước khi code đổi: phải bật lại mới dùng bản mới. So với giờ bật (không so với
# web\dist): lỡ dựng lỗi thì bấm lần nữa vẫn chỉ đưa cửa sổ lên, không bật lại hoài.
function Test-RunningOutdated([datetime]$StartedAt) {
    return (Test-DevCopy) -and (Test-SourceNewer ($ServerSources + $WebSources) $StartedAt)
}

# Dựng lại màn hình điều khiển khi code mới hơn. Gọi lúc server đã tắt. Lỗi thì vẫn mở bản cũ, có báo.
function Update-DevWeb {
    if (-not (Test-WebOutdated)) { return }
    Write-Step 'Có bản mới, đang chuẩn bị màn hình điều khiển (thêm khoảng nửa phút)...'
    Update-SessionPath
    Push-Location $LiveRoot
    try { $code = Invoke-Native 'npm.cmd' @('run', 'build') } finally { Pop-Location }
    if ($code -eq 0) { Write-Ok 'Đã chuẩn bị xong bản mới.' }
    else { Write-Warn 'Chưa chuẩn bị được bản mới nên đang mở bản cũ. Báo anh Daniel (chi tiết ở logs\bat-he-thong-live.log).' }
}
