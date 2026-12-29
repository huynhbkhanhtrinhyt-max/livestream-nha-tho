# Phát nhạc của tab Âm thanh khi FreeShow đang tắt (Daniel chốt 29/12). Server (services/freeshow/ownMusic.ts) bật ẩn file này, không ai bấm tay.
# Vào: mỗi dòng 1 JSON {do: play | pause | resume | stop, path}. Ra: {state: ended | failed, path} khi bài hết hoặc không mở được.
# Tắt và đổi bài thì nhạc nhỏ dần như FreeShow. Server tắt (kể cả tắt ngang) thì đường lệnh đóng lại, file này tự thoát, nhạc dừng theo.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationCore, WindowsBase
$FadeMs = 1500

$utf8 = New-Object Text.UTF8Encoding $false
$out = New-Object IO.StreamWriter ([Console]::OpenStandardOutput()), $utf8
$out.AutoFlush = $true
$in = New-Object IO.StreamReader ([Console]::OpenStandardInput()), $utf8

# Bài đang phát, và các bài đang nhỏ dần: @{ player; path; fadeFrom ($null = không) }.
$S = @{ Now = $null; Fading = @(); Command = $in.ReadLineAsync() }

function Send-State([string]$State, [string]$Path) { try { $out.WriteLine((@{ state = $State; path = $Path } | ConvertTo-Json -Compress)) } catch { [Environment]::Exit(0) } }

function Start-FadeOut {
    if (-not $S.Now) { return }
    $S.Now.fadeFrom = [DateTime]::UtcNow
    $S.Fading += $S.Now
    $S.Now = $null
}

function Start-Track([string]$Path) {
    Start-FadeOut
    $track = @{ player = New-Object Windows.Media.MediaPlayer; path = $Path; fadeFrom = $null }
    $S.Now = $track
    $track.player.add_MediaEnded({ if ($S.Now -eq $track) { Send-State 'ended' $track.path; $S.Now = $null }; $track.player.Close() }.GetNewClosure())
    $track.player.add_MediaFailed({ if ($S.Now -eq $track) { Send-State 'failed' $track.path; $S.Now = $null }; $track.player.Close() }.GetNewClosure())
    $track.player.Volume = 1
    $track.player.Open((New-Object Uri $Path))
    $track.player.Play()
}

$timer = New-Object Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromMilliseconds(40)
$timer.add_Tick({
        while ($S.Command.IsCompleted) {
            $line = $S.Command.Result
            if ($null -eq $line) { [Environment]::Exit(0) }
            try {
                $order = $line | ConvertFrom-Json
                switch ($order.do) {
                    'play' { Start-Track $order.path }
                    'pause' { if ($S.Now) { $S.Now.player.Pause() } }
                    'resume' { if ($S.Now) { $S.Now.player.Play() } }
                    'stop' { Start-FadeOut }
                }
            } catch { }
            $S.Command = $in.ReadLineAsync()
        }
        foreach ($track in @($S.Fading)) {
            $left = 1 - ([DateTime]::UtcNow - $track.fadeFrom).TotalMilliseconds / $FadeMs
            if ($left -gt 0) { $track.player.Volume = $left } else { $track.player.Close(); $S.Fading = @($S.Fading | Where-Object { $_ -ne $track }) }
        }
    })
$timer.Start()
[Windows.Threading.Dispatcher]::Run()
