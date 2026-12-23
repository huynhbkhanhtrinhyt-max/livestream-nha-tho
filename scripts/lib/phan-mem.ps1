# Kiểm máy có đủ Git, Node.js, OBS không khi MỞ và CẬP NHẬT (Daniel chốt 23/12): đủ thì không hiện gì; thiếu thì nói rõ thiếu gì,
# có nút cài tự động và nút mở trang tải. Bộ cài (cai-dat.ps1) có bản riêng vì lúc đó máy chưa có file này.
# Dùng sau common.ps1:  . "$PSScriptRoot\lib\phan-mem.ps1"; Assert-LiveApps @('node', 'obs')

$DefaultObsExe = 'C:\Program Files\obs-studio\bin\64bit\obs64.exe'
$LiveApps = @{
    git  = @{ Id = 'Git.Git'; Name = 'Git (để tải bản mới)'; Link = 'https://git-scm.com/download/win' }
    node = @{ Id = 'OpenJS.NodeJS.LTS'; Name = 'Node.js (để chạy phần mềm)'; Link = 'https://nodejs.org' }
    obs  = @{ Id = 'OBSProject.OBSStudio'; Name = 'OBS Studio (để quay hình)'; Link = 'https://obsproject.com/download' }
}

# OBS nằm ở đâu: .env (OBS_PATH) → chỗ cài mặc định → chỗ OBS tự ghi trong Windows → OBS đang mở. Không thấy thì $null.
function Find-ObsExe {
    $candidates = @((Read-DotEnv)['OBS_PATH'], $DefaultObsExe)
    $installed = Get-ItemProperty -Path 'HKLM:\SOFTWARE\OBS Studio' -ErrorAction SilentlyContinue
    if ($installed -and $installed.'(default)') { $candidates += (Join-Path $installed.'(default)' 'bin\64bit\obs64.exe') }
    $candidates += @(Get-Process -Name 'obs64' -ErrorAction SilentlyContinue | ForEach-Object { $_.Path })
    foreach ($path in $candidates) { if ($path -and (Test-Path -LiteralPath $path)) { return $path } }
    return $null
}

function Test-LiveApp([string]$Key) {
    if ($Key -eq 'git') { return [bool](Get-Command git.exe -ErrorAction SilentlyContinue) }
    if ($Key -eq 'obs') { return [bool](Find-ObsExe) }
    $node = Get-Command node.exe -ErrorAction SilentlyContinue
    if (-not $node) { return $false }
    $major = 0
    [void][int]::TryParse(([string](& $node.Source --version)).TrimStart('v').Split('.')[0], [ref]$major)
    return ($major -ge 22)
}

# winget cần quyền Admin (Windows hỏi Yes/No): chạy riêng 1 cửa sổ ẩn, chờ xong rồi kiểm lại.
function Install-LiveApps([string[]]$Keys) {
    if (-not (Get-Command winget.exe -ErrorAction SilentlyContinue)) {
        Write-Warn 'Máy này không cài tự động được. Bấm "Mở trang tải" để tải về cài bằng tay.'
        return
    }
    $commands = @($Keys | ForEach-Object {
            "winget install --id $($LiveApps[$_].Id) -e --source winget --silent --accept-package-agreements --accept-source-agreements"
        }) -join '; '
    Write-Step 'Đang cài phần mềm còn thiếu (vài phút). Windows hỏi thì bấm Yes. Không thấy hộp hỏi: bấm biểu tượng cái khiên đang nháy ở thanh dưới màn hình.'
    try { Start-Process powershell.exe -Verb RunAs -WindowStyle Hidden -Wait -ArgumentList "-NoProfile -ExecutionPolicy Bypass -Command `"$commands`"" }
    catch { Write-Warn 'Chưa cài được vì chưa bấm Yes. Thử lại, Windows hỏi thì bấm Yes.' }
}

# Đủ các phần mềm $Keys thì chạy tiếp. Thiếu Node.js/Git mà không cài thì dừng. Chỉ thiếu OBS thì cho bỏ qua: TV và trang điều
# khiển vẫn mở được (như trước 23/12).
function Assert-LiveApps([string[]]$Keys) {
    $openedPage = $false
    while ($true) {
        Update-SessionPath
        $missing = @($Keys | Where-Object { -not (Test-LiveApp $_) })
        if ($missing.Count -eq 0) { return }
        $names = @($missing | ForEach-Object { $LiveApps[$_].Name }) -join ', '
        Write-LogLine 'WARN' "Thiếu phần mềm: $names"
        $onlyObs = ($missing.Count -eq 1 -and $missing[0] -eq 'obs')
        if (Test-LiveUi) {
            $first = if ($openedPage) { 'kiem=KIỂM TRA LẠI' } else { 'cai=CÀI TỰ ĐỘNG' }
            $last = if ($onlyObs) { 'bo=Bỏ qua' } else { 'dong=Đóng' }
            $items = @($Keys | ForEach-Object { "$(if ($missing -contains $_) { 'thieu' } else { 'co' }):$($LiveApps[$_].Name)" })
            $text = "Cần internet, mất vài phút.`nWindows hỏi thì bấm Yes."
            $answer = Read-LiveChoice 'Máy đang thiếu phần mềm' $text @($first, 'trang=Mở trang tải', $last) 'dong' $items
        } else {
            Write-Host "Máy đang thiếu: $names" -ForegroundColor Yellow
            $typed = Read-Host 'Gõ C rồi Enter để cài tự động; chỉ bấm Enter để bỏ qua'
            $answer = if ($typed -match '^[Cc]') { 'cai' } else { 'bo' }
        }
        if ($answer -eq 'cai') { Install-LiveApps $missing }
        elseif ($answer -eq 'trang') { foreach ($key in $missing) { Start-Process $LiveApps[$key].Link }; $openedPage = $true }
        elseif ($answer -ne 'kiem') {
            if ($onlyObs) { Write-Warn 'Chưa có OBS nên chưa phát hình được.'; return }
            Stop-WithError "Máy thiếu $names nên chưa chạy được. Cài xong rồi mở lại." -NoPhoto
        }
    }
}
