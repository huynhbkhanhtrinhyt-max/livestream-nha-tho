# Tạo (hoặc tạo lại) biểu tượng Live Nhà Thờ (hình logo nhà thờ: scripts\live-nha-tho.ico) ở 2 nơi: Desktop của người
# đang dùng máy và thư mục phần mềm (C:\LiveStream, phòng khi lỡ xoá trên Desktop). Trước 21/12 biểu tượng tên là
# BẬT HỆ THỐNG LIVE (hình của Windows); Daniel đổi tên + hình ngày 21/12. Cập nhật phần mềm nằm trong trang điều khiển
# (menu > Cài đặt), nên không còn biểu tượng CẬP NHẬT PHẦN MỀM trên Desktop (dự phòng: C:\LiveStream\scripts\Cap-nhat.cmd).
# Chạy lại không sao: biểu tượng cùng tên được ghi đè. cai-dat.ps1 và cap-nhat.ps1 gọi script này.
# Desktop: lấy của người đang đăng nhập (chủ explorer.exe), không lấy của tài khoản Admin mà hộp UAC chạy bộ cài.
# Bản cũ ghi vào Desktop chung (Public) nhưng có máy không hiện (Daniel gặp 19/12), nên giờ ghi thẳng Desktop người dùng
# rồi xoá biểu tượng cũ do bộ cài tạo ở Desktop chung (chỉ file trỏ vào thư mục phần mềm, Daniel duyệt 19/12).
# WScript.Shell lưu theo bảng mã cũ (ANSI): tên file có dấu thì không lưu được, nên lưu tên tạm không dấu rồi đổi tên,
# và không đặt chú thích (Description).
# -ChiThuMuc: cap-nhat.ps1 dùng. Làm mới biểu tượng trong thư mục phần mềm; trên Desktop KHÔNG tạo biểu tượng nào
# (Daniel yêu cầu 20/12), chỉ đổi biểu tượng cũ BẬT HỆ THỐNG LIVE đã có (trỏ vào phần mềm này) thành Live Nhà Thờ, và làm mới
# biểu tượng Live Nhà Thờ đã có để hết chớp cửa sổ đen (Daniel chốt 31/12).
# Chỉ bộ cài (cai-dat.ps1) mới tạo biểu tượng trên Desktop.
# -Desktop / -DesktopChung: thử vào thư mục khác thay cho Desktop người dùng / Desktop chung (Public).
param([string]$Desktop = '', [string]$DesktopChung = '', [switch]$ChiThuMuc)
. "$PSScriptRoot\lib\common.ps1"
Initialize-Log 'tao-bieu-tuong'

$Name = 'Live Nhà Thờ'
$OldLaunchName = 'BẬT HỆ THỐNG LIVE'
$OldNames = @($OldLaunchName, 'CẬP NHẬT PHẦN MỀM')
$IconFile = Join-Path $PSScriptRoot 'live-nha-tho.ico'
$TempName = 'livestream-bieu-tuong-tam.lnk'

# Desktop của người đang đăng nhập ở phiên này: tìm chủ explorer.exe cùng phiên, đọc thư mục Desktop trong registry
# của người đó (đúng cả khi Desktop nằm trong OneDrive). Không tìm được thì dùng Desktop của tài khoản đang chạy.
function Get-UserDesktop {
    try {
        $session = (Get-Process -Id $PID).SessionId
        $explorer = Get-CimInstance Win32_Process -Filter "Name='explorer.exe'" | Where-Object { $_.SessionId -eq $session } | Select-Object -First 1
        if ($explorer) {
            $sid = (Invoke-CimMethod -InputObject $explorer -MethodName GetOwnerSid).Sid
            $key = "Registry::HKEY_USERS\$sid\Software\Microsoft\Windows\CurrentVersion\Explorer\Shell Folders"
            $path = (Get-ItemProperty -Path $key -Name Desktop -ErrorAction Stop).Desktop
            if ($path -and (Test-Path -LiteralPath $path)) { return $path }
        }
    } catch {
        Write-LogLine 'WARN' "Không đọc được Desktop của người đang dùng: $($_.Exception.Message)"
    }
    return [Environment]::GetFolderPath('Desktop')
}

