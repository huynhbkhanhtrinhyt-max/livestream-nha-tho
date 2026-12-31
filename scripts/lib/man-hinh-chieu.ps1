# Mỗi màn hình đang có cửa sổ trình chiếu nào NẰM TRÊN CÙNG: PowerPoint hay FreeShow (kiểu "Máy này", Daniel chốt 25/12: máy chiếu thấy gì
# thì live thấy vậy). Chỉ hỏi Windows thứ tự cửa sổ, không đụng vào phần mềm nào. Mã màn hình trùng với mã OBS dùng (monitor_id).
# Dùng: . lib/man-hinh-chieu.ps1; if ($TopsReady) { $tops = @(Get-TopProjector) }  → @{ app; screen; window (chuỗi cho Window Capture của OBS); handle; off (nằm ngoài mọi màn hình) }
# [LiveProjector]::Hold = $true (máy 1 màn hình, 26/12): giữ cho OBS luôn quay được cửa sổ chiếu, xem KeepDrawable.
$TopsReady = $false
try {
    Add-Type -ErrorAction Stop -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
public static class LiveProjector {
    delegate bool EnumProc(IntPtr window, IntPtr data);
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
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr data);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr window);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int index);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out RECT rect);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr window, int command);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFOEX info);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDisplayDevices(string device, uint index, ref DISPLAY_DEVICE display, uint flags);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr window, int attribute, out int value, int size);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint process);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr process, uint flags, StringBuilder text, ref uint size);

    const int WS_CAPTION = 0x00C00000;
    // Cửa sổ trình chiếu do chính PowerPoint báo (SlideShowWindow.HWND); 0 = chưa biết.
    public static long PowerPoint = 0;
    public static bool Hold = false;
    // Đang mở sẵn các bài (Open-Ready, 29/12): cửa sổ chiếu PowerPoint hiện ra một chút rồi ẩn, không tính là đang chiếu, kẻo lên live.
    public static bool Preparing = false;
    // Lúc mở sẵn mà có bài đang nằm trên máy chiếu (30/12): cửa sổ này vẫn tính là đang chiếu, không thì slide trên live bị ẩn một nhịp.
    public static long Keep = 0;

    // Máy 1 màn hình: cửa sổ chiếu bị thu nhỏ là OBS mất hình → cho hiện lại nằm SAU mọi cửa sổ khác. FreeShow để "Always on top" thì che
    // kín màn hình duy nhất → bỏ kiểu đó, giữ nguyên chỗ (Alt + Tab là quay lại được). Không bao giờ giành bàn phím, không chờ phần mềm kia.
    static void KeepDrawable(IntPtr window) {
        const uint KEEP = 0x4013; // không đổi cỡ, chỗ; không kích hoạt; không chờ
        if (IsIconic(window)) { ShowWindowAsync(window, 4); SetWindowPos(window, (IntPtr)1, 0, 0, 0, 0, KEEP); }
        else if ((GetWindowLong(window, -20) & 8) != 0) SetWindowPos(window, (IntPtr)(-2), 0, 0, 0, 0, KEEP);
    }

    // Vừa bấm chiếu PowerPoint từ màn hình điều khiển (26/12): cửa sổ chiếu của FreeShow đang nằm trên thì đưa xuống ngay dưới PowerPoint. Máy 1
    // màn hình (Hold): PowerPoint vừa mở (hoặc bài giữ sẵn vừa hiện lại) cũng xuống dưới mọi cửa sổ, người bấm đang ở Live Nhà Thờ, OBS vẫn quay được khi bị che.
    // PowerPoint đang bận (hiệu ứng lặp mãi) thì vài giây sau mới chịu đổi chỗ, nên Tops xem lại thứ tự trong 10 giây.
    static DateTime powerPointFirst = DateTime.MinValue;
    // Người vận hành vừa bấm chiếu bằng FreeShow: thôi giữ PowerPoint ở trên, không thì bấm mà máy chiếu không đổi (29/12).
    public static void LetFreeshowFront() { powerPointFirst = DateTime.MinValue; }
    public static void BringPowerPoint() {
        powerPointFirst = DateTime.UtcNow.AddSeconds(10);
        if (!Hold) return;
        EnumWindows(delegate(IntPtr window, IntPtr data) {
            if (IsWindowVisible(window) && AppOf(window) == "powerpoint") SetWindowPos(window, (IntPtr)1, 0, 0, 0, 0, 0x4013);
            return true;
        }, IntPtr.Zero);
    }

    // Cửa sổ chiếu PowerPoint: tìm, ẩn, đưa lên trên cùng (chieu-slide.ps1, 29/12). Để ở đây vì luồng nói chuyện với PowerPoint không có hàm
    // Get-TopProjector. Đưa lên bằng "luôn trên cùng" rồi bỏ ngay: Windows không cho phần mềm chạy ngầm đưa cửa sổ lên theo cách thường.
    public static long[] Shows() {
        List<long> found = new List<long>();
        EnumWindows(delegate(IntPtr window, IntPtr data) {
            StringBuilder name = new StringBuilder(64); GetClassName(window, name, 64);
            if (name.ToString() == "screenClass") found.Add(window.ToInt64());
            return true;
        }, IntPtr.Zero);
        return found.ToArray();
    }
    // Người dùng tự chiếu bằng F5 trong PowerPoint: có cửa sổ chiếu không phải của phần mềm.
    public static bool HasOtherShow(long[] mine) { foreach (long window in Shows()) if (Array.IndexOf(mine, window) < 0 && IsShown(window)) return true; return false; }
    public static bool IsShown(long window) { return IsWindowVisible((IntPtr)window); }
    // Bấm Esc là PowerPoint xoá luôn cửa sổ đó.
    public static bool Exists(long window) { return window != 0 && IsWindow((IntPtr)window); }
    public static int Screens() { return GetSystemMetrics(80); }
    public static void Hide(long window) { if (window != 0) ShowWindow((IntPtr)window, 0); }
    // Đang có tấm che hoặc gương ở trên thì dùng LiveScreens.RaiseUnder (doi-man-hinh.ps1), đừng dùng hàm này.
    public static void Raise(long window) {
        if (window == 0) return;
        ShowWindow((IntPtr)window, 8);
        if (Hold) return;
        SetWindowPos((IntPtr)window, (IntPtr)(-1), 0, 0, 0, 0, 0x13);
        SetWindowPos((IntPtr)window, (IntPtr)(-2), 0, 0, 0, 0, 0x13);
    }
    // Cửa sổ chiếu của FreeShow vẫn đang mở, chỉ nằm dưới slide PowerPoint: tự đưa nó lên ngay dưới tấm che (31/12). Bảo FreeShow "mở" thì nó nhảy lên trên tấm che, máy
    // chiếu loé bài cũ 1 khung hình. false = FreeShow chưa mở cửa sổ nào ở màn hình đó.
    public static bool FreeshowUnder(long cover) {
        bool done = false;
        if (cover == 0) return false;
        IntPtr monitor = MonitorFromWindow((IntPtr)cover, 1u);
        EnumWindows(delegate(IntPtr window, IntPtr data) {
            if (!IsWindowVisible(window) || IsIconic(window) || MonitorFromWindow(window, 0u) != monitor || AppOf(window) != "freeshow") return true;
            done = SetWindowPos(window, (IntPtr)cover, 0, 0, 0, 0, 0x13);
            return false;
        }, IntPtr.Zero);
        return done;
    }
    [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr window, int index, int value);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr window, uint key, byte alpha, uint flags);
    [DllImport("dwmapi.dll")] static extern int DwmFlush();
    static readonly List<IntPtr> clear = new List<IntPtr>();
    // Cửa sổ chiếu FreeShow đang đóng (nó chỉ ẩn đi): cho trong suốt trước khi bảo nó mở, vì vừa hiện là nó nằm trên tấm che 1 khung hình, canh nhanh mấy cũng lọt (đo
    // 31/12). ShowFreeshow() trả lại rõ như cũ, luôn phải gọi sau đó.
    public static void ClearFreeshow() {
        EnumWindows(delegate(IntPtr window, IntPtr data) {
            if (IsWindowVisible(window) || (GetWindowLong(window, -20) & 8) == 0 || AppOf(window) != "freeshow") return true;
            SetWindowLong(window, -20, GetWindowLong(window, -20) | 0x80000);
            if (SetLayeredWindowAttributes(window, 0, 0, 2)) clear.Add(window);
            return true;
        }, IntPtr.Zero);
    }
    public static void ShowFreeshow() {
        if (clear.Count == 0) return;
        foreach (IntPtr window in clear) { SetLayeredWindowAttributes(window, 0, 255, 2); SetWindowLong(window, -20, GetWindowLong(window, -20) & ~0x80000); }
        clear.Clear();
        DwmFlush(); DwmFlush();
    }
    static long Top(string app) {
        foreach (string top in Tops()) { string[] parts = top.Split('\t'); if (app == null || parts[0] == app) return long.Parse(parts[2]); }
        return 0;
    }
    public static long TopHandle() { return Top(null); }
    public static long TopPowerPoint() { return Top("powerpoint"); }
    // Có slide trên máy chiếu (PowerPoint hay FreeShow) thì mới che để mờ dần. Máy 1 màn hình (Hold): OBS quay thẳng cửa sổ, che không có tác dụng.
    public static bool CanCover() { return !Hold && TopHandle() != 0; }

    static string ExeOf(IntPtr window) {
        uint id; GetWindowThreadProcessId(window, out id);
        IntPtr process = OpenProcess(0x1000, false, id);
        if (process == IntPtr.Zero) return "";
        try {
            StringBuilder path = new StringBuilder(1024); uint size = 1024;
            return QueryFullProcessImageName(process, 0, path, ref size) ? Path.GetFileName(path.ToString()) : "";
        } finally { CloseHandle(process); }
    }

    // Giá trị ô "Window" của OBS: "tiêu đề:lớp:chương trình", dấu # và : trong từng phần viết thành #22 và #3A.
    static string ObsWindow(IntPtr window) {
        StringBuilder title = new StringBuilder(512), name = new StringBuilder(256);
        GetWindowText(window, title, 512); GetClassName(window, name, 256);
        string[] parts = { title.ToString(), name.ToString(), ExeOf(window) };
        for (int i = 0; i < parts.Length; i++) parts[i] = parts[i].Replace("#", "#22").Replace(":", "#3A");
        return string.Join(":", parts);
    }

    // PowerPoint: cửa sổ trình chiếu là lớp "screenClass", hoặc đúng cửa sổ PowerPoint báo. FreeShow: cửa sổ chiếu không có thanh tiêu đề (cửa sổ soạn bài thì có).
    static string AppOf(IntPtr window) {
        StringBuilder name = new StringBuilder(64); GetClassName(window, name, 64);
        if (name.ToString() == "screenClass" || (PowerPoint != 0 && window.ToInt64() == PowerPoint)) return "powerpoint";
        if (name.ToString() != "Chrome_WidgetWin_1" || (GetWindowLong(window, -16) & WS_CAPTION) == WS_CAPTION) return null;
        return string.Equals(ExeOf(window), "FreeShow.exe", StringComparison.OrdinalIgnoreCase) ? "freeshow" : null;
    }

    // Mỗi màn hình 1 dòng "phần mềm<TAB>mã màn hình<TAB>mã cửa sổ<TAB>1 nếu nằm ngoài màn hình<TAB>chuỗi cửa sổ cho OBS" của cửa sổ trình chiếu
    // trên cùng (phủ từ nửa màn hình trở lên). FreeShow đặt cửa sổ chiếu ở chỗ máy chiếu đã rút (hoặc nút [Chỉnh giúp FreeShow] đặt ra ngoài,
    // 26/12): không ai thấy nhưng OBS quay được, tính là ở màn hình chính.
    public static string[] Tops() {
        List<string> tops = new List<string>();
        HashSet<IntPtr> seen = new HashSet<IntPtr>();
        IntPtr freeshow = IntPtr.Zero;
        bool reorder = DateTime.UtcNow < powerPointFirst;
        EnumWindows(delegate(IntPtr window, IntPtr data) {
            if (!IsWindowVisible(window)) return true;
            bool minimized = IsIconic(window);
            if (minimized && !Hold) return true;
            string app = AppOf(window);
            if (app == null || (Preparing && app == "powerpoint" && window.ToInt64() != Keep)) return true;
            int cloaked; if (DwmGetWindowAttribute(window, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
            if (Hold) KeepDrawable(window);
            if (reorder && app == "freeshow" && freeshow == IntPtr.Zero) freeshow = window;
            else if (reorder && app == "powerpoint" && freeshow != IntPtr.Zero) {
                SetWindowPos(freeshow, (IntPtr)(-2), 0, 0, 0, 0, 0x4013);
                SetWindowPos(freeshow, window, 0, 0, 0, 0, 0x4013);
                reorder = false;
            }
            // Đang được cho hiện lại (chưa tới 0,2 giây): vẫn tính là đang chiếu, để hình trên live không bị ẩn rồi hiện.
            IntPtr monitor = MonitorFromWindow(window, minimized ? 1u : 0u);
            MONITORINFOEX info = new MONITORINFOEX(); info.Size = Marshal.SizeOf(typeof(MONITORINFOEX));
            bool off = monitor == IntPtr.Zero && app == "freeshow";
            if (off) monitor = MonitorFromWindow(window, 1u);
            RECT w;
            if (monitor == IntPtr.Zero || seen.Contains(monitor) || !GetMonitorInfo(monitor, ref info) || !GetWindowRect(window, out w)) return true;
            RECT m = info.Monitor;
            double wide = Math.Max(0, Math.Min(w.R, m.R) - Math.Max(w.L, m.L)), high = Math.Max(0, Math.Min(w.B, m.B) - Math.Max(w.T, m.T));
            // Quay thẳng cửa sổ thì ló ra ngoài màn hình bao nhiêu cũng được, chỉ cần chính nó đủ lớn.
            if (off || Hold) { wide = w.R - w.L; high = w.B - w.T; }
            if (!minimized && wide * high * 2 < (double)(m.R - m.L) * (m.B - m.T)) return true;
            seen.Add(monitor);
            DISPLAY_DEVICE display = new DISPLAY_DEVICE(); display.Size = Marshal.SizeOf(typeof(DISPLAY_DEVICE));
            tops.Add(app + "\t" + (EnumDisplayDevices(info.Device, 0, ref display, 1) ? display.Id : "") + "\t" + window.ToInt64() + "\t" + (off ? "1" : "0") + "\t" + ObsWindow(window));
            return true;
        }, IntPtr.Zero);
        return tops.ToArray();
    }
}
'@
    [void][LiveProjector]::Tops()
    $TopsReady = $true
} catch { $TopsReady = $false }

function Get-TopProjector {
    foreach ($line in [LiveProjector]::Tops()) {
        $app, $screen, $handle, $off, $window = $line -split "`t", 5
        [ordered]@{ app = $app; screen = $screen; handle = [long]$handle; off = $off -eq '1'; window = $window }
    }
}
