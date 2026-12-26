# Đọc PowerPoint đang chiếu NGAY TRÊN MÁY CHÍNH cho kiểu "Máy này" (Daniel chốt 25/12). Server (services/localPowerpoint.ts) bật ẩn
# file này, không ai bấm tay. Ra: mỗi dòng 1 JSON {open, text, index, total, graphic, main, tops, busy, failed}; `tops`: mỗi màn hình đang có
# cửa sổ trình chiếu nào nằm trên cùng, PowerPoint hay FreeShow (null = không hỏi được Windows); `busy`: PowerPoint đang bận, chưa biết slide mấy.
# Vào: mỗi dòng 1 lệnh next / previous, hoặc hold / release (máy 1 màn hình: giữ cho OBS luôn quay được cửa sổ chiếu, Daniel chốt 26/12), hoặc JSON
# {ask, do: deck | picture | show | stop, id, index} của bảng slide (lib/bang-slide.ps1); trả lời bằng 1 dòng {ask, ...} riêng.
# 2 luồng (26/12): slide có hiệu ứng lặp mãi làm PowerPoint trả lời chậm tới 3,4 giây (slide thường 3 ms, có video 0,27 giây), nên việc nhìn cửa
# sổ nằm ở luồng chính, không bao giờ chờ PowerPoint; đọc chữ + chuyển slide ở luồng riêng.
# Server tắt (kể cả tắt đột ngột) thì đường lệnh đóng lại và file này tự thoát, không chạy sót.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib\man-hinh-chieu.ps1"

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
    param($S, [string]$Folder, [int]$FastMs, [int]$IdleMs, [bool]$TopsReady)
    . "$Folder\gui-loi-bai-hat-doc-slide.ps1"
    . "$Folder\lib\bang-slide.ps1"
    # Thả tham chiếu tới PowerPoint đều đặn, không thì tắt PowerPoint bị kẹt lại trong máy.
    $ReleaseMs = 1000

    # Bấm Sau ở màn "hết bài" (State 5) là PowerPoint thoát trình chiếu, lộ màn hình nền ra máy chiếu: bỏ qua.
    function Move-Slide([string]$Step) {
        $ppt = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application')
        if ($ppt.SlideShowWindows.Count -lt 1) { return $false }
        $view = $ppt.SlideShowWindows.Item(1).View
        if ($Step -eq 'next') { if ($view.State -ne 5) { $view.Next() } } else { $view.Previous() }
        return $true
    }

    function Get-Reply($Ask) {
        try {
            switch ($Ask.do) {
                'deck' { $reply = Get-Deck $Ask.id }
                'picture' { $reply = @{ picture = Get-SlidePicture $Ask.id $Ask.index } }
                'show' { Start-Show $Ask.id $Ask.index; $reply = @{} }
                'stop' { Stop-Show; $reply = @{} }
            }
            $reply.ok = $true
        } catch { $reply = @{ ok = $false } }
        $reply.ask = $Ask.ask
        return $reply
    }

    $released = [DateTime]::MinValue
    while ($true) {
        $open = $false
        # Bấm chiếu / dừng thì làm ngay. Ảnh thì mỗi vòng 1 tấm: lấy ảnh cả bài không được làm chậm việc xem đang chiếu slide nào.
        while ($S.Urgent.Count -gt 0) { $S.Replies.Enqueue((Get-Reply $S.Urgent.Dequeue())) }
        if ($S.Asks.Count -gt 0) { $S.Replies.Enqueue((Get-Reply $S.Asks.Dequeue())) }
        try {
            $S.Since = [DateTime]::UtcNow
            while ($S.Steps.Count -gt 0) { try { if (-not (Move-Slide $S.Steps.Dequeue())) { $S.Failed = $true } } catch { $S.Failed = $true } }
            $slide = Get-CurrentSlide
            $open = $null -ne $slide
            if (-not $open) { $slide = $NoShow }
            if ($TopsReady) { [LiveProjector]::PowerPoint = $slide.window }
            $text = [string]$slide.text
            if ($text.Length -gt 2000) { $text = $text.Substring(0, 2000) }
            $S.Slide = @{ open = $open; text = $text; index = $slide.index; total = $slide.total; graphic = [bool]$slide.graphic; main = $slide.main }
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
[void]$worker.AddScript($ReadPowerPoint.ToString()).AddArgument($S).AddArgument($PSScriptRoot).AddArgument($FastMs).AddArgument($IdleMs).AddArgument($TopsReady)
[void]$worker.BeginInvoke()

$utf8 = New-Object Text.UTF8Encoding $false
$out = New-Object IO.StreamWriter ([Console]::OpenStandardOutput()), $utf8
$out.AutoFlush = $true
$in = New-Object IO.StreamReader ([Console]::OpenStandardInput()), $utf8

$command = $in.ReadLineAsync()
$waiting = 0
$last = ''
$lastSent = [DateTime]::MinValue
while ($true) {
    while ($command.IsCompleted) {
        $line = $command.Result
        # Thoát hẳn cả tiến trình: luồng kia có thể đang chờ PowerPoint.
        if ($null -eq $line) { [Environment]::Exit(0) }
        if ($TopsReady -and @('hold', 'release') -contains $line) { [LiveProjector]::Hold = $line -eq 'hold' }
        if (@('next', 'previous') -contains $line) { $S.Steps.Enqueue($line); [void]$S.Wake.Set() }
        if ($line.StartsWith('{')) {
            # Đừng gán "$queue = if (...) { $S.Asks }": PowerShell bung hàng đợi rỗng thành $null.
            $ask = $line | ConvertFrom-Json
            if ($ask.do -eq 'picture') { $S.Asks.Enqueue($ask) } else { $S.Urgent.Enqueue($ask) }
            $waiting++
            [void]$S.Wake.Set()
        }
        $command = $in.ReadLineAsync()
    }
    while ($S.Replies.Count -gt 0) { $waiting--; try { $out.WriteLine(($S.Replies.Dequeue() | ConvertTo-Json -Compress -Depth 4)) } catch { [Environment]::Exit(0) } }
    $tops = $null
    if ($TopsReady) { $tops = @(Get-TopProjector) }
    $since = $S.Since
    $busy = $null -ne $since -and ([DateTime]::UtcNow - $since).TotalMilliseconds -ge $BusyMs
    $slide = $S.Slide
    if ($null -eq $slide) { $slide = @{ open = $false; text = ''; index = $null; total = $null; graphic = $false; main = $null } }
    $failed = $S.Failed
    if ($failed) { $S.Failed = $false }
    $json = [ordered]@{ open = $slide.open; text = $slide.text; index = $slide.index; total = $slide.total; graphic = $slide.graphic; main = $slide.main; tops = $tops; busy = $busy; failed = $failed } | ConvertTo-Json -Compress -Depth 4
    if ($json -ne $last -or ((Get-Date) - $lastSent).TotalSeconds -ge $HeartbeatSeconds) {
        try { $out.WriteLine($json) } catch { [Environment]::Exit(0) }
        $last = $json; $lastSent = Get-Date
    }
    # Chờ tới nhịp sau, có lệnh mới thì dậy ngay.
    [void]$command.Wait($(if ($waiting -gt 0) { $AskMs } elseif ($slide.open -or $tops) { $FastMs } else { $IdleMs }))
}
