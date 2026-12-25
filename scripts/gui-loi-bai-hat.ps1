# LIVE POWERPOINT (tên cũ "Gửi lời bài hát"): chạy trên LAPTOP TRÌNH CHIẾU (Windows + PowerPoint), không phải máy live.
# Đọc chữ + chụp ảnh slide PowerPoint đang chiếu, gửi qua wifi sang máy live. Người vận hành máy live chọn lấy lời hay slide;
# laptop chỉ hiện cửa sổ có logo báo đã nối chưa, đang chiếu gì, người vận hành đang lấy gì (Daniel chốt 24/12).
# Chạy ẩn, cửa sổ ở gui-loi-bai-hat-cua-so.ps1; máy không vẽ được cửa sổ thì mở cửa sổ đen như trước (LIVE_CUA_SO = 'den').
# Laptop tải file này từ http://<IP máy live>/live-powerpoint.cmd (server tự điền địa chỉ vào dòng $Server).
# Chạy thử trên chính máy live: powershell -ExecutionPolicy Bypass -File scripts\gui-loi-bai-hat.ps1
$Server = '__SERVER_URL__'
if ($Server -notmatch '^https?://') { $Server = 'http://127.0.0.1' }
$DeviceName = "Laptop trình chiếu ($env:COMPUTERNAME)"
$PinFile = Join-Path $env:LOCALAPPDATA 'LiveNhaTho\pin.txt'
$LogoFile = Join-Path $env:LOCALAPPDATA 'LiveNhaTho\logo.png'
$PollMs = 250
# Cũng là nhịp biết người vận hành vừa đổi lựa chọn (máy live trả lời kèm).
$HeartbeatSeconds = 2
# Ảnh slide gửi sang máy live: cao 1080 điểm ảnh (đủ nét cho hình 1080p), JPEG.
$ImageHeight = 1080
$ImageFile = Join-Path $env:TEMP 'live-nha-tho-slide.jpg'
if (-not $env:LIVE_FILE) { $env:LIVE_FILE = $PSCommandPath }

. (Join-Path (Split-Path $env:LIVE_FILE) 'gui-loi-bai-hat-cua-so.ps1') # __GHEP__
. (Join-Path (Split-Path $env:LIVE_FILE) 'gui-loi-bai-hat-doc-slide.ps1') # __GHEP__

# Mở lại chính file này: ẩn (có cửa sổ logo) hoặc cửa sổ đen.
function Restart-Self([string]$Kind, [string]$WindowStyle) {
    $env:LIVE_CUA_SO = $Kind
    $command = 'iex ([IO.File]::ReadAllText($env:LIVE_FILE, [Text.Encoding]::UTF8))'
    Start-Process powershell.exe -WindowStyle $WindowStyle -ArgumentList "-NoProfile -STA -ExecutionPolicy Bypass -Command `"$command`""
}
if (-not $env:LIVE_CUA_SO) {
    try { Restart-Self 'logo' 'Hidden'; exit } catch { $env:LIVE_CUA_SO = 'den' }
}
$Black = $env:LIVE_CUA_SO -eq 'den'

# Bấm đúp 2 lần: đưa cửa sổ đang chạy lên, không gửi chồng nhau.
$showEvent = New-Object Threading.EventWaitHandle $false, 'AutoReset', 'Local\LiveNhaTho-GuiLoi-HienLen'
$first = $true
$mutex = New-Object Threading.Mutex $true, 'Local\LiveNhaTho-GuiLoi', ([ref]$first)
if (-not $first) { [void]$showEvent.Set(); exit }

# Bảng dùng chung với cửa sổ. Phase: noi (đang nối) · pin (chờ nhập PIN) · chay (đã nối) · mat (mất kết nối).
$S = [hashtable]::Synchronized(@{ Phase = 'noi'; Hint = ''; Pin = $null; PinProblem = ''; Ppt = 'dong'; Index = $null; Total = $null; Text = ''
        Use = $null; Showing = $false; Logo = $null; Ready = $false; Error = $null; Stop = $false; Asking = $false; Shell = $null })
if (Test-Path $LogoFile) { $S.Logo = $LogoFile }
if (-not $Black -and -not (Start-SenderWindow $S $showEvent)) {
    $mutex.ReleaseMutex(); $mutex.Dispose()
    Restart-Self 'den' 'Normal'
    [Environment]::Exit(0)
}
if ($Black) { $Host.UI.RawUI.WindowTitle = 'LIVE POWERPOINT' }

function Write-Status([string]$Text, [string]$Color = 'Gray') {
    if (-not $Black) { return }
    Write-Host ('[{0}] {1}' -f (Get-Date -Format 'HH:mm:ss'), $Text) -ForegroundColor $Color
}

function Get-HttpStatus($ErrorRecord) {
    $response = $ErrorRecord.Exception.Response
    if ($response) { return [int]$response.StatusCode }
    return 0
}

function Invoke-Api([string]$Method, [string]$Path, $Body, [string]$Token) {
    $headers = @{}
    if ($Token) { $headers['Authorization'] = "Bearer $Token" }
    # PowerShell 5.1 gửi chuỗi sai mã tiếng Việt: đổi sang byte UTF-8 trước.
    $bytes = [Text.Encoding]::UTF8.GetBytes(($Body | ConvertTo-Json -Compress))
    Invoke-RestMethod -Method $Method -Uri "$Server/api$Path" -Headers $headers -Body $bytes `
        -ContentType 'application/json; charset=utf-8' -TimeoutSec 5 -UseBasicParsing
}

