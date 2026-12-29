// Nền máy chiếu (Daniel chốt 29/12): tắt slide thì máy chiếu hiện ảnh / video đang chọn ở thẻ Xem live, thay cho màn đen hoặc màn hình nền Windows.
// Ảnh / video do trang /nen-may-chieu vẽ (backdropFeed gửi hình cho trang), trong 1 cửa sổ Edge toàn màn hình; scripts/nen-may-chieu.ps1 (chạy ẩn,
// chỉ khi bật ở thẻ Thiết bị trình chiếu) mở và xếp cửa sổ đó. Đang chiếu slide thì nó nằm NGAY DƯỚI cửa sổ slide, nên thoát slide là thấy liền;
// không chiếu gì thì lên trên cùng. Không bao giờ đè lên màn hình chính.
import { spawn } from 'node:child_process'
import path from 'node:path'
import { z } from 'zod'
import type { LocalState } from '../../../../shared/protocol'
import { DATA_DIR, ROOT_DIR } from '../../config'
import { log } from '../../lib/log'
import type { BackdropFeed } from './backdropFeed'

const SCRIPT = path.join(ROOT_DIR, 'scripts', 'nen-may-chieu.ps1')
const EDGE_PROFILE = path.join(DATA_DIR, 'edge-may-chieu')
export const RESTART_MS = 5_000
/** Chờ cửa sổ nền lui ra sau slide rồi mới cho OBS lấy hình màn hình máy chiếu; quá chừng này thì thôi chờ. */
export const SETTLE_MS = 300

const replySchema = z.object({ n: z.number(), state: z.enum(['showing', 'behind', 'no-screen', 'off', 'opening']) })
type State = LocalState['backdrop']

export interface BackdropProcess {
  stdin: { write(data: string): unknown; end(): unknown; on(event: 'error', listener: (error: Error) => void): unknown }
  stdout: { setEncoding(encoding: 'utf8'): unknown; on(event: 'data', listener: (chunk: string) => void): unknown }
  on(event: 'exit' | 'error', listener: () => void): unknown
}

export interface ProjectorBackdropDeps {
  /** Đang chọn "Máy này" + bật "Khi tắt slide: ảnh / video". */
  enabled: () => boolean
  /** Màn hình người vận hành chọn làm máy chiếu; null = màn hình đầu tiên không phải màn hình chính. */
  screenId: () => string | null
  /** Đang có slide trên máy chiếu: mã cửa sổ slide (0 = chưa biết mã); null = không chiếu gì. */
  slideWindow: () => number | null
  feed: BackdropFeed
  /** Trang vẽ nền, mở trên chính máy này. */
  pageUrl: string
  onChange: () => void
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
  const { enabled, screenId, slideWindow, feed, pageUrl, onChange, spawnFn = spawnBackdrop, restartMs = RESTART_MS } = deps
  let proc: BackdropProcess | null = null
  let restart: NodeJS.Timeout | undefined
  let state: State = 'off'
  let sent = ''
  let n = 0
  let answered = 0
  let waiting: Array<() => void> = []

  function setState(next: State): void {
    if (next === state) return
    state = next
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
    setState(reply.data.state === 'opening' ? 'off' : reply.data.state)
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
    feed.update()
    clearTimeout(restart)
    if (!enabled()) return stop()
    if (!proc) launch()
    const slide = slideWindow()
    const place = { on: feed.hasPicture(), screen: screenId(), front: slide === null, under: slide ?? 0 }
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
    getState: (): State => (state !== 'off' && feed.failed() ? 'failed' : state),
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
