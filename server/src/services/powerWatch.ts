// Sức máy chính lúc này (Daniel yêu cầu 1/1/2027): CPU + RAM đo nhẹ bằng chính Node mỗi 5 giây, luôn chạy. Từng phần mềm và card màn hình thì nặng hơn nên chỉ đo khi
// bảng đang mở (powerDetail.ts). Nặng liên tục mới báo, giật lên một lúc (mở phần mềm) thì thôi.
import os from 'node:os'
import { POWER_UNKNOWN, type Power, type PowerLevel } from '../../../shared/protocol'

export const SAMPLE_MS = 5_000
/** Tính trung bình chừng này lần đo (15 giây). */
const KEEP = 3
const GB = 1024 ** 3

/** Hàm thuần: `cpu` trung bình 15 giây, `freeGb` RAM còn trống. */
export function ratePower(cpu: number, freeGb: number): PowerLevel {
  if (cpu >= 90 || freeGb < 0.7) return 'heavy'
  return cpu >= 75 || freeGb < 1.2 ? 'busy' : 'ok'
}

export interface PowerWatchDeps {
  cpus?: () => Array<{ times: Record<string, number> }>
  free?: () => number
  total?: () => number
}

export function createPowerWatch({ cpus = os.cpus, free = os.freemem, total = os.totalmem }: PowerWatchDeps = {}) {
  let timer: NodeJS.Timeout | null = null
  let previous: { idle: number; all: number } | null = null
  let recent: number[] = []
  let power: Power = POWER_UNKNOWN

  function read(): { idle: number; all: number } {
    const times = cpus().map((cpu) => cpu.times)
    return { idle: times.reduce((sum, t) => sum + t.idle, 0), all: times.reduce((sum, t) => sum + Object.values(t).reduce((a, b) => a + b, 0), 0) }
  }

  function sample(): void {
    const now = read()
    const spent = previous ? now.all - previous.all : 0
    if (previous && spent > 0) recent = [...recent, 100 * (1 - (now.idle - previous.idle) / spent)].slice(-KEEP)
    previous = now
    const cpu = recent.reduce((sum, value) => sum + value, 0) / Math.max(1, recent.length)
    const round = (bytes: number) => Math.round((bytes / GB) * 10) / 10
    power = {
      // Chưa đủ 15 giây thì chưa kết luận: lúc vừa bật máy nào cũng nặng.
      level: recent.length < KEEP ? 'ok' : ratePower(cpu, free() / GB),
      cpu: Math.min(100, Math.max(0, Math.round(cpu))),
      ramUsedGb: round(total() - free()),
      ramGb: Math.round(total() / GB),
    }
  }

  return {
    get: (): Power => power,
    /** Cho test: đo 1 lần ngay. */
    sample,
    start(): void {
      if (timer) return
      sample()
      timer = setInterval(sample, SAMPLE_MS)
    },
    stop(): void {
      if (timer) clearInterval(timer)
      timer = null
    },
  }
}

export type PowerWatch = ReturnType<typeof createPowerWatch>
