# Tấm che để đổi bài PowerPoint cho mượt (Daniel chốt 29/12): chụp đúng hình đang có trên máy chiếu, phủ lên trên cùng, chờ bài mới mở xong ở phía sau rồi cho
# tan dần. Người xem chỉ thấy slide cũ mờ dần sang slide mới. Chạy ở luồng riêng: trong lúc đó PowerPoint đang bận mở bài.
# Dùng: [LiveCover]::Show(mã cửa sổ slide) → $true nếu đã che; ShowGuarded như trên nhưng canh cho không cửa sổ nào lên trên được; ShowProjector() che màn hình đầu tiên không phải màn hình chính (lúc mở sẵn các bài);
# Fade(300) → tan dần rồi tự ẩn, không phải chờ. Above() → cửa sổ mà slide phải nằm dưới. Print(mã cửa sổ) → dấu của hình đang có trong cửa sổ, kể cả khi bị che.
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
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string name, string title);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out RECT rect);
    [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr window, IntPtr dc, uint flags);
    [DllImport("dwmapi.dll")] static extern int DwmFlush();
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr window, uint which);
    delegate void EventProc(IntPtr hook, uint kind, IntPtr window, int id, int child, uint thread, uint time);
    [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint first, uint last, IntPtr module, EventProc callback, uint process, uint thread, uint flags);
    [DllImport("winmm.dll")] static extern uint timeBeginPeriod(uint ms);

    // Gương máy chiếu (guong-obs.ps1, tiến trình khác) đang hiện thì mọi thứ khác nằm dưới nó.
    static IntPtr Mirror() { IntPtr found = FindWindow(null, "Gương máy chiếu · Live Nhà Thờ"); return found != IntPtr.Zero && IsWindowVisible(found) ? found : IntPtr.Zero; }
    static volatile bool shown;
    // Để ở đây, đừng để trong Sheet: PowerShell coi cảnh báo của trình dịch là lỗi, cả tấm che không nạp được (T53, tới 29/12 mới thấy: đổi bài hết mờ dần, nhấp nháy).
    static IntPtr known; // Handle chỉ hỏi được từ luồng của chính nó
    public static long Above() { return shown ? known.ToInt64() : Mirror().ToInt64(); }

    // Hai lần gọi ra cùng 1 số = cửa sổ vẫn y nguyên hình cũ. 0 = không chụp được.
    public static long Print(long window) {
        RECT r;
        if (window == 0 || !GetWindowRect((IntPtr)window, out r) || r.R <= r.L || r.B <= r.T) return 0;
        using (Bitmap picture = new Bitmap(r.R - r.L, r.B - r.T, System.Drawing.Imaging.PixelFormat.Format32bppRgb)) {
            using (Graphics g = Graphics.FromImage(picture)) {
                IntPtr dc = g.GetHdc();
                try { if (!PrintWindow((IntPtr)window, dc, 2)) return 0; } finally { g.ReleaseHdc(dc); }
            }
            System.Drawing.Imaging.BitmapData data = picture.LockBits(new Rectangle(Point.Empty, picture.Size), System.Drawing.Imaging.ImageLockMode.ReadOnly, picture.PixelFormat);
            try {
                long sum = 17;
                for (int y = 0; y < picture.Height; y += 7) for (int x = 0; x < picture.Width; x += 5) sum = unchecked(sum * 31 + (Marshal.ReadInt32(data.Scan0, y * data.Stride + x * 4) & 0xFFFFFF));
                return sum == 0 ? 1 : sum;
            } finally { picture.UnlockBits(data); }
        }
    }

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
    // Lần che thứ mấy: người che chỉ được bỏ đúng tấm của mình (mở sẵn bài vừa xong mà bỏ nhầm tấm của lần đổi bài thì hình cắt ngang, đo 30/12).
    public static int Turn { get { return turn; } }

    static void Start() {
        if (sheet != null) return;
        Thread thread = new Thread(delegate() {
            // Toạ độ thật của màn hình, kể cả khi 2 màn hình phóng chữ khác nhau.
            try { SetThreadDpiAwarenessContext((IntPtr)(-4)); } catch (EntryPointNotFoundException) { }
            sheet = new Sheet();
            known = sheet.Handle;
            ready.Set();
            Application.Run();
        });
        thread.IsBackground = true;
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        ready.WaitOne(3000);
    }

    // Che để FreeShow mở cửa sổ chiếu ở phía sau (31/12). Cửa sổ đó cũng "luôn trên cùng" và tự lên trên tấm che, máy chiếu cắt ngang sang màn đen 2-7 khung hình (đo
    // 31/12): canh như gương (guong-obs.ps1), có gì đè lên là đưa tấm che lên lại trước khi màn hình kịp vẽ. Canh tới khi tan hết.
    static volatile bool guarding;
    static EventProc watcher; // giữ lại, không thì bị dọn mất
    static Thread guard;
    public static bool ShowGuarded(long window) {
        bool done = Show(window);
        if (done && guard == null) {
            sheet.Invoke((Action)delegate {
                watcher = delegate { Guard(); };
                foreach (uint kind in new uint[] { 0x3, 0x8002, 0x8004 }) SetWinEventHook(kind, kind, IntPtr.Zero, watcher, 0, 0, 0);
            });
            guard = new Thread(delegate() { timeBeginPeriod(1); while (true) { Thread.Sleep(guarding ? 1 : 50); Guard(); } });
            guard.IsBackground = true;
            guard.Priority = ThreadPriority.Highest;
            guard.Start();
        }
        guarding = done;
        return done;
    }
    static void Guard() {
        RECT mine, other;
        if (!guarding || !shown || !GetWindowRect(known, out mine)) return;
        IntPtr mirror = Mirror();
        for (IntPtr above = GetWindow(known, 3); above != IntPtr.Zero; above = GetWindow(above, 3)) {
            if (above == mirror || !IsWindowVisible(above) || !GetWindowRect(above, out other)) continue;
            if (other.L >= mine.R || other.R <= mine.L || other.T >= mine.B || other.B <= mine.T) continue;
            SetWindowPos(known, mirror != IntPtr.Zero ? mirror : (IntPtr)(-1), 0, 0, 0, 0, 0x13);
            return;
        }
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
            guarding = false;
            RECT m = info.Monitor;
            Bitmap picture = new Bitmap(m.R - m.L, m.B - m.T);
            using (Graphics g = Graphics.FromImage(picture)) g.CopyFromScreen(m.L, m.T, 0, 0, picture.Size);
            Bitmap old = sheet.Picture; sheet.Picture = picture; if (old != null) old.Dispose();
            IntPtr mirror = Mirror(), after = mirror != IntPtr.Zero ? mirror : (IntPtr)(-1);
            // Để trong suốt tới khi xếp xong chỗ VÀ vẽ xong hình mới: vừa hiện ra thì Windows đặt nó trên cả gương vài mili giây (đo 29/12), và trong cửa sổ còn
            // nguyên hình của lần che trước, hiện rõ trước khi vẽ là loé lại slide cũ 2–4 khung hình ở mọi lần đổi bài (đo trên hình live 30/12).
            if (!shown) SetLayeredWindowAttributes(sheet.Handle, 0, 0, 2);
            SetWindowPos(sheet.Handle, after, m.L, m.T, picture.Width, picture.Height, 0x10);
            ShowWindow(sheet.Handle, 8);
            if (mirror != IntPtr.Zero) SetWindowPos(sheet.Handle, after, 0, 0, 0, 0, 0x13);
            sheet.Refresh();
            DwmFlush();
            SetLayeredWindowAttributes(sheet.Handle, 0, 255, 2);
            shown = true;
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
            shown = false;
            guarding = false;
            ShowWindow(sheet.Handle, 0);
            if (sheet.Picture != null) { sheet.Picture.Dispose(); sheet.Picture = null; }
        });
    }
}
'@
    $CoverReady = $true
} catch { $CoverReady = $false }
