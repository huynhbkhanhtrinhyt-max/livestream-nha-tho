# Tự cho OBS nén hình bằng card NVIDIA (Daniel chốt 25/12: "khi vào hệ thống tự check và tự bật luôn"). Nén bằng CPU thì máy bận là
# OBS bỏ khung hình, TV và người xem từ xa thấy giật; cài đặt này nằm trong OBS của từng máy nên cập nhật phần mềm không mang theo được.
# Chỉ đổi khi OBS đang nén bằng CPU (x264) VÀ công cụ kiểm card đi kèm OBS nói card làm được. Không có card, hoặc đang dùng kiểu khác
# (QuickSync, đã là NVENC…) thì giữ nguyên. Cài đặt cũ sao lưu ở data\sao-luu-obs\<ngày giờ>. Tắt hẳn: .env OBS_NVENC=0.
# OBS phải đang đóng (OBS ghi đè file khi thoát). Cần common.ps1 + phan-mem.ps1. Dùng: Set-ObsNvidiaEncoder

$NvidiaEncoder = 'obs_nvenc_h264_tex'
# Tên bộ nén và các ô cài đặt này có từ OBS 31.
$NvidiaMinObs = 31

function Get-IniSection([string]$Text, [string]$Section) {
    return [regex]::Match($Text, "(?ms)^\[$([regex]::Escape($Section))\][^\r\n]*\r?\n?.*?(?=^\[|\z)")
}

function Get-IniValue([string]$Text, [string]$Section, [string]$Key) {
    $line = [regex]::Match((Get-IniSection $Text $Section).Value, "(?m)^$([regex]::Escape($Key))=([^\r\n]*)")
    if ($line.Success) { return $line.Groups[1].Value.Trim() }
    return ''
}

# Đổi (hoặc thêm) 1 dòng trong đúng mục, giữ nguyên phần còn lại của file.
function Set-IniValue([string]$Text, [string]$Section, [string]$Key, [string]$Value) {
    $found = Get-IniSection $Text $Section
    if (-not $found.Success) { return $Text.TrimEnd() + "`n`n[$Section]`n$Key=$Value`n" }
    $line = [regex]::Match($found.Value, "(?m)^$([regex]::Escape($Key))=[^\r\n]*")
    $title = [regex]::Match($found.Value, '^[^\r\n]*')
    if ($line.Success) { $body = $found.Value.Remove($line.Index, $line.Length).Insert($line.Index, "$Key=$Value") }
    else { $body = $found.Value.Insert($title.Length, "`n$Key=$Value") }
    return $Text.Remove($found.Index, $found.Length).Insert($found.Index, $body)
}

