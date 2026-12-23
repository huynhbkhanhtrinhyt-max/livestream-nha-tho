# Mở cổng tường lửa Windows để TV/điện thoại trong mạng nội bộ xem được live (cần quyền Admin).
# Chạy lại không sao: rule cùng tên được xoá rồi tạo lại. -NoPause: không chờ bấm Enter (cai-dat.ps1 dùng).
param([switch]$NoPause)
. "$PSScriptRoot\lib\common.ps1"
Invoke-SelfElevate $PSCommandPath
Initialize-Log 'open-firewall'

$dotEnv = Read-DotEnv
$webPort = 80
if ($dotEnv['PORT']) { $webPort = [int]$dotEnv['PORT'] }
$cameraPort = 8443
if ($dotEnv['HTTPS_PORT']) { $cameraPort = [int]$dotEnv['HTTPS_PORT'] }

$rules = @(
    @{ Name = 'LiveStream-Web'; Protocol = 'TCP'; Port = $webPort; Label = 'link xem live + màn hình điều khiển' },
    @{ Name = 'LiveStream-HLS'; Protocol = 'TCP'; Port = 8888; Label = 'xem dự phòng (HLS)' },
    @{ Name = 'LiveStream-WebRTC'; Protocol = 'TCP'; Port = 8889; Label = 'xem nhanh (WebRTC)' },
    @{ Name = 'LiveStream-WebRTC-UDP'; Protocol = 'UDP'; Port = 8189; Label = 'hình + tiếng WebRTC' },
    @{ Name = 'LiveStream-Camera'; Protocol = 'TCP'; Port = $cameraPort; Label = 'điện thoại làm camera (https)' }
)
try {
    foreach ($rule in $rules) {
        Get-NetFirewallRule -Name $rule.Name -ErrorAction SilentlyContinue | Remove-NetFirewallRule
        New-NetFirewallRule -Name $rule.Name -DisplayName $rule.Name -Description "LiveStream: $($rule.Label)" `
            -Direction Inbound -Action Allow -Protocol $rule.Protocol -LocalPort $rule.Port -Profile Any | Out-Null
        Write-Ok "Đã mở cổng $($rule.Protocol) $($rule.Port) ($($rule.Label))"
    }
} catch {
    Stop-WithError "Không mở được tường lửa: $($_.Exception.Message)"
}

# Nếu trước đây lỡ bấm "Cancel" ở hộp hỏi tường lửa, Windows tạo rule CHẶN theo chương trình, và rule chặn thắng rule mở.
$blocked = @(Get-NetFirewallApplicationFilter -ErrorAction SilentlyContinue |
        Where-Object { $_.Program -match '\\mediamtx\.exe$|\\node\.exe$' } |
        ForEach-Object { Get-NetFirewallRule -AssociatedNetFirewallApplicationFilter $_ } |
        Where-Object { $_.Action -eq 'Block' -and $_.Direction -eq 'Inbound' -and $_.Enabled -eq 'True' })
if ($blocked.Count -gt 0) {
    Write-Warn 'Windows đang CHẶN MediaMTX hoặc Node (do trước đây bấm Cancel ở hộp hỏi tường lửa):'
    foreach ($rule in $blocked) { Write-Warn "  - $($rule.DisplayName)" }
    Write-Warn 'Mở "Windows Defender Firewall" > "Allow an app through firewall" và cho phép các chương trình trên, hoặc nhờ anh Daniel.'
}

Write-Host ''
Write-Ok 'Xong. TV và điện thoại trong mạng nội bộ đã vào được máy chính.'
if (-not $NoPause) { Read-Host 'Bấm Enter để đóng' | Out-Null }
