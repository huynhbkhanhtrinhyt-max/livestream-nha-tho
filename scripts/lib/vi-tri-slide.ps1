# Máy chiếu đang có slide nào của bài nào (kiểu "Máy này", tách khỏi chieu-slide.ps1 29/12). doc-powerpoint.ps1 nạp ở luồng nói chuyện với PowerPoint, sau
# gui-loi-bai-hat-doc-slide.ps1, man-hinh-chieu.ps1 và bang-slide.ps1.

# Bài của phần mềm đang nằm trên máy chiếu; $null = không có (đã dừng, hoặc người dùng tự chiếu bằng F5 trong PowerPoint).
# QuietUntil: tới lúc đó thì khoan hỏi PowerPoint (đang chạy hiệu ứng, hỏi là treo tới khi chạy xong), cứ tin là đang ở slide Index. Later: việc phụ làm sau đó.
$Showing = @{ Deck = $null; Index = 0; Since = [DateTime]::MinValue; QuietUntil = [DateTime]::MinValue; Later = $null }
# Slide đứng yên chừng này thì hiệu ứng thường đã xong.
$StillMs = 1500

# Đối tượng điều khiển của cửa sổ chiếu. Không lấy ngay lúc vừa mở: đang chạy hiệu ứng thì câu hỏi này treo tới 2 giây.
function Get-View($Deck) {
    if (-not $Deck.view) { $Deck.view = $Deck.win.View }
    return $Deck.view
}

function Get-MyShow {
    $deck = $Showing.Deck
    if (-not $deck) { return $null }
    # Hỏi Windows, đừng hỏi PowerPoint: slide đang chạy hiệu ứng thì PowerPoint để câu hỏi treo tới 0,5 giây, bấm đổi bài là khựng (đo 29/12).
    if ([LiveProjector]::Exists($deck.handle)) { return $deck }
    # Người chiếu bấm Esc: PowerPoint đóng luôn bài mở ngầm.
    if ($Decks[$deck.path] -eq $deck) { $Decks.Remove($deck.path) }
    $Showing.Deck = $null
    return $null
}

function Get-MyHandles { return ,[long[]]@($Decks.Values | ForEach-Object { $_.handle }) }

# Cửa sổ chiếu người dùng tự mở trong PowerPoint (không có dấu của phần mềm).
function Get-UserShow($Ppt) {
    if (-not [LiveProjector]::HasOtherShow((Get-MyHandles))) { return $null }
    foreach ($window in $Ppt.SlideShowWindows) { if (-not $window.Presentation.Tags.Item($DeckTag)) { return $window } }
    return $null
}

# Thay hàm cùng tên của gui-loi-bai-hat-doc-slide.ps1: có nhiều bài đang mở thì phải lấy đúng bài người ta đang thấy.
function Get-ShowWindow($Ppt) {
    $deck = Get-MyShow
    $user = Get-UserShow $Ppt
    if (-not $user) { return $(if ($deck) { $deck.win } else { $null }) }
    if ($deck -and [LiveProjector]::TopPowerPoint() -eq $deck.handle) { return $deck.win }
    return $user
}

# Đường dẫn bài đang chiếu, để bảng slide biết tô ô nào.
function Get-ShowPath($Window) {
    $tag = [string]$Window.Presentation.Tags.Item($DeckTag)
    if ($tag) { return $tag.Substring(0, $tag.LastIndexOf('|')) }
    return [string]$Window.Presentation.FullName
}

# Chữ, hình trong slide tự chạy hiệu ứng (không cần bấm chuột) trong bao nhiêu mili giây.
function Get-EffectMs($Slide) {
    $start = 0.0; $end = 0.0
    foreach ($effect in $Slide.TimeLine.MainSequence) {
        $timing = $effect.Timing
        if ($timing.TriggerType -eq 1) { break }
        if ($timing.TriggerType -eq 3) { $start = $end }
        $end = [Math]::Max($end, $start + $timing.TriggerDelayTime + $timing.Duration)
    }
    return [int]([Math]::Min($end, 6) * 1000)
}

# Chữ slide của bài do phần mềm mở (bản sao, không ai sửa được) chỉ đọc 1 lần và đọc sẵn: slide đầu trước lúc chiếu, slide kế khi slide đang chiếu đã
# đứng yên. Đọc lúc đang chạy hiệu ứng thì mất tới 3 giây, phím qua slide phải chờ (đo 29/12).
function Read-Ahead($Deck, [int]$Index) {
    if ($Index -lt 1 -or $Index -gt $Deck.total -or $Deck.info.ContainsKey($Index)) { return }
    $slide = $Deck.pres.Slides.Item($Index)
    $info = Read-SlideInfo $slide $Deck.pres.PageSetup
    $info.effectMs = 0; $info.turnMs = 0
    try {
        $info.effectMs = Get-EffectMs $slide
        if ($slide.SlideShowTransition.EntryEffect -ne 0) { $info.turnMs = [int](1000 * [Math]::Min(3, [double]$slide.SlideShowTransition.Duration)) }
    } catch { }
    $Deck.info[$Index] = $info
}

