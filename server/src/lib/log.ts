// Log 1 dòng có giờ, tiếng Việt ngắn gọn. KHÔNG bao giờ log stream key hay mật khẩu.

const time = () => new Date().toLocaleTimeString('vi-VN', { hour12: false })

type LineListener = (line: string) => void
const listeners = new Set<LineListener>()
/** Nghe từng dòng nhật ký (theo dõi buổi lễ: services/monitor). Trả hàm huỷ. */
export function onLogLine(listener: LineListener): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
function write(print: (line: string) => void, text: string): void {
  const line = `[${time()}] ${text}`
  print(line)
  for (const listener of listeners) listener(line)
}

export const log = {
  info(message: string): void {
    write(console.log, message)
  },
  warn(message: string): void {
    write(console.warn, `CẢNH BÁO: ${message}`)
  },
  error(message: string, error?: unknown): void {
    const detail = error instanceof Error ? ` (${error.message})` : ''
    write(console.error, `LỖI: ${message}${detail}`)
  },
}
