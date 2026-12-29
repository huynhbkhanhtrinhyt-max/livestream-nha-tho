import { useEffect, useRef } from 'react'
import type { MediaPlay } from '@shared/protocol'
import { createMediaBar, type MediaBar } from '@/lib/mediaBar'
import { toastError } from '@/lib/toastError'
import { controlService } from '@/services/serviceFactory'
import { clock } from './mediaText'

/** Đổi chữ "0:11" và số của ô kéo. */
const TICK_MS = 200

interface Props {
  id: string
  name: string
  play: MediaPlay
  totalMs: number
  loop: boolean
}

/**
 * Thanh thời gian của video đang chiếu (Daniel chốt 29/12): chạy đều, kéo hoặc bấm chỗ nào thì video nhảy tới đó, thả tay mới nhảy. Đang phát thì TV
 * nhảy theo. Thanh nhìn thấy là 2 khối tự vẽ (lib/mediaBar.ts), ô kéo thật của trình duyệt nằm trong suốt ở trên: ô kéo chỉ nhích được từng chấm một nên
 * video dài nhìn như giật.
 */
export function MediaSeek({ id, name, play, totalMs, loop }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const fill = useRef<HTMLSpanElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  const bar = useRef<MediaBar | null>(null)
  const dragging = useRef(false)
  const total = totalMs / 1000

  const write = (seconds: number) => {
    const text = clock(Math.floor(seconds))
    if (input.current && !dragging.current) input.current.value = String(seconds)
    if (label.current && label.current.textContent !== text) {
      label.current.textContent = text
      input.current?.setAttribute('aria-valuetext', `${text} trên ${clock(total)}`)
    }
  }
  const playing = play.state === 'playing'

  useEffect(() => {
    if (!fill.current || !thumb.current) return
    const made = createMediaBar(fill.current, thumb.current, totalMs, loop)
    bar.current = made
    return () => made.remove()
  }, [totalMs, loop])
  useEffect(() => {
    if (!dragging.current) bar.current?.follow(play)
  }, [play, totalMs, loop])
  const tick = useRef(() => {})
  useEffect(() => {
    tick.current = () => bar.current && !dragging.current && write(bar.current.at() / 1000)
    tick.current()
  })
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => tick.current(), TICK_MS)
    return () => clearInterval(timer)
  }, [playing])

  const seek = useRef<(seconds: number) => Promise<void>>(async () => {})
  useEffect(() => {
    seek.current = async (seconds) => {
      dragging.current = false
      bar.current?.release(seconds * 1000, playing)
      try {
        await controlService.seekMedia(id, seconds * 1000)
      } catch (error) {
        toastError(error)
      }
    }
  })

  // Sự kiện `change` gốc của trình duyệt chỉ có khi thả tay (React gọi onChange cả lúc đang kéo).
  useEffect(() => {
    const slider = input.current
    if (!slider) return
    const onRelease = () => void seek.current(Number(slider.value))
    slider.addEventListener('change', onRelease)
    return () => slider.removeEventListener('change', onRelease)
  }, [])

  return (
    <div className="flex w-full min-w-0 items-center gap-2.5 text-sm tabular-nums desk:order-2 desk:w-auto desk:flex-1 desk:gap-2 desk:text-xs">
      <span ref={label} className="min-w-9 text-right font-medium" />
      {/* Lề 8px = nửa ô kéo của trình duyệt: bấm chỗ nào thì cục tròn tới đúng chỗ đó. */}
      <span className="relative flex h-10 min-w-0 flex-1 items-center overflow-hidden px-2 desk:h-7">
        <input
          ref={input}
          type="range"
          min={0}
          max={total}
          step="any"
          defaultValue={0}
          onInput={(event) => {
            dragging.current = true
            const seconds = Number(event.currentTarget.value)
            bar.current?.drag(seconds * 1000)
            write(seconds)
          }}
          aria-label={`Tua ${name}`}
          title="Kéo để tua"
          className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
        />
        <span aria-hidden className="relative h-1.5 w-full rounded-full bg-zinc-300 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 dark:bg-zinc-600">
          <span ref={fill} className="absolute inset-0 origin-left [transform:scaleX(0)] rounded-full bg-red-600 will-change-transform" />
          <span ref={thumb} className="absolute inset-0 will-change-transform">
            <span className="absolute top-1/2 left-0 size-3.5 -translate-1/2 rounded-full bg-red-600" />
          </span>
        </span>
      </span>
      <span className="min-w-9 text-muted-foreground">{clock(total)}</span>
    </div>
  )
}
