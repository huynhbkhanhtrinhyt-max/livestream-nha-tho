# Cửa sổ chờ có logo + từng bước, thay cửa sổ cmd đen khi mở, cập nhật, cài đặt (Daniel chốt 23/12).
# File này chỉ vẽ giao diện: việc thật vẫn do script cũ làm (chạy ẩn), báo tiến độ qua lib\giao-dien.ps1.
# Vẽ không được (máy thiếu .NET…) thì tự mở cửa sổ đen như trước, việc vẫn làm.
#   -Viec mo | cap-nhat (Cap-nhat.cmd) | cap-nhat-web (nút trên trang điều khiển) | cai-dat (cai-dat.ps1 gọi kèm -KichBan)
#   -An: gọi từ .cmd / server, tự mở lại chính mình không có cửa sổ đen rồi thoát ngay.
# Đứng một mình được (bộ cài tải file này + .xaml + logo về thư mục tạm).
param([ValidateSet('mo', 'cap-nhat', 'cap-nhat-web', 'cai-dat')][string]$Viec = 'mo', [string]$KichBan = '', [switch]$An)
$ErrorActionPreference = 'Stop'
if ($An) {
    Start-Process powershell.exe -WindowStyle Hidden -ArgumentList "-NoProfile -STA -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Viec $Viec"
    exit
}

