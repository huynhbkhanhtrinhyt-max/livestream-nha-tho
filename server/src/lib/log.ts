// Log 1 dòng có giờ, tiếng Việt ngắn gọn. KHÔNG bao giờ log stream key hay mật khẩu.

const time = () => new Date().toLocaleTimeString('vi-VN', { hour12: false })

export const log = {
  info(message: string): void {
    console.log(`[${time()}] ${message}`)
  },
  warn(message: string): void {
    console.warn(`[${time()}] CẢNH BÁO: ${message}`)
  },
  error(message: string, error?: unknown): void {
    const detail = error instanceof Error ? ` (${error.message})` : ''
    console.error(`[${time()}] LỖI: ${message}${detail}`)
  },
}
