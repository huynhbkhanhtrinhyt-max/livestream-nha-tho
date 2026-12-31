// Cửa sổ máy chiếu của phần mềm (Daniel chốt 29/12): ảnh / video đang chọn, lời, slide FreeShow tự chiếu. Hiện gì, nằm trên hay dưới slide là do localPicture.ts
// (planStage); trang /nen-may-chieu vẽ (backdropFeed gửi hình cho trang) trong 1 cửa sổ Edge toàn màn hình; scripts/nen-may-chieu.ps1 (chạy ẩn) mở và xếp cửa
// sổ đó. Không bao giờ đè lên màn hình chính.
import { spawn } from 'node:child_process'
import path from 'node:path'
import { z } from 'zod'
import { DATA_DIR, ROOT_DIR } from '../../config'
import { log } from '../../lib/log'
import type { BackdropFeed } from './backdropFeed'
import type { StagePlan } from './localPicture'
import { createMirrorAsk, type MirrorAsk } from './obsMirror'

const SCRIPT = path.join(ROOT_DIR, 'scripts', 'nen-may-chieu.ps1')
const EDGE_PROFILE = path.join(DATA_DIR, 'edge-may-chieu')
export const RESTART_MS = 5_000
/** Chờ cửa sổ nền lui ra sau slide rồi mới cho OBS lấy hình màn hình máy chiếu; quá chừng này thì thôi chờ. */
export const SETTLE_MS = 300

const stateSchema = z.enum(['showing', 'behind', 'no-screen', 'off', 'opening', 'mirror', 'need-obs', 'no-mirror'])
const replySchema = z.object({ n: z.number(), state: stateSchema })
type State = z.infer<typeof stateSchema>

export interface BackdropProcess {
  stdin: { write(data: string): unknown; end(): unknown; on(event: 'error', listener: (error: Error) => void): unknown }
  stdout: { setEncoding(encoding: 'utf8'): unknown; on(event: 'data', listener: (chunk: string) => void): unknown }
  on(event: 'exit' | 'error', listener: () => void): unknown
}

export interface ProjectorBackdropDeps {
  /** Đang chọn "Máy này" và có thể phải dùng tới: mở sẵn cửa sổ, tới lúc cần là hiện ngay. */
  enabled: () => boolean
  /** Có thể phải vẽ gì đó lên máy chiếu: mở cửa sổ Edge. Chỉ cần gương thì không (mặc định: có). */
  needsPage?: () => boolean
  plan: () => StagePlan
  /** Trang đang vẽ dở bài hát vừa bấm chiếu: gửi hình cho trang, còn cửa sổ thì để yên chỗ cũ (ownCover.ts). */
  drawing?: () => boolean
  /** Màn hình người vận hành chọn làm máy chiếu; null = màn hình đầu tiên không phải màn hình chính. */
  screenId: () => string | null
  /** Đang có slide trên máy chiếu: mã cửa sổ slide (0 = chưa biết mã); null = không chiếu gì. */
  slideWindow: () => number | null
  feed: BackdropFeed
  /** Trang vẽ nền, mở trên chính máy này. */
  pageUrl: string
  onChange: () => void
  /** Bảo OBS mở cửa sổ chiếu hình đang phát (obsMirror.ts). */
  openMirror: () => Promise<void>
  spawnFn?: (pageUrl: string) => BackdropProcess
  restartMs?: number
}

/**
 * Chạy qua `cmd` ẩn: Node trên Windows giết ngay tiến trình con khi nó thoát (kể cả thoát đột ngột), script không kịp đóng cửa sổ Edge, nền kẹt lại trên
 * máy chiếu (gặp 29/12). Có `cmd` ở giữa thì chỉ `cmd` bị giết, script thấy đường lệnh đóng rồi tự dọn. `detached` không dùng được: PowerShell cần
 * cửa sổ lệnh, không có là thoát ngay.
 */
export function backdropCommand(pageUrl: string): string {
  const quoted = (text: string) => `"${text}"`
  const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', quoted(SCRIPT), '-Url', quoted(pageUrl), '-EdgeProfile', quoted(EDGE_PROFILE)]
  return `/d /s /c "powershell.exe ${args.join(' ')}"`
}
const spawnBackdrop = (pageUrl: string): BackdropProcess =>
  spawn('cmd.exe', [backdropCommand(pageUrl)], { windowsHide: true, windowsVerbatimArguments: true, stdio: ['pipe', 'pipe', 'ignore'] })

export function createProjectorBackdrop(deps: ProjectorBackdropDeps) {
  const { enabled, needsPage = () => true, plan, drawing = () => false, screenId, slideWindow, feed, pageUrl, onChange, openMirror, spawnFn = spawnBackdrop, restartMs = RESTART_MS } = deps
  let proc: BackdropProcess | null = null
  let restart: NodeJS.Timeout | undefined
  let state: State = 'off'
  let sent = ''
  let n = 0
  let answered = 0
  let waiting: Array<() => void> = []
  const mirror: MirrorAsk = createMirrorAsk({ open: openMirror, onFailed: onChange })

  function setState(next: State): void {
    if (next === state) return
    state = next
    mirror.follow(next)
    onChange()
  }
  function release(): void {
    waiting.forEach((done) => done())
    waiting = []
  }

  function handleLine(line: string): void {
    let raw: unknown
    try {
      raw = JSON.parse(line)
    } catch {
      return
    }
    const reply = replySchema.safeParse(raw)
    if (!reply.success) return
    answered = Math.max(answered, reply.data.n)
    if (answered >= n) release()
    setState(reply.data.state)
  }

  function launch(): void {
    const mine = spawnFn(pageUrl)
    proc = mine
    sent = ''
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
      release()
      setState('off')
      if (!enabled()) return
      log.warn('Phần nền máy chiếu tự thoát, bật lại')
      restart = setTimeout(update, restartMs)
    }
    mine.on('exit', gone)
    mine.on('error', gone)
  }

  /** Gọi mỗi khi slide, ảnh / video hoặc cài đặt đổi; không có gì mới thì không gửi. */
  function update(): void {
    const { on, front, picture, display, mirror: mirrored } = plan()
    feed.update({ pictureOn: on && picture, display: on ? display : null })
    clearTimeout(restart)
    if (!enabled()) return stop()
    if (!proc) launch()
    const song = on && display?.kind === 'show'
    if (song && drawing()) return
    const place = { on, screen: screenId(), front, under: front ? 0 : (slideWindow() ?? 0), mirror: mirrored, page: needsPage(), rise: song }
    const text = JSON.stringify(place)
    if (text === sent) return
    sent = text
    proc?.stdin.write(`${JSON.stringify({ n: ++n, ...place })}\n`)
  }

  /** Đóng đường lệnh: script tự đóng cửa sổ nền rồi thoát. */
  function stop(): void {
    clearTimeout(restart)
    const old = proc
    proc = null
    old?.stdin.end()
    release()
    setState('off')
  }

  return {
    update,
    stop,
    getState: (): State => state,
    /** Đang nằm trên cùng ở máy chiếu, che mọi cửa sổ khác. */
    covers: (): boolean => state === 'showing' || state === 'mirror',
    mirror,
    /** Đang có slide: chờ cửa sổ nền lui ra sau slide. Không bật, hoặc vừa tắt slide thì trả về ngay. */
    async settled(): Promise<void> {
      if (!proc || answered >= n || slideWindow() === null) return
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, SETTLE_MS)
        waiting.push(() => {
          clearTimeout(timer)
          resolve()
        })
      })
    },
  }
}

export type ProjectorBackdrop = ReturnType<typeof createProjectorBackdrop>
