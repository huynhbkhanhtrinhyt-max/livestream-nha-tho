# Cửa sổ máy chiếu của phần mềm (Daniel chốt 29/12): ảnh / video đang chọn ở thẻ Xem live, lời, slide FreeShow tự chiếu. Server (services/projectors/
# projectorBackdrop.ts) bật ẩn file này khi dùng kiểu "Máy này", không ai bấm tay.
# File này mở 1 cửa sổ Edge riêng (hồ sơ data\edge-may-chieu, không đụng Edge đang dùng) ở trang /nen-may-chieu rồi lo xếp chỗ; ảnh / video do trang đó
# vẽ. Đã thử phát bằng MediaElement của Windows: đứng hình vài giây rồi vỡ hình (đo 29/12), đừng quay lại cách đó.
# Vào: mỗi dòng 1 JSON {n, on, screen, front, under, mirror, page}. `page` sai: chưa cần cửa sổ Edge, đừng mở (nó vừa lên là đè slide một nhịp). `mirror`: máy chiếu hiện y hệt hình đang phát của OBS (lib/guong-obs.ps1), nằm trên mọi thứ. `front`: đưa lên trên cùng; không thì nằm ngay dưới cửa sổ slide có mã `under`.
# Hiện / ẩn bằng cách mờ dần (Daniel 29/12: đổi bài phải mượt): cửa sổ luôn mở, "ẩn" là trong suốt hẳn và chuột bấm xuyên qua. Không dùng cách ẩn của Windows vì
# Edge ngừng vẽ, lúc hiện lại loé hình cũ.
# Ra: mỗi dòng {n, state}: showing · behind · no-screen · off · opening · mirror · need-obs (nhờ server bảo OBS mở cửa sổ chiếu) · no-mirror (Windows cũ, không làm được).
# KHÔNG BAO GIỜ hiện ở màn hình chính: rút máy chiếu, hoặc Windows + P chọn Duplicate (Nhân bản) là ẩn ngay, không thì che kín màn hình điều khiển.
# Server tắt (kể cả tắt đột ngột) thì đường lệnh đóng lại, file này đóng cửa sổ Edge đó rồi tự thoát.
param([Parameter(Mandatory)][string]$Url, [Parameter(Mandatory)][string]$EdgeProfile)
$ErrorActionPreference = 'Stop'
$Title = 'Nền máy chiếu · Live Nhà Thờ'
. "$PSScriptRoot\lib\cua-so-may-chieu.ps1"
. "$PSScriptRoot\lib\guong-obs.ps1"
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
$noMirror = $false
$raised = [DateTime]::MinValue

function Exit-Backdrop { Stop-BackdropEdge; [LiveMirror]::CloseSource(); [Environment]::Exit(0) }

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
    try { $out.WriteLine($line) } catch { Exit-Backdrop }
}

function Test-Mirror { return $order.mirror -and -not $noMirror }

# Gương lên trước rồi mới đổi cửa sổ Edge ở dưới; thôi gương thì ngược lại. Không lúc nào lộ màn hình nền.
function Update-Window {
    $script:box = [LiveBackdrop]::Find([string]$order.screen)
    if ($box -and (Test-Mirror)) {
        if (-not [LiveMirror]::FindSource()) { [LiveMirror]::Hide(0); return Send-State 'need-obs' }
        if (-not [LiveMirror]::Show($box, $FadeMs)) { $script:noMirror = $true; [LiveMirror]::Hide(0); [LiveMirror]::CloseSource(); return Send-State 'no-mirror' }
        [void](Update-Edge)
        return Send-State 'mirror'
    }
    $state = Update-Edge
    [LiveMirror]::Hide($(if ($box) { $FadeMs } else { 0 }))
    # Rút máy chiếu thì đóng luôn cửa sổ chiếu của OBS: Windows có thể kéo nó về che màn hình chính. Cắm lại thì nhờ OBS mở cái mới.
    if (-not $order.mirror -or -not $box) { [LiveMirror]::CloseSource() }
    Send-State $state
}