function Set-Position($Deck, [int]$Index, [int]$QuietMs) {
    $Deck.seen[$Index] = $true; $Deck.at = $Index
    $Showing.Deck = $Deck; $Showing.Index = $Index; $Showing.Since = [DateTime]::UtcNow
    $Showing.QuietUntil = [DateTime]::UtcNow.AddMilliseconds($QuietMs)
}
function New-Position($Deck, [int]$Index) {
    $info = $Deck.info[$Index]
    return @{ text = $info.text; graphic = $info.graphic; main = $info.main; index = $Index; total = $Deck.total; window = $Deck.handle; path = $Deck.path }
}
# Đã rời slide mở đầu thì trả lại hiệu ứng chuyển slide của nó (Open-Show trong chieu-slide.ps1).
function Repair-Slide($Deck, [int]$Index) {
    if (-not $Deck.fix -or $Deck.fixFrom -eq $Index) { return }
    $work = $Deck.fix
    $Deck.fix = $null
    try { & $work } catch { }
}
function Invoke-Later {
    $work = $Showing.Later
    $Showing.Later = $null
    if ($work) { try { & $work } catch { } }
}

# Slide đang chiếu, thay Get-CurrentSlide khi bài do phần mềm chiếu: chỉ hỏi PowerPoint 3 câu mỗi nhịp. Lúc slide đang chạy hiệu ứng, mỗi câu PowerPoint
# trả lời mất ~0,1 giây; hỏi đủ 25 câu như Get-CurrentSlide là 3 giây sau mới biết slide mấy, phím bấm cũng phải chờ.
function Get-LocalSlide {
    $deck = $Showing.Deck
    $other = [LiveProjector]::HasOtherShow((Get-MyHandles))
    # Chỉ có các bài mở sẵn đang ẩn, không ai chiếu gì (vd đang chiếu bài FreeShow): khỏi hỏi PowerPoint, không thì bấm chiếu phải chờ câu hỏi đó thêm ~0,5 giây (đo 31/12).
    if (-not $deck -and -not $other -and $Decks.Count -gt 0) { Invoke-Later; return $NoShow }
    if (-not $deck -or $other) { Invoke-Later; return Get-CurrentSlide }
    if ([DateTime]::UtcNow -lt $Showing.QuietUntil -and [LiveProjector]::IsShown($deck.handle)) { return New-Position $deck $Showing.Index }
    Invoke-Later
    try { $state = (Get-View $deck).State } catch { [void](Get-MyShow); return Get-CurrentSlide }
    if (@(3, 4, 5) -contains $state) { return $NoShow }
    try { $index = [int]$deck.view.Slide.SlideIndex } catch { return $NoShow }
    if ($index -lt 1) { return $NoShow }
    Read-Ahead $deck $index
    Repair-Slide $deck $index
    if ($Showing.Index -ne $index) { $Showing.Index = $index; $Showing.Since = [DateTime]::UtcNow; $deck.seen[$index] = $true; $deck.at = $index }
    elseif (([DateTime]::UtcNow - $Showing.Since).TotalMilliseconds -gt $StillMs) { Read-Ahead $deck ($index + 1) }
    return New-Position $deck $index
}

# Bài giữ sẵn: cửa sổ còn nguyên hình slide cũ, PowerPoint có khi 0,7 giây sau mới vẽ slide mới (Daniel báo nhấp nháy 29/12). Chờ tới khi hình đổi rồi mới bỏ tấm
# che, lâu nhất chừng này. Vào lại đúng slide cũ thì hình có thể không đổi gì: chờ ngắn thôi.
$RedrawMs = 900
$SameSlideMs = 150
function Wait-Redraw($Deck, [int]$Index) {
    if (-not $Deck.print) { return Start-Sleep -Milliseconds $DrawMs }
    $limit = if ($Deck.printOf -eq $Index) { $SameSlideMs } else { $RedrawMs }
    $watch = [Diagnostics.Stopwatch]::StartNew()
    while ($watch.ElapsedMilliseconds -lt $limit -and [LiveCover]::Print($Deck.handle) -eq $Deck.print) { Start-Sleep -Milliseconds 10 }
}
# Ẩn cửa sổ chiếu, nhớ hình đang có trong đó.
function Hide-Window($Deck) {
    $Deck.print = if ($CoverReady) { [LiveCover]::Print($Deck.handle) } else { 0 }
    $Deck.printOf = $Deck.at
    [LiveProjector]::Hide($Deck.handle)
}
