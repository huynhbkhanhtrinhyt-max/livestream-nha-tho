import { useCallback, useEffect, useRef, useState } from 'react'
import type { ProjectorApp, SlideDeck } from '@shared/protocol'
import { STORAGE_KEYS } from '@/config'
import { readSetting, saveSetting } from '@/lib/localSetting'
import { controlService } from '@/services/serviceFactory'

/** Chưa đọc được (vd FreeShow chưa bật API): tự thử lại, bật xong là bảng hiện, không phải bấm gì. */
const RETRY_MS = 5_000
/** Bảng xem gần nhất của từng phần mềm: đổi qua lại thì hiện ngay trong lúc đọc lại, không thì thẻ co lại rồi bung ra, đẩy các thẻ bên dưới nhảy (31/12). */
const lastDecks = new Map<ProjectorApp, SlideDeck>()
const showKey = (app: ProjectorApp) => `${STORAGE_KEYS.deckShow}.${app}`

/**
 * Slide của bài đang mở trong 1 phần mềm trên máy chính. `playing` đổi (người chiếu mở bài khác) thì tải lại theo bài đó; người vận hành chọn
 * bài khác để chuẩn bị thì giữ bài đã chọn tới lúc đó. `idle` (không chiếu bài nào): mở lại bài xem lần trước trên máy này, bài đã bị xoá thì server tự lấy bài khác. `stamp` đổi (thư mục có file mới, file vừa sửa): tải lại đúng bài đang xem.
 */
export function useSlideDeck(app: ProjectorApp, playing: string, stamp: string, idle: boolean) {
  const [deck, setDeck] = useState<SlideDeck | null>(() => lastDecks.get(app) ?? null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const turn = useRef(0)
  const viewing = useRef('')
  const seenStamp = useRef(stamp)

  const load = useCallback(
    async (show = '', fresh = false) => {
      const mine = ++turn.current
      setLoading(true)
      try {
        const next = await controlService.loadDeck(app, show, fresh)
        if (mine !== turn.current) return
        setDeck(next)
        lastDecks.set(app, next)
        viewing.current = next.showId ?? ''
        if (next.showId) saveSetting(showKey(app), next.showId)
        setError(null)
      } catch (cause) {
        if (mine !== turn.current) return
        setDeck(null)
        lastDecks.delete(app)
        setError(cause instanceof Error ? cause.message : 'Chưa đọc được slide')
      } finally {
        if (mine === turn.current) setLoading(false)
      }
    },
    [app],
  )

  useEffect(() => {
    const first = setTimeout(() => void load(idle ? (readSetting(showKey(app)) ?? '') : ''), 0)
    return () => clearTimeout(first)
  }, [load, playing, idle, app])

  useEffect(() => {
    if (seenStamp.current === stamp) return
    seenStamp.current = stamp
    const again = setTimeout(() => void load(viewing.current), 0)
    return () => clearTimeout(again)
  }, [load, stamp])

  useEffect(() => {
    if (!error) return
    const retry = setInterval(() => void load(), RETRY_MS)
    return () => clearInterval(retry)
  }, [error, load])

  return { deck, error, loading, load }
}
