# Cửa sổ máy chiếu của phần mềm (Daniel chốt 29/12): ảnh / video đang chọn ở thẻ Xem live, lời, slide FreeShow tự chiếu. Server (services/projectors/
# projectorBackdrop.ts) bật ẩn file này khi dùng kiểu "Máy này", không ai bấm tay.
# File này mở 1 cửa sổ Edge riêng (hồ sơ data\edge-may-chieu, không đụng Edge đang dùng) ở trang /nen-may-chieu rồi lo xếp chỗ; ảnh / video do trang đó
# vẽ. Đã thử phát bằng MediaElement của Windows: đứng hình vài giây rồi vỡ hình (đo 29/12), đừng quay lại cách đó.
# Vào: mỗi dòng 1 JSON {n, on, screen, front, under}. `front`: đưa lên trên cùng; không thì nằm ngay dưới cửa sổ slide có mã `under`.
# Hiện / ẩn bằng cách mờ dần (Daniel 29/12: đổi bài phải mượt): cửa sổ luôn mở, "ẩn" là trong suốt hẳn và chuột bấm xuyên qua. Không dùng cách ẩn của Windows vì
# Edge ngừng vẽ, lúc hiện lại loé hình cũ.
# Ra: mỗi dòng {n, state}: showing · behind · no-screen · off · opening.
# KHÔNG BAO GIỜ hiện ở màn hình chính: rút máy chiếu, hoặc Windows + P chọn Duplicate (Nhân bản) là ẩn ngay, không thì che kín màn hình điều khiển.
# Server tắt (kể cả tắt đột ngột) thì đường lệnh đóng lại, file này đóng cửa sổ Edge đó rồi tự thoát.
param([Parameter(Mandatory)][string]$Url, [Parameter(Mandatory)][string]$EdgeProfile)
$ErrorActionPreference = 'Stop'
$Title = 'Nền máy chiếu · Live Nhà Thờ'
. "$PSScriptRoot\lib\cua-so-may-chieu.ps1"
[LiveBackdrop]::RealPixels()

$utf8 = New-Object Text.UTF8Encoding $false
$out = New-Object IO.StreamWriter ([Console]::OpenStandardOutput()), $utf8
$out.AutoFlush = $true
$in = New-Object IO.StreamReader ([Console]::OpenStandardInput()), $utf8

$window = [IntPtr]::Zero
$order = $null
$box = ''
$said = ''
$openedAt = [DateTime]::MinValue
$checked = [DateTime]::MinValue
$before = [IntPtr]::Zero
# Đang nằm trên cùng và nhìn thấy được.
$above = $false
$FadeMs = 300

# Chỉ những tiến trình Edge chạy bằng hồ sơ riêng của máy chiếu.
function Stop-BackdropEdge {
    Get-CimInstance Win32_Process -Filter "Name = 'msedge.exe'" | Where-Object { "$($_.CommandLine)" -like "*$EdgeProfile*" } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}

function Open-BackdropEdge([string]$Box) {
    $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $edge) { return }
    $x, $y, $width, $height = $Box -split ','
    $script:before = [LiveBackdrop]::GetForegroundWindow()
    # Kiểu kiosk: toàn màn hình mà không hiện dòng nhắc "To exit full screen" (dòng đó đè cả lên slide mấy giây).
    # Phải đi cùng --app: chỉ --kiosk thì lần đầu Edge mở trang chào quảng cáo ra máy chiếu (thử 29/12).
    # Bị slide che kín vẫn phải vẽ tiếp: thoát slide là thấy liền. Cửa sổ này không có tiếng.
    Start-Process -FilePath $edge -ArgumentList '--kiosk', "--app=$Url", "--user-data-dir=`"$EdgeProfile`"", "--window-position=$x,$y", "--window-size=$width,$height",
        '--no-first-run', '--no-default-browser-check', '--disable-sync', '--hide-crash-restore-bubble', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
        '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion,Translate'
    $script:openedAt = [DateTime]::UtcNow
}

function Send-State([string]$State) {
    $line = @{ n = $script:order.n; state = $State } | ConvertTo-Json -Compress
    if ($line -eq $script:said) { return }
    $script:said = $line
    try { $out.WriteLine($line) } catch { Stop-BackdropEdge; [Environment]::Exit(0) }
}

function Update-Window {
    $script:box = [LiveBackdrop]::Find([string]$order.screen)
    $known = $window -ne [IntPtr]::Zero -and [LiveBackdrop]::IsWindow($window)
    if (-not $box) {
        if ($known) { [LiveBackdrop]::Hide($window) }
        return Send-State 'no-screen'
    }
    if (-not $known) {
        $found = [LiveBackdrop]::FindWindow($Title)
        if ($found -eq [IntPtr]::Zero) {
            # Mở sẵn cả khi chưa có ảnh / video, để tới lúc cần thì hiện ngay và không giành bàn phím giữa chừng.
            if (([DateTime]::UtcNow - $openedAt).TotalSeconds -gt 20) { Open-BackdropEdge $box }
            return Send-State 'opening'
        }
        $script:window = $found
        [LiveBackdrop]::Quiet($found)
        [LiveBackdrop]::GiveBack($before)
    }
    if (-not $order.on) { [LiveBackdrop]::Fade($window, 0, $FadeMs, $false); $script:above = $false; return Send-State 'off' }
    # Slide thật vừa mở xong ở phía dưới: cửa sổ này mờ dần đi rồi mới lui xuống dưới nó.
    if (-not $order.front -and $above) { [LiveBackdrop]::Fade($window, 0, $FadeMs, $true) }
    [LiveBackdrop]::Place($window, $box, [bool]$order.front, [long]$order.under)
    [LiveBackdrop]::Fade($window, 255, $(if ($order.front) { $FadeMs } else { 0 }), $false)
    $script:above = [bool]$order.front
    Send-State $(if ($order.front) { 'showing' } else { 'behind' })
}

Stop-BackdropEdge
$command = $in.ReadLineAsync()
while ($true) {
    $fresh = $false
    while ($command.IsCompleted) {
        $line = $command.Result
        if ($null -eq $line) { Stop-BackdropEdge; [Environment]::Exit(0) }
        $order = $line | ConvertFrom-Json
        $fresh = $true
        $command = $in.ReadLineAsync()
    }
    # Cắm / rút máy chiếu, đổi Windows + P: xem lại mỗi nửa giây. Đang chờ Edge mở thì xem dày hơn.
    $waiting = $order -and ($window -eq [IntPtr]::Zero -or -not [LiveBackdrop]::IsWindow($window))
    if ($order -and -not $fresh -and ([DateTime]::UtcNow - $checked).TotalMilliseconds -ge $(if ($waiting) { 60 } else { 500 })) {
        $checked = [DateTime]::UtcNow
        if ($waiting -or [LiveBackdrop]::Find([string]$order.screen) -ne $box) { $fresh = $true }
    }
    if ($fresh) { try { Update-Window } catch { Send-State 'off' } }
    Start-Sleep -Milliseconds 15
}
