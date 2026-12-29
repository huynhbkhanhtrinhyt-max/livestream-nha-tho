# Vừa cắm / rút dây HDMI (hoặc bấm Windows + P) lúc đang chiếu PowerPoint (Daniel yêu cầu 29/12: tự biết mà chiếu cho đúng). Windows để cửa sổ chiếu ở đâu thì PowerPoint
# để yên ở đó: rút dây thì slide đè lên màn hình điều khiển, cắm lại thì slide vẫn nằm ở màn hình chính. Bài đang ẩn (giữ sẵn, mở sẵn) cũng vậy.
# Cần man-hinh-chieu.ps1 nạp trước. doc-powerpoint.ps1 gọi [LiveScreens]::Layout() mỗi nhịp → chuỗi cách xếp màn hình, đổi là vừa cắm / rút;
# RaiseUnder(mã cửa sổ): hiện slide phía sau tấm che / gương. Lower(): còn 1 màn hình, cho slide xuống dưới mọi cửa sổ (OBS vẫn quay được); ToProjector(): có máy chiếu lại, dời cửa sổ chiếu còn nằm ở
# màn hình chính sang đó và đưa slide lên lại; Place(mã cửa sổ): dời 1 cửa sổ.
$ScreensReady = $false
try {
    Add-Type -ErrorAction Stop -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class LiveScreens {
    delegate bool MonitorProc(IntPtr monitor, IntPtr dc, IntPtr rect, IntPtr data);
    delegate bool EnumProc(IntPtr window, IntPtr data);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] struct MONITORINFO { public int Size; public RECT Monitor; public RECT Work; public uint Flags; }
    [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc, IntPtr clip, MonitorProc callback, IntPtr data);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFO info);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr data);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out RECT rect);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);

    // Toạ độ thật, kể cả khi 2 màn hình phóng chữ khác nhau; trả lại như cũ vì luồng này còn dùng cho việc khác.
    static T RealPixels<T>(Func<T> work) {
        IntPtr old = IntPtr.Zero;
        try { old = SetThreadDpiAwarenessContext((IntPtr)(-4)); } catch (EntryPointNotFoundException) { }
        try { return work(); } finally { if (old != IntPtr.Zero) SetThreadDpiAwarenessContext(old); }
    }
    static List<MONITORINFO> Monitors() {
        List<MONITORINFO> found = new List<MONITORINFO>();
        EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, delegate(IntPtr monitor, IntPtr dc, IntPtr rect, IntPtr data) {
            MONITORINFO info = new MONITORINFO(); info.Size = Marshal.SizeOf(typeof(MONITORINFO));
            if (GetMonitorInfo(monitor, ref info)) found.Add(info);
            return true;
        }, IntPtr.Zero);
        return found;
    }
    static List<IntPtr> Shows() {
        List<IntPtr> found = new List<IntPtr>();
        EnumWindows(delegate(IntPtr window, IntPtr data) {
            StringBuilder name = new StringBuilder(64); GetClassName(window, name, 64);
            if (name.ToString() == "screenClass") found.Add(window);
            return true;
        }, IntPtr.Zero);
        return found;
    }

    public static string Layout() {
        return RealPixels(delegate {
            List<string> parts = new List<string>();
            foreach (MONITORINFO m in Monitors()) parts.Add(m.Monitor.L + "," + m.Monitor.T + "," + (m.Monitor.R - m.Monitor.L) + "x" + (m.Monitor.B - m.Monitor.T));
            parts.Sort();
            return string.Join(" ", parts.ToArray());
        });
    }

    // Hiện cửa sổ chiếu ở trên mọi cửa sổ thường của màn hình đó, mà KHÔNG bao giờ cho nó thành "luôn trên cùng": xếp thẳng dưới tấm che / gương thì Windows cho nó vào
    // nhóm đó, PowerPoint liền nhảy lên trên cả gương, slide to loé kín máy chiếu (đo 29/12). Cách làm: chen vào ngay sau cửa sổ đang cao nhất rồi đẩy cửa sổ kia xuống sau.
    public static void RaiseUnder(long target) {
        IntPtr window = (IntPtr)target, top = IntPtr.Zero;
        RECT mine;
        if (target == 0 || !GetWindowRect(window, out mine)) return;
        if ((GetWindowLong(window, -20) & 8) != 0) SetWindowPos(window, (IntPtr)(-2), 0, 0, 0, 0, 0x13);
        ShowWindow(window, 8);
        EnumWindows(delegate(IntPtr other, IntPtr data) {
            RECT r;
            if (!IsWindowVisible(other) || (GetWindowLong(other, -20) & 8) != 0 || !GetWindowRect(other, out r)) return true;
            if (r.L >= mine.R || r.R <= mine.L || r.T >= mine.B || r.B <= mine.T) return true;
            top = other;
            return false;
        }, IntPtr.Zero);
        if (top == IntPtr.Zero || top == window) return;
        SetWindowPos(window, top, 0, 0, 0, 0, 0x13);
        SetWindowPos(top, window, 0, 0, 0, 0, 0x4013);
    }

    // 0x4013: không đổi cỡ, chỗ; không giành bàn phím; không chờ PowerPoint.
    public static void Lower() { foreach (IntPtr window in Shows()) { SetWindowPos(window, (IntPtr)(-2), 0, 0, 0, 0, 0x4013); SetWindowPos(window, (IntPtr)1, 0, 0, 0, 0, 0x4013); } }

    public static void ToProjector() {
        foreach (IntPtr window in Shows()) { Place(window.ToInt64()); if (IsWindowVisible(window)) RaiseUnder(window.ToInt64()); }
    }

    // Có máy chiếu mà cửa sổ còn nằm ở màn hình chính thì dời sang; máy 1 màn hình thì thôi.
    public static void Place(long show) {
        IntPtr window = (IntPtr)show;
        if (show == 0) return;
        RealPixels(delegate {
            MONITORINFO target = new MONITORINFO();
            foreach (MONITORINFO m in Monitors()) if ((m.Flags & 1) == 0) { target = m; break; }
            MONITORINFO now = new MONITORINFO(); now.Size = Marshal.SizeOf(typeof(MONITORINFO));
            if (target.Size == 0 || !GetMonitorInfo(MonitorFromWindow(window, 2u), ref now) || (now.Flags & 1) == 0) return false;
            RECT r = target.Monitor;
            return SetWindowPos(window, IntPtr.Zero, r.L, r.T, r.R - r.L, r.B - r.T, 0x14);
        });
    }
}
'@
    $ScreensReady = $true
} catch { $ScreensReady = $false }
