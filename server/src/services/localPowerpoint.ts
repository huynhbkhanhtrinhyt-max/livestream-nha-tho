// Đọc PowerPoint đang chiếu trên chính máy chính (kiểu "Máy này", Daniel chốt 25/12): chạy ẩn scripts/doc-powerpoint.ps1, nhận mỗi
// dòng 1 JSON (slide PowerPoint + cửa sổ trình chiếu nào nằm trên cùng), gửi lệnh chuyển slide. Chỉ chạy khi đang chọn "Máy này". Tự thoát ngoài ý muốn thì bật lại sau vài giây.
import { spawn } from 'node:child_process'
import path from 'node:path'
import { z } from 'zod'
import { lyricsSlideBodySchema, projectorAppSchema, type LyricsSlide, type SlideStep } from '../../../shared/protocol'
import { ROOT_DIR } from '../config'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'

/** Cửa sổ trình chiếu nằm trên cùng ở 1 màn hình; `screen` cùng mã với OBS (monitor_id). */
const topSchema = z.object({ app: projectorAppSchema, screen: z.string() })
export type ProjectorTop = z.infer<typeof topSchema>
const lineSchema = lyricsSlideBodySchema.extend({ open: z.boolean(), failed: z.boolean(), tops: z.array(topSchema).nullish() })
const SCRIPT = path.join(ROOT_DIR, 'scripts', 'doc-powerpoint.ps1')
export const RESTART_MS = 5_000

export interface ReaderProcess {
  stdin: { write(data: string): unknown; end(): unknown; on(event: 'error', listener: (error: Error) => void): unknown }
  stdout: { setEncoding(encoding: 'utf8'): unknown; on(event: 'data', listener: (chunk: string) => void): unknown }
  on(event: 'exit' | 'error', listener: () => void): unknown
}

const spawnReader = (): ReaderProcess =>
  spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT], {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore'],
  })

export interface LocalPowerpointDeps {
  /** PowerPoint đang mở: slide đang chiếu (index null = chưa bấm F5), gửi lại mỗi 5 giây. */
  onSlide: (slide: LyricsSlide) => void
  /** Chưa mở PowerPoint, vừa đóng, hoặc thôi đọc. */
  onClosed: () => void
  /** Cửa sổ trình chiếu trên cùng ở từng màn hình, gọi trước onSlide / onClosed; null = không hỏi được Windows. */
  onTops?: (tops: ProjectorTop[] | null) => void
  spawnFn?: () => ReaderProcess
  restartMs?: number
}

export function createLocalPowerpoint({ onSlide, onClosed, onTops = () => {}, spawnFn = spawnReader, restartMs = RESTART_MS }: LocalPowerpointDeps) {
  let wanted = false
  let proc: ReaderProcess | null = null
  let restart: NodeJS.Timeout | undefined

  function handleLine(line: string): void {
    let raw: unknown
    try {
      raw = JSON.parse(line)
    } catch {
      return
    }
    const parsed = lineSchema.safeParse(raw)
    if (!parsed.success) return
    const { open, failed, tops, ...slide } = parsed.data
    onTops(tops ?? null)
    if (failed) log.warn('PowerPoint không nhận lệnh chuyển slide')
    if (open) onSlide(slide)
    else onClosed()
  }

  function launch(): void {
    const mine = spawnFn()
    proc = mine
    let rest = ''
    mine.stdin.on('error', () => {})
    mine.stdout.setEncoding('utf8')
    mine.stdout.on('data', (chunk) => {
      if (proc !== mine) return
      const lines = (rest + chunk).split(/\r?\n/)
      rest = lines.pop() ?? ''
      for (const line of lines) handleLine(line)
    })
    const gone = () => {
      if (proc !== mine) return
      proc = null
      onTops(null)
      onClosed()
      if (!wanted) return
      log.warn('Phần đọc PowerPoint trên máy này tự thoát, bật lại')
      restart = setTimeout(launch, restartMs)
    }
    mine.on('exit', gone)
    mine.on('error', gone)
  }

  return {
    start(): void {
      if (wanted) return
      wanted = true
      launch()
    },
    /** Đóng đường lệnh: script tự thoát. */
    stop(): void {
      if (!wanted) return
      wanted = false
      clearTimeout(restart)
      const old = proc
      proc = null
      old?.stdin.end()
      onTops(null)
      onClosed()
    },
    step(step: SlideStep): void {
      if (!proc) throw new ServiceError('not-ready', 'Chưa đọc được PowerPoint trên máy này. Chờ vài giây rồi bấm lại.')
      proc.stdin.write(`${step}\n`)
    },
  }
}

export type LocalPowerpoint = ReturnType<typeof createLocalPowerpoint>
