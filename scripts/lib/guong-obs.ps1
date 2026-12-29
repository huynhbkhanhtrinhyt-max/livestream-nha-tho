# Gương máy chiếu (Daniel chốt 29/12: đang mở OBS + Cửa sổ nhỏ thì máy chiếu giống hệt khung Xem live, kể cả camera). OBS mở 1 cửa sổ chiếu hình đang phát,
# ở đây dời nó ra ngoài mọi màn hình rồi cho Windows vẽ lại đúng hình đó (DWM thumbnail, gần như không trễ) trong 1 cửa sổ của phần mềm nằm trên máy chiếu.
# Cửa sổ này được đánh dấu "không cho quay": OBS quay màn hình máy chiếu vẫn thấy slide thật nằm phía dưới, hình không lồng vào nhau vô tận, slide nhỏ trên live
# vẫn đủ hiệu ứng. Windows cũ hơn bản 2004 không có dấu đó: Show trả $false, máy chiếu giữ slide gốc.
# Dùng (nen-may-chieu.ps1): [LiveMirror]::FindSource() → $true khi đã có cửa sổ của OBS; Show("trái,trên,rộng,cao", 300); Hide(300); KeepTop(); CloseSource().
Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
public static class LiveMirror {
    delegate bool WindowProc(IntPtr window, IntPtr data);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] struct THUMB { public int Flags; public RECT Dest; public RECT Source; public byte Opacity; public bool Visible; public bool ClientOnly; }
    [DllImport("user32.dll")] static extern bool EnumWindows(WindowProc callback, IntPtr data);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out RECT rect);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr window, int index, int value);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window, uint message, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int index);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr window, uint key, byte alpha, uint flags);
    [DllImport("user32.dll")] static extern bool SetWindowDisplayAffinity(IntPtr window, uint affinity);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    delegate void EventProc(IntPtr hook, uint kind, IntPtr window, int item, int child, uint thread, uint time);
    [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint first, uint last, IntPtr module, EventProc callback, uint process, uint thread, uint flags);
    [DllImport("winmm.dll")] static extern uint timeBeginPeriod(uint ms);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr window, uint which);
    [DllImport("dwmapi.dll")] static extern int DwmRegisterThumbnail(IntPtr dest, IntPtr source, out IntPtr thumb);
    [DllImport("dwmapi.dll")] static extern int DwmUnregisterThumbnail(IntPtr thumb);
    [DllImport("dwmapi.dll")] static extern int DwmUpdateThumbnailProperties(IntPtr thumb, ref THUMB properties);
    [DllImport("dwmapi.dll")] static extern int DwmFlush();

    // Không giành bàn phím, không hiện trong Alt + Tab, chuột bấm xuyên qua. Tên cửa sổ: man-che.ps1 tìm theo tên này.
    class Glass : Form {
        public Glass() { Text = "Gương máy chiếu · Live Nhà Thờ"; BackColor = Color.Black; FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual; AutoScaleMode = AutoScaleMode.None; }
        protected override bool ShowWithoutActivation { get { return true; } }
        protected override CreateParams CreateParams { get { CreateParams p = base.CreateParams; p.ExStyle |= 0x80000 | 0x8000000 | 0x80 | 0x20 | 0x8; return p; } }
    }

    static Glass glass;
    static IntPtr handle, source, thumb;
    static string placed = "";
    static byte alpha;
    static HashSet<IntPtr> ignored;
    static readonly ManualResetEvent ready = new ManualResetEvent(false);
    public static uint Hidden = 0x11; // 0 = cho quay (chỉ để thử)
    public static bool On;
    public static long Handle { get { return On ? handle.ToInt64() : 0; } }

    static void Start() {
        if (glass != null) return;
        Thread thread = new Thread(delegate() {
            try { SetThreadDpiAwarenessContext((IntPtr)(-4)); } catch (EntryPointNotFoundException) { }
            glass = new Glass();
            handle = glass.Handle;
            watcher = delegate { Guard(); };
            foreach (uint kind in new uint[] { 0x3, 0x8002, 0x8004 }) SetWinEventHook(kind, kind, IntPtr.Zero, watcher, 0, 0, 0);
            ready.Set();
            Application.Run();
        });
        thread.IsBackground = true;
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        ready.WaitOne(3000);
        // Tin của Windows có khi trễ vài mili giây (đo 29/12: 34 lần đè còn lọt 4): xem thêm mỗi mili giây, chỉ lúc gương đang hiện.
        Thread guard = new Thread(delegate() { timeBeginPeriod(1); while (true) { Thread.Sleep(On ? 1 : 50); Guard(); } });
        guard.IsBackground = true;
        guard.Priority = ThreadPriority.Highest;
        guard.Start();
    }

    // PowerPoint cứ mở, đổi hoặc ẩn 1 bài là tự đưa cửa sổ chiếu lên trên cùng, đè cả gương: slide to loé kín máy chiếu 1-3 khung hình (Daniel quay lại 29/12, xem
    // lại mỗi 0,2 giây thì không kịp). Windows báo ngay khi thứ tự cửa sổ đổi (watcher), có gì đè lên là đưa gương lên lại trước khi màn hình kịp vẽ.
    static EventProc watcher; // giữ tham chiếu, không thì .NET dọn mất
    static void Guard() {
        RECT mine, other;
        if (!On || !GetWindowRect(handle, out mine)) return;
        for (IntPtr above = GetWindow(handle, 3); above != IntPtr.Zero; above = GetWindow(above, 3)) {
            if (!IsWindowVisible(above) || !GetWindowRect(above, out other)) continue;
            if (other.L >= mine.R || other.R <= mine.L || other.T >= mine.B || other.B <= mine.T) continue;
            KeepTop();
            return;
        }
    }

    // Cửa sổ chiếu của OBS: không khung, to từ 640 trở lên.
    static List<IntPtr> Projectors() {
        List<IntPtr> found = new List<IntPtr>();
        HashSet<uint> obs = new HashSet<uint>();
        foreach (Process process in Process.GetProcessesByName("obs64")) { obs.Add((uint)process.Id); process.Dispose(); }
        if (obs.Count == 0) return found;
        EnumWindows(delegate(IntPtr window, IntPtr data) {
            uint owner; GetWindowThreadProcessId(window, out owner);
            if (!obs.Contains(owner) || !IsWindowVisible(window) || (GetWindowLong(window, -16) & 0x00C00000) == 0x00C00000) return true;
            StringBuilder name = new StringBuilder(64); GetClassName(window, name, 64);
            RECT r; GetWindowRect(window, out r);
            if (name.ToString().StartsWith("Qt") && r.R - r.L >= 640 && r.B - r.T >= 360) found.Add(window);
            return true;
        }, IntPtr.Zero);
        return found;
    }
    static int Outside() { return GetSystemMetrics(76) + GetSystemMetrics(78) + 200; }

    // Lần đầu: nhớ các cửa sổ chiếu người dùng tự mở để không đụng tới; cái mới hiện sau đó là cái server vừa nhờ OBS mở. Cái đang nằm ngoài màn hình là của lần
    // chạy trước (server bị tắt ngang): dùng lại.
    public static bool FindSource() {
        if (source != IntPtr.Zero && IsWindow(source)) return true;
        source = IntPtr.Zero;
        List<IntPtr> open = Projectors();
        bool first = ignored == null;
        if (first) ignored = new HashSet<IntPtr>();
        foreach (IntPtr window in open) {
            RECT r; GetWindowRect(window, out r);
            if (r.L >= Outside() - 200) { source = window; break; }
            if (first) ignored.Add(window); else if (!ignored.Contains(window)) { source = window; break; }
        }
        if (source == IntPtr.Zero) return false;
        ignored = null;
        placed = "";
        return true;
    }

    public static bool Show(string box, int ms) {
        Start();
        if (glass == null || source == IntPtr.Zero) return false;
        string[] p = box.Split(',');
        int x = int.Parse(p[0]), y = int.Parse(p[1]), width = int.Parse(p[2]), height = int.Parse(p[3]);
        return (bool)glass.Invoke((Func<bool>)delegate {
            if (!SetWindowDisplayAffinity(handle, Hidden)) return false;
            string wanted = box + "|" + source;
            if (placed != wanted) {
                SetWindowLong(source, -20, (GetWindowLong(source, -20) | 0x08000000 | 0x80) & ~0x40000);
                SetWindowPos(source, (IntPtr)(-2), Outside(), 0, width, height, 0x10);
                if (thumb != IntPtr.Zero) DwmUnregisterThumbnail(thumb);
                if (DwmRegisterThumbnail(handle, source, out thumb) != 0) { thumb = IntPtr.Zero; return false; }
                THUMB t = new THUMB(); t.Flags = 1 | 4 | 8 | 16; t.Opacity = 255; t.Visible = true; t.ClientOnly = true;
                t.Dest.R = width; t.Dest.B = height;
                DwmUpdateThumbnailProperties(thumb, ref t);
                SetWindowPos(handle, (IntPtr)(-1), x, y, width, height, 0x10);
                placed = wanted;
            }
            if (!On) { if (!IsWindowVisible(handle)) { alpha = 0; SetLayeredWindowAttributes(handle, 0, 0, 2); } ShowWindow(handle, 8); SetWindowPos(handle, (IntPtr)(-1), 0, 0, 0, 0, 0x13); }
            On = true;
            FadeTo(255, ms);
            return true;
        });
    }

    static void FadeTo(byte target, int ms) {
        byte from = alpha;
        if (from == target) return;
        Stopwatch watch = Stopwatch.StartNew();
        double t = 0;
        while (t < 1) {
            DwmFlush();
            Guard();
            t = ms <= 0 ? 1 : Math.Min(1, watch.Elapsed.TotalMilliseconds / ms);
            alpha = (byte)(from + (target - from) * t * t * (3 - 2 * t));
            SetLayeredWindowAttributes(handle, 0, alpha, 2);
        }
    }

    public static void Hide(int ms) {
        if (glass == null || !On) return;
        On = false;
        glass.Invoke((Action)delegate { FadeTo(0, IsWindow(source) ? ms : 0); ShowWindow(handle, 0); });
    }
    // FreeShow để "luôn trên cùng" vừa mở thì nằm đè lên gương.
    public static void KeepTop() { if (On) SetWindowPos(handle, (IntPtr)(-1), 0, 0, 0, 0, 0x13); }
    public static bool SourceAlive() { return source != IntPtr.Zero && IsWindow(source); }
    public static void CloseSource() {
        if (SourceAlive()) PostMessage(source, 0x10, IntPtr.Zero, IntPtr.Zero);
        // Đã nhờ OBS mở mà chưa kịp nhận: đóng luôn, kẻo nằm lại che máy chiếu.
        else if (ignored != null) foreach (IntPtr window in Projectors()) if (!ignored.Contains(window)) PostMessage(window, 0x10, IntPtr.Zero, IntPtr.Zero);
        source = IntPtr.Zero; ignored = null; placed = "";
    }
}
'@
