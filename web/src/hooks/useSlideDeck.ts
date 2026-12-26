import { useCallback, useEffect, useRef, useState } from 'react'
import type { ProjectorApp, SlideDeck } from '@shared/protocol'
import { controlService } from '@/services/serviceFactory'

/** Chưa đọc được (vd FreeShow chưa bật API): tự thử lại, bật xong là bảng hiện, không phải bấm gì. */
const RETRY_MS = 5_000

/**
 * Slide của bài đang mở trong 1 phần mềm trên máy chính. `playing` đổi (người chiếu mở bài khác) thì tải lại theo bài đó; người vận hành chọn
 * bài khác để chuẩn bị thì giữ bài đã chọn tới lúc đó.
 */
export function useSlideDeck(app: ProjectorApp, playing: string) {
  const [deck, setDeck] = useState<SlideDeck | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const turn = useRef(0)

  const load = useCallback(
    async (show = '', fresh = false) => {
      const mine = ++turn.current
      setLoading(true)
      try {
        const next = await controlService.loadDeck(app, show, fresh)
        if (mine !== turn.current) return
        setDeck(next)
        setError(null)
      } catch (cause) {
        if (mine !== turn.current) return
        setDeck(null)
        setError(cause instanceof Error ? cause.message : 'Chưa đọc được slide')
      } finally {
        if (mine === turn.current) setLoading(false)
      }
    },
    [app],
  )

  useEffect(() => {
    const first = setTimeout(() => void load(), 0)
    return () => clearTimeout(first)
  }, [load, playing])

  useEffect(() => {
    if (!error) return
    const retry = setInterval(() => void load(), RETRY_MS)
    return () => clearInterval(retry)
  }, [error, load])

  return { deck, error, loading, load }
}
