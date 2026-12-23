# Script đang làm việc (mở / cập nhật / cài đặt) nói chuyện với cửa sổ chờ man-hinh-cho.ps1 (Daniel chốt 23/12, thay cửa sổ cmd).
# Cửa sổ chờ chạy script này ẨN, đặt biến LIVE_GIAO_DIEN = file tiến trình. Script ghi mỗi dòng 1 tin: LOẠI<tab>phần 1<tab>phần 2…
#   BUOC mã bước · NOI câu đang làm · CANH cảnh báo · DONG mức, dòng log · LOI câu lỗi · BAO tiêu đề, nội dung · XONG
# Xuống dòng trong 1 phần được thay bằng ký tự U+2028 (không dùng "\n": đường dẫn Windows có sẵn chuỗi đó, vd \node_modules).
#   HOI số, tiêu đề, nội dung, nút (mã=chữ;…), danh sách (co:tên;thieu:tên;…) → cửa sổ trả lời bằng file "<file>.tra-loi": số<tab>mã
# Không có biến đó (chạy tay trong cửa sổ PowerShell) thì mọi thứ như cũ: in ra màn hình, hỏi bằng Read-Host.
# common.ps1 tự nạp file này. Loại tin lạ thì cửa sổ bỏ qua, nên bản cửa sổ cũ vẫn chạy được với script mới (lúc đang cập nhật).
if ($env:LIVE_GIAO_DIEN) {
    $global:LiveUiFile = $env:LIVE_GIAO_DIEN
    $global:LiveUiOwner = [int]$env:LIVE_GIAO_DIEN_PID
    $global:LiveUiQuestion = 0
    # Bỏ biến ngay: server, OBS, Edge bật từ đây không được mang theo (lần cập nhật sau sẽ tưởng cửa sổ cũ còn mở).
    Remove-Item Env:LIVE_GIAO_DIEN, Env:LIVE_GIAO_DIEN_PID -ErrorAction SilentlyContinue
}

function Test-LiveUi { return [bool]$global:LiveUiFile }

function Send-LiveUi([string]$Kind, [string[]]$Fields = @()) {
    if (-not (Test-LiveUi)) { return }
    $clean = @($Kind) + @($Fields | ForEach-Object { ("$_" -replace "`r", '' -replace "`t", ' ') -replace "`n", [string][char]0x2028 })
    $line = ($clean -join "`t") + "`n"
    # Cửa sổ có thể đang đọc file đúng lúc này: thử lại vài lần, không được thì thôi (không làm hỏng việc chính).
    for ($try = 0; $try -lt 5; $try++) {
        try { [IO.File]::AppendAllText($global:LiveUiFile, $line, (New-Object Text.UTF8Encoding $false)); return }
        catch { Start-Sleep -Milliseconds 40 }
    }
}

function Set-LiveStep([string]$Id) { Send-LiveUi 'BUOC' @($Id) }

# Hỏi bằng nút trong cửa sổ chờ, trả mã nút đã bấm. Cửa sổ bị tắt giữa chừng thì trả $Default (nên là "không làm gì").
# $Choices: @('ma=Chữ trên nút', ...), nút đầu là nút chính. Chỉ gọi khi Test-LiveUi.
function Read-LiveChoice([string]$Title, [string]$Text, [string[]]$Choices, [string]$Default, [string[]]$Items = @()) {
    $global:LiveUiQuestion++
    $id = "$($global:LiveUiQuestion)"
    $reply = "$($global:LiveUiFile).tra-loi"
    Remove-Item -Path $reply -ErrorAction SilentlyContinue
    Send-LiveUi 'HOI' @($id, $Title, $Text, ($Choices -join ';'), ($Items -join ';'))
    while (Get-Process -Id $global:LiveUiOwner -ErrorAction SilentlyContinue) {
        if (Test-Path $reply) {
            $parts = @()
            try { $parts = [IO.File]::ReadAllText($reply).Trim() -split "`t" } catch { $parts = @() }
            if ($parts.Count -eq 2 -and $parts[0] -eq $id) {
                Remove-Item -Path $reply -ErrorAction SilentlyContinue
                return $parts[1]
            }
        }
        Start-Sleep -Milliseconds 150
    }
    return $Default
}

# "Bấm Enter để đóng" ở cửa sổ đen; có cửa sổ chờ thì cửa sổ đó tự giữ lại, không cần chờ.
function Wait-LiveEnter([string]$Prompt = 'Bấm Enter để đóng') {
    if (-not (Test-LiveUi)) { Read-Host $Prompt | Out-Null }
}
