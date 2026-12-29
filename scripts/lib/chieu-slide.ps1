# Chiếu / dừng / qua slide PowerPoint cho kiểu "Máy này" (tách khỏi bang-slide.ps1 29/12). Daniel chốt 29/12: bài đã chiếu thì giữ sẵn tới khi tắt hệ thống
# để quay lại là có ngay; đổi bài thì mờ dần, vẫn giữ hiệu ứng chữ của slide đầu. Lúc chưa chiếu gì thì mở sẵn MỌI bài trong thư mục (Open-Ready, Daniel chốt
# 29/12, ~37 MB / bài): bấm là đổi, khỏi chờ mở file.
# Bài giữ sẵn phải ẨN cửa sổ, không chỉ nằm phía sau: người chiếu bấm Esc thì bài đang chiếu đóng lại, bài cũ mà còn nằm đó là lộ ra máy chiếu.
# PowerPoint tự tạm dừng các bài không phải bài vừa chiếu (View.State = 2). SlideShowWindow.HWND trả trống khi gọi từ đây nên phải tự tìm mã cửa sổ.

$FadeMs = 300
# Cửa sổ chiếu vừa mở: chờ PowerPoint vẽ xong khung đầu rồi mới bỏ tấm che.
$DrawMs = 120

# Tới slide $Index mà không chạy hiệu ứng chuyển slide (đang mờ dần rồi). Slide đã chiếu trước đó thì hiện đủ chữ luôn, chưa chiếu thì chữ chạy hiệu ứng.
function Enter-Slide($Deck, [int]$Index) {
    $view = Get-View $Deck
    Read-Ahead $Deck $Index
    $again = if ($Deck.seen[$Index]) { 0 } else { -1 }
    if (-not $again -and @(3, 4, 5) -notcontains $view.State -and $view.Slide.SlideIndex -eq $Index) { return }
    $effect = $Deck.pres.Slides.Item($Index).SlideShowTransition
    $kind = $effect.EntryEffect
    if ($kind -ne 0) { $effect.EntryEffect = 0 }
    $view.GotoSlide($Index, $again)
    # Trả hiệu ứng chuyển của slide SAU khi đã rời nó (xem Open-Show). Bài mở sẵn thì slide 1 đang chờ trả: giờ sang slide khác là trả được rồi.
    if ($Deck.fixFrom -ne $Index) { Repair-Slide $Deck $Index }
    if ($kind -ne 0) { $Deck.fix = { $effect.EntryEffect = $kind }.GetNewClosure(); $Deck.fixFrom = $Index }
}

# Mở cửa sổ chiếu, vào thẳng slide $Index: tạm ẩn các slide đứng trước (chiếu từ slide 1 rồi mới nhảy tới thì phải chờ hiệu ứng của slide 1). Presenter View là
# cài đặt chung của PowerPoint: tắt lúc mở, không thì nó che màn hình điều khiển. Trả lại như cũ sau khi hiệu ứng chạy xong (Later).
function Open-Show($Deck, [int]$Index) {
    Read-Ahead $Deck $Index
    $known = [LiveProjector]::Shows()
    $settings = $Deck.pres.SlideShowSettings
    $before = @{ presenter = $settings.ShowPresenterView; range = $settings.RangeType; effect = $Deck.pres.Slides.Item($Index).SlideShowTransition; hidden = @() }
    $before.kind = $before.effect.EntryEffect
    $before.effect.EntryEffect = 0
    if ($Index -gt 1) {
        $settings.RangeType = 1
        foreach ($i in 1..($Index - 1)) { $step = $Deck.pres.Slides.Item($i).SlideShowTransition; if ($step.Hidden -eq 0) { $step.Hidden = -1; $before.hidden += $step } }
    }
    $settings.ShowPresenterView = 0
    Invoke-Later
    $Showing.Later = {
        foreach ($step in $before.hidden) { $step.Hidden = 0 }
        $settings.ShowPresenterView = $before.presenter
    }.GetNewClosure()
    # Trả hiệu ứng chuyển của slide này SAU khi đã rời nó: sửa slide đang nằm trên máy chiếu là PowerPoint chạy lại hiệu ứng chữ từ đầu, rồi treo thêm 2–3 giây.
    $Deck.fix = { $before.effect.EntryEffect = $before.kind }.GetNewClosure()
    $Deck.fixFrom = $Index
    try { $Deck.win = $settings.Run() } catch { Invoke-Later; throw }
    $Deck.handle = [long](@([LiveProjector]::Shows() | Where-Object { $known -notcontains $_ }) | Select-Object -First 1)
}