# Thư mục cài đặt (profile) OBS đang dùng. OBS 31+ ghi tên ở user.ini, chỗ chứa ở global.ini; bản cũ ghi chung ở global.ini.
function Get-ObsProfileDir {
    $config = Join-Path $env:APPDATA 'obs-studio'
    $name = ''
    $base = $env:APPDATA
    foreach ($file in 'user.ini', 'global.ini') {
        $full = Join-Path $config $file
        if (-not (Test-Path -LiteralPath $full)) { continue }
        $text = [IO.File]::ReadAllText($full)
        if (-not $name) { $name = Get-IniValue $text 'Basic' 'ProfileDir' }
        $moved = (Get-IniValue $text 'Locations' 'Profiles').Replace('\\', '\')
        if ($moved) { $base = $moved }
    }
    if (-not $name) { return $null }
    $dir = Join-Path $base "obs-studio\basic\profiles\$name"
    if (Test-Path -LiteralPath (Join-Path $dir 'basic.ini')) { return $dir }
    return $null
}

# Hỏi đúng công cụ OBS dùng để biết card có nén H.264 được không. Có card NVIDIA chưa chắc được (vd GT 1030): chọn bừa là không phát được.
function Test-ObsNvidia([string]$ObsExe) {
    if ((Get-Item -LiteralPath $ObsExe).VersionInfo.FileMajorPart -lt $NvidiaMinObs) { return $false }
    $tool = Join-Path (Split-Path $ObsExe) 'obs-nvenc-test.exe'
    if (-not (Test-Path -LiteralPath $tool)) { return $false }
    $start = New-Object Diagnostics.ProcessStartInfo $tool
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardOutput = $true
    $process = [Diagnostics.Process]::Start($start)
    $output = $process.StandardOutput.ReadToEndAsync()
    if (-not $process.WaitForExit(10000)) { $process.Kill(); return $false }
    $text = $output.Result
    return (Get-IniValue $text 'general' 'nvenc_supported') -eq 'true' -and (Get-IniValue $text 'h264' 'codec_supported') -eq '1'
}

# Đổi 1 profile sang card NVIDIA, giữ mức Mbps đang đặt. Thông số như docs\HUONG-DAN-CAI-DAT.md mục 3.2. Hỏng giữa chừng thì trả lại file cũ.
function Convert-ObsProfile([string]$ProfileDir, [string]$BackupDir) {
    $iniFile = Join-Path $ProfileDir 'basic.ini'
    $jsonFile = Join-Path $ProfileDir 'streamEncoder.json'
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
    foreach ($file in $iniFile, $jsonFile) { if (Test-Path -LiteralPath $file) { Copy-Item -LiteralPath $file -Destination $BackupDir -Force } }
    $bitrate = 0
    if (Test-Path -LiteralPath $jsonFile) { $bitrate = [int]([IO.File]::ReadAllText($jsonFile) | ConvertFrom-Json).bitrate }
    if ($bitrate -lt 500) { $bitrate = 3500 }
    $settings = [ordered]@{
        rate_control = 'CBR'; bitrate = $bitrate; keyint_sec = 2; preset = 'p4'; tune = 'ull'; multipass = 'disabled'
        profile = 'baseline'; lookahead = $false; adaptive_quantization = $false; bf = 0
    }
    $hasBom = [IO.File]::ReadAllBytes($iniFile)[0] -eq 0xEF
    $ini = Set-IniValue ([IO.File]::ReadAllText($iniFile)) 'AdvOut' 'Encoder' $NvidiaEncoder
    try {
        [IO.File]::WriteAllText($jsonFile, ($settings | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding $false))
        [IO.File]::WriteAllText($iniFile, $ini, (New-Object Text.UTF8Encoding $hasBom))
    } catch {
        Get-ChildItem -LiteralPath $BackupDir -File | Copy-Item -Destination $ProfileDir -Force
        throw
    }
}

# Gọi lúc OBS đã đóng, trước khi mở lại. Lỗi gì cũng chỉ ghi nhật ký: OBS vẫn mở với cài đặt cũ, không chặn việc bật hệ thống.
function Set-ObsNvidiaEncoder {
    try {
        if ((Read-DotEnv)['OBS_NVENC'] -match '^(0|off|no)$') { return }
        if (Get-Process -Name 'obs64', 'obs32' -ErrorAction SilentlyContinue) { return }
        $obsExe = Find-ObsExe
        $profileDir = Get-ObsProfileDir
        if (-not $obsExe -or -not $profileDir) { return }
        $ini = [IO.File]::ReadAllText((Join-Path $profileDir 'basic.ini'))
        if ((Get-IniValue $ini 'Output' 'Mode') -ne 'Advanced') {
            Write-LogLine 'INFO' 'OBS đang ở Output Mode Simple: không tự đổi kiểu nén hình (xem docs\HUONG-DAN-CAI-DAT.md mục 3.2).'
            return
        }
        $encoder = Get-IniValue $ini 'AdvOut' 'Encoder'
        if ($encoder -and $encoder -ne 'obs_x264') { Write-LogLine 'INFO' "OBS đang nén hình bằng: $encoder"; return }
        if (-not (Test-ObsNvidia $obsExe)) { Write-LogLine 'INFO' 'Máy không có card NVIDIA nén hình được: OBS nén bằng CPU như cũ.'; return }
        $backup = Join-Path $LiveRoot "data\sao-luu-obs\$(Get-Date -Format 'yyyy-MM-dd-HHmmss')"
        Convert-ObsProfile $profileDir $backup
        Write-Ok 'Đã chuyển OBS sang nén hình bằng card NVIDIA cho hình mượt hơn.'
        Write-LogLine 'INFO' "Cài đặt OBS cũ: $backup"
    } catch {
        Write-LogLine 'WARN' "Chưa chuyển được OBS sang card NVIDIA: $($_.Exception.Message)"
    }
}
