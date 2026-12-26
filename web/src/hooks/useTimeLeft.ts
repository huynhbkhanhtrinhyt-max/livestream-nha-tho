import { useEffect, useState } from 'react'
import type { MediaPlay } from '@shared/protocol'

/** Video còn mấy giây: máy chính báo mỗi ~2 giây, ở giữa tự đếm lùi để đồng hồ chạy đều. */
export function useTimeLeft(play: MediaPlay | null): number | null {
  const leftMs = play?.leftMs ?? null
  const running = play?.state === 'playing'
  const [passed, setPassed] = useState(0)

  useEffect(() => {
    const started = Date.now()
    const update = () => setPassed(Date.now() - started)
    update()
    if (!running) return
    const timer = setInterval(update, 500)
    return () => clearInterval(timer)
  }, [leftMs, running])

  return leftMs === null ? null : Math.max(0, leftMs - (running ? passed : 0)) / 1000
}
