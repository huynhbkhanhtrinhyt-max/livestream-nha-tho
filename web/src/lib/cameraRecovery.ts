// Điện thoại làm camera tự hồi phục: hỏi máy chính bao lâu 1 lần, gửi lại hình sau bao lâu, khi nào mở lại camera.
// Máy chính đếm số lần mở sai link theo từng địa chỉ (10 lần/phút thì chặn), nên link đã bị xoá thì thôi hỏi,
// bị chặn thì hỏi thưa ra: không thì 1 tab cũ làm chính điện thoại đó bị chặn, link mới cũng không mở được.
import { WhipError } from '@/lib/whipPublisher'

export const POLL_MS = 1000
export const BLOCKED_POLL_MS = 30_000
export const RETRY_MS = 3000
export const BLOCKED_RETRY_MS = 30_000
/** Hai lần mở lại camera cách nhau ít nhất chừng này (camera hỏng liên tục thì không mở lại dồn dập). */
export const MIN_REOPEN_GAP_MS = 3000
/** Hình tạm tắt (muted) sau khi quay lại trang thường tự có lại: chờ chừng này rồi mới mở lại camera. */
export const MUTED_GRACE_MS = 2000

/** ok · gone: link đã bị xoá · blocked: máy chính tạm chặn điện thoại này · offline: chưa nối được máy chính. */
export type LinkState = 'ok' | 'gone' | 'blocked' | 'offline'

/** Mã trả lời của GET /api/camera/<mã> → tình trạng link. `null` = không nối được máy chính. */
export function linkStateOf(status: number | null): LinkState {
  if (status === 404) return 'gone'
  if (status === 429) return 'blocked'
  return status !== null && status >= 200 && status < 300 ? 'ok' : 'offline'
}

/** Lần hỏi tiếp sau bao lâu; `null` = thôi hỏi (link đã bị xoá, tải lại trang mới hỏi lại). */
export function nextPollMs(state: LinkState): number | null {
  if (state === 'gone') return null
  return state === 'blocked' ? BLOCKED_POLL_MS : POLL_MS
}

/** Gửi hình lỗi: thử lại sau bao lâu. Link sai / bị chặn thì thưa ra để không bị chặn thêm. */
export function whipRetryMs(error: unknown): number {
  if (error instanceof WhipError && (error.status === 404 || error.status === 429)) return BLOCKED_RETRY_MS
  return RETRY_MS
}

type TrackLike = Pick<MediaStreamTrack, 'kind' | 'readyState' | 'muted'>

/** Camera còn chạy không (sau khi khoá màn hình, có cuộc gọi, chuyển ứng dụng). */
export function trackProblem(tracks: TrackLike[]): 'ended' | 'muted' | null {
  if (tracks.some((track) => track.readyState === 'ended')) return 'ended'
  if (tracks.some((track) => track.kind === 'video' && track.muted)) return 'muted'
  return null
}

/** Chờ bao lâu nữa mới được mở lại camera (lần mở trước lúc `lastOpenAt`). */
export function reopenDelayMs(lastOpenAt: number, now: number): number {
  return Math.max(0, lastOpenAt + MIN_REOPEN_GAP_MS - now)
}
