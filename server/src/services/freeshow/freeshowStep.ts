// Chuyển slide FreeShow trên máy chính bằng nút ◀ ▶ (Daniel chốt 25/12). Cổng Stage (5511) chỉ đọc được, nên dùng API có sẵn của
// FreeShow (cổng REST 5506, mặc định tắt): đọc mã FreeShow 1.6.8 thấy lệnh `next_slide` / `previous_slide`, làm xong trả 204.
import type { SlideStep } from '../../../../shared/protocol'
import { ServiceError } from '../../lib/serviceError'

const API_URL = 'http://127.0.0.1:5506/'
const TIMEOUT_MS = 3_000
const ACTION: Record<SlideStep, string> = { next: 'next_slide', previous: 'previous_slide' }
// Dòng đầu là lỗi, các dòng sau là cách chỉnh: web hiện nhỏ, in nghiêng ở dưới (Daniel chốt 26/12, web/src/lib/toastError.tsx).
const TURN_ON = 'FreeShow chưa cho chuyển slide từ hệ thống live này.\nCách setting:\nFreeShow: Settings (Cài đặt) → Connection (Kết nối) → bật API. Chỉ làm 1 lần.'
const HAS_PASSWORD = 'API của FreeShow đang đặt mật khẩu.\nCách setting:\nFreeShow: Settings (Cài đặt) → Connection (Kết nối) → API, xoá ô mật khẩu.'

export async function stepFreeshow(step: SlideStep, fetchFn: typeof fetch = fetch): Promise<void> {
  let status: number
  try {
    const res = await fetchFn(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: ACTION[step] }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    status = res.status
  } catch {
    throw new ServiceError('not-ready', TURN_ON)
  }
  if (status === 401) throw new ServiceError('not-ready', HAS_PASSWORD)
  if (status >= 400) throw new ServiceError('not-ready', 'FreeShow không chuyển được slide. Bấm chuyển trong cửa sổ FreeShow.')
}
