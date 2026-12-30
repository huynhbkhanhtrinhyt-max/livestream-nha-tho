# Lỡ kéo cửa sổ phần mềm live sang máy chiếu lúc đang chiếu thì slide che mất nó, bấm ở thanh dưới của Windows cũng không thấy (Daniel chốt 30/12): tự đưa nó về màn
# hình chính, máy chiếu vẫn chiếu như cũ. Chỉ làm khi cửa sổ đó đang được chọn (vừa thả chuột, hoặc vừa bấm ở thanh dưới) VÀ màn hình đó đang có slide / hình của phần mềm;
# không chiếu gì thì để yên cho người dùng muốn đặt đâu thì đặt. Đang kéo dở thì chờ thả tay.
# Dùng: if ($RescueReady) { [LiveRescue]::Start() } → tự xem mỗi 0,15 giây ở luồng riêng, không chờ PowerPoint.
$RescueReady = $false
try {
    Add-Type -ErrorAction Stop -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
public static class LiveRescue {
    delegate bool EnumProc(IntPtr window, IntPtr data);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] struct MONITORINFO { public int Size; public RECT Monitor; public RECT Work; public uint Flags; }
    [StructLayout(LayoutKind.Sequential)] struct GUITHREADINFO { public int Size; public int Flags; public IntPtr Active, Focus, Capture, Menu, Moving, Caret; public RECT CaretBox; }
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr data);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr window);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out RECT rect);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("user32.dll")] static extern bool GetGUIThreadInfo(uint thread, ref GUITHREADINFO info);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromPoint(long point, uint flags);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFO info);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll")] static extern bool GetLayeredWindowAttributes(IntPtr window, out uint key, out byte alpha, out uint flags);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);

    static string Text(IntPtr window) { StringBuilder text = new StringBuilder(256); GetWindowText(window, text, 256); return text.ToString(); }
    static string Class(IntPtr window) { StringBuilder text = new StringBuilder(64); GetClassName(window, text, 64); return text.ToString(); }
    static MONITORINFO InfoOf(IntPtr monitor) { MONITORINFO info = new MONITORINFO(); info.Size = Marshal.SizeOf(typeof(MONITORINFO)); GetMonitorInfo(monitor, ref info); return info; }

    // Slide PowerPoint, cửa sổ chiếu của FreeShow, hoặc cửa sổ máy chiếu của phần mềm (đang trong suốt thì không tính).
    static bool IsShow(IntPtr window) {
        string name = Class(window);
        if (name == "screenClass") return true;
        string title = Text(window);
        if (title.EndsWith("máy chiếu · Live Nhà Thờ")) {
            uint key, flags; byte alpha;
            return !GetLayeredWindowAttributes(window, out key, out alpha, out flags) || alpha > 0;
        }
        if (name != "Chrome_WidgetWin_1" || (GetWindowLong(window, -16) & 0xC00000) == 0xC00000) return false;
        uint id; GetWindowThreadProcessId(window, out id);
        try { using (System.Diagnostics.Process process = System.Diagnostics.Process.GetProcessById((int)id)) return process.ProcessName == "FreeShow"; } catch { return false; }
    }

    static bool Projecting(IntPtr control, RECT m) {
        bool found = false;
        EnumWindows(delegate(IntPtr window, IntPtr data) {
            RECT r;
            if (window == control || !IsWindowVisible(window) || IsIconic(window) || !GetWindowRect(window, out r)) return true;
            double wide = Math.Max(0, Math.Min(r.R, m.R) - Math.Max(r.L, m.L)), high = Math.Max(0, Math.Min(r.B, m.B) - Math.Max(r.T, m.T));
            if (wide * high * 2 < (double)(m.R - m.L) * (m.B - m.T) || !IsShow(window)) return true;
            found = true;
            return false;
        }, IntPtr.Zero);
        return found;
    }

    // $true nếu vừa dời.
    public static bool Check() {
        IntPtr window = GetForegroundWindow();
        if (window == IntPtr.Zero || IsIconic(window) || !Text(window).StartsWith("Điều khiển · Live Nhà Thờ") || Class(window) != "Chrome_WidgetWin_1") return false;
        MONITORINFO at = InfoOf(MonitorFromWindow(window, 2u));
        if ((at.Flags & 1) != 0) return false;
        uint process; GUITHREADINFO gui = new GUITHREADINFO(); gui.Size = Marshal.SizeOf(typeof(GUITHREADINFO));
        if (GetGUIThreadInfo(GetWindowThreadProcessId(window, out process), ref gui) && (gui.Flags & 2) != 0) return false;
        if (!Projecting(window, at.Monitor)) return false;
        RECT main = InfoOf(MonitorFromPoint(0, 1u)).Work, r;
        bool full = IsZoomed(window);
        if (full) ShowWindow(window, 9);
        if (!GetWindowRect(window, out r)) return false;
        int width = Math.Min(r.R - r.L, main.R - main.L), height = Math.Min(r.B - r.T, main.B - main.T);
        SetWindowPos(window, IntPtr.Zero, main.L + (main.R - main.L - width) / 2, main.T + (main.B - main.T - height) / 2, width, height, 0);
        if (full) ShowWindow(window, 3);
        return true;
    }

    static Thread thread;
    public static void Start() {
        if (thread != null) return;
        thread = new Thread(delegate() {
            try { SetThreadDpiAwarenessContext((IntPtr)(-4)); } catch (EntryPointNotFoundException) { }
            while (true) { Thread.Sleep(150); try { Check(); } catch (Exception) { } }
        });
        thread.IsBackground = true;
        thread.Start();
    }
}
'@
    $RescueReady = $true
} catch { $RescueReady = $false }
