// Theo dõi từ xa CHỈ cho buổi lễ 24–25/12/2026 (Daniel chốt 24/12: cập nhật xong là tự gửi nhật ký về máy của Daniel). Nhật ký được mã hoá (lib/logBox.ts) trước khi gửi qua ntfy.sh. Tự ngừng khi hết ngày 25/12; sau lễ xoá file này,
// services/monitor/, lib/logBox.ts, onLogLine trong lib/log.ts và 4 dòng trong liveServer.ts.
import os from 'node:os'
import path from 'node:path'
import type { AudioLevel, Dashboard } from '../../shared/protocol'
import { log, onLogLine } from './lib/log'
import { createHealthWatch, describeHealth } from './services/monitor/healthWatch'
import type { HealthInput } from './services/monitor/healthRules'
import { createLogSender } from './services/monitor/logSender'
import { createObsLogTail } from './services/monitor/obsLogTail'

export const MONITOR_UNTIL = Date.parse('2026-12-26T00:00:00+07:00')
const CHANNEL = 'https://ntfy.sh/live-nha-tho-0efe242bcbc728a904'
const PUBLIC_KEY = 'MCowBQYDK2VuAyEAqPVytg0ojkPJwojYXO909mWH34fVg77HxUWyME2Zxwg='
const TICK_MS = 5_000
const SUMMARY_EVERY_TICKS = 12
const LAST_SEND_MS = 2_500
/** Dòng đầu tiên khi bấm Tắt hệ thống live (systemService): server thoát ngay sau đó nên gửi nốt liền. */
const SHUTTING_DOWN = 'Đang tắt hệ thống live'

export interface LiveMonitorDeps {
  buildDashboard: () => Dashboard
  levels: () => AudioLevel[]
  now?: () => number
  fetchFn?: typeof fetch
}

const clock = (at: number) => new Date(at).toLocaleTimeString('vi-VN', { hour12: false })

/** Phần trăm CPU giữa 2 lần gọi. */
function createCpuMeter() {
  let last = { idle: 0, total: 0 }
  return (): number | null => {
    const next = { idle: 0, total: 0 }
    for (const { times } of os.cpus()) {
      next.idle += times.idle
      next.total += times.user + times.nice + times.sys + times.irq + times.idle
    }
    const total = next.total - last.total
    const busy = last.total > 0 && total > 0 ? Math.round(100 * (1 - (next.idle - last.idle) / total)) : null
    last = next
    return busy
  }
}

export function createLiveMonitor({ buildDashboard, levels, now = Date.now, fetchFn }: LiveMonitorDeps) {
  const sender = createLogSender({ url: CHANNEL, publicKey: PUBLIC_KEY, machine: os.hostname(), fetchFn, now })
  const watch = createHealthWatch()
  const obsLog = createObsLogTail(path.join(process.env.APPDATA ?? '', 'obs-studio', 'logs'), now)
  const cpu = createCpuMeter()
  let timer: NodeJS.Timeout | null = null
  let stopListening = () => {}
  let ticks = 0

  async function tick(): Promise<void> {
    for (const line of await obsLog.read()) sender.add(`[${clock(now())}] OBS: ${line}`)
    const input: HealthInput = {
      dashboard: buildDashboard(),
      levels: levels(),
      load: { cpu: cpu(), freeMemMb: Math.round(os.freemem() / 1_048_576) },
      cameraErrors: obsLog.cameraErrorsPerMinute(),
    }
    for (const { text, urgent } of watch.check(input, now())) sender.add(`[${clock(now())}] ${text}`, urgent)
    if (ticks++ % SUMMARY_EVERY_TICKS === 0) sender.add(`[${clock(now())}] ${describeHealth(input)}`)
    await sender.tick()
  }

  /** Theo dõi hỏng thì thôi, không được ảnh hưởng buổi live. */
  async function loop(): Promise<void> {
    if (now() >= MONITOR_UNTIL) return void stop()
    try {
      await tick()
    } catch (error) {
      sender.add(`[${clock(now())}] Theo dõi bị lỗi: ${error instanceof Error ? error.message : String(error)}`)
    }
    if (timer) timer = setTimeout(() => void loop(), TICK_MS)
  }

  async function stop(): Promise<void> {
    if (!timer) return
    clearTimeout(timer)
    timer = null
    stopListening()
    sender.add(`[${clock(now())}] TẮT SERVER`)
    await Promise.race([sender.flush(), new Promise((resolve) => setTimeout(resolve, LAST_SEND_MS))])
  }

  return {
    start(): void {
      if (timer || now() >= MONITOR_UNTIL) return
      stopListening = onLogLine((line) => {
        const last = line.includes(SHUTTING_DOWN)
        sender.add(line, last)
        if (last) void sender.flush()
      })
      log.info('Theo dõi buổi lễ: tự gửi nhật ký đã mã hoá về máy anh Daniel, tới hết ngày 25/12')
      sender.add(`[${clock(now())}] BẬT SERVER`, true)
      timer = setTimeout(() => void loop(), TICK_MS)
    },
    stop,
  }
}
