// OBS cài ở đâu trên máy chính: .env (OBS_PATH, có sẵn chỗ cài mặc định) → chỗ OBS tự ghi trong Windows. Cùng thứ tự với Find-ObsExe trong scripts/lib/phan-mem.ps1.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
/** Chưa thấy thì thỉnh thoảng xem lại: người dùng có thể vừa cài xong. */
const LOOK_AGAIN_MS = 15_000

async function installedDir(): Promise<string | null> {
  try {
    const { stdout } = await run('reg.exe', ['query', 'HKLM\\SOFTWARE\\OBS Studio', '/ve'], { windowsHide: true, timeout: 5_000 })
    return /REG_SZ\s+(.+?)\s*$/m.exec(stdout)?.[1] ?? null
  } catch {
    return null // không có khoá này = chưa cài bằng bộ cài
  }
}

/** Trả hàm hỏi đường dẫn obs64.exe; null = chưa cài. */
export function createObsFinder(configured: string, readDir = installedDir, exists = existsSync, now = Date.now) {
  let found: string | null = null
  let lookedAt = -Infinity
  return async (): Promise<string | null> => {
    if (found && exists(found)) return found
    if (exists(configured)) return (found = configured)
    if (now() - lookedAt < LOOK_AGAIN_MS) return null
    lookedAt = now()
    const dir = await readDir()
    const file = dir && path.join(dir, 'bin', '64bit', 'obs64.exe')
    return (found = file && exists(file) ? file : null)
  }
}
