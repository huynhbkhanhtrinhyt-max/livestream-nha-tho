// Phần chạm hệ điều hành của updateService: gọi git và mở cửa sổ cập nhật trên máy chính.
import { execFile, spawn } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)

/** git -C <thư mục phần mềm>; safe.directory vì thư mục do quyền Admin tạo lúc cài (tránh lỗi "dubious ownership"). */
export function createGitRunner(rootDir: string) {
  const safeDir = rootDir.replaceAll('\\', '/')
  return async (args: string[]): Promise<string> => {
    const { stdout } = await run('git', ['-c', `safe.directory=${safeDir}`, '-C', rootDir, ...args], {
      timeout: 30_000,
      windowsHide: true,
    })
    return stdout.trim()
  }
}

/**
 * Mở cửa sổ "Cập nhật Live Nhà Thờ" (có logo + từng bước, 23/12; cửa sổ đó chạy cap-nhat.ps1 -TuWeb ẩn) qua `cmd /c start`:
 * cmd thoát ngay nên cửa sổ cập nhật không còn là tiến trình con của server, và stop-all.ps1 (taskkill /T cây tiến trình
 * server) không tắt nhầm nó. `conhost --headless`: không có cửa sổ đen nào chớp lên (Daniel yêu cầu 31/12).
 */
export function launchUpdateWindow(rootDir: string): void {
  if (process.platform !== 'win32') throw new Error('Chỉ cập nhật được trên máy chính Windows')
  const script = path.join(rootDir, 'scripts', 'man-hinh-cho.ps1')
  const command = `start "" "%SystemRoot%\\System32\\conhost.exe" --headless powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File "${script}" -Viec cap-nhat-web`
  const child = spawn('cmd.exe', ['/d', '/c', command], {
    cwd: rootDir,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    windowsVerbatimArguments: true,
  })
  child.unref()
}
