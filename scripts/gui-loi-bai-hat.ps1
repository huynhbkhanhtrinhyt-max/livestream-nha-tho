# GỬI LỜI BÀI HÁT: chạy trên LAPTOP TRÌNH CHIẾU (Windows + PowerPoint), không phải máy live.
# Đọc chữ + chụp ảnh slide PowerPoint đang chiếu, gửi qua wifi sang máy live. Người vận hành máy live chọn
# Tắt / Chỉ lời (2 dòng ngang) / Slide góc / Cả slide để hiện lên hình (TV + Facebook/YouTube).
# Laptop tải file này từ http://<IP máy live>/gui-loi-bai-hat.cmd (server tự điền địa chỉ vào dòng $Server).
# Chạy thử trên chính máy live: powershell -ExecutionPolicy Bypass -File scripts\gui-loi-bai-hat.ps1
$Server = '__SERVER_URL__'
if ($Server -notmatch '^https?://') { $Server = 'http://127.0.0.1' }
$DeviceName = "Laptop trình chiếu ($env:COMPUTERNAME)"
$PinFile = Join-Path $env:LOCALAPPDATA 'LiveNhaTho\pin.txt'
$PollMs = 250
$HeartbeatSeconds = 5
# Ảnh slide gửi sang máy live: cao 1080 điểm ảnh (đủ nét cho hình 1080p), JPEG.
$ImageHeight = 1080
$ImageFile = Join-Path $env:TEMP 'live-nha-tho-slide.jpg'
$Host.UI.RawUI.WindowTitle = 'GỬI LỜI BÀI HÁT'

