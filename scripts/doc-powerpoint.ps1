# Đọc PowerPoint đang chiếu NGAY TRÊN MÁY CHÍNH cho kiểu "Máy này" (Daniel chốt 25/12). Server (services/localPowerpoint.ts) bật ẩn
# file này, không ai bấm tay. Ra: mỗi dòng 1 JSON {open, text, index, total, graphic, main, tops, busy, failed, screens, monitors}; `monitors`: Windows đang có mấy màn hình (biết cả khi chưa mở OBS); `screens`: cách xếp màn hình, đổi là vừa cắm / rút dây HDMI; `tops`: mỗi màn hình đang có
# cửa sổ trình chiếu nào nằm trên cùng, PowerPoint hay FreeShow (null = không hỏi được Windows); `busy`: PowerPoint đang bận, chưa biết slide mấy.
# Vào: mỗi dòng 1 lệnh next / previous, hoặc hold / release (máy 1 màn hình: giữ cho OBS luôn quay được cửa sổ chiếu, Daniel chốt 26/12), hoặc JSON
# {ask, do: warm | deck | picture | page | ready | show | stop | quit | aside, id, stamp, index} của bảng slide (lib/bang-slide.ps1, lib/chieu-slide.ps1); trả lời bằng 1
# dòng {ask, ...} riêng. ready = mở sẵn 1 bài rồi ẩn, `index` 1 = máy chiếu đang được cửa sổ khác che sẵn. `show` trong dòng thường: đường dẫn bài đang chiếu.
# 2 luồng (26/12): slide có hiệu ứng lặp mãi làm PowerPoint trả lời chậm tới 3,4 giây (slide thường 3 ms, có video 0,27 giây), nên việc nhìn cửa
# sổ nằm ở luồng chính, không bao giờ chờ PowerPoint; đọc chữ + chuyển slide ở luồng riêng.
# Server tắt (kể cả tắt đột ngột) thì đường lệnh đóng lại và file này tự thoát, không chạy sót.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib\man-hinh-chieu.ps1"
. "$PSScriptRoot\lib\man-che.ps1"
. "$PSScriptRoot\lib\cho-freeshow.ps1"
. "$PSScriptRoot\lib\doi-man-hinh.ps1"
. "$PSScriptRoot\lib\cua-so-dieu-khien.ps1"
if ($RescueReady) { [LiveRescue]::Start() }

# Nhịp nhanh: thoát trình chiếu là phải ẩn slide ngay, không để lộ màn hình nền lên live. Chưa mở PowerPoint thì hỏi PowerPoint thưa hơn,
# nhưng đang có cửa sổ chiếu (FreeShow) thì vẫn xem thứ tự cửa sổ theo nhịp nhanh.
$FastMs = 120
$IdleMs = 1000
$BusyMs = 400
# Server đang chờ trả lời (bảng slide): xem lại nhanh hơn, không để mỗi ảnh chờ thêm 1 nhịp.
$AskMs = 30
$HeartbeatSeconds = 5

# Bảng dùng chung 2 luồng. Since: lúc bắt đầu hỏi PowerPoint ($null = không đang chờ). Không để đối tượng PowerPoint nào vào đây.
$S = [hashtable]::Synchronized(@{ Slide = $null; Since = $null; Failed = $false
        Steps = [Collections.Queue]::Synchronized((New-Object Collections.Queue)); Asks = [Collections.Queue]::Synchronized((New-Object Collections.Queue))
        Urgent = [Collections.Queue]::Synchronized((New-Object Collections.Queue))
        Replies = [Collections.Queue]::Synchronized((New-Object Collections.Queue)); Wake = New-Object Threading.AutoResetEvent $false })

