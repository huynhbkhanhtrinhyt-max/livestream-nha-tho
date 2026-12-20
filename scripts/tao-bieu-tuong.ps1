# Tạo (hoặc tạo lại) biểu tượng BẬT HỆ THỐNG LIVE ở 2 nơi: Desktop của người đang dùng máy và thư mục phần mềm
# (C:\LiveStream, phòng khi lỡ xoá trên Desktop). Cập nhật phần mềm nằm trong trang điều khiển (menu > Cài đặt),
# nên không còn biểu tượng CẬP NHẬT PHẦN MỀM trên Desktop (dự phòng: C:\LiveStream\scripts\Cap-nhat.cmd).
# Chạy lại không sao: biểu tượng cùng tên được ghi đè. cai-dat.ps1 và cap-nhat.ps1 gọi script này.
# Desktop: lấy của người đang đăng nhập (chủ explorer.exe), không lấy của tài khoản Admin mà hộp UAC chạy bộ cài.
# Bản cũ ghi vào Desktop chung (Public) nhưng có máy không hiện (Daniel gặp 19/12), nên giờ ghi thẳng Desktop người dùng
# rồi xoá biểu tượng cũ do bộ cài tạo ở Desktop chung (chỉ file trỏ vào thư mục phần mềm, Daniel duyệt 19/12).
# WScript.Shell lưu theo bảng mã cũ (ANSI): tên file có dấu thì không lưu được, nên lưu tên tạm không dấu rồi đổi tên,
# và không đặt chú thích (Description). Biểu tượng hình lấy từ Windows (số âm = mã tài nguyên).
# -ChiThuMuc: chỉ làm mới biểu tượng trong thư mục phần mềm, không đụng Desktop. cap-nhat.ps1 dùng cách này để cập nhật
# không sinh thêm biểu tượng trên Desktop (Daniel yêu cầu 20/12). Chỉ bộ cài (cai-dat.ps1) mới tạo biểu tượng trên Desktop.
param([string]$Desktop = '', [switch]$ChiThuMuc)
. "$PSScriptRoot\lib\common.ps1"
Initialize-Log 'tao-bieu-tuong'

$Name = 'BẬT HỆ THỐNG LIVE'
$OldNames = @('BẬT HỆ THỐNG LIVE', 'CẬP NHẬT PHẦN MỀM')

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

function New-LiveShortcut($Shell, [string]$Folder) {
    $tempLink = Join-Path $Folder 'livestream-bieu-tuong-tam.lnk'
    $link = $Shell.CreateShortcut($tempLink)
    $link.TargetPath = Join-Path $PSScriptRoot 'Bat-he-thong-live.cmd'
    $link.WorkingDirectory = $LiveRoot
    $link.IconLocation = Join-Path $env:SystemRoot 'System32\imageres.dll,-189'
    $link.Save()
    $final = Join-Path $Folder "$Name.lnk"
    Move-Item -LiteralPath $tempLink -Destination $final -Force
    return $final
}

# Biểu tượng do bộ cài tạo: file .lnk có đường dẫn tới thư mục scripts của phần mềm (đọc thẳng byte, vì WScript.Shell
# không mở được file .lnk tên có dấu).
function Test-OurShortcut([string]$Path) {
    $bytes = [IO.File]::ReadAllBytes($Path)
    $text = [Text.Encoding]::Unicode.GetString($bytes) + [Text.Encoding]::Default.GetString($bytes)
    return $text.IndexOf("$LiveRoot\scripts\", [StringComparison]::OrdinalIgnoreCase) -ge 0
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
if ($ChiThuMuc) { return }

if (-not $Desktop) { $Desktop = Get-UserDesktop }
$commonDesktop = [Environment]::GetFolderPath('CommonDesktopDirectory')
try {
    $desktopLink = New-LiveShortcut $shell $Desktop
} catch {
    Stop-WithError "Không tạo được biểu tượng trên Desktop: $($_.Exception.Message)"
}

# Bỏ biểu tượng cũ: ở Desktop chung (bản cũ của bộ cài), và CẬP NHẬT PHẦN MỀM ở Desktop người dùng.
foreach ($folder in @($commonDesktop, $Desktop)) {
    foreach ($oldName in $OldNames) {
        $old = Join-Path $folder "$oldName.lnk"
        if ($old -eq $desktopLink -or -not (Test-Path -LiteralPath $old)) { continue }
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
