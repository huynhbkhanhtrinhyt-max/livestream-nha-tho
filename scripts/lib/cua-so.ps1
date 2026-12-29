# Bấm biểu tượng Live Nhà Thờ khi phần mềm đang mở sẵn (Daniel chốt 24/12): không tắt/bật lại gì, chỉ đưa cửa sổ điều khiển
# đang có trên taskbar lên trước; lỡ bấm X thì mở lại cửa sổ. Hệ thống hỏng hoặc chưa chạy thì trả $false để khởi động đầy đủ.
# Dùng sau common.ps1:  . "$PSScriptRoot\lib\cua-so.ps1"
. "$PSScriptRoot\ban-moi.ps1"
. "$PSScriptRoot\mo-obs.ps1"

# Khớp CONTROL_TITLE / CONTROL_CLOSED_TITLE trong web/src/config.ts. Chỉ nhận đúng nguyên tiêu đề: cửa sổ Edge thường của
# người dùng (nhiều tab) có thêm "- Microsoft Edge" ở đuôi, không bao giờ được đóng nhầm.
$ControlTitle = 'Điều khiển · Live Nhà Thờ'
$ControlClosedTitle = 'Đã thoát · Live Nhà Thờ'

if (-not ('LiveControlWindow' -as [type])) {
    Add-Type @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class LiveControlWindow {
    delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr lParam);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int max);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr hWnd, StringBuilder text, int max);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hWnd, int command);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr hWnd);
    [DllImport("user32.dll")] static extern void SwitchToThisWindow(IntPtr hWnd, bool altTab);
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint from, uint to, bool attach);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int w, int h, uint flags);
    [DllImport("user32.dll")] static extern bool IsHungAppWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
    // Cửa sổ Edge/Chrome có đúng tiêu đề này, cửa sổ dùng gần nhất đứng trước.
    public static List<IntPtr> Find(string title) {
        List<IntPtr> found = new List<IntPtr>();
        EnumWindows((hWnd, lParam) => {
            if (!IsWindowVisible(hWnd)) return true;
            StringBuilder text = new StringBuilder(300);
            GetWindowText(hWnd, text, 300);
            if (text.ToString() != title) return true;
            StringBuilder kind = new StringBuilder(100);
            GetClassName(hWnd, kind, 100);
            if (kind.ToString().StartsWith("Chrome_WidgetWin")) found.Add(hWnd);
            return true;
        }, IntPtr.Zero);
        return found;
    }
    // Windows không cho chương trình chạy nền tự đưa cửa sổ khác lên trước (chỉ nháy ở taskbar). Lần lượt: xin thẳng; nối vào
    // luồng của cửa sổ đang ở trước rồi xin; kiểu Alt+Tab. Cuối cùng đặt "luôn ở trên" rồi bỏ ngay: chắc chắn nhìn thấy cửa sổ.
    public static bool Show(IntPtr hWnd) {
        if (IsIconic(hWnd)) ShowWindow(hWnd, 9);
        SetForegroundWindow(hWnd);
        if (Wait(hWnd)) return true;
        uint ignored;
        uint front = GetWindowThreadProcessId(GetForegroundWindow(), out ignored), me = GetCurrentThreadId();
        AttachThreadInput(me, front, true);
        BringWindowToTop(hWnd); SetForegroundWindow(hWnd);
        AttachThreadInput(me, front, false);
        if (Wait(hWnd)) return true;
        SwitchToThisWindow(hWnd, true);
        if (Wait(hWnd)) return true;
        SetWindowPos(hWnd, new IntPtr(-1), 0, 0, 0, 0, 0x43); SetWindowPos(hWnd, new IntPtr(-2), 0, 0, 0, 0, 0x43);
        return Wait(hWnd);
    }
    static bool Wait(IntPtr hWnd) {
        for (int i = 0; i < 10; i++) { if (GetForegroundWindow() == hWnd) return true; System.Threading.Thread.Sleep(30); }
        return false;
    }
    // OBS nằm ở khay (cửa sổ ẩn) nên Process.Responding không dùng được: hỏi thẳng từng cửa sổ của nó.
    public static bool Hung(uint processId) {
        bool hung = false;
        EnumWindows((hWnd, lParam) => {
            uint owner;
            GetWindowThreadProcessId(hWnd, out owner);
            if (owner == processId && IsHungAppWindow(hWnd)) { hung = true; return false; }
            return true;
        }, IntPtr.Zero);
        return hung;
    }
    public static void Close(IntPtr hWnd) { PostMessage(hWnd, 0x0010, IntPtr.Zero, IntPtr.Zero); }
}
'@
}

# Tìm Edge: 2 chỗ cài thường gặp, rồi tới đăng ký của Windows.
function Find-Edge {
    $candidates = @(
        "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
    )
    foreach ($path in $candidates) { if (Test-Path $path) { return $path } }
    $appPath = Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe' -ErrorAction SilentlyContinue
    if ($appPath -and $appPath.'(default)' -and (Test-Path $appPath.'(default)')) { return $appPath.'(default)' }
    return $null
}

