# Đọc slide PowerPoint đang chiếu (chữ + ảnh) cho gui-loi-bai-hat.ps1. Server ghép file này vào Live-PowerPoint.cmd
# (server/src/lib/lyricsSender.ts). Dùng $Server, $ImageHeight, $ImageFile, Write-Status của file chính.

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

# Dòng chữ to hẳn so với phần còn lại (từ 1,3 lần): gần như chắc là tên bài, phần chữ nhỏ là thể loại / người hát (25/12). Hỏi cỡ chữ tốn
# thời gian nên mỗi slide chỉ hỏi 1 lần. Chữ đều nhau (lời bài hát) hoặc không đọc được cỡ → $null.
$MainLine = @{ Key = ''; Text = $null }
function Get-MainLine($Slide, [string]$Key) {
    if ($MainLine.Key -eq $Key) { return $MainLine.Text }
    $MainLine.Key = $Key; $MainLine.Text = $null
    $rows = New-Object System.Collections.Generic.List[object]
    foreach ($shape in @($Slide.Shapes | Sort-Object { $_.Top }, { $_.Left })) {
        $parts = if ($shape.Type -eq 6) { @($shape.GroupItems) } else { @($shape) }
        foreach ($part in $parts) {
            $lines = New-Object System.Collections.Generic.List[string]
            Add-ShapeText $part $lines
            if ($lines.Count -eq 0) { continue }
            foreach ($paragraph in @($part.TextFrame.TextRange.Paragraphs())) {
                $text = ([string]$paragraph.Text).Trim()
                if ($text) { $rows.Add(@{ Text = $text; Size = [double]$paragraph.Font.Size }) }
            }
        }
    }
    $max = ($rows | ForEach-Object { $_.Size } | Measure-Object -Maximum).Maximum
    $rest = @($rows | Where-Object { $_.Size -lt $max })
    if ($rest.Count -eq 0 -or @($rest | Where-Object { $_.Size -le 0 -or $_.Size * 1.3 -gt $max }).Count -gt 0) { return $null }
    $main = @($rows | Where-Object { $_.Size -eq $max } | ForEach-Object { $_.Text }) -join "`n"
    if ($main.Length -le 400) { $MainLine.Text = $main }
    return $MainLine.Text
}

$NoShow = @{ text = ''; index = $null; total = $null; graphic = $false; main = $null; window = 0; slide = $null; width = 16; height = 9 }

# Cửa sổ chiếu đang xem. Kiểu "Máy này" giữ sẵn nhiều bài nên lib/chieu-slide.ps1 thay hàm này bằng bản của nó.
function Get-ShowWindow($Ppt) { return $Ppt.SlideShowWindows.Item(1) }

# Chữ của 1 slide: @{ text; graphic (có ảnh phủ từ nửa slide); main (dòng to hẳn) }.
function Read-SlideInfo($Slide, $Setup) {
    $area = $Setup.SlideWidth * $Setup.SlideHeight
    $lines = New-Object System.Collections.Generic.List[string]
    $graphic = $false
    foreach ($shape in @($Slide.Shapes | Sort-Object { $_.Top }, { $_.Left })) {
        Add-ShapeText $shape $lines
        if (Test-BigPicture $shape $area) { $graphic = $true }
    }
    $text = $lines -join "`n"
    $main = $null
    $count = @($text -split "[`r`n`v]" | Where-Object { $_.Trim() }).Count
    if ($count -ge 2 -and $count -le 6) { try { $main = Get-MainLine $Slide "$($Slide.SlideID)|$text" } catch { $main = $null } }
    return @{ text = $text; graphic = $graphic; main = $main }
}
# Slide đang chiếu: @{ text; index; total; graphic; main; window (mã cửa sổ trình chiếu); slide (đối tượng PowerPoint để chụp ảnh); width; height }.
# Không trình chiếu / màn đen / hết bài → $NoShow (máy live ẩn). $null = chưa mở PowerPoint hoặc PowerPoint đang bận.
function Get-CurrentSlide {
    try {
        $ppt = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application')
    } catch {
        # Máy chính (bang-slide.ps1) có cách nối khác khi Windows báo không thấy; laptop thì không có hàm này.
        $ppt = if (Get-Command Get-RunningPowerPoint -ErrorAction SilentlyContinue) { Get-RunningPowerPoint } else { $null }
        if (-not $ppt) { return $null }
    }
    try {
        if ($ppt.SlideShowWindows.Count -lt 1) {
            # Đã đóng cửa sổ mà PowerPoint còn chạy ngầm (vd khung xem trước của File Explorer giữ lại): coi như chưa mở (25/12).
            if ($ppt.Visible -eq 0 -and $ppt.Windows.Count -lt 1) { return $null }
            return $NoShow
        }
        $window = Get-ShowWindow $ppt
        if (-not $window) { return $NoShow }
        if (@(3, 4, 5) -contains $window.View.State) { return $NoShow }
        $slide = $window.View.Slide
        # Đúng lúc đang thoát trình chiếu thì PowerPoint trả slide rỗng (gặp 26/12).
        if (-not $slide.SlideIndex) { return $NoShow }
        $setup = $window.Presentation.PageSetup
        $info = Read-SlideInfo $slide $setup
        $handle = 0
        try { $handle = [long]$window.HWND } catch { $handle = 0 }
        return @{
            text = $info.text; window = $handle; index = [int]$slide.SlideIndex; total = [int]$window.Presentation.Slides.Count
            graphic = $info.graphic; main = $info.main; slide = $slide; showWindow = $window; width = $setup.SlideWidth; height = $setup.SlideHeight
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
