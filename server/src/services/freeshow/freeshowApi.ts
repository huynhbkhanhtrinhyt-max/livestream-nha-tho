// Gọi API có sẵn của FreeShow trên máy chính (cổng REST 5506, mặc định tắt; đọc mã FreeShow 1.6.8). Cổng Stage (5511) chỉ đọc được, muốn
// chuyển slide / chọn bài thì phải qua đây. Lệnh không trả gì thì FreeShow trả 204.
import { ServiceError } from '../../lib/serviceError'

export const FREESHOW_API_PORT = 5506
const API_URL = `http://127.0.0.1:${FREESHOW_API_PORT}/`
const TIMEOUT_MS = 5_000
// Dòng đầu là lỗi, các dòng sau là cách chỉnh: web hiện nhỏ, in nghiêng ở dưới (Daniel chốt 26/12, web/src/lib/toastError.tsx).
const TURN_ON = 'FreeShow chưa cho chuyển slide từ hệ thống live này.\nCách setting:\nBấm Chỉnh giúp FreeShow ở thẻ Thiết bị trình chiếu, chỉ làm 1 lần. Hoặc tự bật trong FreeShow: Settings (Cài đặt) → Connection (Kết nối) → API.'
const HAS_PASSWORD = 'API của FreeShow đang đặt mật khẩu.\nCách setting:\nFreeShow: Settings (Cài đặt) → Connection (Kết nối) → API, xoá ô mật khẩu.'

export type FreeshowCall = (action: string, data?: Record<string, unknown>) => Promise<unknown>

export const createFreeshowCall =
  (fetchFn: typeof fetch = fetch): FreeshowCall =>
  async (action, data = {}) => {
    let res: Response
    try {
      res = await fetchFn(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...data }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch {
      throw new ServiceError('not-ready', TURN_ON)
    }
    if (res.status === 401) throw new ServiceError('not-ready', HAS_PASSWORD)
    if (res.status >= 400) throw new ServiceError('not-ready', 'FreeShow không làm được lệnh này. Bấm trong cửa sổ FreeShow.')
    const text = await res.text()
    if (!text) return null
    const body = JSON.parse(text) as { data?: unknown }
    return body.data ?? null
  }
