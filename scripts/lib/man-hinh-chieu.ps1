# Mỗi màn hình đang có cửa sổ trình chiếu nào NẰM TRÊN CÙNG: PowerPoint hay FreeShow (kiểu "Máy này", Daniel chốt 25/12: máy chiếu thấy gì
# thì live thấy vậy). Chỉ hỏi Windows thứ tự cửa sổ, không đụng vào phần mềm nào. Mã màn hình trùng với mã OBS dùng (monitor_id).
# Dùng: . lib/man-hinh-chieu.ps1; if ($TopsReady) { $tops = @(Get-TopProjector) }  → @{ app; screen }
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
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out RECT rect);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFOEX info);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDisplayDevices(string device, uint index, ref DISPLAY_DEVICE display, uint flags);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr window, int attribute, out int value, int size);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint process);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr process, uint flags, StringBuilder text, ref uint size);

    const int WS_CAPTION = 0x00C00000;
    // Cửa sổ trình chiếu do chính PowerPoint báo (SlideShowWindow.HWND); 0 = chưa biết.
    public static long PowerPoint = 0;

    static bool IsFreeShow(IntPtr window) {
        uint id; GetWindowThreadProcessId(window, out id);
        IntPtr process = OpenProcess(0x1000, false, id);
        if (process == IntPtr.Zero) return false;
        try {
            StringBuilder path = new StringBuilder(1024); uint size = 1024;
            return QueryFullProcessImageName(process, 0, path, ref size) && string.Equals(Path.GetFileNameWithoutExtension(path.ToString()), "FreeShow", StringComparison.OrdinalIgnoreCase);
        } finally { CloseHandle(process); }
    }

    // PowerPoint: cửa sổ trình chiếu là lớp "screenClass", hoặc đúng cửa sổ PowerPoint báo. FreeShow: cửa sổ chiếu không có thanh tiêu đề (cửa sổ soạn bài thì có).
    static string AppOf(IntPtr window) {
        StringBuilder name = new StringBuilder(64); GetClassName(window, name, 64);
        if (name.ToString() == "screenClass" || (PowerPoint != 0 && window.ToInt64() == PowerPoint)) return "powerpoint";
        if (name.ToString() != "Chrome_WidgetWin_1" || (GetWindowLong(window, -16) & WS_CAPTION) == WS_CAPTION) return null;
        return IsFreeShow(window) ? "freeshow" : null;
    }

    // Mỗi màn hình 1 dòng "phần mềm<TAB>mã màn hình" của cửa sổ trình chiếu trên cùng (phủ từ nửa màn hình trở lên).
    public static string[] Tops() {
        List<string> tops = new List<string>();
        HashSet<IntPtr> seen = new HashSet<IntPtr>();
        EnumWindows(delegate(IntPtr window, IntPtr data) {
            if (!IsWindowVisible(window) || IsIconic(window)) return true;
            string app = AppOf(window);
            if (app == null) return true;
            int cloaked; if (DwmGetWindowAttribute(window, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
            IntPtr monitor = MonitorFromWindow(window, 0);
            MONITORINFOEX info = new MONITORINFOEX(); info.Size = Marshal.SizeOf(typeof(MONITORINFOEX));
            RECT w;
            if (monitor == IntPtr.Zero || seen.Contains(monitor) || !GetMonitorInfo(monitor, ref info) || !GetWindowRect(window, out w)) return true;
            RECT m = info.Monitor;
            double wide = Math.Max(0, Math.Min(w.R, m.R) - Math.Max(w.L, m.L)), high = Math.Max(0, Math.Min(w.B, m.B) - Math.Max(w.T, m.T));
            if (wide * high * 2 < (double)(m.R - m.L) * (m.B - m.T)) return true;
            seen.Add(monitor);
            DISPLAY_DEVICE display = new DISPLAY_DEVICE(); display.Size = Marshal.SizeOf(typeof(DISPLAY_DEVICE));
            tops.Add(app + "\t" + (EnumDisplayDevices(info.Device, 0, ref display, 1) ? display.Id : ""));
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
        $app, $screen = $line -split "`t", 2
        [ordered]@{ app = $app; screen = $screen }
    }
}
