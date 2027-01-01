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
# PowerPoint đang chạy, không mở mới; $null = chưa mở. Chạy ngầm chưa từng được bấm vào thì Windows báo "không thấy" (MK_E_UNAVAILABLE) dù nó còn cửa sổ chiếu: tạo đối
# tượng mới là nối vào đúng nó, vì PowerPoint chỉ chạy 1 bản. Trước 31/12 bỏ qua chỗ này nên bật lại phần mềm lúc đang có slide là bài cũ kẹt trên máy chiếu, live đen.
function Get-RunningPowerPoint {
    try { return [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application') } catch { }
    try {
        if (@([LiveProjector]::Shows()).Count -eq 0 -or -not (Get-Process POWERPNT -ErrorAction SilentlyContinue)) { return $null }
        return New-Object -ComObject PowerPoint.Application
    } catch { return $null }
}
# PowerPoint đã chết thì hỏi nó có khi KHÔNG ném lỗi mà trả về rỗng (đo 1/1/2027): phải nhìn giá trị, không thì giữ mãi mối nối hỏng, bấm chiếu lần nào cũng lỗi.
function Test-PowerPointAlive { try { return $null -ne $Power.App -and [bool][string]$Power.App.Version } catch { return $false } }
function Get-PowerPoint([switch]$OnlyRunning) {
    if ($Power.App) {
        if (Test-PowerPointAlive) { return $Power.App }
        $Power.App = $null; $Decks.Clear(); $Showing.Deck = $null; $Showing.Later = $null
    }
    $Power.App = Get-RunningPowerPoint
    if (-not $Power.App -and -not $OnlyRunning) { $Power.App = New-Object -ComObject PowerPoint.Application }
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
function Get-SlidePicture($Deck, [int]$Index, [int]$Width = $PictureWidth) {
    $setup = $Deck.pres.PageSetup
    $file = Join-Path ([IO.Path]::GetTempPath()) "live-nha-tho-slide-$PID.jpg"
    try {
        $Deck.pres.Slides.Item($Index).Export($file, 'JPG', $Width, [int]($Width * $setup.SlideHeight / $setup.SlideWidth))
        return [Convert]::ToBase64String([IO.File]::ReadAllBytes($file))
    } finally { Remove-Item $file -ErrorAction SilentlyContinue }
}

# Kiểu "Nhẹ máy" (1/1/2027, lightDeck.ts): ảnh Full HD để chiếu + chữ của slide cho Lời tự động.
$PageWidth = 1920
function Get-SlidePage($Deck, [int]$Index) {
    $slide = $Deck.pres.Slides.Item($Index)
    $info = Read-SlideInfo $slide $Deck.pres.PageSetup
    return @{ picture = Get-SlidePicture $Deck $Index $PageWidth; text = [string]$info.text; main = $info.main; graphic = [bool]$info.graphic; hidden = $slide.SlideShowTransition.Hidden -ne 0 }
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
