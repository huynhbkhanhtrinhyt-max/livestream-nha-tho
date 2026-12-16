# Cho người kỹ thuật (không có biểu tượng Desktop). Cần quyền Admin (script tự hỏi).
#   on : Internet đi qua điện thoại 4G/5G (USB tethering hoặc wifi điểm phát sóng của điện thoại).
#        Mạng nội bộ cho TV vẫn đi dây, vì TV cùng dải IP với card dây (route on-link luôn thắng route mặc định).
#   off: trả ưu tiên mạng về tự động như cũ. Chạy "off" khi điện thoại VẪN đang cắm/kết nối.
# Dùng: powershell -ExecutionPolicy Bypass -File scripts\uu-tien-4g.ps1 on   (hoặc off)
param([string]$Mode)
. "$PSScriptRoot\lib\common.ps1"
if (@('on', 'off') -notcontains $Mode) {
    Write-Warn 'Cách dùng: uu-tien-4g.ps1 on (Internet đi qua 4G) hoặc uu-tien-4g.ps1 off (trả về như cũ).'
    Read-Host 'Bấm Enter để đóng' | Out-Null
    exit 1
}
Invoke-SelfElevate $PSCommandPath $Mode
Initialize-Log 'uu-tien-4g'
trap { Stop-WithError "Không đổi được ưu tiên mạng: $($_.Exception.Message)" }

$virtualPattern = 'vEthernet|VirtualBox|VMware|WSL|Hyper-V|Loopback|Bluetooth|TAP-|WireGuard'
$phonePattern = 'Remote NDIS|RNDIS|Apple Mobile Device|Mobile Broadband|Cellular'
$adapters = @(Get-NetAdapter | Where-Object {
        $_.Name -notmatch $virtualPattern -and $_.InterfaceDescription -notmatch $virtualPattern
    })

if ($Mode -eq 'on') {
    $up = @($adapters | Where-Object { $_.Status -eq 'Up' })
    $phone = @($up | Where-Object { $_.InterfaceDescription -match $phonePattern -or $_.PhysicalMediaType -match 'Wireless WAN' })
    $wired = @($up | Where-Object { $_.PhysicalMediaType -eq '802.3' -and $_.InterfaceDescription -notmatch $phonePattern })
    # Điện thoại phát wifi: máy chính đang cắm dây mạng nhà thờ thì card wifi đang kết nối chính là 4G.
    if ($phone.Count -eq 0 -and $wired.Count -gt 0) {
        $phone = @($up | Where-Object { $_.PhysicalMediaType -match '802\.11' })
    }
    if ($phone.Count -eq 0) {
        Stop-WithError ('Chưa thấy điện thoại 4G. Cắm cáp USB và bật "Chia sẻ Internet qua USB" (USB tethering), ' +
            'hoặc cho máy chính vào wifi điểm phát sóng của điện thoại (máy chính vẫn cắm dây mạng nhà thờ), rồi chạy lại. ' +
            'Máy chính đang dùng wifi nhà thờ thì chỉ dùng được cáp USB.')
    }
    # Mạng nội bộ nhà thờ: dây mạng, hoặc wifi chính (máy chính được dùng wifi, Daniel chốt 16/12).
    $phoneIndexes = @($phone | ForEach-Object { $_.ifIndex })
    $local = @($up | Where-Object {
            ($_.PhysicalMediaType -eq '802.3' -or $_.PhysicalMediaType -match '802\.11') -and
            $_.InterfaceDescription -notmatch $phonePattern -and $phoneIndexes -notcontains $_.ifIndex
        })
    if ($local.Count -eq 0) { Write-Warn 'Máy chính chưa nối mạng nhà thờ (dây mạng hoặc wifi chính): TV các tầng sẽ không xem được.' }
    foreach ($adapter in $phone) {
        Set-NetIPInterface -InterfaceIndex $adapter.ifIndex -InterfaceMetric 10
        Write-Ok "Internet ưu tiên đi qua: $($adapter.Name) ($($adapter.InterfaceDescription))"
    }
    foreach ($adapter in $local) {
        Set-NetIPInterface -InterfaceIndex $adapter.ifIndex -InterfaceMetric 100
        Write-Ok "Mạng nội bộ: $($adapter.Name) ($($adapter.InterfaceDescription))"
    }
} else {
    foreach ($adapter in $adapters) {
        Set-NetIPInterface -InterfaceIndex $adapter.ifIndex -AutomaticMetric Enabled -ErrorAction SilentlyContinue
    }
    Write-Ok 'Đã trả ưu tiên mạng về tự động như cũ.'
}

# Kiểm tra lại: Internet đi đường nào, và IP mạng nội bộ cho TV.
Start-Sleep -Seconds 3
Write-Step ''
Write-Step 'Đang thử Internet (ping 8.8.8.8)...'
$test = Test-NetConnection -ComputerName 8.8.8.8 -WarningAction SilentlyContinue
if ($test.PingSucceeded) {
    Write-Ok "Internet: tốt, đang đi qua $($test.InterfaceAlias)."
} else {
    Write-Warn "Internet: không ping được 8.8.8.8 (đang thử qua $($test.InterfaceAlias))."
}
$ip = Get-LanIp
if ($ip) {
    Write-Ok "IP mạng nội bộ của máy chính: $ip. Mở thử http://$ip trên 1 TV để chắc TV vẫn xem được."
} else {
    Write-Warn 'Không thấy IP mạng nội bộ: kiểm tra dây mạng của máy chính.'
}
Get-NetIPInterface -AddressFamily IPv4 | Where-Object { $_.ConnectionState -eq 'Connected' -and $_.InterfaceAlias -notmatch 'Loopback' } |
    Sort-Object InterfaceMetric | Format-Table InterfaceAlias, InterfaceMetric, AutomaticMetric -AutoSize | Out-Host
Read-Host 'Bấm Enter để đóng' | Out-Null
