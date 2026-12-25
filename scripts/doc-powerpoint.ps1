# Đọc PowerPoint đang chiếu NGAY TRÊN MÁY CHÍNH cho kiểu "Máy này" (Daniel chốt 25/12). Server (services/localPowerpoint.ts) bật ẩn
# file này, không ai bấm tay. Ra: mỗi dòng 1 JSON {open, text, index, total, graphic, main, tops, failed}; `tops`: mỗi màn hình đang có cửa sổ
# trình chiếu nào nằm trên cùng, PowerPoint hay FreeShow (null = không hỏi được Windows). Vào: mỗi dòng 1 lệnh next / previous.
# Server tắt (kể cả tắt đột ngột) thì đường lệnh đóng lại và file này tự thoát, không chạy sót.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\gui-loi-bai-hat-doc-slide.ps1"
. "$PSScriptRoot\lib\man-hinh-chieu.ps1"

# Nhịp nhanh: thoát trình chiếu là phải ẩn slide ngay, không để lộ màn hình nền lên live. Chưa mở PowerPoint thì hỏi PowerPoint thưa hơn,
# nhưng đang có cửa sổ chiếu (FreeShow) thì vẫn xem thứ tự cửa sổ theo nhịp nhanh.
$FastMs = 120
$IdleMs = 1000
$HeartbeatSeconds = 5
# Thả tham chiếu tới PowerPoint đều đặn, không thì tắt PowerPoint bị kẹt lại trong máy.
$ReleaseMs = 1000

$utf8 = New-Object Text.UTF8Encoding $false
$out = New-Object IO.StreamWriter ([Console]::OpenStandardOutput()), $utf8
$out.AutoFlush = $true
$in = New-Object IO.StreamReader ([Console]::OpenStandardInput()), $utf8

# Bấm Sau ở màn "hết bài" (State 5) là PowerPoint thoát trình chiếu, lộ màn hình nền ra máy chiếu: bỏ qua.
function Move-Slide([string]$Step) {
    $ppt = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application')
    if ($ppt.SlideShowWindows.Count -lt 1) { return $false }
    $view = $ppt.SlideShowWindows.Item(1).View
    if ($Step -eq 'next') { if ($view.State -ne 5) { $view.Next() } } else { $view.Previous() }
    return $true
}

$command = $in.ReadLineAsync()
$last = ''
$lastSent = [DateTime]::MinValue
$released = [DateTime]::MinValue
$asked = [DateTime]::MinValue
$open = $false
while ($true) {
    $failed = $false
    while ($command.IsCompleted) {
        $line = $command.Result
        if ($null -eq $line) { exit 0 }
        if (@('next', 'previous') -contains $line) { try { $failed = -not (Move-Slide $line) } catch { $failed = $true } }
        $command = $in.ReadLineAsync()
    }
    # Hỏi thứ tự cửa sổ trước: cửa sổ PowerPoint vừa mở mà chưa đọc được slide thì chưa tính là nó nằm trên (hình không chớp tắt).
    $tops = $null
    if ($TopsReady) { $tops = @(Get-TopProjector) }
    $slide = $null
    if ($open -or ((Get-Date) - $asked).TotalMilliseconds -ge $IdleMs) { $slide = Get-CurrentSlide; $asked = Get-Date }
    $open = $null -ne $slide
    if (-not $open) { $slide = $NoShow }
    if ($TopsReady) { [LiveProjector]::PowerPoint = $slide.window }
    $text = [string]$slide.text
    if ($text.Length -gt 2000) { $text = $text.Substring(0, 2000) }
    $json = [ordered]@{ open = $open; text = $text; index = $slide.index; total = $slide.total; graphic = [bool]$slide.graphic; main = $slide.main; tops = $tops; failed = $failed } | ConvertTo-Json -Compress -Depth 4
    if ($json -ne $last -or ((Get-Date) - $lastSent).TotalSeconds -ge $HeartbeatSeconds) {
        try { $out.WriteLine($json) } catch { exit 0 }
        $last = $json; $lastSent = Get-Date
    }
    $slide = $null
    if (((Get-Date) - $released).TotalMilliseconds -ge $ReleaseMs) {
        [GC]::Collect(); [GC]::WaitForPendingFinalizers()
        $released = Get-Date
    }
    # Chờ tới nhịp sau, có lệnh mới thì dậy ngay.
    [void]$command.Wait($(if ($open -or $tops) { $FastMs } else { $IdleMs }))
}
