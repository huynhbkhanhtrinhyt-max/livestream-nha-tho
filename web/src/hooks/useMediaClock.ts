import { useEffect, useRef, type RefObject } from 'react'
import type { MediaPlay } from '@shared/protocol'
import { follow, positionOf, type MediaClock } from '@/lib/mediaTime'

/** Vừa tua xong: máy chính còn báo số cũ thêm chừng này, khoan nghe theo kẻo thanh nhảy về chỗ cũ rồi nhảy lại. */
const HOLD_MS = 1_500

/**
 * Chạy thanh thời gian đều theo nhịp vẽ của màn hình. `draw(giây)` tự ghi thẳng lên thanh, không vẽ lại cả hàng nguồn 60 lần / giây. `busy`: đang
 * kéo thì để yên. Trả hàm gọi lúc vừa tua tới `atMs`.
 */
export function useMediaClock(play: MediaPlay, loop: boolean, busy: RefObject<boolean>, draw: (seconds: number) => void): (atMs: number) => void {
  const clock = useRef<MediaClock | null>(null)
  const holdUntil = useRef(0)
  const latestDraw = useRef(draw)
  const running = play.state === 'playing'

  useEffect(() => {
    latestDraw.current = draw
  })
  useEffect(() => {
    const now = performance.now()
    if (clock.current && now < holdUntil.current) clock.current = { ...clock.current, atMs: positionOf(clock.current, now), since: now, running, loop }
    else clock.current = follow(clock.current, play, loop, now)
    if (!busy.current) latestDraw.current(positionOf(clock.current, now) / 1000)
  }, [play, loop, running, busy])

  useEffect(() => {
    if (!running) return
    let frame = 0
    const tick = () => {
      if (clock.current && !busy.current) latestDraw.current(positionOf(clock.current, performance.now()) / 1000)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running, busy])

  return (atMs) => {
    const now = performance.now()
    holdUntil.current = now + HOLD_MS
    if (clock.current) clock.current = { ...clock.current, atMs, since: now }
  }
}