# Hình logo nhà thờ. Thiếu file .ico thì dùng hình có sẵn của Windows (số âm = mã tài nguyên): biểu tượng vẫn bấm được.
function Get-LiveIconLocation {
    if (Test-Path -LiteralPath $IconFile) { return "$IconFile,0" }
    Write-LogLine 'WARN' "Không thấy $IconFile, dùng hình có sẵn của Windows."
    return (Join-Path $env:SystemRoot 'System32\imageres.dll,-189')
}

function New-LiveShortcut($Shell, [string]$Folder) {
    $tempLink = Join-Path $Folder $TempName
    # File tạm sót lại từ lần chạy lỗi trước: xoá để không mang theo thiết lập cũ.
    if (Test-Path -LiteralPath $tempLink) { Remove-Item -LiteralPath $tempLink -Force }
    $link = $Shell.CreateShortcut($tempLink)
    # conhost --headless: chạy thẳng cửa sổ chờ có logo, không có cửa sổ đen nào chớp lên (Daniel yêu cầu 31/12). Windows cũ hơn bản 1809 chưa có thì gọi .cmd như trước.
    if ([Environment]::OSVersion.Version.Build -ge 17763) {
        $link.TargetPath = Join-Path $env:SystemRoot 'System32\conhost.exe'
        $link.Arguments = "--headless powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File `"$PSScriptRoot\man-hinh-cho.ps1`" -Viec mo"
    } else { $link.TargetPath = Join-Path $PSScriptRoot 'Bat-he-thong-live.cmd' }
    $link.WorkingDirectory = $LiveRoot
    $link.IconLocation = Get-LiveIconLocation
    $link.WindowStyle = 7
    $link.Save()
    $final = Join-Path $Folder "$Name.lnk"
    Move-Item -LiteralPath $tempLink -Destination $final -Force
    return $final
}

# Biểu tượng do bộ cài tạo: file .lnk có đường dẫn tới thư mục scripts của phần mềm (đọc thẳng byte, vì WScript.Shell
# không mở được file .lnk tên có dấu).
function Test-OurShortcut([string]$Path) {
    $bytes = [IO.File]::ReadAllBytes($Path)
    # Chữ 2 byte có thể bắt đầu ở vị trí lẻ (đường dẫn nằm trong tham số): đọc cả 2 kiểu.
    $text = [Text.Encoding]::Unicode.GetString($bytes) + [Text.Encoding]::Unicode.GetString($bytes, 1, $bytes.Length - 1) + [Text.Encoding]::Default.GetString($bytes)
    return $text.IndexOf("$LiveRoot\scripts\", [StringComparison]::OrdinalIgnoreCase) -ge 0
}

# Bỏ các biểu tượng tên $Names trong $Folder, chỉ file do phần mềm này tạo.
function Remove-OurShortcuts([string]$Folder, [string[]]$Names) {
    foreach ($oldName in $Names) {
        $old = Join-Path $Folder "$oldName.lnk"
        if (-not (Test-Path -LiteralPath $old)) { continue }
        try {
            if (Test-OurShortcut $old) {
                Remove-Item -LiteralPath $old -Force
                Write-LogLine 'INFO' "Đã bỏ biểu tượng cũ: $old"
            }
        } catch {
            Write-LogLine 'WARN' "Không bỏ được biểu tượng cũ $($old): $($_.Exception.Message)"
        }
    }
}

# Cập nhật: đổi biểu tượng cũ BẬT HỆ THỐNG LIVE trong $Folder thành Live Nhà Thờ. Giữ nguyên đích, tham số, thư mục chạy
# (chép sang tên tạm không dấu để WScript.Shell mở được), chỉ đổi hình và tên. Trả về $true nếu đã đổi.
function Rename-OldShortcut($Shell, [string]$Folder) {
    $old = Join-Path $Folder "$OldLaunchName.lnk"
    if (-not (Test-Path -LiteralPath $old)) { return $false }
    if (-not (Test-OurShortcut $old)) {
        Write-LogLine 'INFO' "Bỏ qua $old (không trỏ vào $LiveRoot)."
        return $false
    }
    $tempLink = Join-Path $Folder $TempName
    $final = Join-Path $Folder "$Name.lnk"
    try {
        Copy-Item -LiteralPath $old -Destination $tempLink -Force
        $link = $Shell.CreateShortcut($tempLink)
        $link.IconLocation = Get-LiveIconLocation
        $link.Save()
        Move-Item -LiteralPath $tempLink -Destination $final -Force
        Remove-Item -LiteralPath $old -Force
        Write-LogLine 'INFO' "Đã đổi $old thành $final"
        return $true
    } catch {
        Write-LogLine 'WARN' "Không đổi được biểu tượng cũ $($old): $($_.Exception.Message)"
        if (Test-Path -LiteralPath $tempLink) { Remove-Item -LiteralPath $tempLink -Force -ErrorAction SilentlyContinue }
        Write-Warn "Chưa đổi được tên biểu tượng $OldLaunchName trong $Folder (biểu tượng đó vẫn bấm được như cũ)."
        return $false
    }
}

function Update-DesktopView {
    try {
        Add-Type -Namespace LiveStream -Name Shell -MemberDefinition '[DllImport("shell32.dll")] public static extern void SHChangeNotify(int eventId, uint flags, IntPtr item1, IntPtr item2);' -ErrorAction Stop
        [LiveStream.Shell]::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)
    } catch {
        Write-LogLine 'WARN' "Không làm mới được Desktop: $($_.Exception.Message)"
    }
}

$folderLink = Join-Path $LiveRoot "$Name.lnk"

try {
    $shell = New-Object -ComObject WScript.Shell
    # Trong thư mục phần mềm: file .lnk bị gitignore nên không làm kẹt cập nhật.
    New-LiveShortcut $shell $LiveRoot | Out-Null
    Write-Ok "Đã tạo biểu tượng $Name trong thư mục $LiveRoot."
} catch {
    Stop-WithError "Không tạo được biểu tượng: $($_.Exception.Message)"
}
Remove-OurShortcuts $LiveRoot $OldNames

if (-not $Desktop) { $Desktop = Get-UserDesktop }
if (-not $DesktopChung) { $DesktopChung = [Environment]::GetFolderPath('CommonDesktopDirectory') }
$desktops = @($Desktop, $DesktopChung) | Where-Object { $_ } | Select-Object -Unique

if ($ChiThuMuc) {
    $renamed = $false
    foreach ($folder in $desktops) {
        if (Rename-OldShortcut $shell $folder) { $renamed = $true }
        $mine = Join-Path $folder "$Name.lnk"
        if (-not (Test-Path -LiteralPath $mine)) { continue }
        # Desktop chung cần quyền Admin: không ghi được thì biểu tượng cũ vẫn bấm được.
        try { if (Test-OurShortcut $mine) { New-LiveShortcut $shell $folder | Out-Null } }
        catch {
            Write-LogLine 'WARN' "Chưa làm mới được $($mine): $($_.Exception.Message)"
            Remove-Item -LiteralPath (Join-Path $folder $TempName) -Force -ErrorAction SilentlyContinue
        }
    }
    if ($renamed) {
        Update-DesktopView
        Write-Ok "Đã đổi biểu tượng $OldLaunchName trên Desktop thành $Name (logo nhà thờ)."
    }
    return
}

try {
    $desktopLink = New-LiveShortcut $shell $Desktop
} catch {
    Stop-WithError "Không tạo được biểu tượng trên Desktop: $($_.Exception.Message)"
}

# Bỏ biểu tượng cũ: mọi biểu tượng của phần mềm ở Desktop chung (bản cũ của bộ cài), tên cũ ở Desktop người dùng.
if ($DesktopChung -and $DesktopChung -ne $Desktop) { Remove-OurShortcuts $DesktopChung ($OldNames + $Name) }
Remove-OurShortcuts $Desktop $OldNames

Update-DesktopView
if (Test-Path -LiteralPath $desktopLink) {
    Write-Ok "Đã tạo biểu tượng $Name trên Desktop ($Desktop)."
} else {
    Write-Host "Không thấy biểu tượng $Name trên Desktop. Dùng biểu tượng cùng tên trong thư mục $LiveRoot." -ForegroundColor Red
    Write-LogLine 'ERROR' "Không thấy $desktopLink sau khi tạo."
}
if (-not (Test-Path -LiteralPath $folderLink)) {
    Write-Host "Không thấy biểu tượng $Name trong thư mục $LiveRoot." -ForegroundColor Red
    Write-LogLine 'ERROR' "Không thấy $folderLink sau khi tạo."
}
