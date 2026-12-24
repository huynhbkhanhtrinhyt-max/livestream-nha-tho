// Mở 1 cửa ra internet bằng cloudflared (Cloudflare Quick Tunnel: miễn phí, không cần tài khoản, mỗi lần mở là 1 địa chỉ mới).
// Lần đầu tự tải cloudflared từ GitHub, đúng bản ghim + đúng mã SHA-256 mới chạy.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { log } from '../../lib/log'

const VERSION = '2026.12.2'
const SHA256 = '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264'
const DOWNLOAD_URL = `https://github.com/cloudflare/cloudflared/releases/download/${VERSION}/cloudflared-windows-amd64.exe`
const DOWNLOAD_MAX_MS = 10 * 60_000
const ADDRESS = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/
const ADDRESS_MAX_MS = 40_000
const DNS_MAX_MS = 75_000

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex')
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Đường dẫn cloudflared.exe; chưa có (hoặc file hỏng) thì tải. `onDownload` để báo người vận hành phải chờ. */
export async function ensureCloudflared(dir: string, onDownload: () => void, fetchFn: typeof fetch = fetch): Promise<string> {
  const file = path.join(dir, `cloudflared-${VERSION}.exe`)
  if (existsSync(file) && sha256(readFileSync(file)) === SHA256) return file
  onDownload()
  const res = await fetchFn(DOWNLOAD_URL, { signal: AbortSignal.timeout(DOWNLOAD_MAX_MS) })
  if (!res.ok) throw new Error(`GitHub trả mã ${res.status}`)
  const data = Buffer.from(await res.arrayBuffer())
  if (sha256(data) !== SHA256) throw new Error('file tải về không đúng mã kiểm tra')
  mkdirSync(dir, { recursive: true })
  writeFileSync(`${file}.tmp`, data)
  renameSync(`${file}.tmp`, file)
  return file
}

/**
 * Địa chỉ mới cần khoảng nửa phút mới có trên internet. Đưa link sớm thì máy người xem hỏi, được trả "không có", và nhớ như vậy
 * thêm vài phút: chờ tới khi máy chủ tên miền công cộng thấy rồi mới hiện link. Hỏi không được thì chờ hết hạn rồi hiện.
 */
async function waitForDns(host: string, stopped: () => boolean): Promise<void> {
  const until = Date.now() + DNS_MAX_MS
  while (Date.now() < until && !stopped()) {
    try {
      const res = await fetch(`https://1.1.1.1/dns-query?type=A&name=${host}`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(5_000) })
      const body = (await res.json()) as { Answer?: unknown[] }
      if (body.Answer?.length) return
    } catch {
      // Mạng chập chờn: hỏi lại
    }
    await wait(1_500)
  }
}

export interface Tunnel {
  address: string
  close: () => void
}

/** Mở đường hầm tới `http://127.0.0.1:<port>`. `onClosed`: đường hầm tự tắt ngoài ý muốn. */
export async function openTunnel(exe: string, port: number, onClosed: () => void): Promise<Tunnel> {
  const proc = spawn(exe, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
  const kill = () => void proc.kill()
  process.once('exit', kill)
  let closing = false
  let ready = false
  let ended = false
  let output = ''
  proc.on('error', (error) => {
    ended = true
    log.warn(`Không chạy được cloudflared: ${error.message}`)
  })
  proc.on('exit', () => {
    ended = true
    process.off('exit', kill)
    if (ready && !closing) onClosed()
  })
  proc.stderr.on('data', (chunk) => {
    if (!ready) output = (output + String(chunk)).slice(-8_000)
  })
  const close = () => {
    closing = true
    kill()
  }
  const until = Date.now() + ADDRESS_MAX_MS
  while (!ADDRESS.test(output) && !ended && Date.now() < until) await wait(200)
  const address = ADDRESS.exec(output)?.[0]
  if (!address || ended) {
    close()
    throw new Error(`cloudflared không mở được link: ${output.split('\n').filter((line) => line.includes('ERR')).at(-1)?.slice(0, 200) ?? 'hết giờ chờ'}`)
  }
  await waitForDns(new URL(address).hostname, () => ended)
  if (ended) throw new Error('cloudflared tắt giữa chừng')
  ready = true
  return { address, close }
}