# PIN lưu mã hoá theo tài khoản Windows này (DPAPI), lần sau không phải nhập lại.
function Read-SavedPin {
    if (-not (Test-Path $PinFile)) { return $null }
    try {
        $secure = Get-Content $PinFile | ConvertTo-SecureString
        return [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
    } catch { return $null }
}
function Save-Pin([string]$Pin) {
    New-Item -ItemType Directory -Force (Split-Path $PinFile) | Out-Null
    ConvertTo-SecureString $Pin -AsPlainText -Force | ConvertFrom-SecureString | Set-Content $PinFile
}

function Read-Pin([string]$Problem) {
    if ($Black) {
        if ($Problem) { Write-Status $Problem Yellow }
        return Read-Host 'Nhập mã PIN điều khiển (hỏi anh Daniel) rồi bấm Enter'
    }
    $S.Pin = $null; $S.PinProblem = $Problem; $S.Phase = 'pin'
    while (-not $S.Pin -and -not $S.Stop) { Start-Sleep -Milliseconds 150 }
    $S.Phase = 'noi'
    return $S.Pin
}

# Logo lấy từ máy live, giữ lại cho lần sau. Không có thì cửa sổ chỉ thiếu hình.
function Save-Logo {
    if ($Black -or (Test-Path $LogoFile)) { return }
    try {
        New-Item -ItemType Directory -Force (Split-Path $LogoFile) | Out-Null
        Invoke-WebRequest "$Server/logo-nha-tho.png" -OutFile "$LogoFile.tam" -TimeoutSec 5 -UseBasicParsing
        Move-Item "$LogoFile.tam" $LogoFile -Force
        $S.Logo = $LogoFile
    } catch { $S.Logo = $null }
}

function Connect-LiveServer {
    $pin = Read-SavedPin
    while (-not $S.Stop) {
        $body = @{ deviceName = $DeviceName }
        if ($pin) { $body.pin = $pin }
        try {
            $ok = Invoke-Api 'POST' '/control/login' $body $null
            if ($pin) { Save-Pin $pin }
            $S.Phase = 'chay'; $S.Hint = ''
            Save-Logo
            Write-Status "Đã nối máy live ($Server). Cứ chiếu PowerPoint như bình thường, để cửa sổ này chạy." Green
            return $ok.token
        } catch {
            $status = Get-HttpStatus $_
            if ($status -eq 401) {
                Remove-Item $PinFile -ErrorAction SilentlyContinue
                Save-Logo
                $pin = Read-Pin $(if ($pin) { 'Mã PIN không đúng.' } else { '' })
            } elseif ($status -eq 429) {
                $S.Hint = 'Nhập sai mã PIN nhiều lần. Chờ 1 phút rồi máy tự thử lại.'
                Write-Status 'Nhập sai nhiều lần. Chờ 1 phút...' Yellow
                Start-Sleep -Seconds 60
            } else {
                $S.Hint = 'Kiểm tra laptop đã vào cùng wifi nhà thờ, và máy người vận hành đã mở Live Nhà Thờ.'
                Write-Status "Chưa nối được máy live $Server. Kiểm tra laptop đã vào wifi nhà thờ và máy live đã bật hệ thống (bấm đúp biểu tượng Live Nhà Thờ). Thử lại sau 5 giây..." Yellow
                Start-Sleep -Seconds 5
            }
        }
    }
}

if ($Black) {
    Write-Host "`n  GỬI LỜI BÀI HÁT SANG MÁY LIVE" -ForegroundColor Cyan
    Write-Host "  Đóng cửa sổ này = ngừng gửi lời (máy live tự ẩn lời sau 15 giây).`n" -ForegroundColor Cyan
}
$token = Connect-LiveServer
$lastKey = $null
$lastSent = [DateTime]::MinValue
$warnedNoPowerPoint = $false
# Slide vừa đổi mà ảnh chưa gửi được: thử lại mỗi 2 giây.
$needImage = $false; $lastImageTry = [DateTime]::MinValue
# Máy live quên ảnh khi mất nối > 15 giây hoặc bật lại: nối lại thì gửi lại ảnh, và cứ 30 giây gửi lại cho chắc (20/12).
$ImageRefreshSeconds = 30; $hadError = $false; $lastImageOk = [DateTime]::MinValue

while (-not $S.Stop) {
    $slide = Get-CurrentSlide
    $S.Ppt = if ($null -eq $slide) { 'dong' } elseif ($slide.index) { 'chieu' } else { 'mo' }
    if ($null -eq $slide) {
        if (-not $warnedNoPowerPoint) { Write-Status 'Chưa thấy PowerPoint đang chạy. Mở file bài hát rồi bấm F5 để trình chiếu.' Yellow }
        $warnedNoPowerPoint = $true
        $slide = $NoShow
    } else { $warnedNoPowerPoint = $false }
    $firstLine = ($slide.text -split "[`r`n`v]" | Where-Object { $_.Trim() } | Select-Object -First 1)
    $S.Index = $slide.index; $S.Total = $slide.total; $S.Text = [string]$firstLine
    $key = "$($slide.index)|$($slide.graphic)|$($slide.text)"
    if ($key -ne $lastKey -or ((Get-Date) - $lastSent).TotalSeconds -ge $HeartbeatSeconds) {
        try {
            $body = @{ text = $slide.text; index = $slide.index; total = $slide.total; graphic = $slide.graphic; main = $slide.main }
            $reply = Invoke-Api 'POST' '/lyrics/slide' $body $token
            $S.Phase = 'chay'; $S.Hint = ''; $S.Use = $reply.use; $S.Showing = [bool]$reply.showing
            if ($key -ne $lastKey) {
                if ($slide.index) { Write-Status "Slide $($slide.index)/$($slide.total): $firstLine" Green }
                else { Write-Status 'Không trình chiếu / slide trống: máy live ẩn lời.' Gray }
                $needImage = [bool]$slide.index
                $lastImageTry = [DateTime]::MinValue
            }
            if ($hadError) { $needImage = [bool]$slide.index }
            $hadError = $false
            $lastKey = $key; $lastSent = Get-Date
        } catch {
            $hadError = $true
            $S.Phase = 'mat'; $S.Showing = $false; $S.Hint = 'Kiểm tra wifi của laptop. Có mạng lại là tự nối, không cần làm gì.'
            if ((Get-HttpStatus $_) -eq 403) {
                Write-Status 'Phiên đã hết (máy live vừa bật lại?). Đang nối lại...' Yellow
                $token = Connect-LiveServer
                $lastKey = $null
            } else { Write-Status 'Mất kết nối máy live, đang thử lại...' Yellow; Start-Sleep -Seconds 2 }
        }
    }
    if ($slide.index -and ((Get-Date) - $lastImageOk).TotalSeconds -ge $ImageRefreshSeconds) { $needImage = $true }
    if ($needImage -and $slide.index -and ((Get-Date) - $lastImageTry).TotalSeconds -ge 2) {
        $lastImageTry = Get-Date
        if (Send-SlideImage $slide $token) { $needImage = $false; $lastImageOk = Get-Date }
    }
    # Thả tham chiếu tới PowerPoint ngay, để tắt PowerPoint không bị kẹt lại trong máy.
    $slide = $null
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
    Start-Sleep -Milliseconds $PollMs
}

# Bấm Ngừng gửi: máy live ẩn lời / slide ngay, không phải chờ 15 giây mới biết laptop đã nghỉ.
try { Invoke-Api 'POST' '/lyrics/slide' @{ text = ''; index = $null; total = $null; graphic = $false } $token | Out-Null } catch { $S.Error = $_.Exception.Message }
[Environment]::Exit(0)
