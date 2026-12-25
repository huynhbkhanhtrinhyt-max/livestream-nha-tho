// Tự tìm các máy FreeShow trong mạng nội bộ (wifi lẫn dây mạng) và đọc slide đang chiếu của từng máy (qua cổng Stage 5511).
import dns from 'node:dns'
import { log } from '../../lib/log'
import { createFreeshowConnection } from './freeshowConnection'
import type { FreeshowConnection, FreeshowSocket, FreeshowStatus } from './freeshowConnection'
import { lanCandidates, scanHosts, tcpProbe } from './freeshowScanner'
import type { FreeshowLag } from './freeshowLag'
import type { FreeshowSlideInfo } from './freeshowSlide'

export type { FreeshowSocket, FreeshowStatus, FreeshowSlideInfo }

const LOCAL = '127.0.0.1'

export interface FreeshowServiceDeps {
  /** Mọi IPv4 của máy chính (wifi + dây mạng). */
  getLocalIps: () => string[]
  /** Máy hàng xóm Windows đã thấy (bảng ARP), để tìm cả máy khác dải IP. */
  getNeighbors?: () => Promise<string[]>
  /** Máy mới hoặc đổi trạng thái. */
  onHost: (host: string, name: string, status: FreeshowStatus) => void
  onSlide: (host: string, info: FreeshowSlideInfo) => void
  onFrame: (host: string, jpeg: Buffer) => void
  scanEveryMs?: number
  probe?: (ip: string) => Promise<boolean>
  createSocket?: (url: string) => FreeshowSocket
  reverseName?: (ip: string) => Promise<string | null>
}

async function defaultReverseName(ip: string): Promise<string | null> {
  try {
    const first = (await dns.promises.reverse(ip))[0]
    return first?.split('.')[0] || null
  } catch {
    return null
  }
}

const STATUS_TEXT: Record<FreeshowStatus, string> = {
  online: 'đã nối',
  offline: 'mất kết nối',
  locked: 'cần mật khẩu, bỏ qua',
}

export function createFreeshowService(deps: FreeshowServiceDeps) {
  const { getLocalIps, getNeighbors = async () => [], onHost, onSlide, onFrame, scanEveryMs = 60_000, probe, createSocket, reverseName = defaultReverseName } = deps
  const hosts = new Map<string, { name: string; conn: FreeshowConnection; frames: boolean }>()
  let timer: NodeJS.Timeout | null = null
  let running = false
  let stopped = false
  let current: Promise<number> | null = null

  async function addHost(ip: string): Promise<void> {
    const name = ip === LOCAL ? 'Máy chính' : ((await reverseName(ip)) ?? ip)
    if (stopped || hosts.has(ip)) return
    const entry = {
      name,
      frames: false,
      conn: createFreeshowConnection({
        host: ip,
        createSocket,
        onStatus: (status) => {
          log.info(`FreeShow ${name} (${ip}): ${STATUS_TEXT[status]}`)
          onHost(ip, name, status)
        },
        onSlide: (info) => onSlide(ip, info),
        onFrame: (jpeg) => onFrame(ip, jpeg),
      }),
    }
    hosts.set(ip, entry)
    log.info(`Thấy máy FreeShow mới: ${name} (${ip})`)
    onHost(ip, name, 'offline')
  }

  async function runScan(): Promise<number> {
    running = true
    try {
      // lanCandidates bỏ sẵn IP của chính máy chính: FreeShow trên máy chính chỉ hiện 1 lần (127.0.0.1).
      const found = await scanHosts(lanCandidates(getLocalIps(), await getNeighbors()), { probe })
      for (const ip of found) if (!hosts.has(ip)) await addHost(ip)
    } catch (error) {
      log.error('Quét máy FreeShow bị lỗi', error)
    } finally {
      running = false
    }
    return hosts.size
  }

  function scan(): Promise<number> {
    current ??= runScan().finally(() => {
      current = null
    })
    return current
  }

  function schedule(): void {
    if (stopped) return
    timer = setTimeout(() => {
      void scan().finally(schedule)
    }, scanEveryMs)
  }

  return {
    start(): void {
      if (timer !== null || running) return
      stopped = false
      void scan().finally(schedule)
    },
    async stop(): Promise<void> {
      stopped = true
      if (timer) clearTimeout(timer)
      timer = null
      for (const { conn } of hosts.values()) conn.close()
      hosts.clear()
    },
    scan,
    /** Kiểu "Máy này" (25/12): FreeShow vừa mở trên máy chính thì thấy ngay, không phải chờ lượt quét cả mạng. */
    async findLocal(): Promise<void> {
      if (!hosts.has(LOCAL) && (await (probe ?? tcpProbe)(LOCAL))) await addHost(LOCAL)
    },
    isScanning: (): boolean => running,
    lagOf: (host: string): FreeshowLag => hosts.get(host)?.conn.getLag() ?? null,
    setFrames(host: string, on: boolean): void {
      const entry = hosts.get(host)
      if (!entry) return
      entry.frames = on
      entry.conn.setFrames(on)
    },
  }
}

export type FreeshowService = ReturnType<typeof createFreeshowService>
