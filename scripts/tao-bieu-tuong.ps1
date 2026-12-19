# Tạo (hoặc tạo lại) 2 biểu tượng trên Desktop: BẬT HỆ THỐNG LIVE và CẬP NHẬT PHẦN MỀM.
# Thêm 1 biểu tượng BẬT HỆ THỐNG LIVE ngay trong thư mục phần mềm (C:\LiveStream), phòng khi lỡ xoá trên Desktop.
# Chạy lại không sao: biểu tượng cùng tên được ghi đè. cai-dat.ps1 và cap-nhat.ps1 gọi script này.
# Biểu tượng hình lấy từ Windows (số âm = mã tài nguyên, giữ nguyên giữa các bản Windows).
# WScript.Shell lưu theo bảng mã cũ (ANSI): tên file có dấu thì không lưu được, chú thích có dấu thì mất dấu.
# Vì vậy lưu tên tạm không dấu rồi đổi tên, và không đặt chú thích (Description).
# Bộ cài (quyền Admin) truyền Desktop chung (Public) để mọi tài khoản đều thấy, kể cả khi hộp UAC nhập tài khoản
# Admin khác. Chạy không có -Desktop (vd từ cap-nhat): Desktop của người đang dùng, bỏ qua biểu tượng đã có ở Desktop chung.
param([string]$Desktop = [Environment]::GetFolderPath('Desktop'))
$commonDesktop = [Environment]::GetFolderPath('CommonDesktopDirectory')
. "$PSScriptRoot\lib\common.ps1"
Initialize-Log 'tao-bieu-tuong'

$shortcuts = @(
    @{ Name = 'BẬT HỆ THỐNG LIVE'; Target = 'Bat-he-thong-live.cmd'; Icon = 'imageres.dll,-189' },
    @{ Name = 'CẬP NHẬT PHẦN MỀM'; Target = 'Cap-nhat.cmd'; Icon = 'shell32.dll,-16739' }
)

function New-LiveShortcut($Shell, $Item, [string]$TempLink, [string]$Folder) {
    $link = $Shell.CreateShortcut($TempLink)
    $link.TargetPath = Join-Path $PSScriptRoot $Item.Target
    $link.WorkingDirectory = $LiveRoot
    $link.IconLocation = Join-Path $env:SystemRoot "System32\$($Item.Icon)"
    $link.Save()
    Move-Item -LiteralPath $TempLink -Destination (Join-Path $Folder "$($Item.Name).lnk") -Force
}

try {
    $shell = New-Object -ComObject WScript.Shell
    $tempLink = Join-Path $Desktop 'livestream-bieu-tuong-tam.lnk'
    foreach ($item in $shortcuts) {
        if ($item.Target -eq 'Bat-he-thong-live.cmd') {
            # Trong thư mục phần mềm: luôn tạo lại (file .lnk bị gitignore nên không làm kẹt cập nhật).
            New-LiveShortcut $shell $item (Join-Path $LiveRoot 'livestream-bieu-tuong-tam.lnk') $LiveRoot
            Write-Ok "Đã tạo biểu tượng $($item.Name) trong thư mục $LiveRoot."
        }
        if ($Desktop -ne $commonDesktop -and (Test-Path -LiteralPath (Join-Path $commonDesktop "$($item.Name).lnk"))) {
            Write-Ok "Biểu tượng $($item.Name) đã có trên Desktop chung: giữ nguyên."
            continue
        }
        New-LiveShortcut $shell $item $tempLink $Desktop
        Write-Ok "Đã tạo biểu tượng $($item.Name) trên Desktop."
    }
} catch {
    Stop-WithError "Không tạo được biểu tượng trên Desktop: $($_.Exception.Message)"
}