$ReadPowerPoint = {
    param($S, [string]$Folder, [int]$FastMs, [int]$IdleMs, [bool]$TopsReady, [bool]$CoverReady)
    . "$Folder\gui-loi-bai-hat-doc-slide.ps1"
    . "$Folder\lib\bang-slide.ps1"
    . "$Folder\lib\vi-tri-slide.ps1"
    . "$Folder\lib\chieu-slide.ps1"
    . "$Folder\lib\mo-san-slide.ps1"
    # Dọn các đối tượng PowerPoint đã dùng xong đều đặn, không thì chúng dồn lại hàng nghìn cái trong 1 buổi.
    $ReleaseMs = 1000

    # PowerPoint vừa chết hoặc đang thoát dở thì lệnh nào cũng hỏng (gặp 1 lần 1/1/2027, lúc đổi từ Nhẹ máy về Đủ hiệu ứng): bỏ mối nối cũ, chờ một chút rồi làm lại đúng 1 lần.
    function Reset-DeadPowerPoint {
        if (Test-PowerPointAlive) { return $false }
        $Power.App = $null; $Decks.Clear(); $Showing.Deck = $null; $Showing.Later = $null
        Start-Sleep -Milliseconds 800
        return $true
    }
    function Get-Reply($Ask) {
        $reply = Get-Answer $Ask
        if (-not $reply.ok -and @('warm', 'deck', 'picture', 'page', 'ready', 'show') -contains $Ask.do -and $reply.why -notmatch 'Không thấy file|chưa có slide|80040154' -and (Reset-DeadPowerPoint)) { $reply = Get-Answer $Ask }
        return $reply
    }
    function Get-Answer($Ask) {
        try {
            switch ($Ask.do) {
                'warm' { [void](Get-PowerPoint); $reply = @{} }
                'deck' { $reply = @{ total = [int](Open-Deck $Ask.id $Ask.stamp).total } }
                'picture' { $reply = @{ picture = Get-SlidePicture (Open-Deck $Ask.id $Ask.stamp) $Ask.index } }
                'page' { $reply = Get-SlidePage (Open-Deck $Ask.id $Ask.stamp) $Ask.index }
                'ready' { $reply = @{ done = [bool](@(Open-Ready $Ask.id $Ask.stamp ($Ask.index -eq 1))[-1]) } }
                'show' { Start-Show $Ask.id $Ask.stamp $Ask.index ([bool]$Ask.covered) ([bool]$Ask.brief); $reply = @{} }
                'stop' { Stop-Show; $reply = @{} }
                'quit' { Close-All; $reply = @{} }
                # Mã màn hình máy chiếu nằm ở id.
                'aside' { [LiveProjector]::LetFreeshowFront(); $reply = @{ moved = [LiveFreeshow]::MoveAside($Ask.id) } }
                'leave' { Close-All -KeepShown; $reply = @{} }
            }
            $reply.ok = $true
        } catch { $reply = @{ ok = $false; why = "$($_.Exception.Message) ($($_.InvocationInfo.ScriptLineNumber): $(([string]$_.InvocationInfo.Line).Trim()))" } }
        $reply.ask = $Ask.ask
        return $reply
    }

    if ($TopsReady) { try { Restore-Decks } catch { } }
    $released = [DateTime]::MinValue
    while ($true) {
        $open = $false
        # Bấm chiếu / dừng thì làm ngay. Ảnh thì mỗi vòng 1 tấm: lấy ảnh cả bài không được làm chậm việc xem đang chiếu slide nào.
        while ($S.Urgent.Count -gt 0) { $S.Replies.Enqueue((Get-Reply $S.Urgent.Dequeue())) }
        if ($S.Asks.Count -gt 0) { $S.Replies.Enqueue((Get-Reply $S.Asks.Dequeue())) }
        try {
            $S.Since = [DateTime]::UtcNow
            while ($S.Steps.Count -gt 0) { try { if (-not (Move-Slide $S.Steps.Dequeue())) { $S.Failed = $true } } catch { $S.Failed = $true } }
            $slide = Get-LocalSlide
            $open = $null -ne $slide
            if (-not $open) { $slide = $NoShow }
            if ($TopsReady) { [LiveProjector]::PowerPoint = $slide.window }
            $text = [string]$slide.text
            if ($text.Length -gt 2000) { $text = $text.Substring(0, 2000) }
            $S.Slide = @{ open = $open; text = $text; index = $slide.index; total = $slide.total; graphic = [bool]$slide.graphic; main = $slide.main; show = $(if ($slide.path) { $slide.path } elseif ($slide.showWindow) { Get-ShowPath $slide.showWindow } else { $null }) }
        } catch { $S.Failed = $true }
        $S.Since = $null
        $slide = $null
        if (([DateTime]::UtcNow - $released).TotalMilliseconds -ge $ReleaseMs) {
            [GC]::Collect(); [GC]::WaitForPendingFinalizers()
            $released = [DateTime]::UtcNow
        }
        if ($S.Asks.Count -eq 0) { [void]$S.Wake.WaitOne($(if ($open) { $FastMs } else { $IdleMs })) }
    }
}
$runspace = [runspacefactory]::CreateRunspace()
$runspace.ApartmentState = 'STA'; $runspace.ThreadOptions = 'ReuseThread'
$runspace.Open()
$worker = [powershell]::Create()
$worker.Runspace = $runspace
[void]$worker.AddScript($ReadPowerPoint.ToString()).AddArgument($S).AddArgument($PSScriptRoot).AddArgument($FastMs).AddArgument($IdleMs).AddArgument($TopsReady).AddArgument($CoverReady)
[void]$worker.BeginInvoke()

