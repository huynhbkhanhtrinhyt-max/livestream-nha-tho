# Đọc slide PowerPoint đang chiếu (chữ + ảnh) cho gui-loi-bai-hat.ps1. Server ghép file này vào Gui-loi-bai-hat.cmd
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
