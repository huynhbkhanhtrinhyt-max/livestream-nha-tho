// Đọc phần mới của nhật ký OBS (%APPDATA%\obs-studio\logs, file mới nhất): đếm lỗi giải mã hình camera USB (dây chập chờn thì OBS
// ghi hàng trăm dòng, hình sọc hồng, 24/12) và lấy các dòng lỗi khác. Chỉ đọc, không đụng gì tới OBS.
import { open, readdir, stat } from 'node:fs/promises'
import path from 'node:path'

const DECODE_ERROR = /overread|error decoding|error count|huffman|bad vlc|EOI|mjpeg|error y=/i
const OTHER_ERROR = /error|fail|warning|disconnect|lagged|skipped|stopped|timed out|invalidated|reconnect/i
const MINUTE_MS = 60_000
/** Mỗi lần đọc tối đa chừng này: OBS ghi dồn dập cũng không làm nặng máy. */
const MAX_READ = 256 * 1024
const MAX_OTHER_LINES = 15

export function sortObsLines(text: string): { decodeErrors: number; others: string[] } {
  let decodeErrors = 0
  const others = new Set<string>()
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^[\d:.]+:\s*/, '').trim()
    if (!line || /hardware decode|format: MJPEG/i.test(line)) continue
    if (DECODE_ERROR.test(line)) decodeErrors += 1
    else if (OTHER_ERROR.test(line) && others.size < MAX_OTHER_LINES) others.add(line)
  }
  return { decodeErrors, others: [...others] }
}

export function createObsLogTail(dir: string, now: () => number = Date.now) {
  let file: string | null = null
  let position = 0
  let errors: Array<{ at: number; count: number }> = []

  async function newestLog(): Promise<string | null> {
    const names = (await readdir(dir)).filter((name) => name.endsWith('.txt')).sort()
    return names.length > 0 ? path.join(dir, names[names.length - 1]) : null
  }

  return {
    /** Đọc phần mới; trả các dòng lỗi khác. Lần đầu thấy file đang có sẵn thì bỏ qua phần cũ. */
    async read(): Promise<string[]> {
      try {
        const latest = await newestLog()
        if (!latest) return []
        const { size } = await stat(latest)
        if (latest !== file) {
          position = file === null ? size : 0
          file = latest
        }
        if (size <= position) return []
        const length = Math.min(size - position, MAX_READ)
        const handle = await open(latest, 'r')
        try {
          const { buffer } = await handle.read(Buffer.alloc(length), 0, length, size - length)
          position = size
          const { decodeErrors, others } = sortObsLines(buffer.toString('utf8'))
          if (decodeErrors > 0) errors.push({ at: now(), count: decodeErrors })
          return others
        } finally {
          await handle.close()
        }
      } catch {
        return []
      }
    },
    cameraErrorsPerMinute(): number {
      errors = errors.filter((entry) => now() - entry.at < MINUTE_MS)
      return errors.reduce((sum, entry) => sum + entry.count, 0)
    },
  }
}
