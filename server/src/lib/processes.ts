// Kiểm tra / tắt chương trình theo tên file (Windows). Máy khác Windows (máy dev) thì coi như không có.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const IS_WINDOWS = process.platform === 'win32'

/** Có tiến trình tên `imageName` (vd "obs64.exe") đang chạy không. */
export async function isProcessRunning(imageName: string): Promise<boolean> {
  if (!IS_WINDOWS) return false
  try {
    const { stdout } = await run('tasklist', ['/FI', `IMAGENAME eq ${imageName}`, '/NH', '/FO', 'CSV'], { windowsHide: true })
    return stdout.toLowerCase().includes(`"${imageName.toLowerCase()}"`)
  } catch {
    return false
  }
}

/** Tắt hẳn mọi tiến trình tên `imageName`. Không có thì thôi. */
export async function killProcess(imageName: string): Promise<void> {
  if (!IS_WINDOWS) return
  try {
    await run('taskkill', ['/IM', imageName, '/F'], { windowsHide: true })
  } catch {
    // Không có tiến trình nào để tắt
  }
}