# Trả về tình trạng; đang có gương thì người gọi bỏ qua.
function Update-Edge {
    $known = $window -ne [IntPtr]::Zero -and [LiveBackdrop]::IsWindow($window)
    if (-not $box) {
        if ($known) { [LiveBackdrop]::Hide($window) }
        return 'no-screen'
    }
    if (-not $known) {
        $found = [LiveBackdrop]::FindWindow($Title)
        if ($found -eq [IntPtr]::Zero) {
            # Mở sẵn cả khi chưa có ảnh / video, để tới lúc cần thì hiện ngay và không giành bàn phím giữa chừng.
            if (-not $order.page) { return 'off' }
        if (([DateTime]::UtcNow - $openedAt).TotalSeconds -gt 20) { Open-BackdropEdge $box }
            return 'opening'
        }
        $script:window = $found
        [LiveBackdrop]::Quiet($found)
        [LiveBackdrop]::GiveBack($before)
        # Vẫn trong suốt, nhưng xếp đúng chỗ ngay: chưa từng xếp chỗ thì Edge không vẽ gì, bài hát đầu tiên phải chờ thêm 1,5 giây (đo 31/12).
        [LiveBackdrop]::Fade($found, 0, 0, $false)
        [LiveBackdrop]::Place($found, $box, $false, 0)
    }
    if (-not $order.on) { [LiveBackdrop]::Fade($window, 0, $FadeMs, $false); $script:above = $false; return 'off' }
    # Slide thật vừa mở xong ở phía dưới: cửa sổ này mờ dần đi rồi mới lui xuống dưới nó.
    if (-not $order.front -and $above) { [LiveBackdrop]::Fade($window, 0, $FadeMs, $true) }
    # Đang chờ ở dưới slide mà phải lên đè slide đó (bài hát FreeShow, 31/12): trong suốt trước rồi mới lên, không thì hình cắt ngang.
    if ($order.front -and $order.rise -and -not $above) { [LiveBackdrop]::Fade($window, 0, 0, $false) }
    $mirror = [LiveMirror]::Handle
    if ($order.front -and $mirror -ne 0) { [LiveBackdrop]::Place($window, $box, $false, $mirror) } else { [LiveBackdrop]::Place($window, $box, [bool]$order.front, [long]$order.under) }
    [LiveBackdrop]::Fade($window, 255, $(if ($order.front) { $FadeMs } else { 0 }), $false)
    $script:above = [bool]$order.front
    return $(if ($order.front) { 'showing' } else { 'behind' })
}

Stop-BackdropEdge
$command = $in.ReadLineAsync()
while ($true) {
    $fresh = $false
    while ($command.IsCompleted) {
        $line = $command.Result
        if ($null -eq $line) { Exit-Backdrop }
        $order = $line | ConvertFrom-Json
        $fresh = $true
        $command = $in.ReadLineAsync()
    }
    # Cắm / rút máy chiếu, đổi Windows + P: xem lại mỗi nửa giây. Đang chờ Edge mở thì xem dày hơn.
    $lost = $order -and $box -and (Test-Mirror) -and -not [LiveMirror]::SourceAlive()
    if (([DateTime]::UtcNow - $raised).TotalMilliseconds -ge 200) { $raised = [DateTime]::UtcNow; [LiveMirror]::KeepTop() }
    # PowerShell coi -and, -or ngang hàng: phải có ngoặc.
    $waiting = $lost -or ($order -and $order.page -and ($window -eq [IntPtr]::Zero -or -not [LiveBackdrop]::IsWindow($window)))
    if ($order -and -not $fresh -and ([DateTime]::UtcNow - $checked).TotalMilliseconds -ge $(if ($waiting) { 60 } else { 500 })) {
        $checked = [DateTime]::UtcNow
        if ($waiting -or [LiveBackdrop]::Find([string]$order.screen) -ne $box) { $fresh = $true }
    }
    if ($fresh) { try { Update-Window } catch { Send-State 'off' } }
    Start-Sleep -Milliseconds 15
}