# Đóng các cửa sổ điều khiển cũ (chỉ cửa sổ riêng của phần mềm, xem $ControlTitle).
function Close-ControlWindows([string[]]$Titles) {
    foreach ($title in $Titles) { foreach ($window in [LiveControlWindow]::Find($title)) { [LiveControlWindow]::Close($window) } }
    # Chờ đóng hẳn (tối đa 2 giây) để không nhầm với cửa sổ sắp mở.
    for ($i = 0; $i -lt 20 -and @($Titles | ForEach-Object { [LiveControlWindow]::Find($_) }).Count -gt 0; $i++) { Start-Sleep -Milliseconds 100 }
}

# Mở trang điều khiển thành cửa sổ riêng như phần mềm (Edge chế độ ứng dụng: không thanh địa chỉ, không tab).
function Open-ControlPage {
    $port = Get-WebPort
    $url = if ($port -eq 80) { 'http://localhost/dieu-khien' } else { "http://localhost:$($port)/dieu-khien" }
    $edge = Find-Edge
    if ($edge) {
        Start-Process -FilePath $edge -ArgumentList "--app=$url", '--no-first-run'
        # Cửa sổ mới có khi nằm dưới phần mềm đang dùng: chờ trang hiện (tối đa 8 giây) rồi đưa lên trước.
        for ($i = 0; $i -lt 40; $i++) {
            Start-Sleep -Milliseconds 200
            $window = [LiveControlWindow]::Find($ControlTitle) | Select-Object -First 1
            if ($window) { [void][LiveControlWindow]::Show($window); return }
        }
        return
    }
    Write-Warn 'Không thấy trình duyệt Edge: mở màn hình điều khiển bằng trình duyệt mặc định.'
    Start-Process $url
}

# IP lúc bật (start-all.ps1 lưu): máy đổi sang mạng khác thì link cho TV và đường hình bị sai, phải bật lại.
function Get-LanIpFile { return (Join-Path $LogDir 'lan-ip.txt') }
function Test-LanIpChanged {
    if (-not (Test-Path (Get-LanIpFile))) { return $false }
    $started = "$(Get-Content -Path (Get-LanIpFile) -Raw)".Trim()
    $current = @([Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object { $_.OperationalStatus -eq 'Up' } |
            ForEach-Object { $_.GetIPProperties().UnicastAddresses } | ForEach-Object { "$($_.Address)" })
    if ($started -and $current -contains $started) { return $false }
    # Mất mạng hẳn thì bật lại cũng không có link: để nguyên.
    $now = Get-LanIp
    return [bool]($now -and $now -ne $started)
}

# Vì sao phải khởi động đầy đủ; $null = hệ thống live (của đúng thư mục này) đang chạy tốt.
function Get-LiveProblem {
    $server = Get-SavedProcess 'server' @('cmd', 'node')
    if (-not $server) { return 'server web chưa chạy' }
    if (-not (Get-SavedProcess 'mediamtx' @('mediamtx'))) { return 'máy chủ hình chưa chạy' }
    # Hỏi trang điều khiển: vừa biết server còn trả lời, vừa huỷ việc tự tắt đang chờ (đóng cửa sổ lúc đang phát, chờ 10 giây).
    if (-not (Wait-Http "http://127.0.0.1:$(Get-WebPort)/dieu-khien" 5)) { return 'server web không trả lời' }
    if (-not (Wait-Http 'http://127.0.0.1:9997/v3/paths/list' 5)) { return 'máy chủ hình không trả lời' }
    $status = Invoke-RestMethod -UseBasicParsing -TimeoutSec 3 -Uri "http://127.0.0.1:$(Get-WebPort)/api/status"
    if ($status.obsProblem) { return 'không điều khiển được OBS' }
    if ((Get-Item (Join-Path $LiveRoot 'web\dist\index.html')).LastWriteTime -gt $server.StartTime) { return 'trang web mới hơn server đang chạy' }
    # Đang phát thì thôi: không bao giờ vì có code mới mà làm TV mất hình.
    if (-not $status.streamOnline -and (Test-RunningOutdated $server.StartTime)) { return 'code mới hơn bản đang chạy' }
    foreach ($obs in @(Get-Process -Name 'obs64' -ErrorAction SilentlyContinue)) {
        if ([LiveControlWindow]::Hung([uint32]$obs.Id)) { return 'OBS bị treo' }
    }
    if (Test-LanIpChanged) { return 'máy đã đổi sang mạng khác' }
    return $null
}

# Phần mềm đang mở sẵn và chạy tốt thì đưa cửa sổ lên (hoặc mở lại cửa sổ), trả $true. Trả $false: khởi động đầy đủ.
function Show-RunningLive {
    $problem = Get-LiveProblem
    if ($problem) { Write-LogLine 'INFO' "Khởi động đầy đủ: $problem."; return $false }
    Close-ControlWindows @($ControlClosedTitle)
    # OBS lỡ bị tắt thì mở lại luôn, trước khi hiện cửa sổ để OBS không che lên trên (27/12).
    if (-not (Test-ObsRunning) -and (Test-AutoOpenObs)) { Open-LiveObs | Out-Null }
    $window = [LiveControlWindow]::Find($ControlTitle) | Select-Object -First 1
    if ($window) {
        $shown = [LiveControlWindow]::Show($window)
        Write-LogLine 'OK' "Phần mềm đang mở sẵn: đưa cửa sổ lên trước (lên được: $shown)."
    } else {
        Open-ControlPage
        Write-LogLine 'OK' 'Phần mềm đang chạy nhưng cửa sổ đã đóng: mở lại cửa sổ.'
    }
    return $true
}
