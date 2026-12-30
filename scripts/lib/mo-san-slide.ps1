# Mở sẵn các bài PowerPoint ở phía sau (tách khỏi chieu-slide.ps1 30/12). doc-powerpoint.ps1 nạp sau chieu-slide.ps1, cùng luồng nói chuyện với PowerPoint.

# Mở sẵn 1 bài lúc chưa chiếu gì: mở cửa sổ chiếu rồi ẩn ngay. Cửa sổ đó hiện ra ~0,1 giây nên phải che máy chiếu lại, trừ khi cửa sổ của phần mềm đang nằm trên
# cùng ($Covered). Máy 1 màn hình thì thôi (nó che kín màn hình điều khiển); bài có nhạc / video cũng thôi (nó kêu).
# Đang chiếu 1 bài khác (30/12, server chỉ gọi khi slide đã đứng yên): luôn che bằng chính hình đang có, vì OBS vẫn quay được phía dưới gương; mở xong thì cho bài đang chiếu
# chạy tiếp. Bài đang chiếu có video thì chưa làm (video khựng). Trả $false = chưa làm, lần sau thử lại.
function Open-Ready([string]$Path, [string]$Stamp, [bool]$Covered) {
    $now = Get-MyShow
    if ($now -and $now.media) { return $false }
    $deck = Open-Deck $Path $Stamp
    if ($deck.win -or $deck.media -or $deck.total -eq 0 -or [LiveProjector]::Screens() -lt 2) { return $true }
    $top = [LiveProjector]::TopPowerPoint()
    if ($top -ne 0) { $Covered = $false }
    $sheet = -not $Covered -and $CoverReady -and [LiveCover]::ShowProjector()
    if (-not $Covered -and -not $sheet) { return $true }
    $turn = if ($sheet) { [LiveCover]::Turn } else { 0 }
    [LiveProjector]::Keep = $top
    [LiveProjector]::Preparing = $true
    try {
        Open-Show $deck 1
        # Hiệu ứng của slide 1 chạy lại từ đầu lúc chiếu thật (Enter-Slide), giờ cho đứng yên kẻo tốn máy. Ẩn trước: hỏi PowerPoint có khi phải chờ.
        [LiveProjector]::Hide($deck.handle)
        try { (Get-View $deck).State = 2 } catch { }
        if ($now) { try { (Get-View $now).State = 1 } catch { } }
    } finally {
        Invoke-Later
        [LiveProjector]::Preparing = $false
        if ($sheet -and [LiveCover]::Turn -eq $turn) { [LiveCover]::Fade(0) }
    }
    return $true
}
