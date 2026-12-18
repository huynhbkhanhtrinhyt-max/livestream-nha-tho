// Tìm máy FreeShow trong mạng: thử mở TCP tới cổng Stage 5511 của từng IP cùng dải /24.
import net from 'node:net'
import { STAGE_PORT } from './freeshowConnection'

const PROBE_TIMEOUT_MS = 400

/** 127.0.0.1 cộng x.y.z.1..254 cùng dải với lanIp (bỏ chính lanIp). */
export function lanCandidates(lanIp: string | null): string[] {
  const list = ['127.0.0.1']
  const m = lanIp?.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/)
  if (!lanIp || !m) return list
  for (let i = 1; i <= 254; i++) {
    const ip = `${m[1]}.${m[2]}.${m[3]}.${i}`
    if (ip !== lanIp) list.push(ip)
  }
  return list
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
