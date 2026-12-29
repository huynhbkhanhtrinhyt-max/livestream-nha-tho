# Tấm che để đổi bài PowerPoint cho mượt (Daniel chốt 29/12): chụp đúng hình đang có trên máy chiếu, phủ lên trên cùng, chờ bài mới mở xong ở phía sau rồi cho
# tan dần. Người xem chỉ thấy slide cũ mờ dần sang slide mới. Chạy ở luồng riêng: trong lúc đó PowerPoint đang bận mở bài.
# Dùng: [LiveCover]::Show(mã cửa sổ slide) → $true nếu đã che; ShowProjector() che màn hình đầu tiên không phải màn hình chính (lúc mở sẵn các bài);
# Fade(300) → tan dần rồi tự ẩn, không phải chờ.
$CoverReady = $false
try {
    Add-Type -ErrorAction Stop -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition @'
using System;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
public static class LiveCover {
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] struct MONITORINFO { public int Size; public RECT Monitor; public RECT Work; public uint Flags; }
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFO info);
    delegate bool MonitorProc(IntPtr monitor, IntPtr dc, IntPtr rect, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc, IntPtr clip, MonitorProc callback, IntPtr data);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr window, uint key, byte alpha, uint flags);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("dwmapi.dll")] static extern int DwmFlush();

    // Không giành bàn phím, không hiện trong Alt + Tab, chuột bấm xuyên qua.
    class Sheet : Form {
        public Bitmap Picture;
        public Sheet() { FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual; AutoScaleMode = AutoScaleMode.None; SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint | ControlStyles.Opaque, true); }
        protected override bool ShowWithoutActivation { get { return true; } }
        protected override CreateParams CreateParams { get { CreateParams p = base.CreateParams; p.ExStyle |= 0x80000 | 0x8000000 | 0x80 | 0x20 | 0x8; return p; } }
        protected override void OnPaint(PaintEventArgs e) { if (Picture != null) e.Graphics.DrawImageUnscaled(Picture, 0, 0); }
    }

    static Sheet sheet;
    static readonly ManualResetEvent ready = new ManualResetEvent(false);
    static int turn;

    static void Start() {
        if (sheet != null) return;
        Thread thread = new Thread(delegate() {
            // Toạ độ thật của màn hình, kể cả khi 2 màn hình phóng chữ khác nhau.
            try { SetThreadDpiAwarenessContext((IntPtr)(-4)); } catch (EntryPointNotFoundException) { }
            sheet = new Sheet();
            IntPtr made = sheet.Handle;
            ready.Set();
            Application.Run();
        });
        thread.IsBackground = true;
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        ready.WaitOne(3000);
    }

    public static bool Show(long window) { return window != 0 && Cover(MonitorFromWindow((IntPtr)window, 2u)); }

    public static bool ShowProjector() {
        IntPtr found = IntPtr.Zero;
        EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, delegate(IntPtr monitor, IntPtr dc, IntPtr rect, IntPtr data) {
            MONITORINFO info = new MONITORINFO(); info.Size = Marshal.SizeOf(typeof(MONITORINFO));
            if (GetMonitorInfo(monitor, ref info) && (info.Flags & 1) == 0) { found = monitor; return false; }
            return true;
        }, IntPtr.Zero);
        return found != IntPtr.Zero && Cover(found);
    }

    static bool Cover(IntPtr monitor) {
        Start();
        if (sheet == null) return false;
        return (bool)sheet.Invoke((Func<bool>)delegate {
            MONITORINFO info = new MONITORINFO(); info.Size = Marshal.SizeOf(typeof(MONITORINFO));
            if (!GetMonitorInfo(monitor, ref info)) return false;
            turn++;
            RECT m = info.Monitor;
            Bitmap picture = new Bitmap(m.R - m.L, m.B - m.T);
            using (Graphics g = Graphics.FromImage(picture)) g.CopyFromScreen(m.L, m.T, 0, 0, picture.Size);
            Bitmap old = sheet.Picture; sheet.Picture = picture; if (old != null) old.Dispose();
            SetLayeredWindowAttributes(sheet.Handle, 0, 255, 2);
            SetWindowPos(sheet.Handle, (IntPtr)(-1), m.L, m.T, picture.Width, picture.Height, 0x10);
            ShowWindow(sheet.Handle, 8);
            sheet.Refresh();
            DwmFlush(); DwmFlush();
            return true;
        });
    }

    public static void Fade(int ms) {
        if (sheet == null) return;
        int mine = turn;
        sheet.BeginInvoke((Action)delegate {
            Stopwatch watch = Stopwatch.StartNew();
            // Đang tan mà bấm bài khác (Show chạy chen vào): thôi, để lần sau lo.
            while (mine == turn && watch.ElapsedMilliseconds < ms) {
                double t = (double)watch.ElapsedMilliseconds / ms;
                SetLayeredWindowAttributes(sheet.Handle, 0, (byte)(255 * (1 - t * t * (3 - 2 * t))), 2);
                DwmFlush();
                Application.DoEvents();
            }
            if (mine != turn) return;
            ShowWindow(sheet.Handle, 0);
            if (sheet.Picture != null) { sheet.Picture.Dispose(); sheet.Picture = null; }
        });
    }
}
'@
    $CoverReady = $true
} catch { $CoverReady = $false }
