// Lời nhắn tiếng Việt cho lỗi mở camera và gửi hình trên điện thoại. Lỗi nào cũng nói việc cần làm.
import { WhipError } from '@/lib/whipPublisher'

export const NEED_HTTPS_MESSAGE =
  'Trình duyệt không cho mở camera ở link này. Mở đúng link https://… mà máy chính đã đưa (bắt đầu bằng https).'

export function describeMediaError(error: unknown): string {
  const name = error instanceof DOMException || error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Chưa cho phép camera: bấm vào biểu tượng ổ khoá trên thanh địa chỉ → Cho phép camera (và micro nếu muốn gửi tiếng), rồi mở lại link này.'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'Không thấy camera trên điện thoại này. Thử đổi "Camera sau" sang "Camera trước".'
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'Camera đang được ứng dụng khác dùng. Tắt ứng dụng đó (Zalo, Camera…) rồi bấm thử lại.'
  }
  return 'Không mở được camera. Mở lại link này, nếu vẫn lỗi thì khởi động lại trình duyệt.'
}

export function describeSendError(error: unknown): string {
  if (error instanceof WhipError) {
    if (error.serverMessage) return error.serverMessage
    return 'Máy chính từ chối nhận hình. Báo người ở máy chính kiểm tra.'
  }
  return 'Chưa nối được máy chính. Kiểm tra điện thoại đang dùng cùng wifi với máy chính, app sẽ tự thử lại.'
}
