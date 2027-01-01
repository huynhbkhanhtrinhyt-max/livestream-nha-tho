// Bảng "Sức máy chính" đang mở: phần mềm nào đang dùng nhiều máy, card màn hình bao nhiêu phần trăm. Chạy ẩn scripts/do-suc-may.ps1 (mỗi 2 giây 1 dòng JSON); không ai
// hỏi nữa thì tự tắt, không tốn máy lúc đang live.
import { spawn } from 'node:child_process'
import path from 'node:path'
import { z } from 'zod'
import type { PowerDetail } from '../../../shared/protocol'
import { ROOT_DIR } from '../config'
import { ServiceError } from '../lib/serviceError'

const SCRIPT = path.join(ROOT_DIR, 'scripts', 'do-suc-may.ps1')
/** Không ai hỏi quá chừng này thì thôi đo. */
export const IDLE_MS = 12_000
const FIRST_MS = 12_000
const TOP = 4

const lineSchema = z.object({ gpu: z.number().nullable(), apps: z.array(z.object({ name: z.string(), cpu: z.number(), ram: z.number() })) })
export type PowerLine = z.infer<typeof lineSchema>

/** Tên dễ hiểu; nhiều chương trình của cùng 1 phần mềm thì gộp. */
const NAMES: Record<string, string> = {
  obs64: 'OBS',
  powerpnt: 'PowerPoint',
  freeshow: 'FreeShow',
  node: 'Live Nhà Thờ',
  mediamtx: 'Live Nhà Thờ',
  ffmpeg: 'Live Nhà Thờ',
  powershell: 'Live Nhà Thờ',
  cloudflared: 'Live Nhà Thờ',
  msedge: 'Microsoft Edge',
  chrome: 'Chrome',
  msmpeng: 'Diệt virus của Windows',
  tiworker: 'Cập nhật Windows',
}
const WINDOWS = new Set(['system', 'dwm', 'explorer', 'svchost', 'csrss', 'searchindexer', 'audiodg', 'registry', 'memcompression', 'memory compression', 'wmiprvse', 'services', 'lsass'])

/** Gộp theo phần mềm, lấy 4 cái nặng nhất. Hàm thuần. */
export function summarize({ gpu, apps }: PowerLine): PowerDetail {
  const groups = new Map<string, { cpu: number; ramMb: number }>()
  for (const { name, cpu, ram } of apps) {
    const key = name.toLowerCase()
    const label = NAMES[key] ?? (WINDOWS.has(key) ? 'Windows' : name)
    const old = groups.get(label) ?? { cpu: 0, ramMb: 0 }
    groups.set(label, { cpu: old.cpu + cpu, ramMb: old.ramMb + ram })
  }
  const list = [...groups].map(([name, { cpu, ramMb }]) => ({ name, cpu: Math.round(cpu * 10) / 10, ramMb: Math.round(ramMb) }))
  return { gpu: gpu === null ? null : Math.min(100, Math.max(0, Math.round(gpu))), apps: list.sort((a, b) => b.cpu - a.cpu || b.ramMb - a.ramMb).slice(0, TOP) }
}

export interface MeterProcess {
  stdout: { setEncoding(encoding: 'utf8'): unknown; on(event: 'data', listener: (chunk: string) => void): unknown }
  on(event: 'exit' | 'error', listener: () => void): unknown
  kill(): unknown
}
const spawnMeter = (): MeterProcess =>
  spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, '-ServerId', String(process.pid)], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })

export function createPowerDetail(spawnFn: () => MeterProcess = spawnMeter) {
  let meter: MeterProcess | null = null
  let latest: PowerDetail | null = null
  let idle: NodeJS.Timeout | undefined
  let waiting: Array<(detail: PowerDetail | null) => void> = []

  function tell(detail: PowerDetail | null): void {
    latest = detail
    const list = waiting
    waiting = []
    for (const done of list) done(detail)
  }
  function stop(): void {
    clearTimeout(idle)
    const old = meter
    meter = null
    old?.kill()
    tell(null)
  }
  function start(): void {
    const mine = spawnFn()
    meter = mine
    let rest = ''
    mine.stdout.setEncoding('utf8')
    mine.stdout.on('data', (chunk) => {
      if (meter !== mine) return
      const lines = (rest + chunk).split(/\r?\n/)
      rest = lines.pop() ?? ''
      for (const line of lines) {
        try {
          tell(summarize(lineSchema.parse(JSON.parse(line))))
        } catch {
          // dòng lạ: bỏ qua, chờ lần đo sau
        }
      }
    })
    const gone = () => meter === mine && stop()
    mine.on('exit', gone)
    mine.on('error', gone)
  }
  process.once('exit', stop)

  return {
    /** GET /api/power */
    async get(): Promise<PowerDetail> {
      if (!meter) start()
      clearTimeout(idle)
      idle = setTimeout(stop, IDLE_MS)
      if (latest) return latest
      let timer: NodeJS.Timeout | undefined
      const detail = await new Promise<PowerDetail | null>((resolve) => {
        waiting.push(resolve)
        timer = setTimeout(() => resolve(null), FIRST_MS)
      })
      clearTimeout(timer)
      if (!detail) throw new ServiceError('not-ready', 'Chưa đo được sức máy. Đóng bảng này rồi mở lại.')
      return detail
    },
    stop,
  }
}

export type PowerDetailService = ReturnType<typeof createPowerDetail>
