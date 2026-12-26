// Đóng / mở FreeShow trên máy chính (Windows), cho nút [Chỉnh giúp FreeShow] (freeshowSetup.ts, Daniel chốt 26/12). FreeShow giữ cài đặt
// trong bộ nhớ và ghi đè file lúc thoát, nên muốn sửa file thì phải đóng nó trước.
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { z } from 'zod'

const run = promisify(execFile)

export interface FreeshowProcess {
  pid: number
  exe: string
}

const processSchema = z.object({ pid: z.number().int().positive(), exe: z.string().min(1) })
// Tiến trình chính là cái không có --type=; FreeShow mở với hồ sơ khác (--user-data-dir) thì không phải file cài đặt mình sửa.
const FIND = `[Console]::OutputEncoding = [Text.Encoding]::UTF8
$p = Get-CimInstance Win32_Process -Filter "Name='FreeShow.exe'" | Where-Object { $_.CommandLine -notmatch '--type=|--user-data-dir' } | Select-Object -First 1
if ($p) { @{ pid = [int]$p.ProcessId; exe = $p.ExecutablePath } | ConvertTo-Json -Compress }`

export interface FreeshowApp {
  /** FreeShow đang chạy; null = chưa mở. */
  find(): Promise<FreeshowProcess | null>
  /** Đóng như bấm nút ✕ (FreeShow tự lưu bài rồi thoát), không bao giờ tắt ngang. */
  close(pid: number): Promise<void>
  isRunning(pid: number): boolean
  open(exe: string): void
}

export const freeshowApp: FreeshowApp = {
  async find() {
    if (process.platform !== 'win32') return null
    const { stdout } = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', FIND], { windowsHide: true, timeout: 15_000 })
    return stdout.trim() ? processSchema.parse(JSON.parse(stdout)) : null
  },
  async close(pid) {
    await run('taskkill', ['/PID', String(pid)], { windowsHide: true })
  },
  isRunning(pid) {
    try {
      process.kill(pid, 0)
      return true
    } catch {
      return false
    }
  },
  /** Qua `cmd /c start` để FreeShow không là tiến trình con của server: tắt hệ thống live không tắt theo FreeShow (như lib/updater.ts). */
  open(exe) {
    spawn('cmd.exe', ['/d', '/c', `start "" "${exe}"`], { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).unref()
  },
}
