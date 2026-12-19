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
 * Mở cửa sổ "Cập nhật Live Nhà Thờ" qua `cmd /c start`: cmd thoát ngay nên cửa sổ cập nhật không còn là tiến trình con
 * của server, và stop-all.ps1 (taskkill /T cây tiến trình server) không tắt nhầm nó.
 */
export function launchUpdateWindow(rootDir: string): void {
  if (process.platform !== 'win32') throw new Error('Chỉ cập nhật được trên máy chính Windows')
  const script = path.join(rootDir, 'scripts', 'cap-nhat.ps1')
  const command = `start "Cap nhat Live Nha Tho" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${script}" -TuWeb`
  const child = spawn('cmd.exe', ['/d', '/c', command], {
    cwd: rootDir,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    windowsVerbatimArguments: true,
  })
  child.unref()
}
