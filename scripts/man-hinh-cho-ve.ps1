# Phần vẽ của cửa sổ chờ (man-hinh-cho.ps1 nạp file này): đọc tin của script đang chạy ẩn rồi đổi chữ, bước, nút.
# Dùng chung biến của man-hinh-cho.ps1: $window, $ui, $state, $job, $pipe, $mutex, $showEvent.
$Ink = '#18181B'; $Green = '#15803D'; $Red = '#C62828'; $Faint = '#A1A1AA'
$stepIds = @($job.Steps | ForEach-Object { $_.Split('=')[0] })
$stepNames = @($job.Steps | ForEach-Object { $_.Split('=')[1] })

function New-Line([string]$Text, [string]$Color, [bool]$Bold = $false) {
    $line = New-Object Windows.Controls.TextBlock
    $line.Text = $Text; $line.FontSize = 16; $line.Margin = '0,4'; $line.TextWrapping = 'Wrap'; $line.Foreground = $Color
    if ($Bold) { $line.FontWeight = 'SemiBold' }
    return $line
}

function Set-Buttons($Choices, [scriptblock]$OnClick) {
    $ui.CacNut.Children.Clear()
    $first = $true
    foreach ($choice in $Choices) {
        $key, $label = $choice -split '=', 2
        $button = New-Object Windows.Controls.Button
        $button.Content = $label; $button.Tag = $key
        if ($first) { $button.Background = $Ink; $button.Foreground = 'White' }
        $button.Add_Click($OnClick)
        [void]$ui.CacNut.Children.Add($button)
        if ($first) { [void]$button.Focus() }
        $first = $false
    }
    $ui.CacNut.Visibility = 'Visible'
}

function Show-Steps {
    $ui.CacBuoc.Children.Clear()
    for ($i = 0; $i -lt $stepNames.Count; $i++) {
        if ($i -lt $state.Step -or $state.Phase -eq 'xong') { $line = New-Line "✓  $($stepNames[$i])" $Green }
        elseif ($i -eq $state.Step) { $line = New-Line "●  $($stepNames[$i])…" $Ink $true }
        else { $line = New-Line "○  $($stepNames[$i])" $Faint }
        [void]$ui.CacBuoc.Children.Add($line)
    }
    $done = if ($state.Phase -eq 'xong') { $stepNames.Count } else { [Math]::Max($state.Step, 0) + 0.5 }
    $ui.Thanh.Value = 100 * $done / $stepNames.Count
}

function Show-Warnings {
    $ui.CanhBao.Text = ($state.Warnings -join "`n")
    $ui.KhungCanhBao.Visibility = if ($state.Warnings.Count -gt 0) { 'Visible' } else { 'Collapsed' }
}

function Set-Heading([string]$Title, [string]$Text, [string]$Color = $Ink) {
    $ui.TieuDe.Text = $Title; $ui.TieuDe.Foreground = $Color; $ui.MoTa.Text = $Text
}

function Show-Running {
    $state.Phase = 'chay'
    Set-Heading $job.Title $job.Text
    $ui.TienDo.Visibility = 'Visible'; $ui.DanhSach.Visibility = 'Collapsed'; $ui.CacNut.Visibility = 'Collapsed'
    Show-Steps
    Show-Warnings
}

# Hỏi người dùng (đang phát sóng, thiếu phần mềm, phần mềm khác giữ cổng…): bấm nút thì ghi câu trả lời cho script.
function Show-Question([string]$Id, [string]$Title, [string]$Text, [string]$Choices, [string]$Items) {
    $state.Phase = 'hoi'; $state.Question = $Id
    Set-Heading $Title $Text
    $ui.TienDo.Visibility = 'Collapsed'
    $ui.DanhSach.Children.Clear()
    foreach ($item in @($Items -split ';' | Where-Object { $_ })) {
        $kind, $name = $item -split ':', 2
        $line = if ($kind -eq 'co') { New-Line "✓  $name" $Green } else { New-Line "✕  $name" $Red $true }
        [void]$ui.DanhSach.Children.Add($line)
    }
    $ui.DanhSach.Visibility = if ($ui.DanhSach.Children.Count -gt 0) { 'Visible' } else { 'Collapsed' }
    Set-Buttons ($Choices -split ';') {
        param($clicked)
        $temp = "$pipe.tam"
        [IO.File]::WriteAllText($temp, "$($state.Question)`t$($clicked.Tag)")
        Move-Item -Path $temp -Destination "$pipe.tra-loi" -Force
        $state.Warnings = @()
        Show-Running
    }
    $window.WindowState = 'Normal'; [void]$window.Activate()
}

# Kết thúc (xong có lưu ý, báo tin, lỗi): cho phép đóng, cho phép bấm biểu tượng mở lại.
function Show-Final([string]$Phase, [string]$Title, [string]$Text, [string]$Color) {
    $state.Phase = $Phase
    if ($mutex) { try { $mutex.ReleaseMutex(); $mutex.Dispose() } catch { $state.Log.Add('Đã nhả khoá cửa sổ.') } }
    Set-Heading $Title $Text $Color
    $ui.DanhSach.Visibility = 'Collapsed'
    $choices = if ($Phase -eq 'loi') { @('dong=Đóng', 'chitiet=Xem chi tiết') } else { @('dong=Đóng') }
    Set-Buttons $choices {
        param($clicked)
        if ($clicked.Tag -eq 'dong') { $window.Close(); return }
        $ui.ChiTiet.Text = ($state.Log -join "`n")
        $ui.ChiTiet.Visibility = if ($ui.ChiTiet.Visibility -eq 'Visible') { 'Collapsed' } else { 'Visible' }
        $ui.ChiTiet.ScrollToEnd()
    }
    $window.WindowState = 'Normal'; [void]$window.Activate()
}

