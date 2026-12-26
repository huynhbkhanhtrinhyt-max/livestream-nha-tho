# Bảng slide PowerPoint cho kiểu "Máy này" (Daniel chốt 26/12): danh sách file đang mở, ảnh nhỏ từng slide, bấm slide nào chiếu slide đó.
# doc-powerpoint.ps1 nạp file này ở luồng nói chuyện với PowerPoint. Cần gui-loi-bai-hat-doc-slide.ps1 và man-hinh-chieu.ps1 nạp trước.
# Hàm nào cũng ném lỗi khi PowerPoint không làm được; người gọi báo lại cho server.

# Đủ nét khi phóng to tới 1 slide mỗi hàng (26/12). Đo: 800 px ~30 ms, ~16 KB / ảnh, không chậm hơn 400 px.
$PictureWidth = 800

# Các file đang mở có cửa sổ (file mở ngầm, khung xem trước của File Explorer thì bỏ).
function Get-OpenShows($Ppt) {
    foreach ($show in @($Ppt.Presentations)) { if ($show.Windows.Count -gt 0) { $show } }
}

# File cần dùng: đúng mã server hỏi; không có thì file đang chiếu, rồi tới file đang mở trên cùng.
function Get-Show($Ppt, [string]$Id) {
    $open = @(Get-OpenShows $Ppt)
    if ($Id) { return $open | Where-Object { $_.FullName -eq $Id } | Select-Object -First 1 }
    if ($Ppt.SlideShowWindows.Count -gt 0) { return $Ppt.SlideShowWindows.Item(1).Presentation }
    if ($open.Count -eq 0) { return $null }
    $active = $Ppt.ActiveWindow.Presentation
    return $(if ($active) { $active } else { $open[0] })
}

function Get-Deck([string]$Id) {
    $ppt = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application')
    $shows = @(Get-OpenShows $ppt | ForEach-Object { @{ id = [string]$_.FullName; name = [IO.Path]::GetFileNameWithoutExtension([string]$_.Name) } })
    $show = Get-Show $ppt $Id
    if (-not $show) { return @{ shows = $shows; id = $null; total = 0 } }
    return @{ shows = $shows; id = [string]$show.FullName; total = [int]$show.Slides.Count }
}

# Ảnh nhỏ của 1 slide (JPEG, base64). Chụp ra file tạm vì PowerPoint không trả ảnh thẳng.
function Get-SlidePicture([string]$Id, [int]$Index) {
    $ppt = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application')
    $show = Get-Show $ppt $Id
    $setup = $show.PageSetup
    $file = Join-Path ([IO.Path]::GetTempPath()) "live-nha-tho-slide-$PID.jpg"
    try {
        $show.Slides.Item($Index).Export($file, 'JPG', $PictureWidth, [int]($PictureWidth * $setup.SlideHeight / $setup.SlideWidth))
        return [Convert]::ToBase64String([IO.File]::ReadAllBytes($file))
    } finally { Remove-Item $file -ErrorAction SilentlyContinue }
}

# Chiếu file $Id, tới slide $Index (0 = chiếu từ đầu, đang chiếu rồi thì giữ nguyên slide). Đang chiếu file khác thì thoát file đó trước.
function Start-Show([string]$Id, [int]$Index) {
    $ppt = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application')
    $show = Get-Show $ppt $Id
    if (-not $show) { throw 'Không thấy file' }
    $window = $null
    foreach ($one in @($ppt.SlideShowWindows)) { if ($one.Presentation.FullName -eq $show.FullName) { $window = $one } else { $one.View.Exit() } }
    $fresh = $null -eq $window
    if ($fresh) { $window = $show.SlideShowSettings.Run() }
    # Đang ở màn đen "hết bài" thì cũng quay lại được.
    if ($Index -gt 0) { $window.View.GotoSlide($Index) } elseif ($window.View.State -eq 5) { $window.View.First() }
    if ($TopsReady) { [LiveProjector]::BringPowerPoint($fresh) }
}

function Stop-Show {
    $ppt = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application')
    foreach ($one in @($ppt.SlideShowWindows)) { $one.View.Exit() }
}
