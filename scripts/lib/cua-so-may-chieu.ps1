# Tìm máy chiếu, xếp chỗ và làm mờ dần cửa sổ máy chiếu của phần mềm (tách khỏi nen-may-chieu.ps1 cho gọn, 29/12). Dùng: [LiveBackdrop]::Find / Place / Fade.
Add-Type -TypeDefinition @'
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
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
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint from, uint to, bool attach);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr window, uint key, byte alpha, uint flags);
    [DllImport("dwmapi.dll")] static extern int DwmFlush();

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

    // Không giành bàn phím, không hiện trong Alt + Tab và thanh dưới của Windows (phải ẩn đi rồi mới đổi được), chuột bấm xuyên qua, đổi được độ trong suốt.
    public static void Quiet(IntPtr window) {
        ShowWindow(window, 0);
        SetWindowLong(window, -20, (GetWindowLong(window, -20) | 0x08000000 | 0x80 | 0x80000 | 0x20) & ~0x40000);
        SetAlpha(window, 0);
    }
    public static void Hide(IntPtr window) { ShowWindow(window, 0); }

    static readonly object gate = new object();
    static double alpha = 0;
    static int turn = 0;
    static void SetAlpha(IntPtr window, double value) { alpha = value; SetLayeredWindowAttributes(window, 0, (byte)Math.Round(value), 2); }
    // Mờ dần tới `target` (0–255), theo nhịp vẽ của màn hình. Lệnh sau tới giữa chừng thì đi tiếp từ độ mờ đang có.
    public static void Fade(IntPtr window, int target, int ms, bool wait) {
        int mine; double from;
        lock (gate) { mine = ++turn; from = alpha; if (ms <= 0 || from == target) { SetAlpha(window, target); return; } }
        Thread thread = new Thread(delegate() {
            Stopwatch watch = Stopwatch.StartNew();
            double t = 0;
            while (t < 1) {
                DwmFlush();
                t = Math.Min(1, watch.Elapsed.TotalMilliseconds / ms);
                lock (gate) { if (mine != turn) return; SetAlpha(window, from + (target - from) * t * t * (3 - 2 * t)); }
            }
        });
        thread.IsBackground = true;
        thread.Start();
        if (wait) thread.Join(ms + 500);
    }

    // `front`: lên trên cùng. Không thì ngay dưới cửa sổ slide `under`; chưa biết cửa sổ slide nào (0) thì xuống dưới hết, đừng che slide; cửa sổ
    // đó vừa đóng thì lên trên cùng luôn. Đặt chỗ xong mới cho hiện, để không bao giờ loé ở màn hình chính.
    public static void Place(IntPtr window, string box, bool front, long under) {
        string[] p = box.Split(',');
        int x = int.Parse(p[0]), y = int.Parse(p[1]), width = int.Parse(p[2]), height = int.Parse(p[3]);
        IntPtr after = front ? (IntPtr)(-1) : under == 0 ? (IntPtr)1 : IsWindow((IntPtr)under) ? (IntPtr)under : (IntPtr)(-1);
        RECT now; GetWindowRect(window, out now);
        bool there = now.L == x && now.T == y && now.R - now.L == width && now.B - now.T == height;
        SetWindowPos(window, after, x, y, width, height, there ? 0x13u : 0x10u);
        // Chỉ gọi khi đang ẩn, rồi xếp chỗ lại: ShowWindow tự đẩy cửa sổ lên trên FreeShow (cũng "luôn trên cùng"), nền che mất slide (gặp 29/12).
        if (!IsWindowVisible(window)) { ShowWindow(window, 8); SetWindowPos(window, after, 0, 0, 0, 0, 0x13u); }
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
