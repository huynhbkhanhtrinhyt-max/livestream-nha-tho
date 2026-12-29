# FreeShow luôn chiếu sang màn hình KHÔNG có cửa sổ chính của nó (đọc mã FreeShow 1.6.8: getSecondDisplay). Người dùng để cửa sổ FreeShow ở máy chiếu thì nó
# chiếu ngược về màn hình chính, che màn hình điều khiển, máy chiếu không có gì (gặp 29/12, Daniel duyệt sửa). Trước khi chiếu thì dời cửa sổ đó về màn hình
# chính, nằm sau các cửa sổ khác, không giành bàn phím. Dùng: [LiveFreeshow]::MoveAside(mã màn hình máy chiếu) → số cửa sổ đã dời.
$AsideReady = $false
try {
    Add-Type -ErrorAction Stop -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
public static class LiveFreeshow {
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
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromPoint(long point, uint flags);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFOEX info);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDisplayDevices(string device, uint index, ref DISPLAY_DEVICE display, uint flags);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);

    static MONITORINFOEX InfoOf(IntPtr monitor) {
        MONITORINFOEX info = new MONITORINFOEX(); info.Size = Marshal.SizeOf(typeof(MONITORINFOEX));
        GetMonitorInfo(monitor, ref info);
        return info;
    }
    static string IdOf(MONITORINFOEX info) {
        DISPLAY_DEVICE display = new DISPLAY_DEVICE(); display.Size = Marshal.SizeOf(typeof(DISPLAY_DEVICE));
        return EnumDisplayDevices(info.Device, 0, ref display, 1) ? display.Id : "";
    }
    public static int MoveAside(string projector) {
        HashSet<uint> processes = new HashSet<uint>();
        foreach (Process process in Process.GetProcessesByName("FreeShow")) processes.Add((uint)process.Id);
        RECT main = InfoOf(MonitorFromPoint(0, 1u)).Work;
        List<IntPtr> found = new List<IntPtr>();
        EnumWindows(delegate(IntPtr window, IntPtr data) {
            uint process; GetWindowThreadProcessId(window, out process);
            // Cửa sổ chính có thanh tiêu đề, cửa sổ chiếu thì không.
            if (!processes.Contains(process) || !IsWindowVisible(window) || (GetWindowLong(window, -16) & 0xC00000) != 0xC00000) return true;
            MONITORINFOEX info = InfoOf(MonitorFromWindow(window, 2u));
            if ((info.Flags & 1) == 0 && string.Equals(IdOf(info), projector, StringComparison.OrdinalIgnoreCase)) found.Add(window);
            return true;
        }, IntPtr.Zero);
        foreach (IntPtr window in found) {
            ShowWindow(window, 4);
            SetWindowPos(window, (IntPtr)1, main.L + 40, main.T + 40, main.R - main.L - 80, main.B - main.T - 80, 0x10);
        }
        return found.Count;
    }
}
'@
    $AsideReady = $true
} catch { $AsideReady = $false }
