// Tìm máy FreeShow trong mạng: thử mở TCP tới cổng Stage 5511 của từng IP cùng dải /24 với MỌI card mạng của máy chính
// (wifi + dây mạng có thể khác dải), cộng các máy Windows đã thấy trong bảng ARP (vd cắm dây thẳng 2 máy: 169.254.x.x).
import { execFile } from 'node:child_process'
import net from 'node:net'
import { STAGE_PORT } from './freeshowConnection'

const PROBE_TIMEOUT_MS = 400
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/

/**
 * 127.0.0.1, rồi x.y.z.1..254 của từng IP máy chính (dải 169.254.x.x quá rộng nên chỉ lấy từ bảng ARP),
 * rồi các máy hàng xóm. Bỏ trùng và bỏ IP của chính máy chính.
 */
export function lanCandidates(localIps: string[], neighbors: string[] = []): string[] {
  const own = new Set(localIps)
  const list = new Set(['127.0.0.1'])
  const add = (ip: string) => {
    if (!own.has(ip)) list.add(ip)
  }
  for (const local of localIps) {
    const m = local.match(IPV4)
    if (!m || local.startsWith('169.254.')) continue
    for (let i = 1; i <= 254; i++) add(`${m[1]}.${m[2]}.${m[3]}.${i}`)
  }
  for (const ip of neighbors) add(ip)
  return [...list]
}

/** IP trong kết quả `arp -a` (Windows): bỏ địa chỉ quảng bá/multicast. Chữ "dynamic" đổi theo ngôn ngữ nên chỉ dựa vào MAC. */
export function parseArpTable(output: string): string[] {
  const ips: string[] = []
  for (const line of output.split(/\r?\n/)) {
    const m = line.trim().match(/^(\d{1,3}(?:\.\d{1,3}){3})\s+([0-9a-f]{2}(?:-[0-9a-f]{2}){5})\b/i)
    if (!m?.[1] || !m[2]) continue
    const [ip, mac] = [m[1], m[2].toLowerCase()]
    const first = Number(ip.split('.')[0])
    if (mac === 'ff-ff-ff-ff-ff-ff' || mac.startsWith('01-00-5e') || ip.endsWith('.255') || first >= 224) continue
    ips.push(ip)
  }
  return ips
}

/** Các máy mà Windows đã thấy trong mạng (mọi card). Lỗi hoặc không phải Windows thì trả rỗng. */
export function arpNeighbors(): Promise<string[]> {
  if (process.platform !== 'win32') return Promise.resolve([])
  return new Promise((resolve) => {
    execFile('arp', ['-a'], { timeout: 3000, windowsHide: true }, (error, stdout) => {
      resolve(error ? [] : parseArpTable(stdout))
    })
  })
}

export function tcpProbe(ip: string, port = STAGE_PORT, timeoutMs = PROBE_TIMEOUT_MS): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: ip, port })
    const done = (ok: boolean): void => {
      socket.destroy()
      resolve(ok)
    }
    socket.setTimeout(timeoutMs)
    socket.once('connect', () => done(true))
    socket.once('timeout', () => done(false))
    socket.once('error', () => done(false))
  })
}

export interface ScanOptions {
  probe?: (ip: string) => Promise<boolean>
  concurrency?: number
}

/** Trả danh sách IP mở cổng, giữ thứ tự đầu vào. */
export async function scanHosts(ips: string[], { probe = tcpProbe, concurrency = 64 }: ScanOptions = {}): Promise<string[]> {
  const found = new Set<string>()
  let next = 0
  async function worker(): Promise<void> {
    while (next < ips.length) {
      const ip = ips[next++]
      if (ip === undefined) return
      try {
        if (await probe(ip)) found.add(ip)
      } catch {
        // IP này không thử được thì coi như không có máy
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, ips.length) }, worker))
  return ips.filter((ip) => found.has(ip))
}
