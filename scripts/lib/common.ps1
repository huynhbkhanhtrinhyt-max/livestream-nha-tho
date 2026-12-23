# Hàm dùng chung cho các script LiveStream. Dùng: . "$PSScriptRoot\lib\common.ps1"
# Tương thích Windows PowerShell 5.1. Lưu UTF-8 có BOM để tiếng Việt hiện đúng.

$ErrorActionPreference = 'Stop'
# Thanh tiến trình làm Invoke-WebRequest chậm hẳn trên PowerShell 5.1.
$ProgressPreference = 'SilentlyContinue'

$LiveRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$LogDir = Join-Path $LiveRoot 'logs'
$script:LogFile = $null
. "$PSScriptRoot\giao-dien.ps1"
# FFmpeg do tai-ffmpeg.ps1 tải về nằm trong ffmpeg\bin của phần mềm: thêm vào PATH của cửa sổ này
# (MediaMTX và server bật từ đây nên cũng tìm thấy). Máy đã có FFmpeg cài sẵn thì vẫn dùng được bản đó.
$LocalFfmpegBin = Join-Path $LiveRoot 'ffmpeg\bin'
if ((Test-Path (Join-Path $LocalFfmpegBin 'ffmpeg.exe')) -and (($env:Path -split ';') -notcontains $LocalFfmpegBin)) {
    $env:Path = "$LocalFfmpegBin;$env:Path"
}

function Initialize-Log([string]$Name) {
    if (-not (Test-Path $LogDir)) { New-Item -ItemType Directory -Path $LogDir | Out-Null }
    $script:LogFile = Join-Path $LogDir "$Name.log"
    Set-ConsoleFont
}

