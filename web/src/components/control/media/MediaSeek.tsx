import { useEffect, useRef, useState } from 'react'
import type { MediaPlay } from '@shared/protocol'
import { useTimeLeft } from '@/hooks/useTimeLeft'
import { toastError } from '@/lib/toastError'
import { controlService } from '@/services/serviceFactory'
import { clock } from './mediaText'

/**
 * Thanh thời gian của video đang chiếu (Daniel chốt 29/12): kéo hoặc bấm chỗ nào thì video nhảy tới đó, thả tay mới nhảy. Đang phát thì TV nhảy theo.
 */
export function MediaSeek({ id, name, play, totalMs }: { id: string; name: string; play: MediaPlay; totalMs: number }) {
  const left = useTimeLeft(play)
  const [draft, setDraft] = useState<number | null>(null)
  const bar = useRef<HTMLInputElement>(null)
  const total = totalMs / 1000
  const at = draft ?? Math.min(total, Math.max(0, total - (left ?? 0)))

  // Sự kiện `change` gốc của trình duyệt chỉ có khi thả tay (React gọi onChange cả lúc đang kéo).
  useEffect(() => {
    const input = bar.current
    if (!input) return
    const seek = async () => {
      const seconds = Number(input.value)
      setDraft(seconds)
      try {
        await controlService.seekMedia(id, seconds * 1000)
      } catch (error) {
        toastError(error)
      } finally {
        setDraft(null)
      }
    }
    const onRelease = () => void seek()
    input.addEventListener('change', onRelease)
    return () => input.removeEventListener('change', onRelease)
  }, [id])

  return (
    <div className="flex w-full items-center gap-2.5 text-sm tabular-nums">
      <span className="min-w-9 text-right font-medium">{clock(at)}</span>
      <input
        ref={bar}
        type="range"
        min={0}
        max={total}
        step={0.5}
        value={at}
        onChange={(event) => setDraft(Number(event.target.value))}
        aria-label={`Tua ${name}`}
        aria-valuetext={`${clock(at)} trên ${clock(total)}`}
        title="Kéo để tua"
        className="h-10 min-w-0 flex-1 cursor-pointer accent-red-600"
      />
      <span className="min-w-9 text-muted-foreground">{clock(total)}</span>
    </div>
  )
}
