// File "Live-PowerPoint.cmd" (tên cũ Gui-loi-bai-hat.cmd, Daniel đổi 24/12) cho laptop trình chiếu: 1 file duy nhất (đầu là lệnh cmd, thân là PowerShell
// ghép từ scripts/gui-loi-bai-hat*.ps1) đã điền sẵn địa chỉ máy live. Laptop mở http://<IP máy live>/live-powerpoint.cmd để tải.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ROOT_DIR } from '../config'

const SCRIPTS_DIR = path.join(ROOT_DIR, 'scripts')
const TEMPLATE = 'gui-loi-bai-hat.ps1'
/** Dòng trong file mẫu nạp file khác: thay bằng chính nội dung file đó để laptop chỉ cần 1 file. */
const INCLUDE_LINE = /^.*'([\w-]+\.ps1)'\) # __GHEP__\r?$/m

/** cmd chạy các dòng đầu (PowerShell coi cả khối <# ... #> là chú thích) rồi giao cả file cho PowerShell. */
const CMD_HEADER = [
  '<# : LIVE POWERPOINT - bam dup de chay',
  '@echo off',
  'chcp 65001 >nul',
  'set "LIVE_FILE=%~f0"',
  'powershell -NoProfile -ExecutionPolicy Bypass -Command "iex ([IO.File]::ReadAllText($env:LIVE_FILE, [Text.Encoding]::UTF8))"',
  'if errorlevel 1 pause',
  'exit /b',
  '#>',
]

/** Chỉ nhận địa chỉ dạng http://192.168.1.10 hoặc http://may-live:3000 (không cho chèn lệnh vào script). */
export function isSafeServerUrl(url: string): boolean {
  return /^http:\/\/[A-Za-z0-9.-]+(:\d{1,5})?$/.test(url)
}

/** Nội dung file .cmd: CRLF, KHÔNG có BOM (cmd đọc BOM thành ký tự lạ ở dòng đầu). */
export async function buildLyricsSenderCmd(serverUrl: string): Promise<string> {
  const read = async (name: string) => (await readFile(path.join(SCRIPTS_DIR, name), 'utf8')).replace(/^\uFEFF/, '')
  let script = await read(TEMPLATE)
  // Hàm thay (không phải chuỗi): nội dung PowerShell có nhiều dấu $ mà replace sẽ hiểu nhầm.
  for (let include = INCLUDE_LINE.exec(script); include; include = INCLUDE_LINE.exec(script)) {
    const part = await read(include[1])
    script = script.replace(INCLUDE_LINE, () => part)
  }
  script = script.replace("'__SERVER_URL__'", () => `'${serverUrl}'`)
  return [...CMD_HEADER, script].join('\n').replace(/\r?\n/g, '\r\n')
}
