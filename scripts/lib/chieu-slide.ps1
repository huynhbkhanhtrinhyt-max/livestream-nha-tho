# Chiếu / dừng / qua slide PowerPoint cho kiểu "Máy này" (tách khỏi bang-slide.ps1 29/12). Daniel chốt 29/12: bài đã chiếu thì giữ sẵn tới khi tắt hệ thống
# để quay lại là có ngay; đổi bài thì mờ dần, vẫn giữ hiệu ứng chữ của slide đầu. Đo trên file thật: quay lại ~0,03 giây, mở mới ~0,3 giây.
# Bài giữ sẵn phải ẨN cửa sổ, không chỉ nằm phía sau: người chiếu bấm Esc thì bài đang chiếu đóng lại, bài cũ mà còn nằm đó là lộ ra máy chiếu.
# PowerPoint tự tạm dừng các bài không phải bài vừa chiếu (View.State = 2). SlideShowWindow.HWND trả trống khi gọi từ đây nên phải tự tìm mã cửa sổ.

$FadeMs = 300
# Cửa sổ chiếu vừa mở: chờ PowerPoint vẽ xong khung đầu rồi mới bỏ tấm che.
$DrawMs = 120

# Tới slide $Index mà không chạy hiệu ứng chuyển slide (đang mờ dần rồi). $Again = $false: chữ đã hiện lần trước thì hiện đủ luôn.
function Enter-Slide($Deck, [int]$Index, [int]$Again) {
    $view = Get-View $Deck
    Read-Ahead $Deck $Index
    if (@(3, 4, 5) -notcontains $view.State -and $view.Slide.SlideIndex -eq $Index -and -not $Again) { return }
    $effect = $Deck.pres.Slides.Item($Index).SlideShowTransition
    $kind = $effect.EntryEffect
    $effect.EntryEffect = 0
    try { $view.GotoSlide($Index, $Again) } finally { $effect.EntryEffect = $kind }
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

# Rời 1 bài: ẩn đi, giữ sẵn để quay lại. Có nhạc / video thì thoát hẳn.
function Hide-Deck($Deck) {
    if ($Showing.Deck -eq $Deck) { $Showing.Deck = $null; Invoke-Later }
    Repair-Slide $Deck 0
    if ($Deck.media -or $Decks[$Deck.path] -ne $Deck) { Close-Deck $Deck } else { [LiveProjector]::Hide($Deck.handle) }
}

# Chiếu file $Path tới slide $Index (0 = từ đầu; đang chiếu chính nó thì giữ nguyên slide).
function Start-Show([string]$Path, [string]$Stamp, [int]$Index) {
    $old = Get-MyShow
    if ($old -and $old.path -eq $Path -and $old.stamp -eq $Stamp -and [LiveProjector]::TopPowerPoint() -eq $old.handle) {
        # Đang ở màn đen "hết bài" thì cũng quay lại được. Bấm slide trong bài đang chiếu: hiệu ứng như trong PowerPoint.
        if ($Index -gt 0) {
            Read-Ahead $old $Index
            (Get-View $old).GotoSlide($Index)
            Set-Position $old $Index ($old.info[$Index].turnMs + $old.info[$Index].effectMs)
        } elseif ((Get-View $old).State -eq 5) { (Get-View $old).First() }
        return
    }
    # Đang có slide trên máy chiếu thì chụp lại làm tấm che rồi cho tan dần; không có gì thì khỏi, kẻo màn hình nền bị giữ lại trên live.
    $covered = $CoverReady -and [LiveProjector]::CanCover() -and [LiveCover]::Show([LiveProjector]::TopHandle())
    # Slide cũ còn chạy hiệu ứng thì PowerPoint mở bài mới rất chậm (1,2 giây thay vì 0,3): cho nó đứng lại, đằng nào cũng đang bị che.
    if ($old) { try { (Get-View $old).State = 2 } catch { } }
    $deck = $null
    try {
        $deck = Open-Deck $Path $Stamp
        if ($deck.win) { try { [void](Get-View $deck).State } catch { $Decks.Remove($Path); $deck = Open-Deck $Path $Stamp } }
        if ($deck.total -eq 0) { throw 'File chưa có slide nào' }
        $fresh = $null -eq $deck.win
        $user = Get-UserShow (Get-PowerPoint)
        $to = [Math]::Max(1, $Index)
        if ($fresh) { Open-Show $deck $to } else { Enter-Slide $deck $to 0; $deck.win.Activate() }
        [LiveProjector]::Raise($deck.handle)
        Set-Position $deck $to $(if ($fresh) { $deck.info[$to].effectMs + 300 } else { 400 })
        if ($covered -and $fresh) { Start-Sleep -Milliseconds $DrawMs }
    } catch {
        # Không mở được bài mới: bài cũ chạy tiếp.
        if ($old) { try { (Get-View $old).State = 1 } catch { } }
        throw
    } finally { if ($covered) { [LiveCover]::Fade($FadeMs) } }
    [LiveProjector]::BringPowerPoint($fresh)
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

# Phần mềm vừa bật lại (cập nhật, bị tắt ngang): bài đang nằm trên máy chiếu thì nhận lại, bài giữ sẵn của lần trước thì đóng cho nhẹ máy.
function Restore-Decks {
    $ppt = Get-PowerPoint -OnlyRunning
    if (-not $ppt) { return }
    $visible = @([LiveProjector]::Shows() | Where-Object { [LiveProjector]::IsShown($_) })
    foreach ($pres in @($ppt.Presentations)) {
        $tag = [string]$pres.Tags.Item($DeckTag)
        if (-not $tag) { continue }
        $cut = $tag.LastIndexOf('|')
        $deck = @{ path = $tag.Substring(0, $cut); stamp = $tag.Substring($cut + 1); pres = $pres; total = [int]$pres.Slides.Count; win = $null; view = $null; handle = [long]0; info = @{}; media = Test-Media $tag.Substring(0, $cut) }
        foreach ($window in $ppt.SlideShowWindows) { if ($window.Presentation.Name -eq $pres.Name) { $deck.win = $window } }
        if ($deck.win -and $visible.Count -eq 1 -and (Get-View $deck).State -ne 2 -and -not $Showing.Deck) {
            $deck.handle = [long]$visible[0]
            $Decks[$deck.path] = $deck; $Showing.Deck = $deck
        } else { Close-Deck $deck }
    }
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
        if ($ppt.Presentations.Count -eq 0 -and $window -eq 0) { $ppt.Quit() }
    } catch { }
    $ppt = $null
    foreach ($i in 1..2) { [GC]::Collect(); [GC]::WaitForPendingFinalizers() }
}