function Write-Status([string]$Text, [string]$Color = 'Gray') {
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

function Connect-LiveServer {
    $pin = Read-SavedPin
    while ($true) {
        $body = @{ deviceName = $DeviceName }
        if ($pin) { $body.pin = $pin }
        try {
            $ok = Invoke-Api 'POST' '/control/login' $body $null
            if ($pin) { Save-Pin $pin }
            Write-Status "Đã nối máy live ($Server). Cứ chiếu PowerPoint như bình thường, để cửa sổ này chạy." Green
            return $ok.token
        } catch {
            $status = Get-HttpStatus $_
            if ($status -eq 401) {
                if ($pin) { Write-Status 'Mã PIN không đúng.' Yellow }
                Remove-Item $PinFile -ErrorAction SilentlyContinue
                $pin = Read-Host 'Nhập mã PIN điều khiển (hỏi anh Daniel) rồi bấm Enter'
            } elseif ($status -eq 429) {
                Write-Status 'Nhập sai nhiều lần. Chờ 1 phút...' Yellow
                Start-Sleep -Seconds 60
            } else {
                Write-Status "Chưa nối được máy live $Server. Kiểm tra laptop đã vào wifi nhà thờ và máy live đã bật hệ thống (bấm đúp biểu tượng Live Nhà Thờ). Thử lại sau 5 giây..." Yellow
                Start-Sleep -Seconds 5
            }
        }
    }
}

# Chữ trong 1 hình (kể cả hình nằm trong nhóm). Bỏ số trang, chân trang, ngày tháng.
function Add-ShapeText($Shape, $Lines) {
    if ($Shape.Type -eq 6) {
        foreach ($child in @($Shape.GroupItems | Sort-Object { $_.Top }, { $_.Left })) { Add-ShapeText $child $Lines }
        return
    }
    if ($Shape.Type -eq 14 -and @(13, 15, 16) -contains $Shape.PlaceholderFormat.Type) { return }
    if ($Shape.HasTextFrame -and $Shape.TextFrame.HasText) { $Lines.Add([string]$Shape.TextFrame.TextRange.Text) }
}

# Ảnh (hình chèn vào slide) phủ từ 1/2 slide trở lên: thường là trang home / bìa chương trình.
function Test-BigPicture($Shape, [double]$SlideArea) {
    $isPicture = @(11, 13) -contains $Shape.Type
    if ($Shape.Type -eq 14) { $isPicture = $Shape.PlaceholderFormat.ContainedType -eq 13 }
    return $isPicture -and ($Shape.Width * $Shape.Height / $SlideArea) -ge 0.5
}

$NoShow = @{ text = ''; index = $null; total = $null; graphic = $false; slide = $null; width = 16; height = 9 }

# Slide đang chiếu: @{ text; index; total; graphic; slide (đối tượng PowerPoint để chụp ảnh); width; height }.
# Không trình chiếu / màn đen / hết bài → $NoShow (máy live ẩn). $null = chưa mở PowerPoint hoặc PowerPoint đang bận.
function Get-CurrentSlide {
    try {
        $ppt = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application')
    } catch { return $null }
    try {
        if ($ppt.SlideShowWindows.Count -lt 1) { return $NoShow }
        $window = $ppt.SlideShowWindows.Item(1)
        if (@(3, 4, 5) -contains $window.View.State) { return $NoShow }
        $slide = $window.View.Slide
        $setup = $window.Presentation.PageSetup
        $area = $setup.SlideWidth * $setup.SlideHeight
        $lines = New-Object System.Collections.Generic.List[string]
        $graphic = $false
        foreach ($shape in @($slide.Shapes | Sort-Object { $_.Top }, { $_.Left })) {
            Add-ShapeText $shape $lines
            if (Test-BigPicture $shape $area) { $graphic = $true }
        }
        return @{
            text = ($lines -join "`n"); index = [int]$slide.SlideIndex; total = [int]$window.Presentation.Slides.Count
            graphic = $graphic; slide = $slide; width = $setup.SlideWidth; height = $setup.SlideHeight
        }
    } catch { return $null }
}

# Chụp slide thành JPEG rồi gửi (cho chế độ Slide góc / Cả slide). Trả $true nếu gửi được; lỗi thì vòng lặp thử lại.
function Send-SlideImage($Current, [string]$Token) {
    try {
        $width = [int]($ImageHeight * $Current.width / $Current.height)
        $Current.slide.Export($ImageFile, 'JPG', $width, $ImageHeight)
        Invoke-RestMethod -Method Post -Uri "$Server/api/lyrics/slide-image?index=$($Current.index)" -InFile $ImageFile `
            -ContentType 'image/jpeg' -Headers @{ Authorization = "Bearer $Token" } -TimeoutSec 10 -UseBasicParsing | Out-Null
        return $true
    } catch {
        Write-Status 'Chưa gửi được ảnh slide, sẽ thử lại (chữ vẫn gửi bình thường).' Yellow
        return $false
    }
}

Write-Host ''
Write-Host '  GỬI LỜI BÀI HÁT SANG MÁY LIVE' -ForegroundColor Cyan
Write-Host '  Đóng cửa sổ này = ngừng gửi lời (máy live tự ẩn lời sau 15 giây).' -ForegroundColor Cyan
Write-Host ''
$token = Connect-LiveServer
$lastKey = $null
$lastSent = [DateTime]::MinValue
$warnedNoPowerPoint = $false
# Slide vừa đổi mà ảnh chưa gửi được: thử lại mỗi 2 giây.
$needImage = $false
$lastImageTry = [DateTime]::MinValue
# Máy live quên ảnh khi mất nối > 15 giây hoặc bật lại: nối lại thì gửi lại ảnh, và cứ 30 giây gửi lại cho chắc (20/12).
$ImageRefreshSeconds = 30; $hadError = $false; $lastImageOk = [DateTime]::MinValue

while ($true) {
    $slide = Get-CurrentSlide
    if ($null -eq $slide) {
        if (-not $warnedNoPowerPoint) { Write-Status 'Chưa thấy PowerPoint đang chạy. Mở file bài hát rồi bấm F5 để trình chiếu.' Yellow }
        $warnedNoPowerPoint = $true
        $slide = $NoShow
    } else {
        $warnedNoPowerPoint = $false
    }
    $key = "$($slide.index)|$($slide.graphic)|$($slide.text)"
    if ($key -ne $lastKey -or ((Get-Date) - $lastSent).TotalSeconds -ge $HeartbeatSeconds) {
        try {
            $body = @{ text = $slide.text; index = $slide.index; total = $slide.total; graphic = $slide.graphic }
            Invoke-Api 'POST' '/lyrics/slide' $body $token | Out-Null
            if ($key -ne $lastKey) {
                $first = ($slide.text -split "[`r`n`v]" | Where-Object { $_.Trim() } | Select-Object -First 1)
                if ($slide.index) { Write-Status "Slide $($slide.index)/$($slide.total): $first" Green }
                else { Write-Status 'Không trình chiếu / slide trống: máy live ẩn lời.' Gray }
                $needImage = [bool]$slide.index
                $lastImageTry = [DateTime]::MinValue
            }
            if ($hadError) { $needImage = [bool]$slide.index }
            $hadError = $false
            $lastKey = $key
            $lastSent = Get-Date
        } catch {
            $hadError = $true
            if ((Get-HttpStatus $_) -eq 403) {
                Write-Status 'Phiên đã hết (máy live vừa bật lại?). Đang nối lại...' Yellow
                $token = Connect-LiveServer
                $lastKey = $null
            } else {
                Write-Status 'Mất kết nối máy live, đang thử lại...' Yellow
                Start-Sleep -Seconds 2
            }
        }
    }
    if ($slide.index -and ((Get-Date) - $lastImageOk).TotalSeconds -ge $ImageRefreshSeconds) { $needImage = $true }
    if ($needImage -and $slide.index -and ((Get-Date) - $lastImageTry).TotalSeconds -ge 2) {
        $lastImageTry = Get-Date
        if (Send-SlideImage $slide $token) {
            $needImage = $false
            $lastImageOk = Get-Date
        }
    }
    # Thả tham chiếu tới PowerPoint ngay, để tắt PowerPoint không bị kẹt lại trong máy.
    $slide = $null
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
    Start-Sleep -Milliseconds $PollMs
}
