import { useEffect, useRef } from 'react'
import type { MediaPlay } from '@shared/protocol'
import { useMediaClock } from '@/hooks/useMediaClock'
import { toastError } from '@/lib/toastError'
import { controlService } from '@/services/serviceFactory'
import { clock } from './mediaText'

/** Thanh chỉ rộng vài trăm chấm: nhích chưa tới chừng này phần thì mắt không thấy, khỏi vẽ. */
const STEPS = 2_000

/**
 * Thanh thời gian của video đang chiếu (Daniel chốt 29/12): chạy đều, kéo hoặc bấm chỗ nào thì video nhảy tới đó, thả tay mới nhảy. Đang phát thì TV
 * nhảy theo.
 */
export function MediaSeek({ id, name, play, totalMs, loop }: { id: string; name: string; play: MediaPlay; totalMs: number; loop: boolean }) {
  const bar = useRef<HTMLInputElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const dragging = useRef(false)
  const total = totalMs / 1000

  const write = (seconds: number) => {
    const text = clock(Math.floor(seconds))
    if (label.current && label.current.textContent !== text) {
      label.current.textContent = text
      bar.current?.setAttribute('aria-valuetext', `${text} trên ${clock(total)}`)
    }
  }
  const sought = useMediaClock(play, loop, dragging, (seconds) => {
    const input = bar.current
    if (!input) return
    if (Math.abs(Number(input.value) - seconds) >= total / STEPS) input.value = String(seconds)
    write(seconds)
  })
  const seek = useRef<(seconds: number) => Promise<void>>(async () => {})
  useEffect(() => {
    seek.current = async (seconds) => {
      sought(seconds * 1000)
      dragging.current = false
      try {
        await controlService.seekMedia(id, seconds * 1000)
      } catch (error) {
        toastError(error)
      }
    }
  })

  // Sự kiện `change` gốc của trình duyệt chỉ có khi thả tay (React gọi onChange cả lúc đang kéo).
  useEffect(() => {
    const input = bar.current
    if (!input) return
    const onRelease = () => void seek.current(Number(input.value))
    input.addEventListener('change', onRelease)
    return () => input.removeEventListener('change', onRelease)
  }, [])

  return (
    <div className="flex w-full min-w-0 items-center gap-2.5 text-sm tabular-nums desk:order-2 desk:w-auto desk:flex-1 desk:gap-2 desk:text-xs">
      <span ref={label} className="min-w-9 text-right font-medium" />
      <input
        ref={bar}
        type="range"
        min={0}
        max={total}
        step="any"
        defaultValue={0}
        onInput={(event) => {
          dragging.current = true
          write(Number(event.currentTarget.value))
        }}
        aria-label={`Tua ${name}`}
        title="Kéo để tua"
        className="h-10 min-w-0 flex-1 cursor-pointer accent-red-600 desk:h-7"
      />
      <span className="min-w-9 text-muted-foreground">{clock(total)}</span>
    </div>
  )
}
