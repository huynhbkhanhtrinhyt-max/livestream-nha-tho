// Việc với thư mục trên máy chính (29/12): thư mục Documents thật (OneDrive hay dời chỗ), hộp chọn thư mục của Windows, mở thư mục cho người dùng xem.
import { execFile, spawn } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'
import { ROOT_DIR } from '../config'
import { ServiceError } from './serviceError'

const run = promisify(execFile)
const PICKER = path.join(ROOT_DIR, 'scripts', 'chon-thu-muc.ps1')
/** Người dùng có thể để hộp chọn mở khá lâu. */
const PICK_TIMEOUT_MS = 5 * 60_000
const pickedSchema = z.object({ path: z.string().nullable() })

export async function documentsDir(): Promise<string> {
  try {
    const { stdout } = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "[Console]::OutputEncoding=[Text.Encoding]::UTF8; [Environment]::GetFolderPath('MyDocuments')"], { windowsHide: true, timeout: 15_000 })
    if (stdout.trim()) return stdout.trim()
  } catch {
    // Máy lạ: dùng chỗ thường gặp
  }
  return path.join(os.homedir(), 'Documents')
}

/** null = bấm Huỷ. */
export async function pickFolder(title: string, start: string): Promise<string | null> {
  try {
    const args = ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File', PICKER, '-Title', title, '-Start', start]
    const { stdout } = await run('powershell.exe', args, { windowsHide: true, timeout: PICK_TIMEOUT_MS })
    return pickedSchema.parse(JSON.parse(stdout.trim())).path
  } catch {
    throw new ServiceError('not-ready', 'Windows chưa mở được hộp chọn thư mục. Bấm lại lần nữa.')
  }
}

export function openFolder(dir: string): void {
  spawn('explorer.exe', [dir], { detached: true, stdio: 'ignore' })
    .on('error', () => {})
    .unref()
}