$updateSteps = @('kiem=Tìm bản mới', 'tai=Tải bản mới', 'caidat=Cài đặt', 'web=Chuẩn bị màn hình điều khiển')
$jobs = @{
    'mo'           = @{ File = 'bat-he-thong-live.ps1'; Args = ''; Title = 'Live Nhà Thờ'; Text = 'Đang mở phần mềm, đợi khoảng nửa phút.'; Fail = 'Chưa mở được'
        Steps = @('don=Chuẩn bị khởi động', 'maychu=Bật máy chủ hình', 'obs=Mở OBS', 'trang=Mở màn hình điều khiển') }
    'cap-nhat'     = @{ File = 'cap-nhat.ps1'; Args = ''; Title = 'Cập nhật Live Nhà Thờ'; Text = 'Mất 2–5 phút. Đừng tắt máy.'; Fail = 'Chưa cập nhật được'; Steps = $updateSteps }
    'cap-nhat-web' = @{ File = 'cap-nhat.ps1'; Args = '-TuWeb'; Title = 'Cập nhật Live Nhà Thờ'; Text = 'Mất 2–5 phút. Đừng tắt máy.'; Fail = 'Chưa cập nhật được'
        Steps = $updateSteps + 'batlai=Bật lại hệ thống live' }
    'cai-dat'      = @{ File = 'cai-dat.ps1'; Args = ''; Title = 'Cài đặt Live Nhà Thờ'; Text = 'Mất 10–20 phút, cần internet. Đừng tắt máy.'; Fail = 'Chưa cài xong'
        Steps = @('b1=Cài Git, Node.js, OBS', 'b2=Tải phần mềm Live Nhà Thờ', 'b3=Chuẩn bị cấu hình', 'b4=Tải bộ xử lý hình', 'b5=Chuẩn bị màn hình điều khiển',
            'b6=Mở tường lửa cho TV', 'b7=Kết nối OBS', 'b8=Tạo biểu tượng') }
}
$job = $jobs[$Viec]
# Im lặng quá chừng này phút thì hiện nút Dừng: mở app mỗi việc chỉ vài giây; cập nhật / cài có lúc tải 5–10 phút không báo gì.
$job.SlowMinutes = if ($Viec -eq 'mo') { 1.5 } elseif ($Viec -eq 'cai-dat') { 15 } else { 8 }
$script = if ($KichBan) { $KichBan } else { Join-Path $PSScriptRoot $job.File }
$workerArgs = "-ExecutionPolicy Bypass -File `"$script`" $($job.Args)"

# Đang có cửa sổ chờ khác chạy dở (bấm đúp 2 lần): đưa cửa sổ đó lên trước, không làm 2 việc chồng nhau.
$mutex = $null; $showEvent = $null; $owned = $true
try {
    $showEvent = New-Object Threading.EventWaitHandle $false, 'AutoReset', 'Local\LiveNhaTho-HienLen'
    $mutex = New-Object Threading.Mutex $true, 'Local\LiveNhaTho-CuaSoCho', ([ref]$owned)
} catch { $owned = $true }
if (-not $owned) { [void]$showEvent.Set(); exit }

# Bấm biểu tượng khi phần mềm đang mở sẵn (Daniel chốt 24/12): đưa cửa sổ đang có trên taskbar lên, không tắt/bật lại gì.
# Kiểm bị lỗi thì cứ khởi động như thường.
if ($Viec -eq 'mo') {
    $running = & {
        try {
            . (Join-Path $PSScriptRoot 'lib\common.ps1'); . (Join-Path $PSScriptRoot 'lib\cua-so.ps1')
            Initialize-Log 'bat-he-thong-live'
            Show-RunningLive
        } catch { $false }
    }
    if ($running -eq $true) { exit }
}

$state = @{ Phase = 'chay'; Step = -1; Offset = 0L; Warnings = @(); Log = New-Object Collections.Generic.List[string]; CloseAt = $null; Worker = $null; Slow = $false; LastNews = Get-Date }
$pipe = Join-Path $env:TEMP ('live-nha-tho-' + [guid]::NewGuid().ToString('N') + '.txt')

# Thanh dưới của Windows hiện logo nhà thờ thay hình PowerShell, cho cả mở / cập nhật / cài đặt (Daniel yêu cầu 26/12): tách cửa sổ này
# khỏi nhóm "Windows PowerShell", phải gọi trước khi vẽ. Không được thì chỉ thiếu hình, việc vẫn chạy.
try {
    Add-Type -Namespace LiveStream -Name Taskbar -MemberDefinition '[DllImport("shell32.dll")] public static extern int SetCurrentProcessExplicitAppUserModelID([MarshalAs(UnmanagedType.LPWStr)] string id);'
    [void][LiveStream.Taskbar]::SetCurrentProcessExplicitAppUserModelID('LiveNhaTho.CuaSoCho')
} catch { $state.Log.Add("Chưa đổi được hình ở thanh dưới: $($_.Exception.Message)") }

try {
    Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
    [xml]$xaml = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'man-hinh-cho.xaml'))
    $window = [Windows.Markup.XamlReader]::Load((New-Object Xml.XmlNodeReader $xaml))
    $ui = @{}
    foreach ($name in 'Logo', 'TieuDe', 'MoTa', 'TienDo', 'Thanh', 'CacBuoc', 'DangLam', 'DanhSach', 'KhungCanhBao', 'CanhBao', 'ChiTiet', 'CacNut') { $ui[$name] = $window.FindName($name) }
    foreach ($path in (Join-Path $PSScriptRoot '..\web\public\logo-nha-tho.png'), (Join-Path $PSScriptRoot 'logo-nha-tho.png')) {
        if (-not (Test-Path -LiteralPath $path)) { continue }
        $image = New-Object Windows.Media.Imaging.BitmapImage
        $image.BeginInit(); $image.UriSource = New-Object Uri (Resolve-Path -LiteralPath $path).Path; $image.CacheOption = 'OnLoad'; $image.EndInit()
        $ui.Logo.Source = $image; $window.Icon = $image
        break
    }
    # Hình nhỏ ở thanh dưới: file .ico có sẵn từng cỡ nên nét hơn ảnh logo. Bộ cài tải rời không có file này thì dùng logo ở trên.
    $icon = Join-Path $PSScriptRoot 'live-nha-tho.ico'
    if (Test-Path -LiteralPath $icon) { $window.Icon = [Windows.Media.Imaging.BitmapFrame]::Create((New-Object Uri $icon), 'None', 'OnLoad') }
    . (Join-Path $PSScriptRoot 'man-hinh-cho-ve.ps1')
    Show-Running

    $timer = New-Object Windows.Threading.DispatcherTimer
    $timer.Interval = [TimeSpan]::FromMilliseconds(150)
    $timer.Add_Tick({ try { Update-Window } catch { $state.Log.Add("Lỗi cửa sổ chờ: $($_.Exception.Message)") } })
    $window.Add_ContentRendered({
            [void]$window.Activate()
            if ($state.Worker) { return }
            [IO.File]::WriteAllText($pipe, '')
            $info = New-Object Diagnostics.ProcessStartInfo 'powershell.exe', "-NoProfile -NonInteractive $workerArgs"
            $info.UseShellExecute = $false; $info.CreateNoWindow = $true
            $info.EnvironmentVariables['LIVE_GIAO_DIEN'] = $pipe
            $info.EnvironmentVariables['LIVE_GIAO_DIEN_PID'] = "$PID"
            $state.Worker = [Diagnostics.Process]::Start($info)
            $timer.Start()
        })
    $window.Add_MouseLeftButtonDown({ $window.DragMove() })
    # Alt+F4 lúc đang làm dở: chỉ thu nhỏ, việc vẫn chạy và lỗi (nếu có) vẫn hiện được.
    $window.Add_Closing({ if ($state.Phase -eq 'chay' -or $state.Phase -eq 'hoi') { $_.Cancel = $true; $window.WindowState = 'Minimized' } })
    [void]$window.ShowDialog()
    $timer.Stop()
} catch {
    if (-not $state.Worker) { Start-Process powershell.exe -ArgumentList "-NoProfile $workerArgs" }
} finally {
    Remove-Item -Path $pipe, "$pipe.tra-loi" -ErrorAction SilentlyContinue
}
