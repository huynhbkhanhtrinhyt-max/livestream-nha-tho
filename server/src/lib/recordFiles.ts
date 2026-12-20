// Thao tác file cho ghi hình trên máy chính (Windows): tạo/chuyển/xoá file, chỗ trống ổ đĩa,
// hộp chọn thư mục của Windows và mở Explorer. recordService nhận bản giả khi test.
import { spawn } from 'node:child_process'
import { copyFile, mkdir, rename, rm, stat, statfs } from 'node:fs/promises'
import path from 'node:path'

export interface RecordFiles {
  ensureDir(folder: string): Promise<void>
  /** Chuyển file sang thư mục khác (trùng tên thì thêm " (2)"…); trả đường dẫn mới. */
  move(file: string, folder: string): Promise<string>
  remove(file: string): Promise<void>
  /** Dung lượng còn trống (byte); null = không đọc được. */
  freeBytes(folder: string): Promise<number | null>
}

const exists = async (file: string) => {
  try {
    await stat(file)
    return true
  } catch {
    return false
  }
}

async function freeName(folder: string, fileName: string): Promise<string> {
  const { name, ext } = path.parse(fileName)
  for (let i = 1; ; i++) {
    const candidate = path.join(folder, i === 1 ? fileName : `${name} (${i})${ext}`)
    if (!(await exists(candidate))) return candidate
  }
}

export const recordFiles: RecordFiles = {
  ensureDir: async (folder) => void (await mkdir(folder, { recursive: true })),
  async move(file, folder) {
    if (path.resolve(path.dirname(file)) === path.resolve(folder)) return file
    const target = await freeName(folder, path.basename(file))
    try {
      await rename(file, target)
    } catch {
      // Khác ổ đĩa (vd C: → D:): chép rồi xoá bản cũ.
      await copyFile(file, target)
      await rm(file, { force: true })
    }
    return target
  },
  remove: (file) => rm(file, { force: true }),
  async freeBytes(folder) {
    try {
      // Thư mục chưa tạo thì đo ổ đĩa chứa nó.
      const info = await statfs((await exists(folder)) ? folder : path.parse(path.resolve(folder)).root)
      return info.bavail * info.bsize
    } catch {
      return null
    }
  },
}

const PICK_TIMEOUT_MS = 10 * 60_000
const PICK_SCRIPT = `
Add-Type -AssemblyName System.Windows.Forms
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$dialog = New-Object System.Windows.Forms.FolderBrowserDialog
$dialog.Description = 'Chọn thư mục lưu bản ghi hình'
$owner = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true }
if ($dialog.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dialog.SelectedPath }
`

/** Mở hộp chọn thư mục của Windows trên máy chính, chờ người dùng chọn; null = bấm Huỷ / đóng hộp. */
export function pickFolder(): Promise<string | null> {
  return new Promise((resolve) => {
    const encoded = Buffer.from(PICK_SCRIPT, 'utf16le').toString('base64')
    const child = spawn('powershell.exe', ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
      windowsHide: true,
    })
    let output = ''
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString('utf8')))
    const timeout = setTimeout(() => child.kill(), PICK_TIMEOUT_MS)
    child.on('error', () => resolve(null))
    child.on('close', () => {
      clearTimeout(timeout)
      resolve(output.trim() || null)
    })
  })
}

/** Mở Explorer trên máy chính, chọn sẵn file (hoặc mở thư mục nếu là thư mục / file không còn). */
export async function openInExplorer(target: string): Promise<void> {
  const info = await stat(target).catch(() => null)
  const args = info?.isFile() ? [`/select,${target}`] : [info ? target : path.dirname(target)]
  spawn('explorer.exe', args, { detached: true, stdio: 'ignore' }).unref()
}
