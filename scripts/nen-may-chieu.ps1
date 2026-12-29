# Nền máy chiếu (Daniel chốt 29/12): tắt slide thì máy chiếu hiện ảnh / video đang chọn ở thẻ Xem live, thay cho màn đen hay màn hình nền Windows.
# Server (services/projectors/projectorBackdrop.ts) bật ẩn file này khi người vận hành bật ở thẻ Thiết bị trình chiếu, không ai bấm tay.
# File này mở 1 cửa sổ Edge riêng (hồ sơ data\edge-may-chieu, không đụng Edge đang dùng) ở trang /nen-may-chieu rồi lo xếp chỗ; ảnh / video do trang đó
# vẽ. Đã thử phát bằng MediaElement của Windows: đứng hình vài giây rồi vỡ hình (đo 29/12), đừng quay lại cách đó.
# Vào: mỗi dòng 1 JSON {n, on, screen, front, under}. `front`: đưa lên trên cùng; không thì nằm ngay dưới cửa sổ slide có mã `under`.
# Ra: mỗi dòng {n, state}: showing · behind · no-screen · off · opening.
# KHÔNG BAO GIỜ hiện ở màn hình chính: rút máy chiếu, hoặc Windows + P chọn Duplicate (Nhân bản) là ẩn ngay, không thì che kín màn hình điều khiển.
# Server tắt (kể cả tắt đột ngột) thì đường lệnh đóng lại, file này đóng cửa sổ Edge đó rồi tự thoát.
param([Parameter(Mandatory)][string]$Url, [Parameter(Mandatory)][string]$EdgeProfile)
$ErrorActionPreference = 'Stop'
$Title = 'Nền máy chiếu · Live Nhà Thờ'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class LiveBackdrop {
    delegate bool MonitorProc(IntPtr monitor, IntPtr dc, IntPtr rect, IntPtr data);
    delegate bool WindowProc(IntPtr window, IntPtr data);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct MONITORINFOEX {
        public int Size; public RECT Monitor; public RECT Work; public uint Flags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string Device;
    }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct DISPLAY_DEVICE {
        public int Size;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string Name;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string Text;
        public int Flags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string Id;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string Key;
    }
    [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc, IntPtr clip, MonitorProc callback, IntPtr data);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFOEX info);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDisplayDevices(string device, uint index, ref DISPLAY_DEVICE display, uint flags);
    [DllImport("user32.dll")] static extern bool EnumWindows(WindowProc callback, IntPtr data);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out RECT rect);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr window, int index, int value);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint from, uint to, bool attach);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);

    // Toạ độ thật của từng màn hình, kể cả khi 2 màn hình phóng chữ khác nhau.
    public static void RealPixels() { try { SetThreadDpiAwarenessContext((IntPtr)(-4)); } catch (EntryPointNotFoundException) { } }

    // "trái,trên,rộng,cao" của máy chiếu: màn hình đã chọn, không có thì màn hình đầu tiên không phải màn hình chính. Rỗng = không có máy chiếu.
    public static string Find(string wanted) {
        string first = "", chosen = "";
        EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, delegate(IntPtr monitor, IntPtr dc, IntPtr rect, IntPtr data) {
            MONITORINFOEX info = new MONITORINFOEX(); info.Size = Marshal.SizeOf(typeof(MONITORINFOEX));
            if (!GetMonitorInfo(monitor, ref info) || (info.Flags & 1) != 0) return true;
            RECT m = info.Monitor;
            string box = m.L + "," + m.T + "," + (m.R - m.L) + "," + (m.B - m.T);
            DISPLAY_DEVICE display = new DISPLAY_DEVICE(); display.Size = Marshal.SizeOf(typeof(DISPLAY_DEVICE));
            string id = EnumDisplayDevices(info.Device, 0, ref display, 1) ? display.Id : "";
            if (first == "") first = box;
            if (!string.IsNullOrEmpty(wanted) && string.Equals(id, wanted, StringComparison.OrdinalIgnoreCase)) chosen = box;
            return true;
        }, IntPtr.Zero);
        return chosen != "" ? chosen : first;
    }

    public static IntPtr FindWindow(string title) {
        IntPtr found = IntPtr.Zero;
        EnumWindows(delegate(IntPtr window, IntPtr data) {
            StringBuilder name = new StringBuilder(64), text = new StringBuilder(256);
            GetClassName(window, name, 64);
            if (name.ToString() != "Chrome_WidgetWin_1") return true;
            GetWindowText(window, text, 256);
            if (text.ToString() != title) return true;
            found = window;
            return false;
        }, IntPtr.Zero);
        return found;
    }

    // Không giành bàn phím, không hiện trong Alt + Tab và thanh dưới của Windows (phải ẩn đi rồi mới đổi được).
    public static void Quiet(IntPtr window) {
        ShowWindow(window, 0);
        SetWindowLong(window, -20, (GetWindowLong(window, -20) | 0x08000000 | 0x80) & ~0x40000);
    }
    public static void Hide(IntPtr window) { ShowWindow(window, 0); }

    // `front`: lên trên cùng. Không thì ngay dưới cửa sổ slide `under`; chưa biết cửa sổ slide nào (0) thì xuống dưới hết, đừng che slide; cửa sổ
    // đó vừa đóng thì lên trên cùng luôn. Đặt chỗ xong mới cho hiện, để không bao giờ loé ở màn hình chính.
    public static void Place(IntPtr window, string box, bool front, long under) {
        string[] p = box.Split(',');
        int x = int.Parse(p[0]), y = int.Parse(p[1]), width = int.Parse(p[2]), height = int.Parse(p[3]);
        IntPtr after = front ? (IntPtr)(-1) : under == 0 ? (IntPtr)1 : IsWindow((IntPtr)under) ? (IntPtr)under : (IntPtr)(-1);
        RECT now; GetWindowRect(window, out now);
        bool there = now.L == x && now.T == y && now.R - now.L == width && now.B - now.T == height;
        SetWindowPos(window, after, x, y, width, height, there ? 0x13u : 0x10u);
        ShowWindow(window, 8);
    }

    // Edge vừa mở thì giành bàn phím: trả lại cho cửa sổ người vận hành đang dùng.
    public static void GiveBack(IntPtr window) {
        if (window == IntPtr.Zero || !IsWindow(window) || GetForegroundWindow() == window) return;
        uint process, mine = GetCurrentThreadId(), current = GetWindowThreadProcessId(GetForegroundWindow(), out process);
        AttachThreadInput(mine, current, true);
        SetForegroundWindow(window);
        AttachThreadInput(mine, current, false);
    }
}
'@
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
    if (-not $order.on) { [LiveBackdrop]::Hide($window); return Send-State 'off' }
    [LiveBackdrop]::Place($window, $box, [bool]$order.front, [long]$order.under)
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
