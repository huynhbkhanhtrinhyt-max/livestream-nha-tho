// Đẩy luồng "live-aac" lên Facebook / YouTube bằng ffmpeg (-c copy, không mã hoá lại).
// Rớt ngoài ý muốn thì tự chạy lại sau 3 giây. Stream key luôn được che trước khi log hay đưa lên UI.
import { spawn } from 'node:child_process'
import { EventEmitter } from 'node:events'
import type { RestreamStatus, RestreamTarget } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { maskStreamKeys } from './streamKey'

export interface ChildLike {
  stdin: { write(data: string): unknown; on(event: 'error', listener: (error: Error) => void): unknown } | null
  stderr: { on(event: 'data', listener: (chunk: Buffer | string) => void): unknown } | null
  on(event: 'exit', listener: (code: number | null) => void): unknown
  on(event: 'error', listener: (error: Error) => void): unknown
  kill(): unknown
}

export type SpawnFn = (command: string, args: string[]) => ChildLike

const spawnFfmpeg: SpawnFn = (command, args) => spawn(command, args, { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] })

export const TARGET_NAME: Record<RestreamTarget, string> = { facebook: 'Facebook', youtube: 'YouTube' }
const TARGETS: RestreamTarget[] = ['facebook', 'youtube']

export interface RestreamServiceOptions {
  /** URL đầy đủ (có stream key) đang cài: hỏi mỗi lần bấm phát nên đổi key trên web là dùng ngay. */
  getUrl: (target: RestreamTarget) => string | undefined
  source: string
  isAacReady: () => boolean
  spawnFn?: SpawnFn
  now?: () => number
  runningAfterMs?: number
  retryMs?: number
  stopTimeoutMs?: number
}

interface Runtime {
  desired: boolean
  proc: ChildLike | null
  status: Omit<RestreamStatus, 'configured'>
  tail: string[]
  /** URL lúc bật ffmpeg: đổi key trên web giữa chừng thì log của tiến trình cũ vẫn được che đúng key cũ. */
  url?: string
  aliveTimer?: NodeJS.Timeout
  retryTimer?: NodeJS.Timeout
}

export function createRestreamService(options: RestreamServiceOptions) {
  const { getUrl, source, isAacReady, spawnFn = spawnFfmpeg, now = Date.now } = options
  const { runningAfterMs = 5000, retryMs = 3000, stopTimeoutMs = 3000 } = options
  const events = new EventEmitter<{ change: [] }>()
  const runtime = {} as Record<RestreamTarget, Runtime>
  const mask = (text: string) =>
    maskStreamKeys(text, TARGETS.flatMap((t) => [getUrl(t), runtime[t].url]).filter((u): u is string => Boolean(u)))
  for (const target of TARGETS) {
    runtime[target] = { desired: false, proc: null, status: { state: 'stopped', since: null, lastError: null }, tail: [] }
  }

  const status = (target: RestreamTarget): RestreamStatus => ({ configured: Boolean(getUrl(target)), ...runtime[target].status })

  function update(target: RestreamTarget, patch: Partial<Runtime['status']>): void {
    runtime[target].status = { ...runtime[target].status, ...patch }
    events.emit('change')
  }

  function launch(target: RestreamTarget): void {
    const r = runtime[target]
    r.url = getUrl(target) ?? ''
    const args = ['-hide_banner', '-loglevel', 'warning', '-rtsp_transport', 'tcp', '-i', source, '-c', 'copy', '-f', 'flv', r.url]
    const proc = spawnFn('ffmpeg', args)
    r.proc = proc
    r.tail = []
    // ffmpeg vừa thoát mà ta ghi "q" thì stdin báo EPIPE: không có ai nghe sự kiện 'error' này là sập cả server.
    proc.stdin?.on('error', (error) => log.warn(`Không gửi được lệnh dừng cho ffmpeg ${TARGET_NAME[target]} (đã thoát): ${error.message}`))
    proc.stderr?.on('data', (chunk) => {
      const lines = String(chunk).split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
      r.tail = [...r.tail, ...lines].slice(-5)
    })
    r.aliveTimer = setTimeout(() => {
      if (r.proc !== proc) return
      update(target, { state: 'running', since: now(), lastError: null })
      log.info(`Đang phát lên ${TARGET_NAME[target]}`)
    }, runningAfterMs)
    proc.on('error', (error) => {
      if (r.proc !== proc) return
      clearTimeout(r.aliveTimer)
      r.proc = null
      r.desired = false
      log.error(`Không chạy được ffmpeg cho ${TARGET_NAME[target]}`, error)
      update(target, { state: 'error', since: null, lastError: 'Máy chưa cài ffmpeg. Nhờ anh Daniel cài lại phần mềm.' })
    })
    proc.on('exit', (code) => {
      if (r.proc !== proc) return
      clearTimeout(r.aliveTimer)
      r.proc = null
      if (!r.desired) return update(target, { state: 'stopped', since: null, lastError: null })
      // Dòng cuối của ffmpeg thường nói rõ nhất (vd "Server returned 404" = chưa có hình); log giữ cả 5 dòng.
      const reason = mask(r.tail.at(-1) ?? '') || `ffmpeg dừng (mã ${code ?? '?'})`
      log.warn(`${TARGET_NAME[target]} bị ngắt, thử lại sau ${retryMs / 1000} giây: ${mask(r.tail.join(' | ')) || reason}`)
      update(target, { state: 'retrying', since: null, lastError: reason })
      r.retryTimer = setTimeout(() => {
        if (r.desired && !r.proc) launch(target)
      }, retryMs)
    })
  }

  async function stop(target: RestreamTarget): Promise<RestreamStatus> {
    const r = runtime[target]
    r.desired = false
    clearTimeout(r.retryTimer)
    const proc = r.proc
    if (!proc) {
      update(target, { state: 'stopped', since: null, lastError: null })
      return status(target)
    }
    const exited = new Promise<void>((resolve) => proc.on('exit', () => resolve()))
    try {
      proc.stdin?.write('q')
    } catch {
      // stdin đã đóng: kill bên dưới lo
    }
    const killTimer = setTimeout(() => proc.kill(), stopTimeoutMs)
    await exited
    clearTimeout(killTimer)
    log.info(`Đã dừng phát lên ${TARGET_NAME[target]}`)
    return status(target)
  }

  return {
    status,
    getAll: () => ({ facebook: status('facebook'), youtube: status('youtube') }),

    start(target: RestreamTarget): RestreamStatus {
      if (!getUrl(target)) throw new ServiceError('bad-request', 'Chưa có stream key. Bấm "Dán stream key" để thêm.')
      if (runtime[target].desired) return status(target)
      if (!isAacReady()) {
        throw new ServiceError('conflict', 'Chưa có hình để gửi lên. Bấm BẮT ĐẦU PHÁT, đợi có hình rồi thử lại.')
      }
      runtime[target].desired = true
      update(target, { state: 'starting', since: null, lastError: null })
      launch(target)
      return status(target)
    },

    stop,
    async stopAll(): Promise<void> {
      await Promise.all(TARGETS.map((target) => stop(target)))
    },
    onChange(listener: () => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },
  }
}

export type RestreamService = ReturnType<typeof createRestreamService>