$utf8 = New-Object Text.UTF8Encoding $false
$out = New-Object IO.StreamWriter ([Console]::OpenStandardOutput()), $utf8
$out.AutoFlush = $true
$in = New-Object IO.StreamReader ([Console]::OpenStandardInput()), $utf8

# Đóng các bài giữ sẵn (đang ẩn), chờ tối đa 3 giây rồi thoát hẳn cả tiến trình, vì luồng kia có thể đang chờ PowerPoint. Bài đang nằm trên máy chiếu thì để
# yên, bật lại là nhận lại (Restore-Decks).
function Exit-Reader {
    if ($TopsReady) { [LiveProjector]::ShowFreeshow() } # đang mở dở thì trả cửa sổ FreeShow lại như cũ
    $S.Replies.Clear()
    $S.Urgent.Enqueue([pscustomobject]@{ ask = 0; do = 'leave'; id = ''; stamp = ''; index = 0 }); [void]$S.Wake.Set()
    $until = [DateTime]::UtcNow.AddSeconds(3)
    while ([DateTime]::UtcNow -lt $until -and $S.Replies.Count -eq 0) { Start-Sleep -Milliseconds 20 }
    [Environment]::Exit(0)
}
# stop-all.ps1 bật cờ này trước khi tắt ngang server: thoát mà còn giữ PowerPoint thì nó kẹt lại chạy ngầm mãi (gặp 29/12).
$leave = New-Object Threading.EventWaitHandle $false, ([Threading.EventResetMode]::ManualReset), 'Local\LiveNhaTho-RoiPowerPoint'

