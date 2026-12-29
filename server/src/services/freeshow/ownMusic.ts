// Tự phát nhạc trong thư mục của FreeShow khi FreeShow đang tắt (Daniel chốt 29/12): scripts/phat-nhac.ps1 chạy ẩn, phát bằng bộ phát nhạc của Windows. Chỉ bật
// lúc bấm bài đầu tiên. Vào: mỗi dòng 1 JSON {do, path}. Ra: mỗi dòng {state, path}. Đóng đường lệnh (server tắt, kể cả tắt ngang) là nó tự thoát.
import { spawn } from 'node:child_process'
import path from 'node:path'
import { z } from 'zod'
import { ROOT_DIR } from '../../config'
import { log } from '../../lib/log'
import type { ReaderProcess } from '../localPowerpoint'

const SCRIPT = path.join(ROOT_DIR, 'scripts', 'phat-nhac.ps1')
const lineSchema = z.object({ state: z.enum(['ended', 'failed']), path: z.string() })

const spawnMusic = (): ReaderProcess =>
  spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })

export function createOwnMusic({ spawnFn = spawnMusic }: { spawnFn?: () => ReaderProcess } = {}) {
  let proc: ReaderProcess | null = null
  let now: { path: string; paused: boolean } | null = null

  function launch(): ReaderProcess {
    const mine = spawnFn()
    let rest = ''
    mine.stdin.on('error', () => {})
    mine.stdout.setEncoding('utf8')
    mine.stdout.on('data', (chunk) => {
      const lines = (rest + chunk).split(/\r?\n/)
      rest = lines.pop() ?? ''
      for (const line of lines) {
        const said = lineSchema.safeParse(parse(line)).data
        if (said?.state === 'failed') log.warn(`Không phát được "${path.basename(said.path)}"`)
        if (said && now?.path === said.path) now = null
      }
    })
    const gone = () => {
      if (proc !== mine) return
      proc = null
      now = null
    }
    mine.on('exit', gone)
    mine.on('error', gone)
    return mine
  }
  const send = (order: { do: 'play' | 'pause' | 'resume' | 'stop'; path?: string }) => void (proc ??= launch()).stdin.write(`${JSON.stringify(order)}\n`)

  return {
    playing: () => now,
    play(file: string): void {
      now = { path: file, paused: false }
      send({ do: 'play', path: file })
    },
    pause(): void {
      if (!now) return
      now = { ...now, paused: true }
      send({ do: 'pause' })
    },
    resume(): void {
      if (!now) return
      now = { ...now, paused: false }
      send({ do: 'resume' })
    },
    /** Nhỏ dần rồi tắt, như FreeShow. */
    stop(): void {
      if (!now) return
      now = null
      send({ do: 'stop' })
    },
    /** Tắt hệ thống. */
    close(): void {
      const old = proc
      proc = null
      now = null
      old?.stdin.end()
    },
  }
}

function parse(line: string): unknown {
  try {
    return JSON.parse(line)
  } catch {
    return null
  }
}

export type OwnMusic = ReturnType<typeof createOwnMusic>
