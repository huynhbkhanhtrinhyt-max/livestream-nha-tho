# Hộp chọn thư mục của Windows cho nút [Đổi thư mục] (Daniel chốt 29/12). Server (lib/pickFolder.ts) bật ẩn khi bấm nút trên máy chính, không ai chạy tay.
# In ra 1 dòng JSON { path }: đường dẫn đã chọn, null = bấm Huỷ.
param([string]$Title = 'Chọn thư mục', [string]$Start = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class FolderDialog {
    [ComImport, Guid("DC1C5A9C-E88A-4dde-A5A1-60F82A20AEF7")] class OpenDialog { }
    [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IShellItem {
        void BindToHandler(IntPtr a, ref Guid b, ref Guid c, out IntPtr d); void GetParent(out IShellItem a);
        void GetDisplayName(uint kind, [MarshalAs(UnmanagedType.LPWStr)] out string name); void GetAttributes(uint a, out uint b); void Compare(IShellItem a, uint b, out int c);
    }
    [ComImport, Guid("42f85136-db7e-439c-85f1-e4075d135fc8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IFileDialog {
        [PreserveSig] int Show(IntPtr owner);
        void SetFileTypes(uint a, IntPtr b); void SetFileTypeIndex(uint a); void GetFileTypeIndex(out uint a); void Advise(IntPtr a, out uint b); void Unadvise(uint a);
        void SetOptions(uint options); void GetOptions(out uint options);
        void SetDefaultFolder(IShellItem a); void SetFolder(IShellItem a); void GetFolder(out IShellItem a); void GetCurrentSelection(out IShellItem a);
        void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string a); void GetFileName([MarshalAs(UnmanagedType.LPWStr)] out string a);
        void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string a); void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string a); void SetFileNameLabel([MarshalAs(UnmanagedType.LPWStr)] string a);
        void GetResult(out IShellItem a);
    }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)] static extern void SHCreateItemFromParsingName(string path, IntPtr context, ref Guid id, out IShellItem item);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint from, uint to, bool attach);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();

    // Script chạy ngầm nên Windows không cho cửa sổ của nó lên trước: mượn quyền của cửa sổ đang dùng.
    public static void ToFront(IntPtr window) {
        uint process, mine = GetCurrentThreadId(), current = GetWindowThreadProcessId(GetForegroundWindow(), out process);
        AttachThreadInput(mine, current, true);
        SetForegroundWindow(window);
        AttachThreadInput(mine, current, false);
    }
    public static string Pick(IntPtr owner, string title, string start) {
        IFileDialog dialog = (IFileDialog)new OpenDialog();
        uint options; dialog.GetOptions(out options);
        dialog.SetOptions(options | 0x20 | 0x40);
        dialog.SetTitle(title);
        dialog.SetOkButtonLabel("Chọn thư mục này");
        try { if (start != "") { Guid id = typeof(IShellItem).GUID; IShellItem folder; SHCreateItemFromParsingName(start, IntPtr.Zero, ref id, out folder); dialog.SetFolder(folder); } } catch (Exception) { }
        if (dialog.Show(owner) != 0) return null;
        IShellItem item; dialog.GetResult(out item);
        string path; item.GetDisplayName(0x80058000, out path);
        return path;
    }
}
'@
# Cửa sổ chủ nằm trên cùng, trong suốt: hộp chọn hiện đè lên màn hình điều khiển ở màn hình chính.
$area = [Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$owner = New-Object Windows.Forms.Form -Property @{ FormBorderStyle = 'None'; ShowInTaskbar = $false; TopMost = $true; Opacity = 0; StartPosition = 'Manual'; Width = 10; Height = 10; Left = $area.Left + [int]($area.Width / 2); Top = $area.Top + [int]($area.Height / 3) }
$owner.Show()
[FolderDialog]::ToFront($owner.Handle)
$path = [FolderDialog]::Pick($owner.Handle, $Title, $Start)
$owner.Close()
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
[Console]::Out.WriteLine((@{ path = $path } | ConvertTo-Json -Compress))
