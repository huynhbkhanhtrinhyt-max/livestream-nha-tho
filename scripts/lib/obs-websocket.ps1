# Bật OBS WebSocket (cổng 4455, có mật khẩu) để trang web điều khiển được OBS, bằng cách ghi file cấu hình của OBS:
#   %APPDATA%\obs-studio\plugin_config\obs-websocket\config.json
# Tên khoá đối chiếu với file OBS tự tạo (16/12/2026): alerts_enabled, auth_required, first_load,
# server_enabled, server_password, server_port. Server Node tự đọc mật khẩu từ file này, không cần .env.
# KHÔNG BAO GIỜ in ra màn hình hay ghi log mật khẩu.
# Cần lib\common.ps1 đã nạp trước. Dùng: . "$PSScriptRoot\lib\obs-websocket.ps1"; Install-ObsWebSocket

$ObsWsConfigFile = Join-Path $env:APPDATA 'obs-studio\plugin_config\obs-websocket\config.json'
$ObsWsPort = 4455

function Test-ObsRunning {
    return [bool](Get-Process -Name 'obs64', 'obs32' -ErrorAction SilentlyContinue)
}

# Mật khẩu ngẫu nhiên 24 ký tự (bỏ chữ dễ nhầm: 0 O 1 l I).
function New-ObsWsPassword {
    $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
    $bytes = New-Object byte[] 24
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    return -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
}

# Đọc cấu hình hiện có thành bảng giữ nguyên thứ tự (chưa có file thì bảng rỗng).
function Read-ObsWsConfig {
    $config = [ordered]@{}
    if (Test-Path $ObsWsConfigFile) {
        $parsed = Get-Content -Path $ObsWsConfigFile -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($parsed) {
            foreach ($prop in $parsed.PSObject.Properties) { $config[$prop.Name] = $prop.Value }
        }
    }
    return $config
}

function Test-ObsWsReady($Config) {
    return ($Config['server_enabled'] -eq $true -and $Config['auth_required'] -eq $true -and
        [int]$Config['server_port'] -eq $ObsWsPort -and $Config['first_load'] -eq $false -and
        ([string]$Config['server_password']) -ne '')
}

# Ghi cấu hình: giữ mật khẩu đang có (chưa có thì tự tạo), giữ các khoá khác của OBS.
function Write-ObsWsConfig($Config) {
    if (([string]$Config['server_password']) -eq '') { $Config['server_password'] = New-ObsWsPassword }
    # first_load = false: OBS không tự tạo mật khẩu khác ở lần mở đầu tiên.
    $Config['first_load'] = $false
    $Config['server_enabled'] = $true
    $Config['server_port'] = $ObsWsPort
    $Config['auth_required'] = $true
    if (-not $Config.Contains('alerts_enabled')) { $Config['alerts_enabled'] = $false }
    $folder = Split-Path $ObsWsConfigFile
    if (-not (Test-Path $folder)) { New-Item -ItemType Directory -Path $folder -Force | Out-Null }
    if (Test-Path $ObsWsConfigFile) { Copy-Item -Path $ObsWsConfigFile -Destination "$ObsWsConfigFile.bak" -Force }
    # OBS đọc JSON UTF-8 không BOM.
    [IO.File]::WriteAllText($ObsWsConfigFile, ($Config | ConvertTo-Json), (New-Object Text.UTF8Encoding $false))
}

function Show-ObsWsManualSteps {
    Write-Warn 'Bật bằng tay: mở OBS > Tools (Công cụ) > WebSocket Server Settings (Cài đặt máy chủ WebSocket):'
    Write-Warn '  tick "Enable WebSocket server" (Bật máy chủ WebSocket), Server Port (Cổng) = 4455,'
    Write-Warn '  tick "Enable Authentication" (Bật xác thực), bấm OK. Không cần chép mật khẩu.'
}

# Bước cài đặt: đã bật đúng thì bỏ qua (OBS đang mở cũng được); cần ghi thì OBS phải tắt.
function Install-ObsWebSocket {
    try {
        if (Test-ObsWsReady (Read-ObsWsConfig)) {
            Write-Ok 'OBS WebSocket đã bật sẵn (cổng 4455, có mật khẩu).'
            return
        }
        while (Test-ObsRunning) {
            if (Test-LiveUi) {
                $answer = Read-LiveChoice 'Hãy tắt OBS' 'Bấm dấu X ở góc trên bên phải của OBS, đợi OBS đóng hẳn rồi bấm Tiếp.' @('tiep=Tiếp', 'B=Bỏ qua') 'B'
            } else {
                Write-Warn 'OBS đang mở. Hãy tắt OBS (bấm dấu X góc trên bên phải) và đợi OBS đóng hẳn.'
                $answer = Read-Host 'Tắt OBS xong thì bấm Enter (gõ B rồi Enter nếu muốn bỏ qua bước này)'
            }
            if ($answer -match '^\s*[bB]') { Show-ObsWsManualSteps; return }
        }
        # Đọc lại sau khi OBS tắt: OBS có thể vừa lưu file lúc đóng.
        Write-ObsWsConfig (Read-ObsWsConfig)
        Write-Ok 'Đã bật OBS WebSocket (cổng 4455, mật khẩu tự tạo, trang web tự đọc).'
    } catch {
        Write-Warn "Không ghi được cấu hình OBS: $($_.Exception.Message)"
        Show-ObsWsManualSteps
    }
}
