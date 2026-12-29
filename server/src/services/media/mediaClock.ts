// Đồng hồ của ảnh / video đang chọn (29/12): chưa mở OBS thì không có ai phát video để hỏi "tới đâu rồi", nên tự tính. Khung Xem live và máy
// chiếu cùng chạy theo đồng hồ này; đang có OBS thì mọi lệnh cũng báo vào đây để máy chiếu đi theo.
import type { MediaAction, MediaPlay } from '../../../../shared/protocol'

export interface ClockVideo {
  loop: boolean
  seconds: number | null
}

export function createMediaClock(now: () => number = Date.now) {
  let video: ClockVideo | null = null
  /** Vị trí lúc `since`; `since` = null là đang tạm dừng. */
  let at = 0
  let since: number | null = null

  const total = () => (video?.seconds ? Math.round(video.seconds * 1000) : null)
  function position(): number {
    const raw = at + (since === null ? 0 : now() - since)
    const length = total()
    if (!length) return raw
    return video?.loop ? raw % length : Math.min(raw, length)
  }
  function set(next: number, running: boolean): void {
    at = next
    since = running ? now() : null
  }

  return {
    /** Vừa chọn: video chạy từ đầu; ảnh hoặc bỏ chọn thì không có gì để đếm. */
    start(next: ClockVideo | null): void {
      video = next
      set(0, next !== null)
    },
    act(action: MediaAction): void {
      if (action === 'restart') set(0, true)
      else set(position(), action === 'play')
    },
    seek: (atMs: number): void => set(atMs, since !== null),
    setLoop(loop: boolean): void {
      set(position(), since !== null)
      if (video) video = { ...video, loop }
    },
    play(): MediaPlay | null {
      if (!video) return null
      const totalMs = total()
      const leftMs = totalMs === null ? null : totalMs - position()
      if (leftMs === 0) return { state: 'ended', leftMs, totalMs }
      return { state: since === null ? 'paused' : 'playing', leftMs, totalMs }
    },
  }
}
