# Mở file PowerPoint cho kiểu "Máy này" (Daniel chốt 26/12, đổi sang thư mục 29/12): server đọc danh sách file trong thư mục rồi đưa đường dẫn, ở đây
# mở ngầm (không cửa sổ soạn bài), đếm slide, chụp ảnh nhỏ. Chiếu / dừng / qua slide: chieu-slide.ps1. doc-powerpoint.ps1 nạp 2 file này ở luồng nói
# chuyện với PowerPoint. Cần gui-loi-bai-hat-doc-slide.ps1 và man-hinh-chieu.ps1 nạp trước. Hàm nào cũng ném lỗi khi PowerPoint không làm được.
# File nào cũng mở bằng bản sao trong bộ nhớ (Untitled): file gốc không bị khoá, người dùng vẫn mở ra sửa, đổi tên, xoá được (thử 29/12).

# Đủ nét khi phóng to tới 1 slide mỗi hàng (26/12). Đo: 800 px ~30 ms, ~16 KB / ảnh, không chậm hơn 400 px.
$PictureWidth = 800
# Dấu ghi vào bản sao do phần mềm mở: "đường dẫn|bản nào". Còn dấu này thì phần mềm bật lại vẫn nhận ra bài đang chiếu.
$DeckTag = 'LIVENHATHO'

# Bài đang mở: đường dẫn → @{ path; stamp; pres; total; win + view (cửa sổ chiếu, $null = mới mở để xem); handle; info (chữ từng slide đã đọc); media ($true: có nhạc / video); seen (các slide người ta đã thấy) }.
$Decks = @{}
$Power = @{ App = $null }

# PowerPoint đang chạy thì dùng luôn, chưa thì tự mở ngầm. Giữ tham chiếu suốt lúc dùng kiểu "Máy này", không thì PowerPoint mở ngầm tự thoát.
function Get-PowerPoint([switch]$OnlyRunning) {
    if ($Power.App) {
        try { [void]$Power.App.Presentations.Count; return $Power.App } catch { $Power.App = $null; $Decks.Clear(); $Showing.Deck = $null }
    }
    try { $Power.App = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application') } catch {
        if ($OnlyRunning) { return $null }
        $Power.App = New-Object -ComObject PowerPoint.Application
    }
    return $Power.App
}

function Close-Deck($Deck) {
    if ($Decks[$Deck.path] -eq $Deck) { $Decks.Remove($Deck.path) }
    try { if ($Deck.win) { $Deck.win.View.Exit() } else { $Deck.pres.Saved = -1; $Deck.pres.Close() } } catch { }
}

# Bài $Path ở bản $Stamp (đổi khi file vừa được sửa). Đang mở sẵn đúng bản đó thì dùng lại; mỗi lúc chỉ giữ 1 bài "mở để xem" cho nhẹ máy.
function Open-Deck([string]$Path, [string]$Stamp) {
    $deck = $Decks[$Path]
    if ($deck -and $deck.stamp -eq $Stamp) { try { [void]$deck.pres.Name; return $deck } catch { $Decks.Remove($Path) } }
    if (-not (Test-Path -LiteralPath $Path)) { throw 'Không thấy file' }
    $ppt = Get-PowerPoint
    # File vừa được sửa: bỏ bản cũ. Bản cũ đang nằm trên máy chiếu thì để Hide-Deck lo.
    if ($deck -and $deck -ne $Showing.Deck) { Close-Deck $deck }
    foreach ($old in @($Decks.Values)) { if (-not $old.win) { Close-Deck $old } }
    # Không chạy macro của file, không hiện hộp hỏi (nó nằm khuất, PowerPoint đứng chờ). Trả lại ngay: đây là cài đặt chung, để nguyên thì PowerPoint
    # không hỏi lưu file người dùng đang soạn.
    $alerts = $ppt.DisplayAlerts; $macros = $ppt.AutomationSecurity
    try {
        $ppt.DisplayAlerts = 1; $ppt.AutomationSecurity = 3
        $pres = $ppt.Presentations.Open($Path, -1, -1, 0)
    } finally { $ppt.DisplayAlerts = $alerts; $ppt.AutomationSecurity = $macros }
    [void]$pres.Tags.Add($DeckTag, "$Path|$Stamp")
    $deck = @{ path = $Path; stamp = $Stamp; pres = $pres; total = [int]$pres.Slides.Count; win = $null; view = $null; handle = [long]0; info = @{}; seen = @{}; media = Test-Media $Path }
    $Decks[$Path] = $deck
    return $deck
}

# Ảnh nhỏ của 1 slide (JPEG, base64). Chụp ra file tạm vì PowerPoint không trả ảnh thẳng.
function Get-SlidePicture($Deck, [int]$Index) {
    $setup = $Deck.pres.PageSetup
    $file = Join-Path ([IO.Path]::GetTempPath()) "live-nha-tho-slide-$PID.jpg"
    try {
        $Deck.pres.Slides.Item($Index).Export($file, 'JPG', $PictureWidth, [int]($PictureWidth * $setup.SlideHeight / $setup.SlideWidth))
        return [Convert]::ToBase64String([IO.File]::ReadAllBytes($file))
    } finally { Remove-Item $file -ErrorAction SilentlyContinue }
}

# Có nhạc / video trong bài: rời bài thì phải thoát hẳn, giữ lại phía sau là nó vẫn kêu. Xem tên file nằm trong file .pptx (vài mili giây); hỏi PowerPoint
# từng hình thì mất 2–3 giây, trong lúc đó phím qua slide phải chờ (đo 29/12). File .ppt đời cũ không xem kiểu này được: coi như có cho chắc.
function Test-Media([string]$Path) {
    if ($Path -match '\.pp[st]$') { return $true }
    try {
        Add-Type -AssemblyName System.IO.Compression
        $stream = New-Object IO.FileStream $Path, 'Open', 'Read', 'ReadWrite, Delete'
        try {
            $zip = New-Object IO.Compression.ZipArchive $stream
            foreach ($entry in $zip.Entries) { if ($entry.FullName -match '^ppt/media/.+\.(mp4|m4v|mov|wmv|avi|mpe?g|mkv|mp3|wav|m4a|wma|aac|mid)$') { return $true } }
            return $false
        } finally { $stream.Dispose() }
    } catch { return $true }
}
