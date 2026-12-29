# Tắt hệ thống live: dừng server web và MediaMTX mà start-all.ps1 đã bật,
# kể cả tiến trình con (node của npm, ffmpeg do MediaMTX chạy). Chạy lại không sao.
. "$PSScriptRoot\lib\common.ps1"
Initialize-Log 'stop-all'

# Các bài PowerPoint đang mở sẵn: chờ phần đọc PowerPoint đóng xong rồi mới tắt server (doc-powerpoint.ps1). Tắt ngang thì PowerPoint kẹt lại, chạy ngầm mãi.
$readers = @(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue | Where-Object { "$($_.CommandLine)" -like '*doc-powerpoint.ps1*' })
if ($readers.Count -gt 0) {
    $leave = New-Object Threading.EventWaitHandle $false, ([Threading.EventResetMode]::ManualReset), 'Local\LiveNhaTho-RoiPowerPoint'
    [void]$leave.Set()
    Wait-Process -Id $readers.ProcessId -Timeout 5 -ErrorAction SilentlyContinue
    $leave.Dispose()
}

$targets = @(
    @{ Name = 'server'; Label = 'màn hình điều khiển'; Expected = @('cmd', 'node') },
    @{ Name = 'mediamtx'; Label = 'MediaMTX'; Expected = @('mediamtx') }
)
foreach ($target in $targets) {
    $process = Get-SavedProcess $target.Name $target.Expected
    if ($process) {
        # /T: dừng cả cây tiến trình (cmd → npm → node; mediamtx → ffmpeg).
        & taskkill.exe /PID $process.Id /T /F | Out-Null
        Write-Ok "Đã tắt $($target.Label)."
    } else {
        # Chỉ ghi nhật ký: câu này hiện ở cửa sổ chờ thì người dùng tưởng phần mềm đang dò máy của họ (Daniel 24/12).
        Write-LogLine 'INFO' "$($target.Label) không chạy sẵn."
    }
    Remove-PidFile $target.Name
}
Write-Ok 'Đã tắt hệ thống live.'
