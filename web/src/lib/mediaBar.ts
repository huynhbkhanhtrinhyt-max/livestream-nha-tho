// 2 khối tự vẽ của thanh thời gian (phần đỏ + cục tròn), chạy bằng hiệu ứng `transform` của bộ ghép hình trong trình duyệt (Daniel báo giật 29/12): trang có
// đang bận vẽ bảng slide thì thanh vẫn trượt đều, và trượt mịn hơn 1 chấm.
import type { MediaPlay } from '@shared/protocol'
import { catchUp, reportedAt, seeked } from './mediaTime'

/** Vừa tua xong: máy chính còn báo số cũ thêm chừng này, khoan nghe theo kẻo thanh nhảy về chỗ cũ rồi nhảy lại. */
const HOLD_MS = 1_500
const FILL = [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }]
const THUMB = [{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }]

/** `thumb`: dải dài bằng thanh, cục tròn nằm ở mép trái; trượt cả dải. */
export function createMediaBar(fill: Element, thumb: Element, totalMs: number, loop: boolean) {
  const options: KeyframeAnimationOptions = { duration: totalMs, iterations: loop ? Infinity : 1, fill: 'both', easing: 'linear' }
  const runs = [fill.animate(FILL, options), thumb.animate(THUMB, options)]
  let running = false
  let holdUntil = 0
  /** Lần báo trước: đang chạy tới đâu, lúc nào. */
  let last: { at: number; when: number } | null = null

  const at = () => {
    const now = Number(runs[0].currentTime ?? 0)
    return loop ? now % totalMs : Math.min(now, totalMs)
  }
  const jump = (ms: number) => runs.forEach((run) => void (run.currentTime = ms))
  function run(on: boolean): void {
    running = on
    runs.forEach((animation) => (on ? animation.play() : animation.pause()))
  }
  run(false)

  return {
    /** Đang ở đâu (mili giây từ đầu). */
    at,
    /** Máy chính vừa báo. */
    follow(play: MediaPlay): void {
      const reported = reportedAt(play)
      const when = performance.now()
      const before = last
      last = play.state === 'playing' ? { at: reported, when } : null
      if (play.state !== 'playing') {
        run(false)
        return jump(reported)
      }
      if (when < holdUntil) return run(true)
      const moved = before !== null && seeked(before.at, reported, when - before.when, totalMs, loop)
      const rate = running && !moved ? catchUp(at(), reported, totalMs, loop) : null
      if (rate === null) jump(reported)
      runs.forEach((animation) => animation.updatePlaybackRate(rate ?? 1))
      if (!running) run(true)
    },
    /** Đang kéo: đứng yên dưới tay. */
    drag(ms: number): void {
      run(false)
      jump(ms)
    },
    /** Vừa thả tay ở `ms`. */
    release(ms: number, playing: boolean): void {
      holdUntil = performance.now() + HOLD_MS
      jump(ms)
      run(playing)
    },
    remove: (): void => runs.forEach((animation) => animation.cancel()),
  }
}

export type MediaBar = ReturnType<typeof createMediaBar>