# Mở sẵn 1 bài lúc chưa chiếu gì: mở cửa sổ chiếu rồi ẩn ngay. Cửa sổ đó hiện ra ~0,1 giây nên phải che máy chiếu lại, trừ khi cửa sổ của phần mềm đang nằm trên
# cùng ($Covered). Máy 1 màn hình thì thôi (nó che kín màn hình điều khiển); bài có nhạc / video cũng thôi (nó kêu).
function Open-Ready([string]$Path, [string]$Stamp, [bool]$Covered) {
    $deck = Open-Deck $Path $Stamp
    if ($deck.win -or $deck.media -or $deck.total -eq 0 -or [LiveProjector]::Screens() -lt 2) { return }
    $sheet = -not $Covered -and $CoverReady -and [LiveCover]::ShowProjector()
    if (-not $Covered -and -not $sheet) { return }
    [LiveProjector]::Preparing = $true
    try {
        Open-Show $deck 1
        # Hiệu ứng của slide 1 chạy lại từ đầu lúc chiếu thật (Enter-Slide), giờ cho đứng yên kẻo tốn máy. Ẩn trước: hỏi PowerPoint có khi phải chờ.
        [LiveProjector]::Hide($deck.handle)
        try { (Get-View $deck).State = 2 } catch { }
    } finally {
        Invoke-Later
        [LiveProjector]::Preparing = $false
        if ($sheet) { [LiveCover]::Fade(0) }
    }
}

# Rời 1 bài: ẩn đi, giữ sẵn để quay lại. Có nhạc / video thì thoát hẳn.
function Hide-Deck($Deck) {
    if ($Showing.Deck -eq $Deck) { $Showing.Deck = $null; Invoke-Later }
    Repair-Slide $Deck 0
    if ($Deck.media -or $Decks[$Deck.path] -ne $Deck) { Close-Deck $Deck } else { Hide-Window $Deck }
}

# Bấm slide trong chính bài đang nằm trên máy chiếu: chuyển như trong PowerPoint, không che.
function Test-SameShow([string]$Path, [string]$Stamp) {
    $deck = $Showing.Deck
    return $deck -and $deck.path -eq $Path -and $deck.stamp -eq $Stamp -and [LiveProjector]::TopPowerPoint() -eq $deck.handle
}

# Chiếu file $Path tới slide $Index (0 = từ đầu; đang chiếu chính nó thì giữ nguyên slide). $Covered: doc-powerpoint.ps1 đã chụp máy chiếu làm tấm che ngay lúc
# bấm; ở đây lo cho nó tan. Không có slide nào đang chiếu thì không che, kẻo màn hình nền bị giữ lại trên live.
function Start-Show([string]$Path, [string]$Stamp, [int]$Index, [bool]$Covered) {
    $old = Get-MyShow
    try {
        if (Test-SameShow $Path $Stamp) {
            if ($Index -gt 0) {
                Read-Ahead $old $Index
                (Get-View $old).GotoSlide($Index)
                Set-Position $old $Index ($old.info[$Index].turnMs + $old.info[$Index].effectMs)
            } elseif ((Get-View $old).State -eq 5) { (Get-View $old).First() } # màn đen "hết bài"
            return
        }
        # Slide cũ còn chạy hiệu ứng thì PowerPoint mở bài mới rất chậm (1,2 giây thay vì 0,3): cho nó đứng lại, đằng nào cũng đang bị che.
        if ($old) { try { (Get-View $old).State = 2 } catch { } }
        try {
            $deck = Open-Deck $Path $Stamp
            if ($deck.win -and -not [LiveProjector]::Exists($deck.handle)) { $Decks.Remove($Path); $deck = Open-Deck $Path $Stamp }
            if ($deck.total -eq 0) { throw 'File chưa có slide nào' }
            $fresh = $null -eq $deck.win
            $user = Get-UserShow (Get-PowerPoint)
            $to = [Math]::Max(1, $Index)
            $again = $deck.seen[$to]
            if ($fresh) { Open-Show $deck $to } else { Enter-Slide $deck $to; $deck.win.Activate() }
            # Cắm máy chiếu giữa buổi: gọi bài mở sẵn lên là PowerPoint kéo nó về màn hình chính (đo 29/12).
            [LiveScreens]::Place($deck.handle)
            if ($CoverReady -and [LiveCover]::Above() -ne 0 -and -not [LiveProjector]::Hold) { [LiveScreens]::RaiseUnder($deck.handle) } else { [LiveProjector]::Raise($deck.handle) }
            Set-Position $deck $to $(if ($again) { 400 } else { $deck.info[$to].effectMs + 300 })
            if ($Covered) { if ($fresh) { Start-Sleep -Milliseconds $DrawMs } else { Wait-Redraw $deck $to } }
        } catch {
            # Không mở được bài mới: bài cũ chạy tiếp.
            if ($old) { try { (Get-View $old).State = 1 } catch { } }
            throw
        }
    } finally { if ($Covered) { [LiveCover]::Fade($FadeMs) } }
    [LiveProjector]::BringPowerPoint()
    if ($old -and $old -ne $deck) { Hide-Deck $old }
    if ($user) { try { $user.View.Exit() } catch { } }
}

