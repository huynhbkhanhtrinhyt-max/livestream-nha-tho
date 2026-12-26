# Giữ thư mục logs\ không quá nặng (Daniel chốt 26/12): các file .log cộng lại quá 20 MB thì xoá phần cũ, còn khoảng 10 MB mới nhất.
# start-all.ps1 gọi mỗi lần bật hệ thống. Chỉ đụng file .log ngay trong thư mục được đưa vào. File đang có chương trình ghi
# (server, MediaMTX đang chạy) bị Windows khoá nên bỏ qua: 2 file đó tự ghi mới lại mỗi lần bật.

# Giữ lại phần cuối của 1 file, cắt đúng đầu dòng để không vỡ chữ tiếng Việt. Trả $false khi file đang bị khoá.
function Limit-LogFile([string]$Path, [long]$KeepBytes) {
    $stream = $null
    try {
        $stream = [IO.File]::Open($Path, [IO.FileMode]::Open, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
        if ($stream.Length -le $KeepBytes) { return $true }
        $head = New-Object byte[] 3
        $stream.Read($head, 0, 3) | Out-Null
        $hasBom = $head[0] -eq 0xEF -and $head[1] -eq 0xBB -and $head[2] -eq 0xBF

        $tail = New-Object byte[] $KeepBytes
        $stream.Seek(-$KeepBytes, [IO.SeekOrigin]::End) | Out-Null
        $read = 0
        while ($read -lt $KeepBytes) {
            $count = $stream.Read($tail, $read, $KeepBytes - $read)
            if ($count -le 0) { break }
            $read += $count
        }
        # Không thấy dấu xuống dòng nào (1 dòng quá dài) thì start = 0: giữ nguyên phần cuối.
        $start = [Array]::IndexOf($tail, [byte]10, 0, $read) + 1

        $stream.Seek(0, [IO.SeekOrigin]::Begin) | Out-Null
        if ($hasBom) { $stream.Write($head, 0, 3) }
        $stream.Write($tail, $start, $read - $start)
        $stream.SetLength($stream.Position)
        return $true
    } catch {
        return $false
    } finally {
        if ($stream) { $stream.Dispose() }
    }
}

# Lỗi gì cũng chỉ bỏ qua: dọn nhật ký không được làm hỏng việc bật hệ thống live.
function Limit-LogFolder([string]$Folder, [long]$MaxBytes = 20MB, [long]$KeepBytes = 10MB) {
    try {
        $files = @(Get-ChildItem -LiteralPath $Folder -Filter '*.log' -File | Sort-Object Length)
        $total = [long]($files | Measure-Object Length -Sum).Sum
        if ($total -le $MaxBytes) { return }
        # Chia đều phần được giữ, file nhỏ trước: file nhỏ còn nguyên, phần dư nhường cho file to.
        $left = $KeepBytes
        for ($i = 0; $i -lt $files.Count; $i++) {
            $share = [long][Math]::Floor($left / ($files.Count - $i))
            $keep = [Math]::Min([long]$files[$i].Length, $share)
            if ($files[$i].Length -gt $keep) { Limit-LogFile $files[$i].FullName $keep | Out-Null }
            $left -= $keep
        }
        $now = [long](Get-ChildItem -LiteralPath $Folder -Filter '*.log' -File | Measure-Object Length -Sum).Sum
        Write-LogLine 'INFO' ('Nhật ký quá {0:N0} MB: đã xoá phần cũ, từ {1:N1} MB còn {2:N1} MB.' -f ($MaxBytes / 1MB), ($total / 1MB), ($now / 1MB))
    } catch {
        Write-LogLine 'WARN' "Chưa dọn được nhật ký cũ: $($_.Exception.Message)"
    }
}
