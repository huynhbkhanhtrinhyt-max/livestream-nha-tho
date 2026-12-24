// Phiên điều khiển hết hạn (máy ngủ, mất wifi lâu, máy chính vừa bật lại) thì tự vào lại, không bắt người vận hành bấm "Vào lại"
// giữa buổi live (Daniel gặp 24/12). Máy chính vào thẳng, máy khác dùng PIN vừa nhập; chưa có PIN thì về ô nhập PIN.
import type { RevokeReason } from '@shared/protocol'

/** Vừa tự vào lại mà lại hết hạn ngay thì dừng, hiện thông báo: tránh vào ra liên tục. */
export const REENTER_GAP_MS = 10_000

/** Có tự vào lại không. Bị máy chính cho thoát hoặc hệ thống đã tắt thì không. */
export function shouldReenter(reason: RevokeReason, lastAt: number | null, now: number): boolean {
  return reason === 'expired' && (lastAt === null || now - lastAt >= REENTER_GAP_MS)
}