$command = $in.ReadLineAsync()
$waiting = 0
$last = ''
$lastSent = [DateTime]::MinValue
$screens = $(if ($ScreensReady) { [LiveScreens]::Layout() } else { $null })
# Vừa cắm / rút: Windows và PowerPoint còn tự xếp lại cửa sổ thêm vài giây (đo 29/12: hạ slide xuống 1 lần thì nó lại ngoi lên), nên làm lại mấy lần.
$FixAfterMs = @(100, 600, 1200, 2500)
$fixAt = @()
while ($true) {
    if ($leave.WaitOne(0)) { Exit-Reader }
    while ($command.IsCompleted) {
        $line = $command.Result
        # Server tắt hoặc đổi sang kiểu nhận slide khác.
        if ($null -eq $line) { Exit-Reader }
        if ($TopsReady -and @('hold', 'release') -contains $line) { [LiveProjector]::Hold = $line -eq 'hold' }
        if (@('next', 'previous') -contains $line) { $S.Steps.Enqueue($line); [void]$S.Wake.Set() }
        if ($line.StartsWith('{')) {
            # Đừng gán "$queue = if (...) { $S.Asks }": PowerShell bung hàng đợi rỗng thành $null.
            $ask = $line | ConvertFrom-Json
            # Đổi bài: che ngay ở đây, đừng chờ luồng kia (nó có thể đang chờ PowerPoint). Slide cũ đứng yên từ lúc này, càng sớm mờ đi càng tốt.
            $canCover = $TopsReady -and $CoverReady
            if ($ask.do -eq 'show' -and $canCover -and [LiveProjector]::CanCover() -and "$($S.Slide.show)" -ne $ask.id) {
                $ask | Add-Member -NotePropertyName covered -NotePropertyValue ([LiveCover]::Show([LiveProjector]::TopHandle()))
            } elseif ($ask.do -eq 'show' -and $canCover -and $ask.over -and -not [LiveProjector]::Hold) {
                # Bài FreeShow do phần mềm tự chiếu đang nằm đó: không che thì cửa sổ PowerPoint ngoi lên trước 1 khung hình rồi mới nằm xuống dưới (đo 31/12).
                $ask | Add-Member -NotePropertyName covered -NotePropertyValue ([LiveCover]::ShowProjector())
                $ask | Add-Member -NotePropertyName brief -NotePropertyValue $true
            }
            # Đổi PowerPoint sang FreeShow đang mở: giữ hình cũ trong lúc FreeShow mở cửa sổ chiếu (~1 giây).
            if (@('cover', 'raise', 'uncover') -contains $ask.do) {
                $raised = $false
                if ($canCover) {
                    if ($ask.do -eq 'raise') { $raised = [LiveProjector]::FreeshowUnder([LiveCover]::Above()); if (-not $raised) { [LiveProjector]::ClearFreeshow() } } elseif ($ask.do -eq 'uncover') { [void][LiveProjector]::FreeshowUnder([LiveCover]::Above()); [LiveProjector]::ShowFreeshow(); [LiveCover]::Fade(300) } elseif ([LiveProjector]::CanCover()) { [void][LiveCover]::ShowGuarded([LiveProjector]::TopHandle()) }
                }
                $S.Replies.Enqueue(@{ ask = $ask.ask; ok = $true; raised = $raised })
            } elseif (@('picture', 'page', 'ready') -contains $ask.do) { $S.Asks.Enqueue($ask) } else { $S.Urgent.Enqueue($ask) }
            $waiting++
            [void]$S.Wake.Set()
        }
        $command = $in.ReadLineAsync()
    }
    while ($S.Replies.Count -gt 0) { $waiting--; try { $out.WriteLine(($S.Replies.Dequeue() | ConvertTo-Json -Compress -Depth 4)) } catch { [Environment]::Exit(0) } }
    if ($ScreensReady) {
        $layout = [LiveScreens]::Layout()
        if ($layout -ne $screens) {
            $screens = $layout
            $fixAt = @($FixAfterMs | ForEach-Object { [DateTime]::UtcNow.AddMilliseconds($_) })
        }
        if ($fixAt.Count -gt 0 -and [DateTime]::UtcNow -ge $fixAt[0]) {
            $fixAt = @($fixAt | Select-Object -Skip 1)
            if ([LiveProjector]::Screens() -lt 2) { [LiveScreens]::Lower() } else { [LiveScreens]::ToProjector() }
        }
    }
    $tops = $null
    $monitors = $(if ($TopsReady) { [LiveProjector]::Screens() } else { $null })
    if ($TopsReady) { $tops = @(Get-TopProjector) }
    $since = $S.Since
    $busy = $null -ne $since -and ([DateTime]::UtcNow - $since).TotalMilliseconds -ge $BusyMs
    $slide = $S.Slide
    if ($null -eq $slide) { $slide = @{ open = $false; text = ''; index = $null; total = $null; graphic = $false; main = $null; show = $null } }
    $failed = $S.Failed
    if ($failed) { $S.Failed = $false }
    $json = [ordered]@{ open = $slide.open; text = $slide.text; index = $slide.index; total = $slide.total; graphic = $slide.graphic; main = $slide.main; show = $slide.show; tops = $tops; busy = $busy; failed = $failed; screens = $screens; monitors = $monitors } | ConvertTo-Json -Compress -Depth 4
    if ($json -ne $last -or ((Get-Date) - $lastSent).TotalSeconds -ge $HeartbeatSeconds) {
        try { $out.WriteLine($json) } catch { [Environment]::Exit(0) }
        $last = $json; $lastSent = Get-Date
    }
    # Chờ tới nhịp sau, có lệnh mới thì dậy ngay.
    [void]$command.Wait($(if ($waiting -gt 0) { $AskMs } elseif ($slide.open -or $tops) { $FastMs } else { $IdleMs }))
}
