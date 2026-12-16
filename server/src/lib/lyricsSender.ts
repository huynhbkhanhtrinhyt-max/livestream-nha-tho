// File "Gui-loi-bai-hat.cmd" cho laptop trình chiếu: 1 file duy nhất (đầu là lệnh cmd, thân là PowerShell
// scripts/gui-loi-bai-hat.ps1) đã điền sẵn địa chỉ máy live. Laptop mở http://<IP máy live>/gui-loi-bai-hat.cmd để tải.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ROOT_DIR } from '../config'

const TEMPLATE = path.join(ROOT_DIR, 'scripts', 'gui-loi-bai-hat.ps1')

/** cmd chạy 6 dòng đầu (PowerShell coi cả khối <# ... #> là chú thích) rồi giao cả file cho PowerShell. */
const CMD_HEADER = [
  '<# : GUI LOI BAI HAT - bam dup de chay',
  '@echo off',
  'chcp 65001 >nul',
  `powershell -NoProfile -ExecutionPolicy Bypass -Command "iex ([IO.File]::ReadAllText('%~f0', [Text.Encoding]::UTF8))"`,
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
  const script = (await readFile(TEMPLATE, 'utf8')).replace(/^\uFEFF/, '').replace("'__SERVER_URL__'", `'${serverUrl}'`)
  return [...CMD_HEADER, script].join('\n').replace(/\r?\n/g, '\r\n')
}
