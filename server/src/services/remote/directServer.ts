// Máy chủ hình phụ cho người xem từ xa nối thẳng (Daniel chốt 24/12, mediamtx/xem-xa.yml): bật khi mở link, tắt khi tắt link.
// Lỡ tắt giữa chừng thì người xem kế tiếp nối là tự bật lại; không bật được thì họ xem qua đường dự phòng (HLS qua đường hầm).
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer, type AddressInfo } from 'node:net'
import path from 'node:path'
import { log } from '../../lib/log'

const READY_MAX_MS = 6_000
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function freePort(): Promise<number> {
  const probe = createServer()
  await new Promise<void>((resolve, reject) => {
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', resolve)
  })
  const { port } = probe.address() as AddressInfo
  await new Promise((resolve) => probe.close(resolve))
  return port
}

async function answers(base: string): Promise<boolean> {
  try {
    await fetch(base, { signal: AbortSignal.timeout(1_000) })
    return true
  } catch {
    return false
  }
}

export function createDirectServer(mediamtxDir: string) {
  let proc: ChildProcess | null = null
  let ready: Promise<string | null> | null = null
  const kill = () => void proc?.kill()

  async function start(): Promise<string | null> {
    const exe = path.join(mediamtxDir, 'mediamtx.exe')
    if (!existsSync(exe)) return null
    const base = `http://127.0.0.1:${await freePort()}`
    // Bỏ các biến MTX_… của máy chủ hình chính (start-all.ps1 đặt IP trong nhà vào đó).
    const inherited = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.toUpperCase().startsWith('MTX_')))
    const child = spawn(exe, ['xem-xa.yml'], {
      cwd: mediamtxDir, windowsHide: true, stdio: 'ignore', env: { ...inherited, MTX_WEBRTCADDRESS: new URL(base).host },
    })
    proc = child
    process.once('exit', kill)
    const gone = () => {
      if (proc !== child) return
      process.off('exit', kill)
      proc = null
      ready = null
    }
    child.on('error', (error) => {
      log.warn(`Xem từ xa: không chạy được máy chủ hình phụ: ${error.message}`)
      gone()
    })
    child.on('exit', gone)
    const until = Date.now() + READY_MAX_MS
    while (proc === child && Date.now() < until) {
      if (await answers(base)) return base
      await wait(150)
    }
    child.kill()
    return null
  }

  return {
    /** Địa chỉ máy chủ hình phụ (tự bật nếu chưa chạy); null = không dùng được. */
    ensure(): Promise<string | null> {
      ready ??= start().catch(() => null)
      return ready
    },
    stop(): void {
      const child = proc
      proc = null
      ready = null
      process.off('exit', kill)
      child?.kill()
    },
  }
}

export type DirectServer = ReturnType<typeof createDirectServer>