# Cửa sổ PowerShell mở bằng quyền Admin dùng font Lucida Console: thiếu chữ ư, ơ, ấ, ế… (hiện ô vuông, gặp 16/12/2026).
# Đổi cửa sổ đang chạy sang Consolas (đủ chữ tiếng Việt). Chạy trong Windows Terminal thì không cần, lỗi thì bỏ qua.
function Set-ConsoleFont {
    try {
        if (-not ('LiveStream.ConsoleFont' -as [type])) {
            Add-Type -Namespace LiveStream -Name ConsoleFont -MemberDefinition @'
[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
public struct Info { public uint Size; public uint Index; public short X; public short Y; public int Family; public int Weight;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string Face; }
[DllImport("kernel32.dll")] public static extern IntPtr GetStdHandle(int handle);
[DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern bool GetCurrentConsoleFontEx(IntPtr output, bool max, ref Info info);
[DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern bool SetCurrentConsoleFontEx(IntPtr output, bool max, ref Info info);
'@
        }
        $info = New-Object LiveStream.ConsoleFont+Info
        $info.Size = [Runtime.InteropServices.Marshal]::SizeOf($info)
        $output = [LiveStream.ConsoleFont]::GetStdHandle(-11)
        if (-not [LiveStream.ConsoleFont]::GetCurrentConsoleFontEx($output, $false, [ref]$info) -or $info.Face -eq 'Consolas') { return }
        $info.Face = 'Consolas'; $info.Family = 54; $info.Weight = 400; $info.X = 0; $info.Y = [Math]::Max([int]$info.Y, 16)
        [LiveStream.ConsoleFont]::SetCurrentConsoleFontEx($output, $false, [ref]$info) | Out-Null
    } catch { Write-LogLine 'WARN' "Không đổi được font cửa sổ: $($_.Exception.Message)" }
}

function Write-LogLine([string]$Level, [string]$Message) {
    Send-LiveUi 'DONG' @($Level, $Message)
    if (-not $script:LogFile) { return }
    $line = '{0} [{1}] {2}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Level, $Message
    Add-Content -Path $script:LogFile -Value $line -Encoding UTF8
}

function Write-Step([string]$Message) { Write-Host $Message; Write-LogLine 'INFO' $Message; Send-LiveUi 'NOI' @($Message) }
function Write-Ok([string]$Message) { Write-Host $Message -ForegroundColor Green; Write-LogLine 'OK' $Message }
function Write-Warn([string]$Message) { Write-Host $Message -ForegroundColor Yellow; Write-LogLine 'WARN' $Message; Send-LiveUi 'CANH' @($Message) }

# Báo lỗi bằng lời dễ hiểu, giữ cửa sổ lại để người dùng chụp màn hình, rồi thoát. -NoPhoto: người dùng tự xử lý được.
function Stop-WithError([string]$Message, [switch]$NoPhoto) {
    Write-Host ''
    Write-Host $Message -ForegroundColor Red
    Write-LogLine 'ERROR' $Message
    $photo = if ($NoPhoto) { '' } else { 'Hãy chụp màn hình này gửi anh Daniel.' }
    Write-Host $photo -ForegroundColor Red
    Send-LiveUi 'LOI' @("$Message`n$photo")
    Wait-LiveEnter
    exit 1
}

function Test-IsAdmin {
    $principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

# Chạy lại script đang gọi với quyền Admin (Windows hỏi Yes/No) rồi thoát bản hiện tại.
# Gọi: Invoke-SelfElevate $PSCommandPath   (có tham số thì: Invoke-SelfElevate $PSCommandPath 'on')
function Invoke-SelfElevate([string]$ScriptPath, [string]$Arguments = '') {
    if (Test-IsAdmin) { return }
    Write-Host 'Cần quyền quản trị (Admin): bấm "Yes" khi Windows hỏi.' -ForegroundColor Yellow
    try {
        Start-Process powershell -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$ScriptPath`" $Arguments"
    } catch {
        Stop-WithError 'Chưa được cấp quyền Admin. Chạy lại và bấm "Yes" khi Windows hỏi.'
    }
    exit
}

# Nạp lại PATH từ Windows: phần mềm vừa cài (Node, Git, FFmpeg) dùng được ngay, không cần mở lại cửa sổ.
function Update-SessionPath {
    $parts = @()
    foreach ($scope in 'Machine', 'User') { $parts += ([Environment]::GetEnvironmentVariable('Path', $scope) -split ';') }
    $parts += ($env:Path -split ';')
    $env:Path = (($parts | Where-Object { $_ } | Select-Object -Unique) -join ';')
}

# Chạy chương trình ngoài (git, npm, winget): chữ in ra hiện trên màn hình và ghi vào log. Trả về mã thoát (0 = được).
function Invoke-Native([string]$FilePath, [string[]]$Arguments) {
    Write-LogLine 'RUN' "$FilePath $($Arguments -join ' ')"
    # Chỉ trong hàm này: PowerShell 5.1 coi chữ in ra stderr (git/npm in tiến trình ra đó) là lỗi nếu để 'Stop'.
    $ErrorActionPreference = 'Continue'
    & $FilePath @Arguments 2>&1 | ForEach-Object {
        $line = "$_"
        Write-Host $line
        Write-LogLine 'OUT' $line
    }
    $code = $LASTEXITCODE
    Write-LogLine 'RUN' "mã thoát $code"
    return $code
}

# IP mạng nội bộ của máy chính: card đang bật, có gateway, ưu tiên cắm dây (802.3) trước wifi.
# Bỏ card ảo và USB chia sẻ mạng từ điện thoại (4G dự phòng không phải mạng nội bộ).
function Get-LanIp {
    $configs = @(Get-NetIPConfiguration | Where-Object {
            $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' -and
            $_.InterfaceAlias -notmatch 'vEthernet|VirtualBox|VMware|WSL|Hyper-V' -and
            $_.NetAdapter.InterfaceDescription -notmatch 'Hyper-V|VirtualBox|VMware|Remote NDIS|Apple Mobile Device'
        })
    $sorted = $configs | Sort-Object @{ Expression = { if ($_.NetAdapter.PhysicalMediaType -eq '802.3') { 0 } else { 1 } } }
    foreach ($config in $sorted) {
        $ip = $config.IPv4Address | ForEach-Object { $_.IPAddress } |
            Where-Object { $_ -match '^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)' } |
            Select-Object -First 1
        if ($ip) { return $ip }
    }
    return $null
}

function Test-PortListening([int]$Port) {
    return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

# Cổng web của server: biến môi trường PORT, rồi PORT trong .env, mặc định 80.
function Get-WebPort {
    if ($env:PORT) { return [int]$env:PORT }
    $dotEnv = Read-DotEnv
    if ($dotEnv['PORT']) { return [int]$dotEnv['PORT'] }
    return 80
}

# Đọc file .env ở thư mục gốc thành hashtable (bỏ dòng chú thích và "# ..." cuối dòng).
function Read-DotEnv {
    $values = @{}
    $file = Join-Path $LiveRoot '.env'
    if (-not (Test-Path $file)) { return $values }
    foreach ($line in Get-Content -Path $file -Encoding UTF8) {
        $text = $line.Trim()
        if (-not $text -or $text.StartsWith('#')) { continue }
        $eq = $text.IndexOf('=')
        if ($eq -lt 1) { continue }
        $value = $text.Substring($eq + 1).Trim()
        if ($value -match '^"(.*)"$' -or $value -match "^'(.*)'$") { $value = $Matches[1] }
        else { $value = ($value -replace '(^|\s)#.*$', '').Trim() }
        $values[$text.Substring(0, $eq).Trim()] = $value
    }
    return $values
}

# Chờ tới khi địa chỉ web trả lời (tối đa $TimeoutSec giây).
function Wait-Http([string]$Url, [int]$TimeoutSec = 20) {
    $deadline = (Get-Date).AddSeconds($TimeoutSec)
    while ((Get-Date) -lt $deadline) {
        try {
            Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 -Uri $Url | Out-Null
            return $true
        } catch {
            Start-Sleep -Milliseconds 500
        }
    }
    return $false
}

# File logs\<tên>.pid giữ số tiến trình do start-all.ps1 bật, để stop-all.ps1 tắt đúng tiến trình.
function Get-PidFile([string]$Name) { return (Join-Path $LogDir "$Name.pid") }

function Save-Pid([string]$Name, [int]$ProcessId) {
    Set-Content -Path (Get-PidFile $Name) -Value $ProcessId -Encoding ASCII
}

function Remove-PidFile([string]$Name) {
    Remove-Item -Path (Get-PidFile $Name) -ErrorAction SilentlyContinue
}

# Tiến trình đã lưu còn chạy và đúng tên chương trình (tránh nhầm khi Windows dùng lại số tiến trình).
function Get-SavedProcess([string]$Name, [string[]]$ExpectedNames) {
    $file = Get-PidFile $Name
    if (-not (Test-Path $file)) { return $null }
    $processId = 0
    if (-not [int]::TryParse((Get-Content -Path $file -Raw).Trim(), [ref]$processId)) { return $null }
    $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
    if ($process -and ($ExpectedNames -contains $process.ProcessName)) { return $process }
    return $null
}
