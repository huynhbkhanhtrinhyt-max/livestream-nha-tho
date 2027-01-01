# Đo phần mềm nào đang dùng nhiều máy + card màn hình (bảng "Sức máy chính", 1/1/2027). Server (services/powerDetail.ts) bật ẩn khi bảng đang mở, không ai bấm tay.
# Ra: mỗi 2 giây 1 dòng JSON {gpu, apps: [{name, cpu, ram}]}; `cpu`: phần trăm trên cả máy, `ram`: MB, `gpu`: phần trăm, null = không đo được. Server tắt thì tự thoát.
param([int]$ServerId = 0)
$ErrorActionPreference = 'Stop'
$EveryMs = 2000
$utf8 = New-Object Text.UTF8Encoding $false
$out = New-Object IO.StreamWriter ([Console]::OpenStandardOutput()), $utf8
$out.AutoFlush = $true
$cores = [Environment]::ProcessorCount

# Giống Task Manager: cộng mọi chương trình trên từng bộ phận của card (vẽ 3D, giải mã, nén video…), lấy bộ phận bận nhất. Đọc thẳng bộ đếm của Windows (~50 ms);
# hỏi qua WMI mất tới 7 giây.
$gpuCounter = $null
try { $gpuCounter = New-Object Diagnostics.PerformanceCounterCategory 'GPU Engine'; [void]$gpuCounter.ReadCategory() } catch { $gpuCounter = $null }
function Read-Gpu {
    $engines = @{}
    if (-not $gpuCounter) { return $engines }
    try {
        $all = $gpuCounter.ReadCategory()['Utilization Percentage']
        foreach ($name in $all.Keys) { $item = $all[$name]; $engines[$name] = @($item.Sample.RawValue, $item.Sample.TimeStamp100nSec) }
    } catch { }
    return $engines
}
function Get-GpuLoad($Before, $After) {
    if (-not $gpuCounter -or $After.Count -eq 0) { return $null }
    $sums = @{}
    foreach ($name in $After.Keys) {
        $old = $Before[$name]
        if (-not $old) { continue }
        $time = $After[$name][1] - $old[1]
        if ($time -le 0) { continue }
        $engine = $name -replace '^pid_\d+_', ''
        $sums[$engine] = [double]$sums[$engine] + 100 * ($After[$name][0] - $old[0]) / $time
    }
    $max = ($sums.Values | Measure-Object -Maximum).Maximum
    return [Math]::Round([Math]::Max([double]0, [double]$max), 1)
}
function Read-Apps {
    $found = @{}
    foreach ($p in [Diagnostics.Process]::GetProcesses()) {
        try { $found[$p.Id] = @($p.ProcessName, $p.TotalProcessorTime.TotalMilliseconds, $p.WorkingSet64) } catch { }
        $p.Dispose()
    }
    return $found
}

$apps = Read-Apps; $gpu = Read-Gpu
$clock = [Diagnostics.Stopwatch]::StartNew()
while ($true) {
    Start-Sleep -Milliseconds $EveryMs
    if ($ServerId -gt 0 -and -not (Get-Process -Id $ServerId -ErrorAction SilentlyContinue)) { exit 0 }
    $nowApps = Read-Apps; $nowGpu = Read-Gpu
    $spent = $clock.Elapsed.TotalMilliseconds * $cores
    $clock.Restart()
    $list = foreach ($id in $nowApps.Keys) {
        $new = $nowApps[$id]; $old = $apps[$id]
        $cpu = $(if ($old -and $old[0] -eq $new[0]) { 100 * ($new[1] - $old[1]) / $spent } else { 0 })
        if ($cpu -ge 0.1 -or $new[2] -gt 100MB) { @{ name = $new[0]; cpu = [Math]::Round([Math]::Max([double]0, [double]$cpu), 2); ram = [Math]::Round($new[2] / 1MB) } }
    }
    try { $out.WriteLine((@{ gpu = (Get-GpuLoad $gpu $nowGpu); apps = @($list) } | ConvertTo-Json -Compress -Depth 4)) } catch { exit 0 }
    $apps = $nowApps; $gpu = $nowGpu
}