function Stop-Show {
    $deck = Get-MyShow
    if ($deck) { Hide-Deck $deck }
    $ppt = Get-PowerPoint -OnlyRunning
    if (-not $ppt) { return }
    while ($user = Get-UserShow $ppt) { $user.View.Exit() }
}

# Bấm Sau ở màn "hết bài" (State 5) là PowerPoint thoát trình chiếu, lộ màn hình nền ra máy chiếu: bỏ qua.
function Move-Slide([string]$Step) {
    $ppt = Get-PowerPoint -OnlyRunning
    $window = if ($ppt) { Get-ShowWindow $ppt } else { $null }
    if (-not $window) { return $false }
    $Showing.QuietUntil = [DateTime]::MinValue
    if ($Step -eq 'next') { if ($window.View.State -ne 5) { $window.View.Next() } } else { $window.View.Previous() }
    return $true
}

# Phần mềm vừa bật lại (cập nhật, bị tắt ngang): bài đang nằm trên máy chiếu thì nhận lại, các bài mở sẵn của lần trước thì đóng, không thì mỗi lần bật lại là
# thêm một lượt bài chạy ngầm (gặp 29/12: 53 bài, 3 GB RAM). Từng bài một, bài nào lỗi thì bỏ qua: danh sách của PowerPoint có khi lẫn 1 mục rỗng.
function Restore-Decks {
    $ppt = Get-PowerPoint -OnlyRunning
    if (-not $ppt) { return }
    $windows = @{}
    foreach ($window in $ppt.SlideShowWindows) { try { $windows[[string]$window.Presentation.Name] = $window } catch { } }
    $live = @()
    foreach ($i in $ppt.Presentations.Count..1) {
        try {
            $pres = $ppt.Presentations.Item($i)
            $tag = [string]$pres.Tags.Item($DeckTag)
            if (-not $tag) { continue }
            $cut = $tag.LastIndexOf('|')
            $deck = @{ path = $tag.Substring(0, $cut); stamp = $tag.Substring($cut + 1); pres = $pres; total = [int]$pres.Slides.Count; win = $windows[[string]$pres.Name]; view = $null; handle = [long]0; info = @{}; seen = @{}; media = $true }
            # Bài mở sẵn hoặc đã rời thì PowerPoint để tạm dừng (2).
            if ($deck.win -and (Get-View $deck).State -ne 2) { $live += $deck } else { Close-Deck $deck }
        } catch { }
    }
    $visible = @([LiveProjector]::Shows() | Where-Object { [LiveProjector]::IsShown($_) })
    foreach ($deck in $live) {
        if ($visible.Count -eq 1 -and -not $Showing.Deck) {
            $deck.handle = [long]$visible[0]
            $deck.media = Test-Media $deck.path
            $Decks[$deck.path] = $deck; $Showing.Deck = $deck
        } else { Close-Deck $deck }
    }
}

# Số file đang mở thật. Danh sách của PowerPoint có khi sót 1 mục rỗng (không tên, không slide) sau khi phần mềm bị tắt ngang; đếm cả nó thì PowerPoint không bao
# giờ được tắt (gặp 29/12).
function Get-OpenFiles($Ppt) {
    $count = 0
    foreach ($i in $Ppt.Presentations.Count..1) { try { if ([string]$Ppt.Presentations.Item($i).Name) { $count++ } } catch { } }
    return $count
}

# Tắt hệ thống live: đóng mọi bài phần mềm đã mở; PowerPoint mở ngầm mà người dùng không mở gì thì tắt luôn. -KeepShown: chừa bài đang nằm trên máy chiếu.
function Close-All([switch]$KeepShown) {
    Invoke-Later
    $shown = if ($KeepShown) { Get-MyShow } else { $null }
    foreach ($deck in @($Decks.Values)) { if ($deck -ne $shown) { Close-Deck $deck } }
    if ($shown -or -not $Power.App) { return }
    $Showing.Deck = $null; $Showing.Later = $null
    $Decks.Clear()
    # Còn giữ tham chiếu nào tới PowerPoint thì lệnh Quit không có tác dụng, nó chạy ngầm tiếp ~280 MB (gặp 29/12): thả hết trước, lấy lại 1 cái để ra lệnh.
    $Power.App = $null; $deck = $null; $shown = $null
    foreach ($i in 1..2) { [GC]::Collect(); [GC]::WaitForPendingFinalizers() }
    $ppt = $null
    # Không còn file nào và không có cửa sổ nào hiện ra: PowerPoint chỉ đang chạy ngầm cho phần mềm. (Đừng nhìn Visible: chiếu 1 lần là nó thành $true.)
    try {
        $window = @(Get-Process POWERPNT -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }).Count
        $ppt = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application')
        if ((Get-OpenFiles $ppt) -eq 0 -and $window -eq 0) { $ppt.Quit() }
    } catch { }
    $ppt = $null
    foreach ($i in 1..2) { [GC]::Collect(); [GC]::WaitForPendingFinalizers() }
}