# Lâu không có tin gì (tải về đứng giữa chừng, lệnh bị treo): cho người dùng dừng để mở lại, khỏi phải khởi động lại máy.
function Show-Slow {
    $state.Slow = $true
    $state.Warnings = @('Lâu hơn bình thường. Mạng chậm thì chờ thêm; chờ mãi không xong thì bấm Dừng rồi mở lại.')
    Show-Warnings
    Set-Buttons @('cho=Chờ tiếp', 'dung=Dừng') {
        param($clicked)
        if ($clicked.Tag -eq 'dung') { & taskkill.exe /PID $state.Worker.Id /T /F | Out-Null } else { Clear-Slow }
    }
}

function Clear-Slow {
    $state.Slow = $false; $state.LastNews = Get-Date
    $state.Warnings = @(); Show-Warnings
    $ui.CacNut.Visibility = 'Collapsed'
}

function Receive-Line([string]$Raw) {
    $parts = @($Raw -split "`t" | ForEach-Object { $_ -replace [string][char]0x2028, "`n" })
    switch ($parts[0]) {
        'BUOC' { $index = [array]::IndexOf($stepIds, $parts[1]); if ($index -ge 0) { $state.Step = $index; $ui.DangLam.Text = ''; Show-Steps } }
        'NOI' { $ui.DangLam.Text = $parts[1] }
        'CANH' { $state.Warnings = @($state.Warnings + $parts[1] | Select-Object -Unique -Last 5); Show-Warnings }
        'DONG' { $state.Log.Add("[$($parts[1])] $($parts[2])"); if ($state.Log.Count -gt 400) { $state.Log.RemoveAt(0) } }
        'HOI' { Show-Question $parts[1] $parts[2] $parts[3] $parts[4] $parts[5] }
        'LOI' { if ($state.Slow) { Clear-Slow }; $ui.TienDo.Visibility = 'Collapsed'; Show-Final 'loi' $job.Fail $parts[1] $Red }
        'BAO' { $ui.TienDo.Visibility = 'Collapsed'; Show-Final 'bao' $parts[1] $parts[2] $Ink }
        'XONG' {
            $state.Phase = 'xong'; $ui.DangLam.Text = ''
            Show-Steps
            if ($state.Warnings.Count -gt 0) { Show-Final 'xong' 'Xong, nhưng có điều cần lưu ý' '' $Ink }
            else { $state.CloseAt = (Get-Date).AddSeconds(1.5); $ui.MoTa.Text = 'Xong.' }
        }
    }
}

function Read-NewLines {
    $stream = New-Object IO.FileStream $pipe, 'Open', 'Read', 'ReadWrite'
    try {
        if ($stream.Length -le $state.Offset) { return @() }
        [void]$stream.Seek($state.Offset, 'Begin')
        $buffer = New-Object byte[] ($stream.Length - $state.Offset)
        $count = $stream.Read($buffer, 0, $buffer.Length)
    } finally { $stream.Dispose() }
    # Chỉ lấy tới dấu xuống dòng cuối: dòng đang ghi dở để lần sau.
    $end = [array]::LastIndexOf($buffer, [byte]10, $count - 1)
    if ($end -lt 0) { return @() }
    $state.Offset += $end + 1
    return @([Text.Encoding]::UTF8.GetString($buffer, 0, $end) -split "`n")
}

# Chạy mỗi 150 ms.
function Update-Window {
    if ($showEvent -and $showEvent.WaitOne(0)) { $window.WindowState = 'Normal'; [void]$window.Activate() }
    if ($state.CloseAt) { if ((Get-Date) -gt $state.CloseAt) { $window.Close() }; return }
    if ($state.Phase -ne 'chay' -and $state.Phase -ne 'hoi') { return }
    $exited = $state.Worker.HasExited
    foreach ($line in (Read-NewLines)) {
        if (-not $line) { continue }
        if ($state.Slow) { Clear-Slow }
        $state.LastNews = Get-Date
        Receive-Line $line
    }
    if ($state.Phase -eq 'chay' -and -not $state.CloseAt -and -not $state.Slow -and ((Get-Date) - $state.LastNews).TotalMinutes -gt $job.SlowMinutes) { Show-Slow }
    # Script tắt mà không kịp báo gì (bị tắt ngang, lỗi cú pháp…): không để cửa sổ quay mãi.
    if ($exited -and -not $state.CloseAt -and ($state.Phase -eq 'chay' -or $state.Phase -eq 'hoi')) {
        Receive-Line "LOI`tPhần mềm dừng giữa chừng (mã $($state.Worker.ExitCode)).$([char]0x2028)Mở lại thử. Vẫn vậy thì chụp màn hình này gửi anh Daniel."
    }
}
