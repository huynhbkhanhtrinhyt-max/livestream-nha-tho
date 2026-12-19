// Tìm IP mạng nội bộ của máy chính để dựng "Link xem live" (dự phòng khi start-all.ps1 không đặt LAN_IP).
import type { NetworkInterfaceInfo } from 'node:os'

/** Card mạng ảo (Hyper-V, WSL, máy ảo...): TV không vào được qua các IP này. */
const VIRTUAL_ADAPTER = /vEthernet|VirtualBox|VMware|WSL|Hyper-V/i

/** Thứ tự ưu tiên dải IP: router thường dùng 192.168.x.x, rồi 10.x.x.x, rồi 172.16–31.x.x. */
function privateRank(ip: string): number | null {
  const [a, b] = ip.split('.').map(Number)
  if (a === 192 && b === 168) return 0
  if (a === 10) return 1
  if (a === 172 && b >= 16 && b <= 31) return 2
  return null
}

/** IPv4 không phải loopback, thuộc dải nội bộ, bỏ card ảo. Không tìm thấy thì trả null. */
export function pickLanIp(interfaces: NodeJS.Dict<NetworkInterfaceInfo[]>): string | null {
  const candidates: Array<{ ip: string; rank: number }> = []
  for (const [name, infos] of Object.entries(interfaces)) {
    if (!infos || VIRTUAL_ADAPTER.test(name)) continue
    for (const info of infos) {
      if (info.family !== 'IPv4' || info.internal) continue
      const rank = privateRank(info.address)
      if (rank !== null) candidates.push({ ip: info.address, rank })
    }
  }
  candidates.sort((x, y) => x.rank - y.rank)
  return candidates[0]?.ip ?? null
}

/** Mọi IPv4 của máy (wifi, dây mạng, cả 169.254.x.x khi cắm dây thẳng 2 máy), bỏ loopback và card ảo. */
export function localIpv4s(interfaces: NodeJS.Dict<NetworkInterfaceInfo[]>): string[] {
  const list: string[] = []
  for (const [name, infos] of Object.entries(interfaces)) {
    if (!infos || VIRTUAL_ADAPTER.test(name)) continue
    for (const info of infos) if (info.family === 'IPv4' && !info.internal) list.push(info.address)
  }
  return list
}

/** "http://192.168.1.10" (cổng 80) hoặc "http://192.168.1.10:3000". Không có IP thì dùng localhost. */
export function buildLanUrl(ip: string | null, port: number): string {
  const host = ip ?? 'localhost'
  return port === 80 ? `http://${host}` : `http://${host}:${port}`
}
